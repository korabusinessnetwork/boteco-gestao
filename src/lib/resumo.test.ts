import { expect, test } from 'vitest';
import { semanaInicial } from './calculos';
import { CONTAS, HOJE } from './dados';
import { resumoSemanal } from './resumo';

test('resumo da semana para o dono', () => {
  const t = resumoSemanal(semanaInicial(), CONTAS, [], HOJE);
  expect(t).toContain('Faltam R$\u00a01.490 em estoque nas 3 casas.');
  expect(t).toContain('• Boteco 1538: R$\u00a0860, 1,9% da venda (acima da meta). Maior item: picanha, R$\u00a0375.');
  expect(t).toContain('Contas atrasadas: 2, R$\u00a0876.');
  expect(t).toContain('Compras grandes a fazer: chope pilsen do Boteco 1538, R$\u00a02.520');
  expect(t.split('\n')[3]).toContain('Boteco 1538');
  expect(t).not.toMatch(/sumi|—/);
});
test('sem atraso e sem compra grande, o resumo diz isso', () => {
  const pagas = CONTAS.map((c) => ({ ...c, paga: true }));
  expect(resumoSemanal(semanaInicial(), pagas, [], HOJE)).toContain('Nenhuma conta atrasada. Em aberto: R$\u00a00.');
});
