// Contas a pagar e contas fixas no banco (docs/03, Financeiro). A tela segue usando Conta e ContaFixa.
import type { CasaId, Conta, ContaFixa } from '../dados';
import { apagarUm, db, fraseDoBanco, gravar, idDaCasa, type Banco } from './base';

/** O app ainda não pede categoria: no banco a conta entra como "outros". */
const CATEGORIA = 'outros';
const competencia = (vencimento: string) => `${vencimento.slice(0, 7)}-01`;

export async function lerContas(b: Banco): Promise<{ contas: Conta[]; fixas: ContaFixa[] } | string> {
  const [c, f] = await Promise.all([
    db().from('contas_pagar').select('id, casa_id, descricao, valor, vencimento, pago_em, conta_fixa_id, compra_id').eq('tenant_id', b.tenant),
    db().from('contas_fixas').select('id, casa_id, descricao, valor, dia_vencimento, lancada_ate').eq('tenant_id', b.tenant),
  ]);
  if (c.error) return fraseDoBanco(c.error);
  if (f.error) return fraseDoBanco(f.error);
  const casa = (id: string) => b.casaDe[id] as CasaId | undefined;
  return {
    contas: (c.data ?? []).filter((x) => casa(x.casa_id)).map((x) => ({
      id: x.id, nome: x.descricao, casa: casa(x.casa_id)!, valor: Number(x.valor), vencimento: x.vencimento,
      paga: x.pago_em !== null, ...(x.pago_em ? { pagaEm: x.pago_em } : {}), ...(x.conta_fixa_id ? { fixa: x.conta_fixa_id } : {}), ...(x.compra_id ? { compra: x.compra_id } : {}),
    })),
    fixas: (f.data ?? []).filter((x) => casa(x.casa_id)).map((x) => ({
      id: x.id, nome: x.descricao, casa: casa(x.casa_id)!, valor: Number(x.valor), dia: x.dia_vencimento, lancadaAte: x.lancada_ate ?? '',
    })),
  };
}

const linha = (b: Banco, c: Conta) => ({
  id: c.id, tenant_id: b.tenant, casa_id: idDaCasa(b, c.casa), descricao: c.nome, categoria: CATEGORIA, valor: c.valor,
  competencia: competencia(c.vencimento), vencimento: c.vencimento, pago_em: c.pagaEm ?? null, conta_fixa_id: c.fixa ?? null, compra_id: c.compra ?? null,
});

export const inserirConta = (b: Banco, c: Conta) => gravar(() => db().from('contas_pagar').insert(linha(b, c)));
export const editarConta = (c: Pick<Conta, 'id' | 'nome' | 'valor' | 'vencimento'>) =>
  gravar(() => db().from('contas_pagar').update({ descricao: c.nome, valor: c.valor, vencimento: c.vencimento, competencia: competencia(c.vencimento) }).eq('id', c.id));
export const apagarConta = (id: string) => apagarUm(() => db().from('contas_pagar').delete().eq('id', id).select('id'), 'Essa conta não está mais na lista. Recarregue a página.');
export const marcarPaga = (id: string, pagaEm: string | null) => gravar(() => db().from('contas_pagar').update({ pago_em: pagaEm }).eq('id', id));

/** Cadastra a fixa e a primeira conta dela. */
export async function inserirFixa(b: Banco, f: ContaFixa, primeira: Conta) {
  const erro = await gravar(() => db().from('contas_fixas').insert({
    id: f.id, tenant_id: b.tenant, casa_id: idDaCasa(b, f.casa), descricao: f.nome, categoria: CATEGORIA, valor: f.valor,
    dia_vencimento: f.dia, lancada_ate: f.lancadaAte,
  }));
  if (erro) return erro;
  // Sem a primeira conta, a fixa sai: senão o mês ficaria marcado como lançado e a conta nunca viria.
  const erro2 = await inserirConta(b, primeira);
  if (erro2) await db().from('contas_fixas').delete().eq('id', f.id);
  return erro2;
}
/** Parar a fixa: os próximos meses não entram. A conta já lançada fica e perde o vínculo (on delete set null). */
export const pararFixa = (id: string) => gravar(() => db().from('contas_fixas').delete().eq('id', id));
/** Lança no banco, uma vez só, as contas do mês das fixas. */
export const lancarFixasDoMes = (hoje: string) => gravar(() => db().rpc('lancar_contas_fixas', { p_mes: hoje }));
