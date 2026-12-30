// Compras, pedidos e transferências no banco. Quantidades na unidade base do banco, na unidade da casa na tela.
import type { Entrada } from '../compras';
import { HOJE, type CasaId, type Conta, type Insumo, type Transferencia } from '../dados';
import { chaveDoItem } from '../cadeado';
import { apagarUm, db, fraseDoBanco, gravar, idDaCasa, type Banco } from './base';
import { fatorDe, idDoInsumo } from './estoque';

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const deBase = (b: Banco, casa: CasaId, insumo: string, q: number) => r3(q / fatorDe(b, casa, insumo));
const paraBase = (b: Banco, casa: CasaId, insumo: string, q: number) => r3(q * fatorDe(b, casa, insumo));

export interface Movimentos { entradas: Entrada[]; comprados: string[]; transferencias: Transferencia[] }

/** Entradas depois da última contagem de cada casa, pedidos em aberto e transferências que mexem no saldo. */
export async function lerMovimentos(b: Banco, insumos: Insumo[], contas: Conta[]): Promise<Movimentos | string> {
  const codigoDe = Object.fromEntries(Object.entries(b.insumoId).map(([c, id]) => [id, c]));
  const casaDe = (id: string) => b.casaDe[id] as CasaId | undefined;
  const datas = Object.values(b.ultima).map((u) => u!.data).sort();
  const desde = datas[0] ?? '1900-01-01';
  const [compras, pedidos, trans] = await Promise.all([
    db().from('compras').select('id, casa_id, data_recebimento').eq('tenant_id', b.tenant).eq('status', 'recebida').gt('data_recebimento', desde),
    db().from('pedidos').select('casa_id, insumo_id').eq('tenant_id', b.tenant),
    db().from('transferencias').select('id, casa_origem_id, casa_destino_id, data_envio, data_recebimento, status')
      .eq('tenant_id', b.tenant).or(`status.eq.enviada,data_recebimento.gt.${desde}`),
  ]);
  for (const r of [compras, pedidos, trans]) if (r.error) return fraseDoBanco(r.error);
  const depoisDaContagem = (compras.data ?? []).filter((c) => {
    const k = casaDe(c.casa_id); return k && c.data_recebimento > (b.ultima[k]?.data ?? '1900-01-01');
  });
  const [ci, ti] = await Promise.all([
    depoisDaContagem.length ? db().from('compra_itens').select('compra_id, casa_id, insumo_id, quantidade, custo_total').in('compra_id', depoisDaContagem.map((c) => c.id)) : { data: [], error: null },
    trans.data?.length ? db().from('transferencia_itens').select('transferencia_id, insumo_id, quantidade_enviada, quantidade_recebida').in('transferencia_id', trans.data.map((t) => t.id)) : { data: [], error: null },
  ]);
  if (ci.error) return fraseDoBanco(ci.error);
  if (ti.error) return fraseDoBanco(ti.error);

  const comConta = new Set(contas.map((c) => c.compra).filter(Boolean));
  const entradas: Entrada[] = (ci.data ?? []).flatMap((x) => {
    const casa = casaDe(x.casa_id); const insumo = codigoDe[x.insumo_id];
    const i = insumos.find((y) => y.casa === casa && y.id === insumo);
    if (!casa || !i) return [];
    const qtd = deBase(b, casa, i.id, Number(x.quantidade));
    return [{ casa, insumo: i.id, embalagens: r3(qtd / i.compra.fator), qtd, valor: Number(x.custo_total), comConta: comConta.has(x.compra_id) }];
  });
  const comprados = (pedidos.data ?? []).flatMap((p) => { const c = casaDe(p.casa_id); const i = codigoDe[p.insumo_id]; return c && i ? [chaveDoItem(c, i)] : []; });
  const transferencias: Transferencia[] = (trans.data ?? []).flatMap((t) => {
    const origem = casaDe(t.casa_origem_id); const destino = casaDe(t.casa_destino_id);
    const it = (ti.data ?? []).find((x) => x.transferencia_id === t.id);
    const insumo = it && codigoDe[it.insumo_id];
    if (!origem || !destino || !insumo) return [];
    return [{
      id: t.id, origem, destino, insumo, qtd: deBase(b, origem, insumo, Number(it.quantidade_enviada)), enviadaEm: t.data_envio,
      ...(t.status === 'recebida' ? { recebida: deBase(b, destino, insumo, Number(it.quantidade_recebida ?? it.quantidade_enviada)), recebidaEm: t.data_recebimento! } : {}),
    }];
  }).sort((a, c) => a.enviadaEm.localeCompare(c.enviadaEm));
  return { entradas, comprados, transferencias };
}

export const pedirNoBanco = (b: Banco, casa: CasaId, insumo: string) =>
  gravar(() => db().from('pedidos').insert({ tenant_id: b.tenant, casa_id: idDaCasa(b, casa), insumo_id: idDoInsumo(b, insumo) }));

/** Chegada da compra: cabeçalho em rascunho, item, recebida; o pedido sai; a conta a pagar, se pedida, vence em 7 dias. */
export async function receberNoBanco(b: Banco, e: Entrada, conta: Conta | null): Promise<string | null> {
  const casaId = idDaCasa(b, e.casa); const insumoId = idDoInsumo(b, e.insumo); const id = crypto.randomUUID();
  const erro = await gravar(() => db().from('compras').insert({ id, tenant_id: b.tenant, casa_id: casaId, data_recebimento: HOJE, status: 'rascunho' }))
    ?? await gravar(() => db().from('compra_itens').insert({ tenant_id: b.tenant, casa_id: casaId, compra_id: id, insumo_id: insumoId, quantidade: paraBase(b, e.casa, e.insumo, e.qtd), custo_total: e.valor }))
    ?? await gravar(() => db().from('compras').update({ status: 'recebida' }).eq('id', id));
  if (erro) { await db().from('compras').delete().eq('id', id); return erro; }
  await db().from('pedidos').delete().eq('casa_id', casaId).eq('insumo_id', insumoId);
  if (!conta) return null;
  const e2 = await gravar(() => db().from('contas_pagar').insert({
    id: conta.id, tenant_id: b.tenant, casa_id: casaId, compra_id: id, descricao: conta.nome || 'Compra de insumo', categoria: 'insumos',
    valor: conta.valor, competencia: `${conta.vencimento.slice(0, 7)}-01`, vencimento: conta.vencimento,
  }));
  return e2 ? `A compra entrou no estoque, mas a conta a pagar não foi criada. ${e2}` : null;
}

/** Envio: cabeçalho e item. Se o item for recusado, o cabeçalho sai junto. */
export async function enviarNoBanco(b: Banco, t: Transferencia): Promise<string | null> {
  const erro = await gravar(() => db().from('transferencias').insert({
    id: t.id, tenant_id: b.tenant, casa_origem_id: idDaCasa(b, t.origem), casa_destino_id: idDaCasa(b, t.destino), data_envio: t.enviadaEm, status: 'enviada',
  }));
  if (erro) return erro;
  const e2 = await gravar(() => db().from('transferencia_itens').insert({
    tenant_id: b.tenant, transferencia_id: t.id, insumo_id: idDoInsumo(b, t.insumo), quantidade_enviada: paraBase(b, t.origem, t.insumo, t.qtd),
  }));
  if (e2) await db().from('transferencias').delete().eq('id', t.id);
  return e2;
}
export const cancelarNoBanco = (id: string) => apagarUm(() => db().from('transferencias').delete().eq('id', id).select('id'), 'Esse envio já foi recebido na outra casa e não dá mais para cancelar. Recarregue a página.');
/** Confirma a chegada pelo banco, que grava o dia e confere a permissão do destino. */
export const receberTransferenciaNoBanco = (b: Banco, t: Transferencia, recebida: number) =>
  gravar(() => db().rpc('confirmar_transferencia', { p_id: t.id, p_itens: { [idDoInsumo(b, t.insumo)]: paraBase(b, t.destino, t.insumo, recebida) } }));
