// Dados fictícios da demonstração. Será trocado pelos serviços do Supabase.
export type CasaId = 'centro' | 'beira' | 'estacao';
export const CASAS: { id: CasaId; nome: string; vendas: number }[] = [
  { id: 'centro', nome: 'Centro', vendas: 38400 },
  { id: 'beira', nome: 'Beira-Rio', vendas: 34000 },
  { id: 'estacao', nome: 'Estação', vendas: 29600 },
];
export const nomeCasa = (id: CasaId) => CASAS.find((c) => c.id === id)!.nome;

export const HOJE = '2026-12-19';
export const PERIODO = '7 a 13 de dezembro';

export interface Insumo {
  id: string; nome: string; unidade: 'kg' | 'L'; custo: number;
  porCasa: Record<CasaId, { deveria: number; contado: number }>;
  dica?: Partial<Record<CasaId, string>>;
}
const par = (a: number, b: number) => ({ deveria: a, contado: b });
export const INSUMOS: Insumo[] = [
  { id: 'picanha', nome: 'Picanha', unidade: 'kg', custo: 60,
    porCasa: { centro: par(8, 6), beira: par(14.5, 9), estacao: par(6.5, 6) },
    dica: { beira: 'Foram vendidas 56 porções de 400 g. Se cada uma sair com 498 g, a conta fecha.' } },
  { id: 'chopp', nome: 'Chopp pilsen', unidade: 'L', custo: 12, porCasa: { centro: par(35, 30), beira: par(59, 45), estacao: par(33, 30) } },
  { id: 'camarao', nome: 'Camarão', unidade: 'kg', custo: 70, porCasa: { centro: par(3.4, 3), beira: par(8, 6), estacao: par(3.6, 3) } },
  { id: 'queijo', nome: 'Queijo coalho', unidade: 'kg', custo: 40, porCasa: { centro: par(5, 4), beira: par(6.5, 5), estacao: par(3.5, 3) } },
  { id: 'cachaca', nome: 'Cachaça', unidade: 'L', custo: 30, porCasa: { centro: par(6.8, 6), beira: par(8.4, 7), estacao: par(5.6, 5) } },
];
export const OUTROS: Record<CasaId, number> = { centro: 58, beira: 110, estacao: 44 };

export const ITENS_CONTAGEM = [
  { id: 'chopp', nome: 'Chopp pilsen', embalagem: 'Barril de 30 L', fator: 30, unidade: 'L', passo: 0.5 },
  { id: 'cerveja', nome: 'Cerveja 600 ml', embalagem: 'Caixa com 24', fator: 24, unidade: 'garrafas', passo: 1 },
  { id: 'cachaca', nome: 'Cachaça', embalagem: 'Garrafa de 1 L', fator: 1, unidade: 'L', passo: 1 },
  { id: 'picanha', nome: 'Picanha', embalagem: 'Quilo', fator: 1, unidade: 'kg', passo: 0.5 },
  { id: 'camarao', nome: 'Camarão', embalagem: 'Quilo', fator: 1, unidade: 'kg', passo: 0.5 },
  { id: 'queijo', nome: 'Queijo coalho', embalagem: 'Quilo', fator: 1, unidade: 'kg', passo: 0.5 },
];

export interface Conta { id: string; nome: string; casa: CasaId; vencimento: string; valor: number; paga: boolean }
export const CONTAS: Conta[] = [
  { id: '1', nome: 'Gás', casa: 'beira', vencimento: '2026-12-18', valor: 540, paga: false },
  { id: '2', nome: 'Distribuidora de bebidas', casa: 'centro', vencimento: '2026-12-19', valor: 2860, paga: false },
  { id: '3', nome: 'Frigorífico', casa: 'beira', vencimento: '2026-12-21', valor: 4120, paga: false },
  { id: '4', nome: 'Energia', casa: 'estacao', vencimento: '2026-12-21', valor: 1340, paga: false },
  { id: '5', nome: 'Aluguel', casa: 'centro', vencimento: '2026-12-22', valor: 5200, paga: false },
  { id: '6', nome: 'Hortifrúti', casa: 'beira', vencimento: '2026-12-23', valor: 680, paga: false },
];

export type Turno = 'dia' | 'noite' | 'folga' | 'fechado' | 'definir';
export interface Pessoa { nome: string; funcao: string; turnos: Turno[] }
export const DIAS = ['Seg 21', 'Ter 22', 'Qua 23', 'Qui 24', 'Sex 25', 'Sáb 26', 'Dom 27'];
const T: Record<string, Turno> = { d: 'dia', n: 'noite', f: 'folga', x: 'fechado', '?': 'definir' };
const pessoa = (nome: string, funcao: string, s: string): Pessoa => ({ nome, funcao, turnos: [...s].map((c) => T[c]) });
export const ESCALAS: Record<CasaId, Pessoa[]> = {
  beira: [pessoa('Ana', 'Cozinha', 'fdddxdd'), pessoa('Bruno', 'Cozinha', 'nfnnxnn'), pessoa('Carla', 'Salão', 'ddfdxdd'),
    pessoa('Diego', 'Salão', 'nnnfxnn'), pessoa('Elisa', 'Bar', 'nnnnxnf'), pessoa('Fábio', 'Bar', 'dfddxn?')],
  centro: [pessoa('Gabi', 'Cozinha', 'dddfxdd'), pessoa('Heitor', 'Cozinha', 'nnfnxnn'), pessoa('Iara', 'Salão', 'fnnnxnn'), pessoa('João', 'Bar', 'nfnnxnn')],
  estacao: [pessoa('Karen', 'Cozinha', 'dfddxdd'), pessoa('Léo', 'Cozinha', 'nnnfxnn'), pessoa('Marta', 'Salão', 'nnfnxnn'), pessoa('Nando', 'Bar', 'fnnnxnn')],
};
