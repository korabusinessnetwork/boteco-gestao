import { describe, expect, test } from 'vitest';
import {
  casaEmDestaque, consumoTeorico, semanaInicial, faltaOuFaltam, faltasOrdenadas, percentualDaVenda, deveriaTer, faltaDaCasa, faltaQtd, faltaTotal, faltaValor,
  contasDa, horas, lerNumero, resumoContas, vendasDaCasa,
} from './calculos';
import { CONTAS, ESCALAS, HOJE, insumo as achar, type CasaId } from './dados';

const c = semanaInicial();
const insumo = (casa: CasaId, id: string) => achar(casa, id)!;

describe('conta da falta', () => {
  test('vendido pela ficha soma os produtos da casa', () => {
    expect(consumoTeorico(insumo('pizzaria', 'mussarela'), c)).toBe(95.6);
    expect(consumoTeorico(insumo('boteco', 'chope'), c)).toBe(390);
    expect(consumoTeorico(insumo('cafe', 'cafe'), c)).toBe(10.8);
  });
  test('deveria ter = inicial + compras - vendido - perdas', () => {
    expect(deveriaTer(insumo('boteco', 'picanha'), c)).toBe(13.2);
    expect(deveriaTer(insumo('pizzaria', 'refri'), c)).toBe(68);
  });
  test('casos da demo', () => {
    expect(faltaQtd(insumo('pizzaria', 'mussarela'), c)).toBe(6);
    expect(faltaValor(insumo('pizzaria', 'mussarela'), c)).toBe(22800);
    expect(faltaQtd(insumo('boteco', 'picanha'), c)).toBe(5);
    expect(faltaValor(insumo('boteco', 'picanha'), c)).toBe(37500);
    expect(faltaQtd(insumo('boteco', 'chope'), c)).toBe(18);
    expect(faltaValor(insumo('boteco', 'chope'), c)).toBe(25200);
    expect(faltaQtd(insumo('cafe', 'cafe'), c)).toBe(1.2);
    expect(faltaValor(insumo('cafe', 'cafe'), c)).toBe(14400);
  });
  test('falta por casa e total, em centavos', () => {
    expect([faltaDaCasa('pizzaria', c), faltaDaCasa('boteco', c), faltaDaCasa('cafe', c), faltaTotal(c)])
      .toEqual([41870, 86000, 21100, 148970]);
  });
  test('sobra não vira lucro nem desconta a falta', () => {
    const sobra = { ...c, contados: { ...c.contados, boteco: { ...c.contados.boteco, picanha: 20 } } };
    expect(faltaValor(insumo('boteco', 'picanha'), sobra)).toBe(0);
    expect(faltaDaCasa('boteco', sobra)).toBe(86000 - 37500);
  });
  test('venda da semana sai dos produtos', () => {
    expect([vendasDaCasa('pizzaria', c), vendasDaCasa('boteco', c), vendasDaCasa('cafe', c)]).toEqual([31874, 45528, 17870]);
  });
});

test('lê número brasileiro e recusa texto', () => {
  expect(['1,5', '1.234,50', '0', '2.5', '1.500'].map(lerNumero)).toEqual([1.5, 1234.5, 0, 2.5, 1500]);
  expect(['', 'abc', '-1', '1,2,3'].map(lerNumero)).toEqual([null, null, null, null]);
});
test('contas abertas e atrasadas', () => {
  expect(resumoContas(CONTAS, HOJE)).toEqual({ total: 23972, atrasadas: 2, quantas: 11 });
});
test('horas da semana', () => {
  expect(ESCALAS.boteco.map(horas)).toEqual([40, 40, 40, 40, 40, 40, 32]);
});

describe('painel', () => {
  test('lista do que está faltando, do maior valor para o menor', () => {
    const l = faltasOrdenadas(c);
    expect(l.slice(0, 4).map((x) => `${x.insumo.casa}/${x.insumo.id}`)).toEqual(['boteco/picanha', 'boteco/chope', 'pizzaria/mussarela', 'cafe/cafe']);
    expect(l.every((x) => x.valor > 0)).toBe(true);
  });
  test('casa em destaque é a de maior falta em % da venda', () => expect(casaEmDestaque(c)).toBe('boteco'));
  test('falta em % da venda', () => {
    expect(percentualDaVenda('boteco', c)).toBeCloseTo(1.89, 2);
    expect(percentualDaVenda('pizzaria', c)).toBeCloseTo(1.31, 2);
  });
  test('falta ou faltam', () => {
    expect([faltaOuFaltam(1.2), faltaOuFaltam(1), faltaOuFaltam(5), faltaOuFaltam(2)]).toEqual(['Falta', 'Falta', 'Faltam', 'Faltam']);
  });
});

test('contas em aberto filtradas por casa e por vencimento', () => {
  expect(contasDa(CONTAS, 'cafe').map((x) => x.nome)).toEqual(['Laticínios Serrano', 'Torrefação Grão Fino', 'Padaria Fornalha']);
  expect(contasDa(CONTAS, 'todas')).toHaveLength(11);
  const paga = CONTAS.map((x) => (x.id === '9' ? { ...x, paga: true } : x));
  expect(contasDa(paga, 'cafe').map((x) => x.nome)).toEqual(['Torrefação Grão Fino', 'Padaria Fornalha']);
});
test('cada casa tem a própria equipe', () => {
  expect(ESCALAS.pizzaria.map((p) => p.funcao)).toContain('Pizzaiolo');
  expect(ESCALAS.cafe.map((p) => p.funcao)).toContain('Barista');
});

test('unidade concorda com a quantidade', async () => {
  const { unidadeDe } = await import('./calculos');
  expect(unidadeDe({ unidade: 'garrafas' }, 1)).toBe('garrafa');
  expect(unidadeDe({ unidade: 'garrafas' }, 2)).toBe('garrafas');
  expect(unidadeDe({ unidade: 'unidades' }, 1)).toBe('unidade');
  expect(unidadeDe({ unidade: 'kg' }, 1)).toBe('kg');
  expect(unidadeDe({ unidade: 'L' }, 1)).toBe('L');
});
