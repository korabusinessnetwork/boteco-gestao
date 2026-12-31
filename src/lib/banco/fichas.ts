// Ficha técnica no banco (ADR-009). O prato é de uma casa; a quantidade vai na unidade base (g, ml, un)
// e aparece na unidade da casa (kg, L, un), pelo mesmo fator do estoque.
import type { CasaId } from '../dados';
import type { Ficha } from '../fichas';
import { db, fraseDoBanco, idDaCasa, type Banco } from './base';
import { fatorDe, idDoInsumo } from './estoque';

const r5 = (n: number) => Math.round(n * 100000) / 100000;

/** Precisa do estoque lido antes: usa os códigos e fatores dos insumos (b.insumoId, b.fator). */
export async function lerFichas(b: Banco): Promise<{ fichas: Ficha[]; cmvAlvo: Partial<Record<CasaId, number>> } | string> {
  const [p, f, d, c] = await Promise.all([
    db().from('produtos').select('id, casa_id, nome, preco, porcoes').eq('tenant_id', b.tenant).eq('ativo', true).not('casa_id', 'is', null).order('nome'),
    db().from('ficha_itens').select('produto_id, insumo_id, quantidade').eq('tenant_id', b.tenant),
    db().from('produto_pdv').select('produto_id, casa_id, codigo_pdv').eq('tenant_id', b.tenant),
    db().from('casas').select('id, cmv_alvo').eq('tenant_id', b.tenant),
  ]);
  for (const r of [p, f, c]) if (r.error) return fraseDoBanco(r.error);
  // Sem a permissão de ver o PDV, o código fica de fora: a ficha aparece como nova, sem código.
  const pdv = d.error ? [] : d.data ?? [];
  const codigoDe = Object.fromEntries(Object.entries(b.insumoId).map(([codigo, id]) => [id, codigo]));
  const fichas: Ficha[] = (p.data ?? []).flatMap((x) => {
    const casa = b.casaDe[x.casa_id]; if (!casa || x.preco === null) return [];
    const ficha: Record<string, number> = {};
    for (const i of f.data ?? []) {
      const codigo = i.produto_id === x.id ? codigoDe[i.insumo_id] : undefined;
      if (codigo) ficha[codigo] = r5(Number(i.quantidade) / fatorDe(b, casa, codigo));
    }
    const codigo = pdv.find((v) => v.produto_id === x.id && v.casa_id === x.casa_id)?.codigo_pdv;
    return [{ casa, codigo: codigo ?? x.id, nome: x.nome, preco: Number(x.preco), porcoes: x.porcoes, ficha, ...(codigo ? {} : { nova: true }) }];
  });
  const cmvAlvo: Partial<Record<CasaId, number>> = {};
  for (const x of c.data ?? []) { const casa = b.casaDe[x.id]; if (casa && x.cmv_alvo !== null) cmvAlvo[casa] = Number(x.cmv_alvo); }
  return { fichas, cmvAlvo };
}

/** Prato e itens de uma vez, pela função criar_ficha, que confere a casa e os insumos. */
export async function criarFichaNoBanco(b: Banco, f: Ficha): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  try {
    const itens = Object.fromEntries(Object.entries(f.ficha).map(([codigo, q]) => [idDoInsumo(b, codigo), Math.round(q * fatorDe(b, f.casa, codigo) * 1000) / 1000]));
    const { data, error } = await db().rpc('criar_ficha', { p_casa: idDaCasa(b, f.casa), p_nome: f.nome, p_preco: f.preco, p_porcoes: f.porcoes, p_itens: itens });
    if (error) return { ok: false, erro: fraseDoBanco(error) };
    return typeof data === 'string' ? { ok: true, id: data } : { ok: false, erro: 'O servidor respondeu algo inesperado. Recarregue a página para conferir.' };
  } catch {
    return { ok: false, erro: 'Sem conexão com o servidor. Confira a internet e tente de novo.' };
  }
}

export async function definirCmvAlvoNoBanco(b: Banco, casa: CasaId, alvo: number): Promise<string | null> {
  try {
    const { error } = await db().rpc('definir_cmv_alvo', { p_casa: idDaCasa(b, casa), p_alvo: alvo });
    return error ? fraseDoBanco(error) : null;
  } catch {
    return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  }
}
