import { expect, test } from 'vitest';
import { faltaDaCasa, faltaTotal, horas, lerNumero, resumoContas } from './calculos';
import { CONTAS, ESCALAS, HOJE } from './dados';

test('falta por casa e total fecham', () => {
  expect([faltaDaCasa('centro'), faltaDaCasa('beira'), faltaDaCasa('estacao'), faltaTotal()]).toEqual([330, 850, 190, 1370]);
});
test('lê número brasileiro e recusa texto', () => {
  expect(['1,5', '1.234,50', '0', '2.5', '1.500'].map(lerNumero)).toEqual([1.5, 1234.5, 0, 2.5, 1500]);
  expect(['', 'abc', '-1', '1,2,3'].map(lerNumero)).toEqual([null, null, null, null]);
});
test('contas abertas e atrasadas', () => {
  expect(resumoContas(CONTAS, HOJE)).toEqual({ total: 14740, atrasadas: 1, quantas: 6 });
});
test('horas da semana', () => expect(ESCALAS.beira.map(horas)).toEqual([40, 40, 40, 40, 40, 32]));
