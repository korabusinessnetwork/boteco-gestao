// Dados fictícios da demonstração, num arquivo só. Será trocado pelos serviços do Supabase.
// Semana de 13 a 19 de dezembro: contagem inicial em 12/12 e final em 19/12.
// A falta de cada insumo não está escrita aqui: sai da conta em calculos.ts.

export type CasaId = 'pizzaria' | 'boteco' | 'cafe';
export type Turno = 'dia' | 'noite' | 'folga' | 'fechado' | 'definir';

export interface Casa {
  id: CasaId; nome: string; curto: string; artigo: 'a' | 'o';
  horarios: { dia: string; noite: string };
}
export const CASAS: Casa[] = [
  { id: 'pizzaria', nome: 'Pizzaria', curto: 'Pizzaria', artigo: 'a', horarios: { dia: '11h às 19h', noite: '18h às 0h' } },
  { id: 'boteco', nome: 'Boteco', curto: 'Boteco', artigo: 'o', horarios: { dia: '10h às 18h', noite: '17h à 1h' } },
  { id: 'cafe', nome: 'Adora Rest Café', curto: 'Adora', artigo: 'o', horarios: { dia: '7h às 15h', noite: '12h às 20h' } },
];
export const casa = (id: CasaId) => CASAS.find((c) => c.id === id)!;
/** "na Pizzaria", "no Boteco" */
export const naCasa = (id: CasaId) => `n${casa(id).artigo} ${casa(id).nome}`;
/** "da Pizzaria", "do Boteco" */
export const daCasa = (id: CasaId) => `d${casa(id).artigo} ${casa(id).nome}`;

export const HOJE = '2026-12-19';
export const PERIODO = '13 a 19 de dezembro';
export const DATA_INICIAL = '12/12';
export const DATA_FINAL = '19/12';

export interface Insumo {
  casa: CasaId; id: string; nome: string;
  /** Unidade base em que tudo é guardado e exibido: kg, L, garrafas... */
  unidade: string;
  compra: { embalagem: string; fator: number; preco: number };
  contagem: { nome: string; fator: number; passo: number };
  minimo: number; fornecedor: string;
  inicial: number; comprado: number; perdas: number; contado: number;
  dica?: string;
}
type Base = Omit<Insumo, 'casa'>;
const de = (casaId: CasaId, lista: Base[]): Insumo[] => lista.map((i) => ({ ...i, casa: casaId }));
const quilo = { nome: 'Quilo', fator: 1, passo: 0.5 };

export const INSUMOS: Insumo[] = [
  ...de('pizzaria', [
    { id: 'mussarela', nome: 'Mussarela', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 38 }, contagem: quilo,
      minimo: 15, fornecedor: 'Laticínios Serrano', inicial: 20, comprado: 92, perdas: 0, contado: 10.4,
      dica: 'Foram vendidas 86 pizzas de mussarela, com 350 g de queijo na ficha. Se cada uma sair com uns 420 g, a conta fecha.' },
    { id: 'farinha', nome: 'Farinha de trigo 00', unidade: 'kg', compra: { embalagem: 'Saco de 25 kg', fator: 25, preco: 140 },
      contagem: quilo, minimo: 50, fornecedor: 'Moinho Pampa', inicial: 30, comprado: 75, perdas: 0, contado: 33.52 },
    { id: 'calabresa', nome: 'Calabresa', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 30 }, contagem: quilo,
      minimo: 8, fornecedor: 'Frigorífico Coxilha', inicial: 10, comprado: 35, perdas: 0, contado: 8.8 },
    { id: 'presunto', nome: 'Presunto', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 32 }, contagem: quilo,
      minimo: 5, fornecedor: 'Frigorífico Coxilha', inicial: 6, comprado: 18, perdas: 0, contado: 6 },
    { id: 'molho', nome: 'Molho de tomate', unidade: 'kg', compra: { embalagem: 'Lata de 4 kg', fator: 4, preco: 35 },
      contagem: { nome: 'Lata de 4 kg', fator: 4, passo: 0.5 }, minimo: 16, fornecedor: 'Atacado Central', inicial: 16, comprado: 52, perdas: 0, contado: 19.68 },
    { id: 'refri', nome: 'Refrigerante 2 L', unidade: 'garrafas', compra: { embalagem: 'Fardo com 6', fator: 6, preco: 50 },
      contagem: { nome: 'Garrafa', fator: 1, passo: 1 }, minimo: 48, fornecedor: 'Atacado Central', inicial: 60, comprado: 240, perdas: 2, contado: 68 },
    { id: 'caixa', nome: 'Caixa de pizza', unidade: 'caixas', compra: { embalagem: 'Pacote com 50', fator: 50, preco: 90 },
      contagem: { nome: 'Caixa', fator: 1, passo: 10 }, minimo: 100, fornecedor: 'Embalagens Ponto Certo', inicial: 150, comprado: 400, perdas: 0, contado: 134 },
  ]),
  ...de('boteco', [
    { id: 'chope', nome: 'Chope pilsen', unidade: 'L', compra: { embalagem: 'Barril de 30 L', fator: 30, preco: 420 },
      contagem: { nome: 'Barril de 30 L', fator: 30, passo: 0.5 }, minimo: 90, fornecedor: 'Chope Sul', inicial: 60, comprado: 360, perdas: 0, contado: 12,
      dica: 'Foram vendidos 1.300 copos de 300 ml. Faltar perto de 5% costuma ser espuma demais na tirada ou chope descartado na troca de barril.' },
    { id: 'cerveja', nome: 'Cerveja 600 ml', unidade: 'garrafas', compra: { embalagem: 'Caixa com 24', fator: 24, preco: 190 },
      contagem: { nome: 'Garrafa', fator: 1, passo: 1 }, minimo: 48, fornecedor: 'Distribuidora Bom Gole', inicial: 48, comprado: 96, perdas: 2, contado: 62 },
    { id: 'cachaca', nome: 'Cachaça', unidade: 'L', compra: { embalagem: 'Garrafa de 1 L', fator: 1, preco: 35 },
      contagem: { nome: 'Garrafa de 1 L', fator: 1, passo: 0.5 }, minimo: 6, fornecedor: 'Distribuidora Bom Gole', inicial: 10, comprado: 18, perdas: 0, contado: 8 },
    { id: 'picanha', nome: 'Picanha', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 75 }, contagem: quilo,
      minimo: 10, fornecedor: 'Açougue Brasa Viva', inicial: 12, comprado: 30, perdas: 0, contado: 8.2,
      dica: 'Foram vendidas 72 porções de 400 g. Se cada uma sair com uns 470 g, a conta fecha.' },
    { id: 'batata', nome: 'Batata para fritas', unidade: 'kg', compra: { embalagem: 'Saco de 10 kg', fator: 10, preco: 70 },
      contagem: quilo, minimo: 30, fornecedor: 'Hortifrúti Colheita', inicial: 40, comprado: 120, perdas: 0, contado: 24 },
    { id: 'coalho', nome: 'Queijo coalho', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 50 }, contagem: quilo,
      minimo: 5, fornecedor: 'Laticínios Serrano', inicial: 6, comprado: 22, perdas: 0, contado: 6 },
    { id: 'limao', nome: 'Limão', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 6 }, contagem: quilo,
      minimo: 8, fornecedor: 'Hortifrúti Colheita', inicial: 10, comprado: 40, perdas: 0, contado: 16.5 },
  ]),
  ...de('cafe', [
    { id: 'cafe', nome: 'Café especial em grão', unidade: 'kg', compra: { embalagem: 'Pacote de 1 kg', fator: 1, preco: 120 },
      contagem: { nome: 'Quilo', fator: 1, passo: 0.25 }, minimo: 4, fornecedor: 'Torrefação Grão Fino', inicial: 5, comprado: 10, perdas: 0, contado: 3,
      dica: 'Foram tiradas 600 doses de 18 g. Se cada uma sair com 20 g, a conta fecha. Vale pesar também o café descartado ao regular o moedor.' },
    { id: 'leite', nome: 'Leite integral', unidade: 'L', compra: { embalagem: 'Caixa com 12 L', fator: 12, preco: 66 },
      contagem: { nome: 'Litro', fator: 1, passo: 1 }, minimo: 24, fornecedor: 'Laticínios Serrano', inicial: 20, comprado: 72, perdas: 0, contado: 9.5 },
    { id: 'vegetal', nome: 'Leite vegetal', unidade: 'L', compra: { embalagem: 'Caixa com 6 L', fator: 6, preco: 96 },
      contagem: { nome: 'Litro', fator: 1, passo: 1 }, minimo: 4, fornecedor: 'Laticínios Serrano', inicial: 4, comprado: 12, perdas: 0, contado: 9 },
    { id: 'chocolate', nome: 'Chocolate 70%', unidade: 'kg', compra: { embalagem: 'Barra de 1 kg', fator: 1, preco: 90 },
      contagem: { nome: 'Quilo', fator: 1, passo: 0.25 }, minimo: 2, fornecedor: 'Atacado Central', inicial: 2, comprado: 6, perdas: 0, contado: 2.65 },
    { id: 'croissant', nome: 'Croissant congelado', unidade: 'unidades', compra: { embalagem: 'Caixa com 40', fator: 40, preco: 180 },
      contagem: { nome: 'Unidade', fator: 1, passo: 5 }, minimo: 60, fornecedor: 'Padaria Fornalha', inicial: 80, comprado: 360, perdas: 0, contado: 98 },
    { id: 'paodequeijo', nome: 'Pão de queijo congelado', unidade: 'kg', compra: { embalagem: 'Pacote de 2 kg', fator: 2, preco: 60 },
      contagem: quilo, minimo: 10, fornecedor: 'Padaria Fornalha', inicial: 10, comprado: 40, perdas: 1, contado: 11.5 },
  ]),
];
export const insumo = (casaId: CasaId, id: string) => INSUMOS.find((i) => i.casa === casaId && i.id === id);
export const insumosDa = (casaId: CasaId) => INSUMOS.filter((i) => i.casa === casaId);

/** Produto vendido no PDV, com a ficha técnica (quanto de cada insumo, na unidade base) e as vendas da semana. */
export interface Produto { casa: CasaId; nome: string; preco: number; vendidos: number; ficha: Record<string, number> }
const massa = { farinha: 0.18, molho: 0.12, caixa: 1 };
export const PRODUTOS: Produto[] = [
  { casa: 'pizzaria', nome: 'Pizza grande de mussarela', preco: 69, vendidos: 86, ficha: { mussarela: 0.35, ...massa } },
  { casa: 'pizzaria', nome: 'Pizza grande de calabresa', preco: 72, vendidos: 190, ficha: { mussarela: 0.2, calabresa: 0.18, ...massa } },
  { casa: 'pizzaria', nome: 'Pizza grande portuguesa', preco: 78, vendidos: 110, ficha: { mussarela: 0.25, presunto: 0.15, ...massa } },
  { casa: 'pizzaria', nome: 'Refrigerante 2 L', preco: 16, vendidos: 230, ficha: { refri: 1 } },
  { casa: 'boteco', nome: 'Chope 300 ml', preco: 12, vendidos: 1300, ficha: { chope: 0.3 } },
  { casa: 'boteco', nome: 'Porção de picanha 400 g', preco: 129, vendidos: 72, ficha: { picanha: 0.4 } },
  { casa: 'boteco', nome: 'Fritas', preco: 35, vendidos: 260, ficha: { batata: 0.5 } },
  { casa: 'boteco', nome: 'Caipirinha', preco: 22, vendidos: 300, ficha: { cachaca: 0.06, limao: 0.1 } },
  { casa: 'boteco', nome: 'Espeto de queijo coalho', preco: 14, vendidos: 250, ficha: { coalho: 0.08 } },
  { casa: 'boteco', nome: 'Cerveja 600 ml', preco: 18, vendidos: 80, ficha: { cerveja: 1 } },
  { casa: 'cafe', nome: 'Espresso', preco: 8, vendidos: 300, ficha: { cafe: 0.018 } },
  { casa: 'cafe', nome: 'Cappuccino', preco: 16, vendidos: 150, ficha: { cafe: 0.018, leite: 0.15, chocolate: 0.005 } },
  { casa: 'cafe', nome: 'Latte', preco: 17, vendidos: 120, ficha: { cafe: 0.018, leite: 0.2 } },
  { casa: 'cafe', nome: 'Latte com leite vegetal', preco: 19, vendidos: 30, ficha: { cafe: 0.018, vegetal: 0.2 } },
  { casa: 'cafe', nome: 'Chocolate quente', preco: 18, vendidos: 150, ficha: { chocolate: 0.03, leite: 0.2 } },
  { casa: 'cafe', nome: 'Croissant', preco: 14, vendidos: 340, ficha: { croissant: 1 } },
  { casa: 'cafe', nome: 'Porção de pão de queijo', preco: 12, vendidos: 250, ficha: { paodequeijo: 0.15 } },
];

export interface Conta { id: string; nome: string; casa: CasaId; vencimento: string; valor: number; paga: boolean }
const conta = (id: string, casaId: CasaId, nome: string, vencimento: string, valor: number): Conta =>
  ({ id, casa: casaId, nome, vencimento, valor, paga: false });
export const CONTAS: Conta[] = [
  conta('1', 'pizzaria', 'Gás Pampa', '2026-12-18', 480),
  conta('2', 'pizzaria', 'Laticínios Serrano', '2026-12-21', 3496),
  conta('3', 'pizzaria', 'Aluguel', '2026-12-22', 6500),
  conta('4', 'pizzaria', 'Embalagens Ponto Certo', '2026-12-23', 720),
  conta('5', 'boteco', 'Chope Sul', '2026-12-19', 5040),
  conta('6', 'boteco', 'Açougue Brasa Viva', '2026-12-21', 2250),
  conta('7', 'boteco', 'Distribuidora Bom Gole', '2026-12-22', 1520),
  conta('8', 'boteco', 'Hortifrúti Colheita', '2026-12-23', 390),
  conta('9', 'cafe', 'Laticínios Serrano', '2026-12-17', 396),
  conta('10', 'cafe', 'Torrefação Grão Fino', '2026-12-20', 1200),
  conta('11', 'cafe', 'Padaria Fornalha', '2026-12-26', 1980),
];

export interface Pessoa { nome: string; funcao: string; turnos: Turno[] }
export const DIAS = ['Seg 21', 'Ter 22', 'Qua 23', 'Qui 24', 'Sex 25', 'Sáb 26', 'Dom 27'];
const T: Record<string, Turno> = { d: 'dia', n: 'noite', f: 'folga', x: 'fechado', '?': 'definir' };
const pessoa = (nome: string, funcao: string, s: string): Pessoa => ({ nome, funcao, turnos: [...s].map((c) => T[c]) });
export const ESCALAS: Record<CasaId, Pessoa[]> = {
  pizzaria: [pessoa('Rafael', 'Pizzaiolo', 'xnnnxnn'), pessoa('Tiago', 'Auxiliar de forno', 'xnnfxnn'),
    pessoa('Júlia', 'Atendente', 'xnfnxnn'), pessoa('Paulo', 'Motoboy', 'xnnnxn?'), pessoa('Vini', 'Motoboy', 'xfnnxnn')],
  boteco: [pessoa('Carla', 'Garçom', 'ddfdxdd'), pessoa('Diego', 'Garçom', 'nnnfxnn'), pessoa('Marcos', 'Garçom', 'fnnnxnn'),
    pessoa('Elisa', 'Barman', 'nnnnxnf'), pessoa('Ana', 'Cozinha', 'fdddxdd'), pessoa('Bruno', 'Cozinha', 'nfnnxnn'),
    pessoa('Sônia', 'Caixa', 'dfddxn?')],
  cafe: [pessoa('Lia', 'Barista', 'dddfxdd'), pessoa('Otávio', 'Barista', 'nnfnxnn'), pessoa('Bia', 'Atendente', 'fdddxdd'),
    pessoa('Nina', 'Confeitaria', 'ddfdxdf')],
};
