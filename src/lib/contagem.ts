import { lerNumero, type Contados } from './calculos';
import { estaTrancado } from './cadeado';
import { insumosDa, type CasaId } from './dados';

export type Recontagem = { casa: CasaId; insumo: string };

/** Com recontagem pedida, o gerente conta só o que o dono pediu. Sem pedido, conta tudo. */
export function itensParaContar(casa: CasaId, recontagens: Recontagem[]) {
  const pedidos = recontagens.filter((r) => r.casa === casa).map((r) => r.insumo);
  const todos = insumosDa(casa);
  return pedidos.length ? todos.filter((i) => pedidos.includes(i.id)) : todos;
}

/** Grava o contado na unidade base. A quantidade vem digitada na embalagem da contagem. Item trancado fica como está. */
export function fecharContagem(contados: Contados, casa: CasaId, quantidades: Record<string, string>, trancados: string[] = []): Contados {
  const daCasa = { ...contados[casa] };
  for (const i of insumosDa(casa)) {
    if (!(i.id in quantidades) || estaTrancado(trancados, casa, i.id)) continue;
    const n = lerNumero(quantidades[i.id]);
    if (n === null) throw new Error(`Quantidade inválida para ${i.nome}.`);
    daCasa[i.id] = Math.round(n * i.contagem.fator * 1000) / 1000;
  }
  return { ...contados, [casa]: daCasa };
}
