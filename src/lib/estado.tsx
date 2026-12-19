import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { contadosIniciais } from './calculos';
import type { Entrada } from './compras';
import { casaFixa, PERFIS, type Perfil } from './permissoes';
import { CONTAS, ESCALAS, type CasaId, type Conta } from './dados';

type Quantidades = Record<string, string>;
const inicio = () => ({
  /** Quem está usando, só para a demo. */
  perfil: PERFIS[0] as Perfil,
  casa: 'boteco' as CasaId,
  contados: contadosIniciais(),
  contas: CONTAS as Conta[],
  escalas: ESCALAS,
  recontagens: [] as { casa: CasaId; insumo: string }[],
  contagem: {} as Partial<Record<CasaId, Quantidades>>,
  fechadas: [] as CasaId[],
  /** Casas cuja contagem foi refeita hoje e mudou o painel. */
  atualizadas: [] as CasaId[],
  /** Itens marcados como comprados, esperando chegar: "casa/insumo". */
  comprados: [] as string[],
  entradas: [] as Entrada[],
});
export type Estado = ReturnType<typeof inicio>;
const Ctx = createContext<[Estado, Dispatch<SetStateAction<Estado>>] | null>(null);

/** Tudo fica na memória do navegador: recarregar a página volta ao início. */
export function ProvedorEstado({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useState(inicio)}>{children}</Ctx.Provider>;
}
export const useEstado = () => useContext(Ctx)!;
/** Casa escolhida, a mesma em todas as telas. */
export function useCasa(): [CasaId, (c: CasaId) => void] {
  const [estado, setEstado] = useEstado();
  return [casaFixa(estado.perfil) ?? estado.casa, (c) => setEstado((s) => ({ ...s, casa: c }))];
}
