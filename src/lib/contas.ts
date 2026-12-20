import { z } from 'zod';
import { lerNumero } from './calculos';
import { CASAS, type CasaId, type Conta, type ContaFixa } from './dados';

const ids = CASAS.map((c) => c.id) as [CasaId, ...CasaId[]];
const Formulario = z.object({
  nome: z.string().trim().min(2, 'Escreva o fornecedor ou o nome da conta.').max(60, 'O nome passa de 60 caracteres.'),
  casa: z.enum(ids, { message: 'Escolha a casa.' }),
  vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o dia do vencimento.'),
  valor: z.string(),
  fixa: z.string().optional(),
});
export interface ContaLida { nome: string; casa: CasaId; vencimento: string; valor: number; fixa: boolean }

/** Valida o formulário de conta (lançar ou editar). Erro volta como texto, com o campo para levar o foco. */
export function lerConta(dados: Record<string, unknown>): ContaLida | { erro: string; campo: string } {
  const f = Formulario.safeParse({ nome: '', vencimento: '', valor: '', ...dados });
  if (!f.success) { const i = f.error.issues[0]; return { erro: i.message, campo: String(i.path[0]) }; }
  const valor = lerNumero(f.data.valor);
  if (!valor) return { erro: 'Informe um valor maior que zero, como 350,00.', campo: 'valor' };
  return { nome: f.data.nome, casa: f.data.casa, vencimento: f.data.vencimento, valor, fixa: f.data.fixa === 'sim' };
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const diasNoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
/** Primeiro dia do mês seguinte, só com texto, para não cair em outro dia por causa do fuso. */
const proximoMes = (iniMes: string) => {
  const [a, m] = iniMes.split('-').map(Number);
  return m === 12 ? `${a + 1}-01-01` : `${a}-${doisDigitos(m + 1)}-01`;
};
/** Vencimento da fixa no mês: dia 29, 30 ou 31 em mês mais curto vence no último dia. */
export function vencimentoNoMes(dia: number, iniMes: string) {
  const [a, m] = iniMes.split('-').map(Number);
  return `${a}-${doisDigitos(m)}-${doisDigitos(Math.min(dia, diasNoMes(a, m)))}`;
}

/** Cadastra a fixa e já lança a primeira conta: a deste mês se o dia não passou, senão a do mês seguinte. */
export function novaFixa(c: ContaLida, hoje: string, id: () => string): { fixa: ContaFixa; conta: Conta } {
  const dia = Number(c.vencimento.slice(8, 10));
  let mes = `${hoje.slice(0, 7)}-01`;
  if (vencimentoNoMes(dia, mes) < hoje) mes = proximoMes(mes);
  const fixa: ContaFixa = { id: id(), casa: c.casa, nome: c.nome, valor: c.valor, dia, lancadaAte: mes };
  return { fixa, conta: { id: id(), casa: c.casa, nome: c.nome, valor: c.valor, vencimento: vencimentoNoMes(dia, mes), paga: false, fixa: fixa.id } };
}

/** Lança, uma vez só, a conta do mês de cada fixa que ainda não foi lançada. Conta apagada não volta. */
export function lancarFixas(fixas: ContaFixa[], hoje: string, id: () => string): { fixas: ContaFixa[]; novas: Conta[] } {
  const mes = `${hoje.slice(0, 7)}-01`;
  const novas: Conta[] = [];
  const atualizadas = fixas.map((f) => {
    if (f.lancadaAte >= mes) return f;
    novas.push({ id: id(), casa: f.casa, nome: f.nome, valor: f.valor, vencimento: vencimentoNoMes(f.dia, mes), paga: false, fixa: f.id });
    return { ...f, lancadaAte: mes };
  });
  return { fixas: atualizadas, novas };
}

/** "Todo dia 31, ou no último dia do mês" para quem cadastrou dia que nem todo mês tem. */
export const quandoVence = (dia: number) => (dia > 28 ? `Todo dia ${dia}, ou no último dia do mês` : `Todo dia ${dia}`);

/** Contas pagas da casa (ou de todas), da mais recente para a mais antiga. */
export const pagasDa = (contas: Conta[], filtro: CasaId | 'todas') =>
  contas.filter((c) => c.paga && (filtro === 'todas' || c.casa === filtro))
    .sort((a, b) => (b.pagaEm ?? '').localeCompare(a.pagaEm ?? ''));
/** Meses com pagamento, do mais recente, sempre com o mês de hoje. Formato "2026-12". */
export const mesesPagos = (contas: Conta[], hoje: string) =>
  [...new Set([hoje.slice(0, 7), ...contas.filter((c) => c.pagaEm).map((c) => c.pagaEm!.slice(0, 7))])].sort().reverse();
/** Primeiro e último dia do mês "2026-12". */
export const limitesDoMes = (mes: string): [string, string] => [`${mes}-01`, vencimentoNoMes(31, `${mes}-01`)];
export const pagasEntre = (lista: Conta[], de: string, ate: string) => lista.filter((c) => c.pagaEm && c.pagaEm >= de && c.pagaEm <= ate);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeDoMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
