// "Ver como" da demonstração, sem login real. Segue a tabela de permissões de docs/03.
import { CASAS, daCasa, type CasaId } from './dados';

export type Tela = 'hoje' | 'painel' | 'contar' | 'compras' | 'contas' | 'escalas';
export type Acao = 'lancarCompra' | 'pedirRecontagem' | 'lancarPerda' | 'importarVendas';
export type Perfil = { id: string; nome: string } & ({ papel: 'dono' | 'financeiro' } | { papel: 'gerente'; casa: CasaId });

export const PERFIS: Perfil[] = [
  { id: 'dono', nome: 'Dono', papel: 'dono' },
  ...CASAS.map((c): Perfil => ({ id: `gerente-${c.id}`, nome: `Gerente ${daCasa(c.id)}`, papel: 'gerente', casa: c.id })),
  { id: 'financeiro', nome: 'Financeiro', papel: 'financeiro' },
];

const TELAS: Record<Perfil['papel'], Tela[]> = {
  dono: ['hoje', 'painel', 'contar', 'compras', 'contas', 'escalas'],
  gerente: ['hoje', 'contar', 'compras', 'contas', 'escalas'],
  financeiro: ['hoje', 'painel', 'compras', 'contas'],
};
const ACOES: Record<Perfil['papel'], Acao[]> = {
  dono: ['lancarCompra', 'pedirRecontagem', 'lancarPerda', 'importarVendas'],
  gerente: ['lancarCompra', 'lancarPerda', 'importarVendas'],
  financeiro: [],
};

export const telasDo = (p: Perfil) => TELAS[p.papel];
export const pode = (p: Perfil, a: Acao) => ACOES[p.papel].includes(a);
/** Gerente só enxerga a casa dele. Dono e financeiro escolhem. */
export const casaFixa = (p: Perfil): CasaId | null => (p.papel === 'gerente' ? p.casa : null);
