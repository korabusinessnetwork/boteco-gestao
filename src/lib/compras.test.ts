import { expect, test } from 'vitest';
import { contadosIniciais } from './calculos';
import { abaixoDoMinimo, contaDaEntrada, lerEntrada, novaEntrada, saldo, sugestao } from './compras';
import { insumo } from './dados';

const c = contadosIniciais();
const ids = (l: { insumo: { id: string } }[]) => l.map((x) => x.insumo.id);

test('o que está abaixo do mínimo em cada casa', () => {
  expect(ids(abaixoDoMinimo('boteco', c, []))).toEqual(['chope', 'picanha', 'batata']);
  expect(ids(abaixoDoMinimo('pizzaria', c, []))).toEqual(['mussarela', 'farinha']);
  expect(ids(abaixoDoMinimo('cafe', c, []))).toEqual(['cafe', 'leite']);
});
test('sugestão repõe até o dobro do mínimo, em embalagens inteiras', () => {
  expect(sugestao(insumo('boteco', 'chope')!, 12)).toEqual({ embalagens: 6, valor: 2520 });
  expect(sugestao(insumo('boteco', 'picanha')!, 8.2)).toEqual({ embalagens: 12, valor: 900 });
  expect(sugestao(insumo('pizzaria', 'farinha')!, 33.52)).toEqual({ embalagens: 3, valor: 420 });
});
test('entrada lançada soma no saldo e tira o item da lista', () => {
  const e = novaEntrada(insumo('boteco', 'chope')!, 6, 2520);
  expect(e.qtd).toBe(180);
  expect(saldo(insumo('boteco', 'chope')!, c, [e])).toBe(192);
  expect(ids(abaixoDoMinimo('boteco', c, [e]))).toEqual(['picanha', 'batata']);
});
test('entrada vira conta a pagar do fornecedor, vencendo em 7 dias', () => {
  const e = novaEntrada(insumo('boteco', 'picanha')!, 12, 900);
  expect(contaDaEntrada(e, '2026-12-19', 'x')).toEqual({ id: 'x', nome: 'Açougue Brasa Viva', casa: 'boteco', vencimento: '2026-12-26', valor: 900, paga: false });
});
test('entrada recusa quantidade ou valor vazio, zero ou texto', () => {
  expect(lerEntrada('6', '2.520,00')).toEqual({ embalagens: 6, valor: 2520 });
  expect(typeof lerEntrada('0', '100')).toBe('string');
  expect(typeof lerEntrada('2', '')).toBe('string');
  expect(typeof lerEntrada('abc', '10')).toBe('string');
});
