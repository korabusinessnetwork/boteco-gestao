import { contadoDe, lerNumero, type Contados } from './calculos';
import { insumosDa, type CasaId, type Conta, type Insumo, type Transferencia } from './dados';

/** Mercadoria que chegou, já na unidade base. */
export interface Entrada { casa: CasaId; insumo: string; embalagens: number; qtd: number; valor: number; comConta: boolean }

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Quanto as transferências mexem no saldo: o envio sai da origem na hora, o destino soma só o que confirmou. */
export const movidoPorTransferencia = (i: Insumo, transferencias: Transferencia[]) =>
  r3(transferencias.filter((t) => t.insumo === i.id).reduce((s, t) =>
    s - (t.origem === i.casa ? t.qtd : 0) + (t.destino === i.casa ? t.recebida ?? 0 : 0), 0));

/** Saldo estimado = última contagem + entradas + transferências lançadas depois dela. Só a contagem confirma. */
export const saldo = (i: Insumo, c: Contados, entradas: Entrada[], transferencias: Transferencia[] = []) =>
  r3(contadoDe(i, c) + entradas.filter((e) => e.casa === i.casa && e.insumo === i.id).reduce((s, e) => s + e.qtd, 0)
    + movidoPorTransferencia(i, transferencias));

/** Repõe até o dobro do mínimo, em embalagens inteiras. */
export function sugestao(i: Insumo, saldoAtual: number) {
  const embalagens = Math.max(1, Math.ceil(r3((2 * i.minimo - saldoAtual) / i.compra.fator)));
  return { embalagens, valor: embalagens * i.compra.preco };
}

export const abaixoDoMinimo = (casa: CasaId, c: Contados, entradas: Entrada[], transferencias: Transferencia[] = []) =>
  insumosDa(casa).map((i) => ({ insumo: i, saldo: saldo(i, c, entradas, transferencias) })).filter((l) => l.saldo < l.insumo.minimo);

export const novaEntrada = (i: Insumo, embalagens: number, valor: number, comConta = true): Entrada =>
  ({ casa: i.casa, insumo: i.id, embalagens, qtd: r3(embalagens * i.compra.fator), valor, comConta });

/** Valida o que o gerente digitou. Devolve a mensagem de erro em texto quando não dá para lançar. */
export function lerEntrada(qtd: string, valor: string): { embalagens: number; valor: number } | string {
  const e = lerNumero(qtd);
  if (!e) return 'Informe quantas embalagens chegaram, como 2.';
  const v = lerNumero(valor);
  if (!v) return 'Informe o valor da nota, como 350,00.';
  return { embalagens: e, valor: v };
}

export const somarDias = (iso: string, dias: number) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Receber a mercadoria sugere a conta a pagar do fornecedor, vencendo em 7 dias. */
export const contaDaEntrada = (e: Entrada, hoje: string, id: string): Conta => {
  const i = insumosDa(e.casa).find((x) => x.id === e.insumo)!;
  return { id, nome: i.fornecedor, casa: e.casa, vencimento: somarDias(hoje, 7), valor: e.valor, paga: false };
};
