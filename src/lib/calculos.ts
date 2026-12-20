import { CASAS, COMANDAS, HISTORICO, INSUMOS, PERDAS, PRODUTOS, insumosDa, type CasaId, type Conta, type Insumo, type Perda, type Pessoa, type Produto } from './dados';

/** Quanto foi contado de cada insumo, por casa, na unidade base. Começa com a contagem de 19/12. */
export type Contados = Record<CasaId, Record<string, number>>;
export const contadosIniciais = (): Contados => {
  const c = { pizzaria: {}, boteco: {}, cafe: {} } as Contados;
  for (const i of INSUMOS) c[i.casa][i.id] = i.contado;
  return c;
};
/** Quantidade vendida de cada produto, por casa, quando veio de um arquivo importado. */
export type VendasImportadas = Partial<Record<CasaId, Record<string, number>>>;
/** Tudo o que entra na conta da semana: contagem, perdas lançadas e vendas importadas. */
export interface Semana { contados: Contados; perdas: Perda[]; vendas: VendasImportadas }
export const semanaInicial = (): Semana => ({ contados: contadosIniciais(), perdas: PERDAS, vendas: {} });

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Vendidos na semana: o arquivo importado, quando houver, ou o que já estava na base. */
export const vendidosDe = (p: Produto, s: Semana) => s.vendas[p.casa]?.[p.codigo] ?? p.vendidos;
const produtosDa = (casaId: CasaId) => PRODUTOS.filter((p) => p.casa === casaId);

/** Vendido pela ficha: soma de (quantidade vendida x ficha técnica). */
export const consumoTeorico = (i: Insumo, s: Semana) =>
  r3(produtosDa(i.casa).reduce((t, p) => t + vendidosDe(p, s) * (p.ficha[i.id] ?? 0), 0));

/** Perdas lançadas do insumo na semana, na unidade base. */
export const perdaQtd = (i: Insumo, s: Semana) =>
  r3(s.perdas.filter((p) => p.casa === i.casa && p.insumo === i.id).reduce((t, p) => t + p.qtd, 0));

/** Deveria ter = contagem inicial + compras - vendido pela ficha - perdas registradas. */
export const deveriaTer = (i: Insumo, s: Semana) => r3(i.inicial + i.comprado - consumoTeorico(i, s) - perdaQtd(i, s));

/** Custo de uma unidade base, pelo preço das compras do período. */
export const custoBase = (i: Insumo) => i.compra.preco / i.compra.fator;

export const contadoDe = (i: Insumo, c: Contados) => c[i.casa][i.id] ?? i.contado;

/** Quanto está faltando sem explicação. Sobra não vira número negativo: indica ficha ou compra errada, não lucro. */
export const faltaQtd = (i: Insumo, s: Semana) => Math.max(0, r3(deveriaTer(i, s) - contadoDe(i, s.contados)));
/** Valor da falta em centavos. */
export const faltaValor = (i: Insumo, s: Semana) => Math.round(faltaQtd(i, s) * custoBase(i) * 100);
export const faltaDaCasa = (casaId: CasaId, s: Semana) => insumosDa(casaId).reduce((t, i) => t + faltaValor(i, s), 0);
export const faltaTotal = (s: Semana) => CASAS.reduce((t, k) => t + faltaDaCasa(k.id, s), 0);

/** Perda explicada, em centavos: a que o gerente lançou com motivo. */
export const perdaValor = (i: Insumo, s: Semana) => Math.round(perdaQtd(i, s) * custoBase(i) * 100);
export const perdasDaCasa = (casaId: CasaId, s: Semana) => insumosDa(casaId).reduce((t, i) => t + perdaValor(i, s), 0);
export const perdasTotal = (s: Semana) => CASAS.reduce((t, k) => t + perdasDaCasa(k.id, s), 0);

/** Venda da semana em reais, pelos produtos vendidos. */
export const vendasDaCasa = (casaId: CasaId, s: Semana) =>
  produtosDa(casaId).reduce((t, p) => t + vendidosDe(p, s) * p.preco, 0);
/** Ticket médio em reais: venda da semana dividida pelas comandas fechadas. */
export const ticketMedio = (casaId: CasaId, s: Semana) => vendasDaCasa(casaId, s) / COMANDAS[casaId];

/** O que está faltando nas 3 casas (ou numa), do maior valor para o menor. */
export const faltasOrdenadas = (s: Semana, casaId?: CasaId) =>
  INSUMOS.filter((i) => !casaId || i.casa === casaId).map((i) => ({ insumo: i, qtd: faltaQtd(i, s), valor: faltaValor(i, s) }))
    .filter((l) => l.valor > 0).sort((a, b) => b.valor - a.valor);
export const casaEmDestaque = (s: Semana): CasaId =>
  CASAS.reduce((a, b) => (percentualDaVenda(b.id, s) > percentualDaVenda(a.id, s) ? b : a)).id;
/** Falta da casa em % da venda da semana (centavos sobre reais já dá pontos percentuais). */
export const percentualDaVenda = (casaId: CasaId, s: Semana) => faltaDaCasa(casaId, s) / vendasDaCasa(casaId, s);
/** As 8 semanas: as 7 anteriores do histórico e a desta, que sai da conta. */
export const tendencia = (casaId: CasaId, s: Semana) => [...HISTORICO[casaId], Math.round(percentualDaVenda(casaId, s) * 100) / 100];
export const faltaOuFaltam = (qtd: number) => (qtd < 2 ? 'Falta' : 'Faltam');

/** Valor em reais, com centavos só quando houver. */
export const reais = (v: number) =>
  'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
/** Centavos para reais inteiros, para totais de bater o olho. */
export const reaisRedondos = (centavos: number) => reais(Math.round(centavos / 100));
export const numero = (v: number, casas = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
/** "1 garrafa", "2 garrafas": a unidade concorda com a quantidade. kg e L não mudam. */
export const unidadeDe = (i: { unidade: string }, qtd: number) => (qtd === 1 && /[a-z]s$/.test(i.unidade) ? i.unidade.slice(0, -1) : i.unidade);
export const diaMes = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

/** "1,5" ou "1.234,50" viram número. Texto inválido, vazio ou negativo vira null. */
export function lerNumero(texto: string): number | null {
  const t = texto.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return /^\d+([.,]\d*)?$/.test(t) ? Number(t.replace(',', '.')) : null;
}
export const resumoContas = (contas: Conta[], hoje: string) => {
  const abertas = contas.filter((c) => !c.paga);
  return { total: abertas.reduce((s, c) => s + c.valor, 0), atrasadas: abertas.filter((c) => c.vencimento < hoje).length, quantas: abertas.length };
};
/** Contas em aberto de uma casa (ou de todas), por vencimento. As pagas ficam na lista de pagas. */
export const contasDa = (contas: Conta[], filtro: CasaId | 'todas') =>
  contas.filter((c) => !c.paga && (filtro === 'todas' || c.casa === filtro))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
export const horas = (p: Pessoa) => 8 * p.turnos.filter((t) => t === 'dia' || t === 'noite').length;
