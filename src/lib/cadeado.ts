// Cadeado do estoque: item trancado não muda de quantidade até alguém com a permissão destrancar (pedido do Matheus, 27/12/2026).
import { insumo as acharInsumo, type CasaId } from './dados';

export const chaveDoItem = (casa: CasaId, insumo: string) => `${casa}/${insumo}`;
export const estaTrancado = (trancados: string[], casa: CasaId, insumo: string) => trancados.includes(chaveDoItem(casa, insumo));
/** Tranca ou destranca, sem repetir a chave. */
export const alternarTrava = (trancados: string[], casa: CasaId, insumo: string) => {
  const k = chaveDoItem(casa, insumo);
  return trancados.includes(k) ? trancados.filter((x) => x !== k) : [...trancados, k];
};
/** Primeiro insumo trancado entre as linhas, para a mensagem de erro. Null quando nada está trancado. */
export function primeiroTrancado(trancados: string[], linhas: { casa: CasaId; insumo: string }[]) {
  const l = linhas.find((x) => estaTrancado(trancados, x.casa, x.insumo));
  return l ? acharInsumo(l.casa, l.insumo)?.nome ?? l.insumo : null;
}
/** Mensagem única para quem tenta mexer num item trancado. */
export const avisoDeTrancado = (nome: string) => `${nome} está trancado. Peça a quem pode destrancar antes de mudar a quantidade.`;
