import { expect, test } from 'vitest';
import { CARGOS, FUNCIONARIOS, perfisDe } from './configuracoes';
import { ajustar, casaFixa, DONO, mudaNa, podeNa, mudancas, PERMISSOES, pode, rotuloDoPerfil, telasDo, type Perfil } from './permissoes';

const PERFIS = perfisDe(FUNCIONARIOS, CARGOS);
const achar = (id: string) => PERFIS.find((p: Perfil) => p.id === id)!;
const gerente = achar('gerente-boteco');
const financeiro = achar('financeiro');
const caixa = achar('boteco-sonia');

test('perfis da demo: dono e quem tem login', () => {
  expect(PERFIS.map(rotuloDoPerfil)).toEqual(['Dono', 'Fernanda, gerente da Grammo', 'Rodrigo, gerente do Boteco 1538', 'Sônia, caixa do Boteco 1538',
    'Camila, gerente do Adora', 'Helena, financeiro']);
});
test('cada cargo vê só as telas que pode', () => {
  expect(telasDo(DONO)).toEqual(['hoje', 'painel', 'fichas', 'contar', 'compras', 'contas', 'escalas']);
  expect(telasDo(gerente)).toEqual(['hoje', 'fichas', 'contar', 'compras', 'contas', 'escalas']);
  expect(telasDo(financeiro)).toEqual(['hoje', 'painel', 'fichas', 'compras', 'contas']);
  expect(telasDo(caixa)).toEqual(['hoje', 'contar', 'escalas']);
});
test('ações seguem o cargo', () => {
  expect([pode(DONO, 'mudarCmvAlvo'), pode(gerente, 'mudarCmvAlvo'), pode(financeiro, 'mudarCmvAlvo')]).toEqual([true, false, false]);
  expect([pode(gerente, 'destrancarItem'), pode(gerente, 'criarLogin'), pode(caixa, 'destrancarItem'), pode(caixa, 'lancarPerda')]).toEqual([true, true, false, false]);
  expect([pode(financeiro, 'lancarCompra'), pode(gerente, 'lancarCompra')]).toEqual([false, true]);
});
test('sem Ver as 3 casas, fica preso à casa dele; o gerente vê as 3', () => {
  expect([casaFixa(DONO), casaFixa(gerente), casaFixa(financeiro), casaFixa(caixa)]).toEqual([null, null, null, 'boteco']);
});
test('ver as 3 casas é só ver: quem tem casa muda só a dele', () => {
  expect([podeNa(gerente, 'lancarPerda', 'boteco'), podeNa(gerente, 'lancarPerda', 'pizzaria')]).toEqual([true, false]);
  expect([mudaNa(DONO, 'pizzaria'), mudaNa(financeiro, 'pizzaria'), mudaNa(caixa, 'pizzaria')]).toEqual([true, true, false]);
});
test('ajuste: ação sem a tela cai, painel pede as 3 casas, trava do cargo vale', () => {
  expect(ajustar(['lancarPerda', 'lancarCompra', 'compras'])).toEqual(['compras', 'lancarCompra']);
  expect(ajustar(['painel', 'pedirRecontagem'])).toEqual([]);
  expect(ajustar(['todasAsCasas', 'painel', 'pedirRecontagem'])).toEqual(['todasAsCasas', 'painel', 'pedirRecontagem']);
  expect(ajustar(['escalas', 'contas'], ['escalas'])).toEqual(['contas']);
});
test('toda permissão diz o que faz', () => {
  for (const p of PERMISSOES) {
    expect(p.descricao.length).toBeGreaterThan(20);
    expect(p.descricao).not.toMatch(/—|–/);
  }
});
test('o pop-up diz o que liga e o que desliga', () => {
  expect(mudancas(['escalas'], ['escalas', 'criarTarefa', 'contar'])).toEqual(['Liga: Contar o estoque, Criar tarefa.']);
  expect(mudancas(['contas'], [])).toEqual(['Desliga: Contas a pagar.']);
});
