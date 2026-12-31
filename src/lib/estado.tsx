import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { contadosIniciais, type Semana, type VendasImportadas } from './calculos';
import type { Entrada } from './compras';
import { CARGOS, FUNCIONARIOS, type Funcionario } from './configuracoes';
import { casaFixa, DONO, type Cargo, type Perfil } from './permissoes';
import { TAREFAS, type Tarefa } from './tarefas';
import type { Banco } from './banco/base';
import { FICHAS, type Ficha } from './fichas';
import { CONTAS, ESCALAS, FIXAS, PERDAS, TRANSFERENCIAS, type CasaId, type Conta, type ContaFixa, type Perda, type Transferencia } from './dados';

type Quantidades = Record<string, string>;
export const estadoInicial = () => ({
  /** Quem está usando, só para a demo. */
  perfil: DONO as Perfil,
  /** Com login: o grupo e as casas no banco. Na demonstração, null e nada é gravado. */
  banco: null as Banco | null,
  /** Pessoas das 3 casas, com cargo e login, editadas em Configurações. */
  funcionarios: FUNCIONARIOS as Funcionario[],
  /** Cargos e as permissões de cada um. O dono liga e desliga em Configurações. */
  cargos: CARGOS as Cargo[],
  /** Itens trancados no estoque, "casa/insumo": ninguém muda a quantidade deles. */
  trancados: ['boteco/chope'] as string[],
  casa: 'boteco' as CasaId,
  contados: contadosIniciais(),
  contas: CONTAS as Conta[],
  /** Contas fixas mensais: cada uma lança a conta do mês uma vez só. */
  fixas: FIXAS as ContaFixa[],
  escalas: ESCALAS,
  recontagens: [] as { casa: CasaId; insumo: string }[],
  contagem: {} as Partial<Record<CasaId, Quantidades>>,
  fechadas: [] as CasaId[],
  /** Casas cuja contagem foi refeita hoje e mudou o painel. */
  atualizadas: [] as CasaId[],
  /** Itens com pedido feito, esperando chegar: "casa/insumo". */
  comprados: [] as string[],
  entradas: [] as Entrada[],
  /** Perdas lançadas com motivo. Começa com as da semana na base fictícia. */
  perdas: PERDAS as Perda[],
  /** Vendas vindas de arquivo do PDV, por casa e código do produto. */
  vendas: {} as VendasImportadas,
  /** Transferências entre casas: a caminho e já recebidas. */
  transferencias: TRANSFERENCIAS as Transferencia[],
  /** Tarefas delegadas para a equipe de cada casa. */
  tarefas: TAREFAS as Tarefa[],
  /** Fichas técnicas: na demo, as dos produtos do PDV; com login, as do banco. */
  fichas: FICHAS as Ficha[],
  /** Fichas técnicas criadas na demo, além das que vêm com os produtos do PDV. */
  fichasNovas: [] as Ficha[],
  /** CMV alvo que o dono definiu por casa. Casa sem valor usa o padrão de 30%. */
  cmvAlvo: {} as Partial<Record<CasaId, number>>,
});
export type Estado = ReturnType<typeof estadoInicial>;
const Ctx = createContext<[Estado, Dispatch<SetStateAction<Estado>>] | null>(null);

/** Tudo fica na memória do navegador: recarregar a página volta ao início. */
export function ProvedorEstado({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useState(estadoInicial)}>{children}</Ctx.Provider>;
}
export const useEstado = () => useContext(Ctx)!;
/** O que entra na conta da falta: contagem, perdas e vendas. */
export function useSemana(): Semana {
  const [{ contados, perdas, vendas }] = useEstado();
  return { contados, perdas, vendas };
}
/** Casa escolhida, a mesma em todas as telas. */
export function useCasa(): [CasaId, (c: CasaId) => void] {
  const [estado, setEstado] = useEstado();
  return [casaFixa(estado.perfil) ?? estado.casa, (c) => setEstado((s) => ({ ...s, casa: c }))];
}
