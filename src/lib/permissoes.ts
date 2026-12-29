// Permissões por cargo, ligadas pelo dono em Configurações (ADR-006). Na demo não há login real: "Ver como" troca a pessoa.
import { casa as dadosCasa, type CasaId } from './dados';

export type Tela = 'hoje' | 'painel' | 'contar' | 'compras' | 'contas' | 'escalas' | 'fichas';
export type Acao = 'lancarCompra' | 'pedirRecontagem' | 'lancarPerda' | 'importarVendas' | 'criarFicha' | 'mudarCmvAlvo'
  | 'editarEscala' | 'criarTarefa' | 'destrancarItem' | 'criarLogin';
/** Uma permissão libera uma tela, uma ação dentro dela, ou ver as 3 casas. Hoje é de todo mundo e não entra aqui. */
export type Permissao = Exclude<Tela, 'hoje'> | Acao | 'todasAsCasas';

/** Cada permissão diz exatamente o que libera, como o Matheus pediu (27/12/2026). */
export interface InfoPermissao { id: Permissao; nome: string; descricao: string }
/** Áreas da tela de cargos: a primeira permissão abre a área, as outras só valem com ela ligada. */
export const AREAS: { nome: string; tela: Tela | null; permissoes: InfoPermissao[] }[] = [
  { nome: 'Casas', tela: null, permissoes: [
    { id: 'todasAsCasas', nome: 'Ver as 3 casas', descricao: 'Escolhe a casa no topo de cada tela e vê os dados das 3. Quem tem casa definida só muda os dados da casa dele. Desligado, vê só a casa onde trabalha.' }] },
  { nome: 'Painel', tela: 'painel', permissoes: [
    { id: 'painel', nome: 'Ver o painel', descricao: 'Falta em estoque das 3 casas em reais e em % da venda, comparação entre casas e o detalhe de cada insumo.' },
    { id: 'pedirRecontagem', nome: 'Pedir recontagem', descricao: 'No detalhe do insumo, pede ao gerente que conte o item de novo.' }] },
  { nome: 'Fichas', tela: 'fichas', permissoes: [
    { id: 'fichas', nome: 'Ver fichas técnicas', descricao: 'Custo de cada prato, CMV contra o alvo e preço sugerido.' },
    { id: 'criarFicha', nome: 'Criar ficha', descricao: 'Cadastra prato novo com os insumos e as quantidades.' },
    { id: 'mudarCmvAlvo', nome: 'Mudar o CMV alvo', descricao: 'Troca a meta de custo da casa, que muda o preço sugerido e o aviso de prato caro.' }] },
  { nome: 'Estoque', tela: 'contar', permissoes: [
    { id: 'contar', nome: 'Contar o estoque', descricao: 'Digita e fecha a contagem do fim do dia, vê as perdas e transfere itens entre casas.' },
    { id: 'lancarPerda', nome: 'Lançar perda', descricao: 'Registra quebra, vencimento ou descarte, com motivo. O item sai do estoque.' },
    { id: 'importarVendas', nome: 'Importar vendas', descricao: 'Sobe o arquivo de vendas do PDV, que calcula o consumo da semana.' },
    { id: 'destrancarItem', nome: 'Trancar e destrancar item', descricao: 'Tranca um item para ninguém mudar a quantidade dele, e destranca quando precisar.' }] },
  { nome: 'Compras', tela: 'compras', permissoes: [
    { id: 'compras', nome: 'Ver compras', descricao: 'O que está abaixo do mínimo e os pedidos feitos.' },
    { id: 'lancarCompra', nome: 'Lançar compra', descricao: 'Marca o pedido feito e lança a mercadoria que chegou, com nota e conta a pagar.' }] },
  { nome: 'Contas', tela: 'contas', permissoes: [
    { id: 'contas', nome: 'Contas a pagar', descricao: 'Vê, lança, edita, apaga e marca como paga as contas da casa.' }] },
  { nome: 'Equipe', tela: 'escalas', permissoes: [
    { id: 'escalas', nome: 'Ver a equipe', descricao: 'Escala da semana e tarefas da casa. Marca tarefa como feita.' },
    { id: 'editarEscala', nome: 'Mudar a escala', descricao: 'Troca o turno de cada pessoa na semana.' },
    { id: 'criarTarefa', nome: 'Criar tarefa', descricao: 'Pede algo a alguém da casa, com prazo.' }] },
  { nome: 'Pessoas', tela: null, permissoes: [
    { id: 'criarLogin', nome: 'Criar login', descricao: 'Dá login e senha para pessoas das 3 casas e escolhe o cargo delas, só entre cargos que não passam das permissões dele.' }] },
];
export const PERMISSOES = AREAS.flatMap((a) => a.permissoes);
/** Permissão de que cada uma depende: a ação só vale com a tela da área ligada. */
export const dependeDe = (p: Permissao) => DEPENDE[p];
const DEPENDE: Partial<Record<Permissao, Permissao>> = {
  ...Object.fromEntries(AREAS.flatMap((a) => (a.tela ? a.permissoes.slice(1).map((p) => [p.id, a.permissoes[0].id]) : []))),
  /** O painel compara as 3 casas: quem vê uma casa só não tem painel. */
  painel: 'todasAsCasas',
};
const TODAS = PERMISSOES.map((p) => p.id);

/** Cargo: nome, o que libera e, se for o caso, permissões que ele nunca pode ter. */
export interface Cargo { id: string; nome: string; permissoes: Permissao[]; nunca?: Permissao[] }
/** Quem está usando: o dono ou uma pessoa com login. */
export interface Perfil { id: string; nome: string; dono: boolean; casa: CasaId | null; cargo: string; permissoes: Permissao[] }

/** Ordem do menu. */
export const TELAS: { id: Tela; nome: string }[] = [
  { id: 'hoje', nome: 'Hoje' }, { id: 'painel', nome: 'Painel' }, { id: 'fichas', nome: 'Fichas' }, { id: 'contar', nome: 'Estoque' },
  { id: 'compras', nome: 'Compras' }, { id: 'contas', nome: 'Contas' }, { id: 'escalas', nome: 'Equipe' },
];

/** Arruma o que o dono marcou: tira o que o cargo nunca pode ter e a ação sem a tela dela. */
export function ajustar(permissoes: Permissao[], nunca: Permissao[] = []): Permissao[] {
  let ok = permissoes.filter((p) => !nunca.includes(p));
  // Repete até parar de cair: a recontagem depende do painel, que depende das 3 casas.
  for (let antes = -1; antes !== ok.length;) { antes = ok.length; ok = ok.filter((p) => !DEPENDE[p] || ok.includes(DEPENDE[p]!)); }
  return TODAS.filter((p) => ok.includes(p));
}

export const DONO: Perfil = { id: 'dono', nome: 'Dono', dono: true, casa: null, cargo: 'Dono', permissoes: TODAS };
export const tem = (p: Perfil, x: Permissao) => p.dono || ajustar(p.permissoes).includes(x);
/** Telas do perfil, na ordem do menu. Hoje sempre. */
export const telasDo = (p: Perfil) => TELAS.map((t) => t.id).filter((t) => t === 'hoje' || tem(p, t as Permissao));
export const pode = (p: Perfil, a: Acao) => tem(p, a);
/** Sem "Ver as 3 casas", a pessoa fica presa à casa dela. */
export const casaFixa = (p: Perfil): CasaId | null => (tem(p, 'todasAsCasas') ? null : p.casa);
/** Ver as 3 casas é só ver: quem tem casa definida muda dados só da casa dele (Matheus, 29/12/2026).
 *  Quem não tem casa (dono, financeiro, gerente geral) muda nas 3. */
export const mudaNa = (p: Perfil, c: CasaId | null) => p.dono || !p.casa || c === p.casa;
/** Pode fazer a ação nessa casa: tem a permissão e a casa é dele. */
export const podeNa = (p: Perfil, a: Acao, c: CasaId | null) => pode(p, a) && mudaNa(p, c);
/** Aviso para quem olha outra casa: "Você vê as perdas da Grammo Pizzaria. Lançar, só no Boteco 1538." */
export const soVerOutraCasa = (p: Perfil, c: CasaId, oQue: string, fazer: string) =>
  (mudaNa(p, c) ? null : `Você vê ${oQue} d${dadosCasa(c).artigo} ${dadosCasa(c).nome}. ${fazer}, só n${dadosCasa(p.casa!).artigo} ${dadosCasa(p.casa!).nome}.`);

/** O que muda, em frases curtas, para o pop-up de confirmação. */
export function mudancas(antes: Permissao[], depois: Permissao[]) {
  const nomes = (ids: Permissao[]) => PERMISSOES.filter((x) => ids.includes(x.id)).map((x) => x.nome).join(', ');
  const liga = depois.filter((p) => !antes.includes(p));
  const desliga = antes.filter((p) => !depois.includes(p));
  return [liga.length && `Liga: ${nomes(liga)}.`, desliga.length && `Desliga: ${nomes(desliga)}.`].filter((x): x is string => Boolean(x));
}

/** "da Grammo", "do Boteco 1538": o nome curto, para caber no seletor. */
const daCasaCurta = (c: CasaId) => `d${dadosCasa(c).artigo} ${dadosCasa(c).curto}`;
/** Nome no "Ver como": "Fernanda, gerente da Grammo". */
export const rotuloDoPerfil = (p: Perfil) => (p.dono ? 'Dono' : `${p.nome}, ${p.cargo.toLowerCase()}${p.casa ? ` ${daCasaCurta(p.casa)}` : ''}`);
