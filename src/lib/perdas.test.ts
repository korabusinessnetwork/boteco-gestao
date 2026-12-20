import { expect, test } from 'vitest';
import { faltaQtd, faltaValor, perdaValor, perdasDaCasa, semanaInicial } from './calculos';
import { insumo } from './dados';
import { lerPerda } from './perdas';

let n = 0;
const id = () => `t${++n}`;
const chope = insumo('boteco', 'chope')!;

test('perdas iniciais da demo entram como explicadas', () => {
  const s = semanaInicial();
  // 2 garrafas de cerveja quebradas, a R$ 190 a caixa com 24.
  expect(perdasDaCasa('boteco', s)).toBe(1583);
});
test('chope descartado na troca de barril sai da falta e vira perda explicada', () => {
  const s = semanaInicial();
  const r = lerPerda('boteco', { item: 'insumo:chope', qtd: '0,5', motivo: 'quebra', observacao: 'Troca de barril' }, '2026-12-19', id);
  expect(Array.isArray(r)).toBe(true);
  const com = { ...s, perdas: [...s.perdas, ...(r as Exclude<typeof r, string>)] };
  expect((r as { qtd: number }[])[0].qtd).toBe(15);
  expect(faltaQtd(chope, s)).toBe(18);
  expect(faltaQtd(chope, com)).toBe(3);
  expect(faltaValor(chope, com)).toBe(4200);
  expect(perdaValor(chope, com)).toBe(21000);
});
test('prato devolvido vira perda de cada insumo da ficha técnica', () => {
  const r = lerPerda('pizzaria', { item: 'prato:101', qtd: '2', motivo: 'erro_producao', observacao: '' }, '2026-12-19', id);
  expect(Array.isArray(r) && r.map((p) => [p.insumo, p.qtd])).toEqual([['mussarela', 0.7], ['farinha', 0.36], ['molho', 0.24], ['caixa', 2]]);
  expect(Array.isArray(r) && r[0].observacao).toBe('2 × Pizza grande de mussarela');
});
test('perda inválida volta com a mensagem e não lança nada', () => {
  const base = { item: 'insumo:chope', qtd: '1', motivo: 'quebra', observacao: '' };
  expect(lerPerda('boteco', { ...base, qtd: '' }, '2026-12-19', id)).toBe('Informe quanto se perdeu, como 1 ou 0,5.');
  expect(lerPerda('boteco', { ...base, qtd: '0' }, '2026-12-19', id)).toBe('Informe quanto se perdeu, como 1 ou 0,5.');
  expect(lerPerda('boteco', { ...base, motivo: 'desconhecido' }, '2026-12-19', id)).toBe('Escolha o motivo.');
  expect(lerPerda('boteco', { ...base, item: 'insumo:mussarela' }, '2026-12-19', id)).toBe('Escolha o que se perdeu.');
  expect(lerPerda('pizzaria', { ...base, item: 'prato:101', qtd: '1,5' }, '2026-12-19', id)).toBe('Prato perdido vai em unidades inteiras, como 1 ou 2.');
});
