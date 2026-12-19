import { CASAS, INSUMOS, OUTROS, type CasaId, type Conta, type Insumo, type Pessoa } from './dados';

export const faltaQtd = (i: Insumo, c: CasaId) => Math.round((i.porCasa[c].deveria - i.porCasa[c].contado) * 1000) / 1000;
export const faltaValor = (i: Insumo, c: CasaId) => Math.round(faltaQtd(i, c) * i.custo * 100) / 100;
export const faltaDaCasa = (c: CasaId) => INSUMOS.reduce((s, i) => s + faltaValor(i, c), OUTROS[c]);
export const faltaTotal = () => CASAS.reduce((s, c) => s + faltaDaCasa(c.id), 0);

export const reais = (v: number) =>
  'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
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
export const horas = (p: Pessoa) => 8 * p.turnos.filter((t) => t === 'dia' || t === 'noite').length;
