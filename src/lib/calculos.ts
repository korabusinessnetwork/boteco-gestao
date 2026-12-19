import { CASAS, INSUMOS, PRODUTOS, insumosDa, type CasaId, type Conta, type Insumo, type Pessoa } from './dados';

/** Quanto foi contado de cada insumo, por casa, na unidade base. Começa com a contagem de 19/12. */
export type Contados = Record<CasaId, Record<string, number>>;
export const contadosIniciais = (): Contados => {
  const c = { pizzaria: {}, boteco: {}, cafe: {} } as Contados;
  for (const i of INSUMOS) c[i.casa][i.id] = i.contado;
  return c;
};

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Vendido pela ficha: soma de (quantidade vendida x ficha técnica). */
export const consumoTeorico = (i: Insumo) =>
  r3(PRODUTOS.filter((p) => p.casa === i.casa).reduce((s, p) => s + p.vendidos * (p.ficha[i.id] ?? 0), 0));

/** Deveria ter = contagem inicial + compras - vendido pela ficha - perdas registradas. */
export const deveriaTer = (i: Insumo) => r3(i.inicial + i.comprado - consumoTeorico(i) - i.perdas);

/** Custo de uma unidade base, pelo preço das compras do período. */
export const custoBase = (i: Insumo) => i.compra.preco / i.compra.fator;

export const contadoDe = (i: Insumo, c: Contados) => c[i.casa][i.id] ?? i.contado;

/** Quanto está faltando. Sobra não vira número negativo: indica ficha ou compra errada, não lucro. */
export const faltaQtd = (i: Insumo, c: Contados) => Math.max(0, r3(deveriaTer(i) - contadoDe(i, c)));
/** Valor da falta em centavos. */
export const faltaValor = (i: Insumo, c: Contados) => Math.round(faltaQtd(i, c) * custoBase(i) * 100);
export const faltaDaCasa = (casaId: CasaId, c: Contados) => insumosDa(casaId).reduce((s, i) => s + faltaValor(i, c), 0);
export const faltaTotal = (c: Contados) => CASAS.reduce((s, k) => s + faltaDaCasa(k.id, c), 0);

/** Venda da semana em reais, pelos produtos vendidos. */
export const vendasDaCasa = (casaId: CasaId) =>
  PRODUTOS.filter((p) => p.casa === casaId).reduce((s, p) => s + p.vendidos * p.preco, 0);

/** O que está faltando nas 3 casas, do maior valor para o menor. */
export const faltasOrdenadas = (c: Contados) =>
  INSUMOS.map((i) => ({ insumo: i, qtd: faltaQtd(i, c), valor: faltaValor(i, c) }))
    .filter((l) => l.valor > 0).sort((a, b) => b.valor - a.valor);
export const casaEmDestaque = (c: Contados): CasaId =>
  CASAS.reduce((a, b) => (faltaDaCasa(b.id, c) > faltaDaCasa(a.id, c) ? b : a)).id;
/** Falta da casa em % da venda da semana. */
export const percentualDaVenda = (casaId: CasaId, c: Contados) => faltaDaCasa(casaId, c) / vendasDaCasa(casaId);
export const faltaOuFaltam = (qtd: number) => (qtd < 2 ? 'Falta' : 'Faltam');

/** Valor em reais, com centavos só quando houver. */
export const reais = (v: number) =>
  'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
/** Centavos para reais inteiros, para totais de bater o olho. */
export const reaisRedondos = (centavos: number) => reais(Math.round(centavos / 100));
export const numero = (v: number, casas = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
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
/** Contas de uma casa (ou de todas), abertas primeiro e por vencimento. */
export const contasDa = (contas: Conta[], filtro: CasaId | 'todas') =>
  contas.filter((c) => filtro === 'todas' || c.casa === filtro)
    .sort((a, b) => Number(a.paga) - Number(b.paga) || a.vencimento.localeCompare(b.vencimento));
export const horas = (p: Pessoa) => 8 * p.turnos.filter((t) => t === 'dia' || t === 'noite').length;
