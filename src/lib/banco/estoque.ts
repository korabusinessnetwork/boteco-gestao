// Estoque no banco (ADR-007): catálogo da casa, as duas últimas contagens, compras da semana, cadeado, recontagem e perdas.
// O banco guarda em g, ml e un; a tela mostra na unidade da casa (kg, L, garrafas). Aqui é a conversão.
import type { Contados } from '../calculos';
import { CASAS, HOJE, type CasaId, type Insumo, type Motivo, type Perda } from '../dados';
import { chaveDoItem } from '../cadeado';
import type { Recontagem } from '../contagem';
import { apagarUm, db, fraseDoBanco, gravar, idDaCasa, type Banco } from './base';

const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** Fator da unidade da tela para a unidade base, por "casa/insumo". */
export const fatorDe = (b: Banco, casa: CasaId, insumo: string) => b.fator[chaveDoItem(casa, insumo)] ?? 1;
export const idDoInsumo = (b: Banco, codigo: string) => {
  const id = b.insumoId[codigo];
  if (!id) throw new Error('Insumo sem código no banco');
  return id;
};
const paraBase = (b: Banco, casa: CasaId, insumo: string, qtd: number) => r3(qtd * fatorDe(b, casa, insumo));

export interface Estoque {
  insumos: Insumo[]; contados: Contados; trancados: string[]; recontagens: Recontagem[]; perdas: Perda[];
  fechadas: CasaId[]; semana: { inicial: string; final: string } | null;
}

/** Lê o estoque e completa o Banco com o mapa dos insumos e a última contagem de cada casa. */
export async function lerEstoque(b: Banco): Promise<Estoque | string> {
  const [ins, ic, min, cont, tr, rc] = await Promise.all([
    db().from('insumos').select('id, codigo, nome').eq('tenant_id', b.tenant).eq('ativo', true).not('codigo', 'is', null),
    db().from('insumo_casas').select('casa_id, insumo_id, unidade, fator_unidade, compra_embalagem, compra_fator, compra_preco, contagem_embalagem, contagem_fator, contagem_passo, fornecedor')
      .eq('tenant_id', b.tenant).eq('ativo', true),
    db().from('estoque_minimo').select('casa_id, insumo_id, quantidade').eq('tenant_id', b.tenant),
    db().from('contagens').select('id, casa_id, data').eq('tenant_id', b.tenant).eq('status', 'fechada').order('data', { ascending: false }),
    db().from('itens_trancados').select('casa_id, insumo_id').eq('tenant_id', b.tenant),
    db().from('recontagens').select('casa_id, insumo_id').eq('tenant_id', b.tenant),
  ]);
  for (const r of [ins, ic, min, cont, tr, rc]) if (r.error) return fraseDoBanco(r.error);

  const codigoDe: Record<string, string> = {};
  const nomeDe: Record<string, string> = {};
  for (const i of ins.data ?? []) { codigoDe[i.id] = i.codigo!; nomeDe[i.id] = i.nome; b.insumoId[i.codigo!] = i.id; }
  const casaDe = (id: string) => b.casaDe[id] as CasaId | undefined;

  // As duas últimas contagens fechadas de cada casa: a semana vai de uma à outra.
  const porCasa: Partial<Record<CasaId, { id: string; data: string }[]>> = {};
  for (const c of cont.data ?? []) { const k = casaDe(c.casa_id); if (k) (porCasa[k] ??= []).length < 2 && porCasa[k]!.push(c); }
  b.ultima = {};
  for (const k of CASAS.map((c) => c.id)) if (porCasa[k]?.[0]) b.ultima[k] = porCasa[k]![0];
  const ids = Object.values(porCasa).flat().map((c) => c!.id);
  const itens = ids.length
    ? await db().from('contagem_itens').select('contagem_id, insumo_id, quantidade').in('contagem_id', ids)
    : { data: [], error: null };
  if (itens.error) return fraseDoBanco(itens.error);
  const qtdNa = (contagem: string | undefined, insumo: string) =>
    Number(itens.data!.find((x) => x.contagem_id === contagem && x.insumo_id === insumo)?.quantidade ?? 0);

  // Compras recebidas depois da contagem inicial e até a final, de cada casa.
  const datas = Object.values(porCasa).flatMap((l) => l!.map((c) => c.data)).sort();
  const desde = datas[0];
  const compras = desde
    ? await db().from('compras').select('id, casa_id, data_recebimento').eq('tenant_id', b.tenant).eq('status', 'recebida').gt('data_recebimento', desde)
    : { data: [], error: null };
  if (compras.error) return fraseDoBanco(compras.error);
  const daSemana = (compras.data ?? []).filter((c) => {
    const l = porCasa[casaDe(c.casa_id)!]; if (!l || l.length < 2) return false;
    return c.data_recebimento > l[1].data && c.data_recebimento <= l[0].data;
  });
  const compraItens = daSemana.length
    ? await db().from('compra_itens').select('compra_id, insumo_id, quantidade').in('compra_id', daSemana.map((c) => c.id))
    : { data: [], error: null };
  if (compraItens.error) return fraseDoBanco(compraItens.error);

  const insumos: Insumo[] = [];
  b.fator = {};
  for (const x of ic.data ?? []) {
    const casa = casaDe(x.casa_id); const codigo = codigoDe[x.insumo_id];
    if (!casa || !codigo) continue;
    const f = Number(x.fator_unidade);
    b.fator[chaveDoItem(casa, codigo)] = f;
    const l = porCasa[casa] ?? [];
    const comprasDaCasa = daSemana.filter((c) => c.casa_id === x.casa_id).map((c) => c.id);
    const comprado = (compraItens.data ?? []).filter((ci) => comprasDaCasa.includes(ci.compra_id) && ci.insumo_id === x.insumo_id)
      .reduce((t, ci) => t + Number(ci.quantidade), 0);
    const minimo = Number((min.data ?? []).find((m) => m.casa_id === x.casa_id && m.insumo_id === x.insumo_id)?.quantidade ?? 0);
    insumos.push({
      casa, id: codigo, nome: nomeDe[x.insumo_id], unidade: x.unidade,
      compra: { embalagem: x.compra_embalagem, fator: r3(Number(x.compra_fator) / f), preco: Number(x.compra_preco) },
      contagem: { nome: x.contagem_embalagem, fator: r3(Number(x.contagem_fator) / f), passo: Number(x.contagem_passo) },
      minimo: r3(minimo / f), fornecedor: x.fornecedor ?? '',
      inicial: r3(qtdNa(l[1]?.id, x.insumo_id) / f), comprado: r3(comprado / f), contado: r3(qtdNa(l[0]?.id, x.insumo_id) / f),
    });
  }
  insumos.sort((a, b2) => a.nome.localeCompare(b2.nome, 'pt-BR'));
  // Quais itens têm linha na última contagem: item trancado sem linha não pode ir com 0.
  b.naUltima = new Set(insumos.filter((i) => itens.data!.some((x) => x.contagem_id === porCasa[i.casa]?.[0]?.id && x.insumo_id === b.insumoId[i.id])).map((i) => `${i.casa}/${i.id}`));

  const contados = { pizzaria: {}, boteco: {}, cafe: {} } as Contados;
  for (const i of insumos) contados[i.casa][i.id] = i.contado;
  const par = (r: { casa_id: string; insumo_id: string }) => ({ casa: casaDe(r.casa_id), insumo: codigoDe[r.insumo_id] });
  const trancados = (tr.data ?? []).map(par).filter((p) => p.casa && p.insumo).map((p) => chaveDoItem(p.casa!, p.insumo));
  const recontagens = (rc.data ?? []).map(par).filter((p) => p.casa && p.insumo) as Recontagem[];

  // Perdas lançadas depois da contagem inicial de cada casa. Casa com uma contagem só: depois dela. Sem contagem: todas.
  const inicioDe = (k: CasaId) => porCasa[k]?.[1]?.data ?? porCasa[k]?.[0]?.data ?? '';
  const menorInicio = CASAS.map((c) => inicioDe(c.id)).sort()[0];
  const consultaPerdas = db().from('perdas').select('id, lancamento, casa_id, insumo_id, data, quantidade, motivo, observacao').eq('tenant_id', b.tenant);
  const perdasLidas = await (menorInicio ? consultaPerdas.gt('data', menorInicio) : consultaPerdas);
  if (perdasLidas.error) return fraseDoBanco(perdasLidas.error);
  const perdas: Perda[] = (perdasLidas.data ?? []).flatMap((p) => {
    const casa = casaDe(p.casa_id); const insumo = codigoDe[p.insumo_id];
    if (!casa || !insumo || p.data <= inicioDe(casa)) return [];
    return [{ id: p.id, lote: p.lancamento, casa, insumo, qtd: r3(Number(p.quantidade) / fatorDe(b, casa, insumo)), motivo: p.motivo as Motivo, observacao: p.observacao ?? '', dia: p.data }];
  }).sort((a, b2) => a.dia.localeCompare(b2.dia));

  const finais = Object.values(porCasa).map((l) => l![0].data).sort();
  const final = finais.at(-1);
  const inicial = final ? Object.values(porCasa).find((l) => l![0].data === final)?.[1]?.data ?? final : undefined;
  // Com recontagem pedida, a casa volta para a tela de contagem, mesmo tendo fechado hoje.
  const fechadas = CASAS.map((c) => c.id).filter((k) => b.ultima[k]?.data === HOJE && !recontagens.some((r) => r.casa === k));
  return { insumos, contados, trancados, recontagens, perdas, fechadas, semana: final && inicial ? { inicial, final } : null };
}

/** Fecha a contagem de hoje: grava todos os insumos da casa e fecha. Item não digitado ou trancado fica com a última quantidade. */
export async function fecharContagemNoBanco(b: Banco, casa: CasaId, contados: Record<string, number>): Promise<string | null> {
  const casaId = idDaCasa(b, casa);
  const id = crypto.randomUUID();
  // Rascunho que sobrou de uma tentativa que caiu no meio (sem internet) ocupa o dia: sai antes.
  const erro0 = await gravar(() => db().from('contagens').delete().eq('casa_id', casaId).eq('data', HOJE).eq('status', 'rascunho'));
  if (erro0) return erro0;
  const erro1 = await gravar(() => db().from('contagens').insert({ id, tenant_id: b.tenant, casa_id: casaId, data: HOJE, status: 'rascunho' }));
  if (erro1) return erro1.startsWith('Isso já existe') ? 'A contagem de hoje dessa casa já foi fechada.' : erro1;
  const linhas = Object.entries(contados).map(([insumo, qtd]) => ({
    tenant_id: b.tenant, casa_id: casaId, contagem_id: id, insumo_id: idDoInsumo(b, insumo), quantidade: paraBase(b, casa, insumo, qtd),
  }));
  const erro2 = await gravar(() => db().from('contagem_itens').insert(linhas));
  const erro3 = erro2 ?? await gravar(() => db().from('contagens').update({ status: 'fechada' }).eq('id', id));
  if (erro2 || erro3) {
    // Não deixa rascunho pela metade: apaga e devolve o erro.
    await db().from('contagens').delete().eq('id', id);
    return erro2 ?? erro3;
  }
  return null;
}

/** Corrige, na última contagem fechada, só os itens com recontagem pedida. */
export async function recontarNoBanco(b: Banco, casa: CasaId, contados: Record<string, number>): Promise<string | null> {
  const ultima = b.ultima[casa];
  if (!ultima) return 'Essa casa ainda não tem contagem fechada.';
  const itens = Object.fromEntries(Object.entries(contados).map(([k, q]) => [idDoInsumo(b, k), paraBase(b, casa, k, q)]));
  return gravar(() => db().rpc('recontar', { p_contagem: ultima.id, p_itens: itens }));
}

export const trancarNoBanco = (b: Banco, casa: CasaId, insumo: string) =>
  gravar(() => db().from('itens_trancados').insert({ tenant_id: b.tenant, casa_id: idDaCasa(b, casa), insumo_id: idDoInsumo(b, insumo) }));
export const destrancarNoBanco = (b: Banco, casa: CasaId, insumo: string) =>
  gravar(() => db().from('itens_trancados').delete().eq('casa_id', idDaCasa(b, casa)).eq('insumo_id', idDoInsumo(b, insumo)));

export const pedirRecontagemNoBanco = (b: Banco, casa: CasaId, insumo: string) =>
  gravar(() => db().from('recontagens').insert({ tenant_id: b.tenant, casa_id: idDaCasa(b, casa), insumo_id: idDoInsumo(b, insumo) }));

/** Todas as linhas de um lançamento entram juntas (um insert só). */
export const lancarPerdasNoBanco = (b: Banco, linhas: Perda[]) =>
  gravar(() => db().from('perdas').insert(linhas.map((p) => ({
    id: p.id, tenant_id: b.tenant, casa_id: idDaCasa(b, p.casa), insumo_id: idDoInsumo(b, p.insumo), data: p.dia,
    quantidade: paraBase(b, p.casa, p.insumo, p.qtd), motivo: p.motivo, observacao: p.observacao || null, lancamento: p.lote,
  }))));
export const apagarLoteNoBanco = (lote: string) => apagarUm(() => db().from('perdas').delete().eq('lancamento', lote).select('id'), 'Essa perda não está mais na lista. Recarregue a página.');
