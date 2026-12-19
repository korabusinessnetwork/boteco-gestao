import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { CONTAS, ESCALAS, type CasaId, type Conta } from './dados';

type Quantidades = Record<string, string>;
const inicio = () => ({
  contas: CONTAS as Conta[],
  escalas: ESCALAS,
  recontagens: [] as { casa: CasaId; insumo: string }[],
  contagem: {} as Partial<Record<CasaId, Quantidades>>,
  fechadas: [] as CasaId[],
});
export type Estado = ReturnType<typeof inicio>;
const Ctx = createContext<[Estado, Dispatch<SetStateAction<Estado>>] | null>(null);

/** Tudo fica na memória do navegador: recarregar a página volta ao início. */
export function ProvedorEstado({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useState(inicio)}>{children}</Ctx.Provider>;
}
export const useEstado = () => useContext(Ctx)!;
