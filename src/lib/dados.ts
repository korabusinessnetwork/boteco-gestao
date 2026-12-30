// Dados fictícios da demonstração, num arquivo só. Será trocado pelos serviços do Supabase.
// Semana de 13 a 19 de dezembro: contagem inicial em 12/12 e final em 19/12.
// A falta de cada insumo não está escrita aqui: sai da conta em calculos.ts.

export type CasaId = 'pizzaria' | 'boteco' | 'cafe';
export type Turno = 'dia' | 'noite' | 'folga' | 'fechado' | 'definir';

export interface Casa {
  id: CasaId; nome: string; curto: string; artigo: 'a' | 'o';
  horarios: { dia: string; noite: string };
  /** Cor de destaque da casa e a do hover. Na versão real vem de casas.cor. */
  cor: string; corHover: string;
}
export const CASAS: Casa[] = [
  { id: 'pizzaria', nome: 'Grammo Pizzaria', curto: 'Grammo', artigo: 'a', horarios: { dia: '11h às 19h', noite: '18h à 0h' }, cor: '#5e3a22', corHover: '#472b18' },
  { id: 'boteco', nome: 'Boteco 1538', curto: 'Boteco 1538', artigo: 'o', horarios: { dia: '10h às 18h', noite: '17h à 1h' }, cor: '#1c1c1c', corHover: '#3d3d3d' },
  { id: 'cafe', nome: 'Adora Rest Café', curto: 'Adora', artigo: 'o', horarios: { dia: '7h às 15h', noite: '12h às 20h' }, cor: '#1f5c40', corHover: '#17472f' },
];
export const casa = (id: CasaId) => CASAS.find((c) => c.id === id)!;
/** "na Grammo Pizzaria", "no Boteco 1538" */
export const naCasa = (id: CasaId) => `n${casa(id).artigo} ${casa(id).nome}`;
/** "da Grammo Pizzaria", "do Boteco 1538" */
export const daCasa = (id: CasaId) => `d${casa(id).artigo} ${casa(id).nome}`;

/**
 * Dia de hoje. Na demonstração, fixo em 19/12; com login, o dia do expediente em Brasília (definirHoje).
 * O expediente vira às 6h: a contagem feita à 1h da manhã é do dia anterior (docs/03, Equipe).
 */
export let HOJE = '2026-12-19';
export const VIRADA_DO_DIA_HORAS = 6;
export function definirHoje(d = new Date()) {
  HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(d.getTime() - VIRADA_DO_DIA_HORAS * 3600_000));
}
/** Semana do painel. Na demonstração, fixa; com login, entre as duas últimas contagens fechadas (definirSemana). */
export let PERIODO = '13 a 19 de dezembro';
export let DATA_INICIAL = '12/12';
export let DATA_FINAL = '19/12';
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
/** Datas no formato 2026-12-12. Sem contagem anterior, a semana começa e termina no mesmo dia. */
export function definirSemana(inicial: string, final: string) {
  DATA_INICIAL = ddmm(inicial); DATA_FINAL = ddmm(final);
  const dia = (d: string) => Number(d.slice(8, 10));
  const mes = (d: string) => MES[Number(d.slice(5, 7)) - 1];
  // A semana começa no dia seguinte à contagem inicial.
  const ini = new Date(`${inicial}T12:00:00Z`); ini.setUTCDate(ini.getUTCDate() + 1);
  const i2 = ini.toISOString().slice(0, 10);
  PERIODO = i2 > final ? `${dia(final)} de ${mes(final)}`
    : mes(i2) === mes(final) ? `${dia(i2)} a ${dia(final)} de ${mes(final)}` : `${dia(i2)} de ${mes(i2)} a ${dia(final)} de ${mes(final)}`;
}

export interface Insumo {
  casa: CasaId; id: string; nome: string;
  /** Unidade base em que tudo é guardado e exibido: kg, L, garrafas... */
  unidade: string;
  compra: { embalagem: string; fator: number; preco: number };
  contagem: { nome: string; fator: number; passo: number };
  minimo: number; fornecedor: string;
  inicial: number; comprado: number; contado: number;
  dica?: string;
}
type Base = Omit<Insumo, 'casa'>;
const de = (casaId: CasaId, lista: Base[]): Insumo[] => lista.map((i) => ({ ...i, casa: casaId }));
const quilo = { nome: 'Quilo', fator: 1, passo: 0.5 };

/** Catálogo. Com login, o conteúdo é trocado pelo do banco (substituirCatalogo). */
export const INSUMOS: Insumo[] = [
  ...de('pizzaria', [
    { id: 'mussarela', nome: 'Muçarela', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 38 }, contagem: quilo,
      minimo: 15, fornecedor: 'Laticínios Serrano', inicial: 20, comprado: 92, contado: 10.4,
      dica: 'Foram vendidas 86 pizzas de muçarela, com 350 g de queijo na ficha. Se cada uma sair com uns 420 g, a conta fecha.' },
    { id: 'farinha', nome: 'Farinha de trigo 00', unidade: 'kg', compra: { embalagem: 'Saco de 25 kg', fator: 25, preco: 140 },
      contagem: quilo, minimo: 50, fornecedor: 'Moinho Pampa', inicial: 30, comprado: 75, contado: 33.52 },
    { id: 'calabresa', nome: 'Calabresa', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 30 }, contagem: quilo,
      minimo: 8, fornecedor: 'Frigorífico Coxilha', inicial: 10, comprado: 35, contado: 8.8 },
    { id: 'presunto', nome: 'Presunto', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 32 }, contagem: quilo,
      minimo: 5, fornecedor: 'Frigorífico Coxilha', inicial: 6, comprado: 18, contado: 6 },
    { id: 'molho', nome: 'Molho de tomate', unidade: 'kg', compra: { embalagem: 'Lata de 4 kg', fator: 4, preco: 35 },
      contagem: { nome: 'Lata de 4 kg', fator: 4, passo: 0.5 }, minimo: 16, fornecedor: 'Atacado Central', inicial: 16, comprado: 52, contado: 19.68 },
    { id: 'refri', nome: 'Refrigerante 2 L', unidade: 'garrafas', compra: { embalagem: 'Fardo com 6', fator: 6, preco: 50 },
      contagem: { nome: 'Garrafa', fator: 1, passo: 1 }, minimo: 48, fornecedor: 'Atacado Central', inicial: 60, comprado: 240, contado: 68 },
    { id: 'caixa', nome: 'Caixa de pizza', unidade: 'caixas', compra: { embalagem: 'Pacote com 50', fator: 50, preco: 90 },
      contagem: { nome: 'Caixa', fator: 1, passo: 10 }, minimo: 100, fornecedor: 'Embalagens Ponto Certo', inicial: 150, comprado: 400, contado: 134 },
  ]),
  ...de('boteco', [
    { id: 'chope', nome: 'Chope pilsen', unidade: 'L', compra: { embalagem: 'Barril de 30 L', fator: 30, preco: 420 },
      contagem: { nome: 'Barril de 30 L', fator: 30, passo: 0.5 }, minimo: 90, fornecedor: 'Chope Sul', inicial: 60, comprado: 360, contado: 12,
      dica: 'Foram vendidos 1.300 copos de 300 ml. Faltar perto de 5% costuma ser espuma demais na tirada ou chope descartado na troca de barril.' },
    { id: 'cerveja', nome: 'Cerveja 600 ml', unidade: 'garrafas', compra: { embalagem: 'Caixa com 24', fator: 24, preco: 190 },
      contagem: { nome: 'Garrafa', fator: 1, passo: 1 }, minimo: 48, fornecedor: 'Distribuidora Bom Gole', inicial: 48, comprado: 96, contado: 62 },
    { id: 'cachaca', nome: 'Cachaça', unidade: 'L', compra: { embalagem: 'Garrafa de 1 L', fator: 1, preco: 35 },
      contagem: { nome: 'Garrafa de 1 L', fator: 1, passo: 0.5 }, minimo: 6, fornecedor: 'Distribuidora Bom Gole', inicial: 10, comprado: 18, contado: 8 },
    { id: 'picanha', nome: 'Picanha', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 75 }, contagem: quilo,
      minimo: 10, fornecedor: 'Açougue Brasa Viva', inicial: 12, comprado: 30, contado: 8.2,
      dica: 'Foram vendidas 72 porções de 400 g. Se cada uma sair com uns 470 g, a conta fecha.' },
    { id: 'batata', nome: 'Batata para fritas', unidade: 'kg', compra: { embalagem: 'Saco de 10 kg', fator: 10, preco: 70 },
      contagem: quilo, minimo: 30, fornecedor: 'Hortifrúti Colheita', inicial: 40, comprado: 120, contado: 24 },
    { id: 'coalho', nome: 'Queijo coalho', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 50 }, contagem: quilo,
      minimo: 5, fornecedor: 'Laticínios Serrano', inicial: 6, comprado: 22, contado: 6 },
    { id: 'limao', nome: 'Limão', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 6 }, contagem: quilo,
      minimo: 8, fornecedor: 'Hortifrúti Colheita', inicial: 10, comprado: 40, contado: 16.5 },
    { id: 'refri', nome: 'Refrigerante 2 L', unidade: 'garrafas', compra: { embalagem: 'Fardo com 6', fator: 6, preco: 50 },
      contagem: { nome: 'Garrafa', fator: 1, passo: 1 }, minimo: 24, fornecedor: 'Atacado Central', inicial: 24, comprado: 6, contado: 30 },
  ]),
  ...de('cafe', [
    { id: 'cafe', nome: 'Café especial em grão', unidade: 'kg', compra: { embalagem: 'Pacote de 1 kg', fator: 1, preco: 120 },
      contagem: { nome: 'Quilo', fator: 1, passo: 0.25 }, minimo: 4, fornecedor: 'Torrefação Grão Fino', inicial: 5, comprado: 10, contado: 3,
      dica: 'Foram tiradas 600 doses de 18 g. Se cada uma sair com 20 g, a conta fecha. Vale pesar também o café descartado ao regular o moedor.' },
    { id: 'leite', nome: 'Leite integral', unidade: 'L', compra: { embalagem: 'Caixa com 12 L', fator: 12, preco: 66 },
      contagem: { nome: 'Litro', fator: 1, passo: 1 }, minimo: 24, fornecedor: 'Laticínios Serrano', inicial: 20, comprado: 72, contado: 9.5 },
    { id: 'vegetal', nome: 'Leite vegetal', unidade: 'L', compra: { embalagem: 'Caixa com 6 L', fator: 6, preco: 96 },
      contagem: { nome: 'Litro', fator: 1, passo: 1 }, minimo: 4, fornecedor: 'Laticínios Serrano', inicial: 4, comprado: 12, contado: 9 },
    { id: 'chocolate', nome: 'Chocolate 70%', unidade: 'kg', compra: { embalagem: 'Barra de 1 kg', fator: 1, preco: 90 },
      contagem: { nome: 'Quilo', fator: 1, passo: 0.25 }, minimo: 2, fornecedor: 'Atacado Central', inicial: 2, comprado: 6, contado: 2.65 },
    { id: 'croissant', nome: 'Croissant congelado', unidade: 'unidades', compra: { embalagem: 'Caixa com 40', fator: 40, preco: 180 },
      contagem: { nome: 'Unidade', fator: 1, passo: 5 }, minimo: 60, fornecedor: 'Padaria Fornalha', inicial: 80, comprado: 360, contado: 98 },
    { id: 'paodequeijo', nome: 'Pão de queijo congelado', unidade: 'kg', compra: { embalagem: 'Pacote de 2 kg', fator: 2, preco: 60 },
      contagem: quilo, minimo: 10, fornecedor: 'Padaria Fornalha', inicial: 10, comprado: 40, contado: 11.5 },
    { id: 'limao', nome: 'Limão', unidade: 'kg', compra: { embalagem: 'Quilo', fator: 1, preco: 6 }, contagem: quilo,
      minimo: 2, fornecedor: 'Hortifrúti Colheita', inicial: 3, comprado: 0, contado: 3 },
  ]),
];
export const insumo = (casaId: CasaId, id: string) => INSUMOS.find((i) => i.casa === casaId && i.id === id);
export const insumosDa = (casaId: CasaId) => INSUMOS.filter((i) => i.casa === casaId);

/** Produto vendido no PDV (código e nome como saem no Bitbar), com a ficha técnica (quanto de cada insumo, na unidade base) e as vendas da semana. */
export interface Produto { casa: CasaId; codigo: string; nome: string; preco: number; vendidos: number; ficha: Record<string, number> }
const massa = { farinha: 0.18, molho: 0.12, caixa: 1 };
export const PRODUTOS: Produto[] = [
  { casa: 'pizzaria', codigo: '101', nome: 'Pizza grande de muçarela', preco: 69, vendidos: 86, ficha: { mussarela: 0.35, ...massa } },
  { casa: 'pizzaria', codigo: '102', nome: 'Pizza grande de calabresa', preco: 72, vendidos: 190, ficha: { mussarela: 0.2, calabresa: 0.18, ...massa } },
  { casa: 'pizzaria', codigo: '103', nome: 'Pizza grande portuguesa', preco: 78, vendidos: 110, ficha: { mussarela: 0.25, presunto: 0.15, ...massa } },
  { casa: 'pizzaria', codigo: '104', nome: 'Refrigerante 2 L', preco: 16, vendidos: 230, ficha: { refri: 1 } },
  { casa: 'boteco', codigo: '201', nome: 'Chope 300 ml', preco: 12, vendidos: 1300, ficha: { chope: 0.3 } },
  { casa: 'boteco', codigo: '202', nome: 'Porção de picanha 400 g', preco: 129, vendidos: 72, ficha: { picanha: 0.4 } },
  { casa: 'boteco', codigo: '203', nome: 'Fritas', preco: 35, vendidos: 260, ficha: { batata: 0.5 } },
  { casa: 'boteco', codigo: '204', nome: 'Caipirinha', preco: 22, vendidos: 300, ficha: { cachaca: 0.06, limao: 0.1 } },
  { casa: 'boteco', codigo: '205', nome: 'Espeto de queijo coalho', preco: 14, vendidos: 250, ficha: { coalho: 0.08 } },
  { casa: 'boteco', codigo: '206', nome: 'Cerveja 600 ml', preco: 18, vendidos: 80, ficha: { cerveja: 1 } },
  { casa: 'cafe', codigo: '301', nome: 'Espresso', preco: 8, vendidos: 300, ficha: { cafe: 0.018 } },
  { casa: 'cafe', codigo: '302', nome: 'Cappuccino', preco: 16, vendidos: 150, ficha: { cafe: 0.018, leite: 0.15, chocolate: 0.005 } },
  { casa: 'cafe', codigo: '303', nome: 'Latte', preco: 17, vendidos: 120, ficha: { cafe: 0.018, leite: 0.2 } },
  { casa: 'cafe', codigo: '304', nome: 'Latte com leite vegetal', preco: 19, vendidos: 30, ficha: { cafe: 0.018, vegetal: 0.2 } },
  { casa: 'cafe', codigo: '305', nome: 'Chocolate quente', preco: 18, vendidos: 150, ficha: { chocolate: 0.03, leite: 0.2 } },
  { casa: 'cafe', codigo: '306', nome: 'Croissant', preco: 14, vendidos: 340, ficha: { croissant: 1 } },
  { casa: 'cafe', codigo: '307', nome: 'Porção de pão de queijo', preco: 12, vendidos: 250, ficha: { paodequeijo: 0.15 } },
];

/** Motivos aceitos pelo banco (check em perdas.motivo), com o rótulo da tela. */
export const MOTIVOS = {
  quebra: 'Quebra ou descarte',
  erro_producao: 'Erro no preparo ou prato devolvido',
  vencido: 'Vencido',
  consumo_interno: 'Consumo da equipe',
  outro: 'Outro',
} as const;
export type Motivo = keyof typeof MOTIVOS;
/** Mercadoria enviada de uma casa para outra. Quantidades na unidade base. Sem `recebida`, ainda está a caminho. */
export interface Transferencia { id: string; origem: CasaId; destino: CasaId; insumo: string; qtd: number; enviadaEm: string; recebida?: number; recebidaEm?: string }
export const TRANSFERENCIAS: Transferencia[] = [
  { id: 't1', origem: 'pizzaria', destino: 'boteco', insumo: 'refri', qtd: 12, enviadaEm: '2026-12-19' },
];
/**
 * Perda lançada pelo gerente, sempre por insumo e na unidade base, como a tabela perdas.
 * Prato devolvido vira perda de cada insumo da ficha técnica, com o prato na observação.
 */
/** `lote` junta as linhas de um mesmo lançamento: prato devolvido vira uma por insumo e sai inteiro ao apagar. */

export interface Perda { id: string; lote: string; casa: CasaId; insumo: string; qtd: number; motivo: Motivo; observacao: string; dia: string }
export const PERDAS: Perda[] = [
  { id: 'p1', lote: 'p1', casa: 'pizzaria', insumo: 'refri', qtd: 2, motivo: 'quebra', observacao: 'Garrafas estouraram no estoque', dia: '2026-12-16' },
  { id: 'p2', lote: 'p2', casa: 'boteco', insumo: 'cerveja', qtd: 2, motivo: 'quebra', observacao: '', dia: '2026-12-17' },
  { id: 'p3', lote: 'p3', casa: 'cafe', insumo: 'paodequeijo', qtd: 1, motivo: 'vencido', observacao: '', dia: '2026-12-18' },
];

/** Comandas fechadas na semana, para o ticket médio. Vem do Bitbar junto com as vendas. */
export const COMANDAS: Record<CasaId, number> = { pizzaria: 640, boteco: 1180, cafe: 1010 };

/** Meta de falta de itens no estoque, em % da venda da semana. Na versão real vem de tenants.config. */
export const META_FALTA = 1;
/** Falta em % da venda nas 7 semanas antes desta, da mais antiga para a mais recente. */
export const SEMANAS = ['25/10', '01/11', '08/11', '15/11', '22/11', '29/11', '06/12', '13/12'];
export const HISTORICO: Record<CasaId, number[]> = {
  pizzaria: [2.4, 2.2, 2.3, 1.9, 1.8, 1.6, 1.5],
  boteco: [2.1, 2.3, 2.6, 2.4, 2.2, 2.5, 2.3],
  cafe: [1.6, 1.4, 1.5, 1.3, 1.2, 1.3, 1.1],
};

/** `fixa` liga a conta à conta fixa que a lançou. `pagaEm` é o dia do pagamento. */
export interface Conta { id: string; nome: string; casa: CasaId; vencimento: string; valor: number; paga: boolean; pagaEm?: string; fixa?: string; /** Com login: a compra que gerou a conta. */ compra?: string }
const conta = (id: string, casaId: CasaId, nome: string, vencimento: string, valor: number): Conta =>
  ({ id, casa: casaId, nome, vencimento, valor, paga: false });
export const CONTAS: Conta[] = [
  conta('1', 'pizzaria', 'Gás Pampa', '2026-12-18', 480),
  conta('2', 'pizzaria', 'Laticínios Serrano', '2026-12-21', 3496),
  { ...conta('3', 'pizzaria', 'Aluguel', '2026-12-22', 6500), fixa: 'f1' },
  conta('4', 'pizzaria', 'Embalagens Ponto Certo', '2026-12-23', 720),
  conta('5', 'boteco', 'Chope Sul', '2026-12-19', 5040),
  conta('6', 'boteco', 'Açougue Brasa Viva', '2026-12-21', 2250),
  conta('7', 'boteco', 'Distribuidora Bom Gole', '2026-12-22', 1520),
  conta('8', 'boteco', 'Hortifrúti Colheita', '2026-12-23', 390),
  conta('9', 'cafe', 'Laticínios Serrano', '2026-12-17', 396),
  conta('10', 'cafe', 'Torrefação Grão Fino', '2026-12-20', 1200),
  conta('11', 'cafe', 'Padaria Fornalha', '2026-12-26', 1980),
  // Já pagas, para a lista de contas pagas.
  { ...conta('12', 'pizzaria', 'Aluguel', '2026-11-22', 6500), paga: true, pagaEm: '2026-11-21', fixa: 'f1' },
  { ...conta('13', 'boteco', 'Açougue Brasa Viva', '2026-11-28', 2100), paga: true, pagaEm: '2026-11-27' },
  { ...conta('14', 'pizzaria', 'Gás Pampa', '2026-12-04', 460), paga: true, pagaEm: '2026-12-04' },
  { ...conta('15', 'cafe', 'Torrefação Grão Fino', '2026-12-06', 1150), paga: true, pagaEm: '2026-12-05' },
  { ...conta('16', 'boteco', 'Chope Sul', '2026-12-12', 4800), paga: true, pagaEm: '2026-12-12' },
];

/** Conta que se repete todo mês no mesmo dia. `lancadaAte` é o primeiro dia do último mês já lançado. */
export interface ContaFixa { id: string; casa: CasaId; nome: string; valor: number; dia: number; lancadaAte: string }
export const FIXAS: ContaFixa[] = [{ id: 'f1', casa: 'pizzaria', nome: 'Aluguel', valor: 6500, dia: 22, lancadaAte: '2026-12-01' }];

/** Com login, `id` é o funcionário no banco. */
export interface Pessoa { id?: string; nome: string; funcao: string; turnos: Turno[] }
export let DIAS = ['Seg 21', 'Ter 22', 'Qua 23', 'Qui 24', 'Sex 25', 'Sáb 26', 'Dom 27'];
/** Semana da escala, por extenso, e as datas de cada dia (só com login). */
export let SEMANA_ESCALA = '21 a 27 de dezembro';
export let DATAS_ESCALA: string[] = [];
/** Com login: a escala é a da próxima semana, de segunda a domingo. */
export function definirSemanaDaEscala(hoje: string) {
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (((8 - d.getUTCDay()) % 7) || 7));
  const nomes = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  DATAS_ESCALA = nomes.map((_, i) => { const x = new Date(d); x.setUTCDate(d.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  DIAS = DATAS_ESCALA.map((x, i) => `${nomes[i]} ${Number(x.slice(8, 10))}`);
  const mes = (x: string) => MES[Number(x.slice(5, 7)) - 1];
  const [a, z] = [DATAS_ESCALA[0], DATAS_ESCALA[6]];
  SEMANA_ESCALA = mes(a) === mes(z) ? `${Number(a.slice(8, 10))} a ${Number(z.slice(8, 10))} de ${mes(z)}`
    : `${Number(a.slice(8, 10))} de ${mes(a)} a ${Number(z.slice(8, 10))} de ${mes(z)}`;
}
const T: Record<string, Turno> = { d: 'dia', n: 'noite', f: 'folga', x: 'fechado', '?': 'definir' };
const pessoa = (nome: string, funcao: string, s: string): Pessoa => ({ nome, funcao, turnos: [...s].map((c) => T[c]) });
export const ESCALAS: Record<CasaId, Pessoa[]> = {
  pizzaria: [pessoa('Rafael', 'Pizzaiolo', 'xnnnxnn'), pessoa('Tiago', 'Auxiliar de forno', 'xnnfxnn'),
    pessoa('Júlia', 'Atendente', 'xnfnxnn'), pessoa('Paulo', 'Motoboy', 'xnnnxn?'), pessoa('Vini', 'Motoboy', 'xfnnxnn')],
  boteco: [pessoa('Carla', 'Garçonete', 'ddfdxdd'), pessoa('Diego', 'Garçom', 'nnnfxnn'), pessoa('Marcos', 'Garçom', 'fnnnxnn'),
    pessoa('Elisa', 'Bartender', 'nnnnxnf'), pessoa('Ana', 'Cozinha', 'fdddxdd'), pessoa('Bruno', 'Cozinha', 'nfnnxnn'),
    pessoa('Sônia', 'Caixa', 'dfddxn?')],
  cafe: [pessoa('Lia', 'Barista', 'dddfxdd'), pessoa('Otávio', 'Barista', 'nnfnxnn'), pessoa('Bia', 'Atendente', 'fdddxdd'),
    pessoa('Nina', 'Confeitaria', 'ddfdxdf')],
};

/** Com login: troca o catálogo da demonstração pelo do banco, sem trocar a referência que as telas usam. */
export function substituirCatalogo(insumos: Insumo[], produtos: Produto[]) {
  INSUMOS.splice(0, INSUMOS.length, ...insumos);
  PRODUTOS.splice(0, PRODUTOS.length, ...produtos);
}
