import { z } from 'zod';
import { lerNumero, numero, unidadeDe, type Contados } from './calculos';
import { saldo, type Entrada } from './compras';
import { CASAS, insumo as acharInsumo, insumosDa, type CasaId, type Insumo, type Transferencia } from './dados';

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Itens que as duas casas usam: só esses podem ir de uma para a outra. */
export const emComum = (origem: CasaId, destino: CasaId) =>
  origem === destino ? [] : insumosDa(origem).filter((i) => {
    // Mesmo item com unidade ou embalagem de contagem diferente deixaria o saldo de uma das pontas errado.
    const la = acharInsumo(destino, i.id);
    return la && la.unidade === i.unidade && la.contagem.fator === i.contagem.fator;
  });

/** "Refrigerante 2 L" vira "refrigerante 2 L": só a primeira letra muda. */
export const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Casas para onde a origem consegue mandar alguma coisa. */
export const destinosDe = (origem: CasaId) => CASAS.filter((c) => emComum(origem, c.id).length > 0).map((c) => c.id);

/** "12 garrafas" ou "1,5 kg": a quantidade na unidade base, para ler de relance. */
export const quantidade = (i: Insumo, qtd: number) => `${numero(qtd)} ${unidadeDe(i, qtd)}`;

const Envio = z.object({
  destino: z.enum(CASAS.map((c) => c.id) as [CasaId, ...CasaId[]], { message: 'Escolha para qual casa vai.' }),
  insumo: z.string().regex(/^[\w-]+$/, 'Escolha o que vai.'),
  qtd: z.string().trim().min(1, 'Informe quanto vai, como 6 ou 0,5.'),
});
export type Campo = 'destino' | 'insumo' | 'qtd';
type Erro = { erro: string; campo: Campo };

interface Contexto { contados: Contados; entradas: Entrada[]; transferencias: Transferencia[] }

/**
 * Valida o envio. A quantidade vem na embalagem da contagem (garrafa, quilo, barril)
 * e volta na unidade base. Não deixa mandar mais que o saldo estimado da origem.
 */
export function lerEnvio(origem: CasaId, dados: Record<string, string>, ctx: Contexto, hoje: string, id: string): Transferencia | Erro {
  const f = Envio.safeParse(dados);
  if (!f.success) {
    const i = f.error.issues[0];
    return { erro: i.message, campo: i.path[0] as Campo };
  }
  const { destino, insumo, qtd } = f.data;
  if (destino === origem) return { erro: 'Escolha uma casa diferente desta.', campo: 'destino' };
  const i = emComum(origem, destino).find((x) => x.id === insumo);
  if (!i) return { erro: 'Escolha o que vai. Só aparece o que as duas casas usam.', campo: 'insumo' };
  const n = lerNumero(qtd);
  if (!n) return { erro: 'Informe quanto vai, como 6 ou 0,5.', campo: 'qtd' };
  const base = r3(n * i.contagem.fator);
  const tem = saldo(i, ctx.contados, ctx.entradas, ctx.transferencias);
  if (base > tem) return { erro: `Tem ${quantidade(i, Math.max(0, tem))} de ${minuscula(i.nome)} no saldo estimado. Não dá para enviar mais que isso.`, campo: 'qtd' };
  return { id, origem, destino, insumo: i.id, qtd: base, enviadaEm: hoje };
}

/** Quanto chegou, na embalagem da contagem. Zero vale: pode não ter chegado nada. */
export function lerChegada(t: Transferencia, texto: string): number | Erro {
  const i = acharInsumo(t.destino, t.insumo)!;
  const n = lerNumero(texto);
  if (n === null) return { erro: 'Informe quanto chegou, como 6 ou 0,5. Se não chegou nada, digite 0.', campo: 'qtd' };
  return r3(n * i.contagem.fator);
}

/** Diferença entre o que chegou e o que foi enviado. Negativo: chegou menos. */
export const diferenca = (t: Transferencia) => (t.recebida === undefined ? 0 : r3(t.recebida - t.qtd));

export const aCaminho = (ts: Transferencia[]) => ts.filter((t) => t.recebida === undefined);
export const recebidas = (ts: Transferencia[]) => ts.filter((t) => t.recebida !== undefined);
