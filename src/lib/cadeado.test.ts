import { expect, test } from 'vitest';
import { alternarTrava, avisoDeTrancado, estaTrancado, primeiroTrancado } from './cadeado';

test('tranca, destranca e acha o item trancado', () => {
  const t = alternarTrava([], 'boteco', 'chope');
  expect(t).toEqual(['boteco/chope']);
  expect(estaTrancado(t, 'boteco', 'chope')).toBe(true);
  expect(estaTrancado(t, 'pizzaria', 'chope')).toBe(false);
  expect(alternarTrava(t, 'boteco', 'chope')).toEqual([]);
  expect(primeiroTrancado(t, [{ casa: 'boteco', insumo: 'picanha' }, { casa: 'boteco', insumo: 'chope' }])).toBe('Chope pilsen');
  expect(primeiroTrancado(t, [{ casa: 'boteco', insumo: 'picanha' }])).toBeNull();
  expect(avisoDeTrancado('Chope pilsen')).toBe('Chope pilsen está trancado. Peça a quem pode destrancar antes de mudar a quantidade.');
});
