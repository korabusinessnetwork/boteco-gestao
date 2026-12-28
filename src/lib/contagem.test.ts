import { expect, test } from 'vitest';
import { contadosIniciais, faltaDaCasa, faltaTotal, semanaInicial } from './calculos';
import { fecharContagem, itensParaContar } from './contagem';

const c = contadosIniciais();
const semana = (contados: typeof c) => ({ ...semanaInicial(), contados });

test('sem recontagem pedida, conta todos os insumos da casa', () => {
  expect(itensParaContar('boteco', []).map((i) => i.id)).toEqual(['chope', 'cerveja', 'cachaca', 'picanha', 'batata', 'coalho', 'limao', 'refri']);
});
test('com recontagem pedida, conta só o que o dono pediu', () => {
  const r = [{ casa: 'boteco' as const, insumo: 'picanha' }, { casa: 'cafe' as const, insumo: 'cafe' }];
  expect(itensParaContar('boteco', r).map((i) => i.id)).toEqual(['picanha']);
});
test('fechar a recontagem da picanha muda a falta da casa e do total', () => {
  const novo = fecharContagem(c, 'boteco', { picanha: '13,2' });
  expect(novo.boteco.picanha).toBe(13.2);
  expect(faltaDaCasa('boteco', semana(novo))).toBe(86000 - 37500);
  expect(faltaTotal(semana(novo))).toBe(148970 - 37500);
  expect(c.boteco.picanha).toBe(8.2);
});
test('quantidade digitada na embalagem vira unidade base', () => {
  const novo = fecharContagem(c, 'boteco', { chope: '1' });
  expect(novo.boteco.chope).toBe(30);
  expect(faltaDaCasa('boteco', semana(novo))).toBe(86000 - 25200);
});
test('texto inválido não fecha nada', () => {
  expect(() => fecharContagem(c, 'boteco', { picanha: 'abc' })).toThrow();
});

test('item trancado fica como está ao fechar a contagem', () => {
  const c = { boteco: { chope: 60, picanha: 10 } } as unknown as Parameters<typeof fecharContagem>[0];
  const novo = fecharContagem(c, 'boteco', { chope: '0', picanha: '2' }, ['boteco/chope']);
  expect(novo.boteco.chope).toBe(60);
  expect(novo.boteco.picanha).toBe(2);
});
