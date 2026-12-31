// Base das chamadas ao banco: o grupo de quem entrou, o mapa das casas e a frase de erro.
// O app chama as casas pelo código (pizzaria, boteco, cafe); o banco, pelo id. Aqui é a ponte.
import type { PostgrestError } from '@supabase/supabase-js';
import { CASAS, type CasaId } from '../dados';
import { supabase } from '../supabase';

export interface Banco {
  tenant: string; casaId: Partial<Record<CasaId, string>>; casaDe: Record<string, CasaId>;
  /** Insumo pelo código do app, e o fator da unidade da tela para a base, por "casa/insumo". */
  insumoId: Record<string, string>; fator: Record<string, number>;
  /** Última contagem fechada de cada casa, para a recontagem. */
  ultima: Partial<Record<CasaId, { id: string; data: string }>>;
  /** Login de quem entrou, para saber quais tarefas ele criou. */
  usuario: string;
  /** "casa/insumo" com linha na última contagem fechada. */
  naUltima: Set<string>;
}

export const db = () => supabase!;

/** Erro do banco em frase para o gerente. Os códigos vêm das funções e travas do banco (supabase/migrations). */
export function fraseDoBanco(e: Pick<PostgrestError, 'code' | 'message'>): string {
  const m = e.message ?? '';
  if (e.code === 'NADA_APAGADO') return m;
  if (m.startsWith('CONTA_PAGA')) return 'Essa conta já foi paga. Desfaça o pagamento antes de mudar.';
  if (m.startsWith('ITEM_TRANCADO')) return 'Esse item está trancado. Peça a quem pode destrancar antes de mudar a quantidade.';
  if (m.startsWith('ULTIMO_DONO')) return 'O grupo precisa de pelo menos um dono ativo.';
  if (m.startsWith('TRAVA_FIXA')) return 'Essa permissão não pode ser ligada para esse cargo.';
  if (m.startsWith('LOGIN_JA_USADO')) return 'Esse login já é de outra pessoa.';
  if (m.startsWith('JA_RECEBIDA')) return 'Essa transferência já foi recebida.';
  if (m.startsWith('CARGO_INVALIDO')) return 'Esse cargo não pode ser dado por você.';
  if (m.startsWith('NOME_INVALIDO')) return 'Confira o nome da pessoa.';
  if (m.startsWith('FICHA_REPETIDA')) return 'Já existe uma ficha com esse nome nesta casa.';
  if (m.startsWith('INSUMO_FORA_DA_CASA')) return 'Um dos insumos não é usado nesta casa. Confira a lista.';
  if (m.startsWith('FICHA_SEM_INSUMO')) return 'Escolha pelo menos um insumo com a quantidade.';
  if (m.startsWith('ALVO_INVALIDO')) return 'Digite o CMV alvo em %, entre 5 e 80, como 30.';
  if (m.startsWith('SEM_CASA')) return 'Escolha um cargo que vê as 3 casas, porque essa pessoa não é de uma casa só.';
  if (e.code === '42501' || m.startsWith('SEM_PERMISSAO') || m.includes('row-level security')) return 'Você não tem permissão para isso. Peça ao dono.';
  if (e.code === '23505') return 'Isso já existe. Confira a lista.';
  if (m.toLowerCase().includes('fetch')) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  return 'Não deu para salvar. Tente de novo.';
}

/**
 * Apaga e confere que apagou. O banco não dá erro quando a política esconde a linha
 * (já recebida em outro aparelho, já apagada): sem linha apagada, a tela não muda.
 */
export function apagarUm(f: () => PromiseLike<{ error: PostgrestError | null; data: unknown[] | null }>, frase: string): Promise<string | null> {
  return gravar(async () => {
    const r = await f();
    if (r.error) return r;
    return { error: r.data?.length ? null : ({ code: 'NADA_APAGADO', message: frase, details: '', hint: '', name: 'PostgrestError' } as PostgrestError) };
  });
}

/** Roda a gravação e devolve a frase de erro, ou null se deu certo. */
export async function gravar(f: () => PromiseLike<{ error: PostgrestError | null }>): Promise<string | null> {
  try {
    const { error } = await f();
    return error ? fraseDoBanco(error) : null;
  } catch {
    return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  }
}

/** Casas do grupo que o app conhece, pelo código. Casa sem código não aparece no app. */
export async function lerCasas(tenant: string): Promise<Banco | string> {
  const { data, error } = await db().from('casas').select('id, codigo').eq('tenant_id', tenant).eq('ativa', true);
  if (error) return fraseDoBanco(error);
  const s = await db().auth.getSession();
  const b: Banco = { tenant, casaId: {}, casaDe: {}, insumoId: {}, fator: {}, ultima: {}, naUltima: new Set(), usuario: s.data.session?.user.id ?? '' };
  for (const c of data ?? []) {
    const id = CASAS.find((x) => x.id === c.codigo)?.id;
    if (id) { b.casaId[id] = c.id; b.casaDe[c.id] = id; }
  }
  return b;
}

/** Id da casa no banco. Casa que o grupo não tem não deveria chegar aqui. */
export const idDaCasa = (b: Banco, c: CasaId) => {
  const id = b.casaId[c];
  if (!id) throw new Error('Casa sem código no banco');
  return id;
};
