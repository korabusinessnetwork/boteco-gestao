import { expect, test } from 'vitest';
import { casaFixa, PERFIS, pode, telasDo } from './permissoes';

const dono = PERFIS[0];
const gerenteBoteco = PERFIS.find((p) => p.papel === 'gerente' && p.casa === 'boteco')!;
const financeiro = PERFIS.find((p) => p.papel === 'financeiro')!;

test('cinco perfis na demo: dono, um gerente por casa e financeiro', () => {
  expect(PERFIS.map((p) => p.nome)).toEqual(['Dono', 'Gerente da Grammo Pizzaria', 'Gerente do Boteco 1538', 'Gerente do Adora Rest Café', 'Financeiro']);
});
test('cada um vê só as telas que pode', () => {
  expect(telasDo(dono)).toEqual(['hoje', 'painel', 'fichas', 'contar', 'compras', 'contas', 'escalas']);
  expect(telasDo(gerenteBoteco)).toEqual(['hoje', 'fichas', 'contar', 'compras', 'contas', 'escalas']);
  expect(telasDo(financeiro)).toEqual(['hoje', 'painel', 'fichas', 'compras', 'contas']);
});
test('financeiro não acessa equipe nem lança compra', () => {
  expect(telasDo(financeiro)).not.toContain('escalas');
  expect(pode(financeiro, 'lancarCompra')).toBe(false);
  expect(pode(gerenteBoteco, 'lancarCompra')).toBe(true);
});
test('só o dono pede recontagem', () => {
  expect([pode(dono, 'pedirRecontagem'), pode(gerenteBoteco, 'pedirRecontagem'), pode(financeiro, 'pedirRecontagem')]).toEqual([true, false, false]);
});
test('dono e gerente lançam perda e importam vendas, financeiro só lê', () => {
  for (const a of ['lancarPerda', 'importarVendas'] as const) expect([pode(dono, a), pode(gerenteBoteco, a), pode(financeiro, a)]).toEqual([true, true, false]);
});
test('gerente fica preso na casa dele', () => {
  expect([casaFixa(dono), casaFixa(gerenteBoteco), casaFixa(financeiro)]).toEqual([null, 'boteco', null]);
});
test('dono e gerente criam ficha, só o dono muda o CMV alvo', () => {
  expect([pode(dono, 'criarFicha'), pode(gerenteBoteco, 'criarFicha'), pode(financeiro, 'criarFicha')]).toEqual([true, true, false]);
  expect([pode(dono, 'mudarCmvAlvo'), pode(gerenteBoteco, 'mudarCmvAlvo'), pode(financeiro, 'mudarCmvAlvo')]).toEqual([true, false, false]);
});
