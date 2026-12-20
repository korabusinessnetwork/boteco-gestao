import { expect, test } from 'vitest';
import { insumo } from './dados';
import { novaEntrada } from './compras';
import { buscarFichas, custear, FICHAS, lerAlvo, lerFicha, porcento, unidadeDeUso } from './fichas';

const ficha = (nome: string) => FICHAS.find((f) => f.nome === nome)!;
let n = 0;
const codigo = () => `n${++n}`;

test('chope 300 ml custa R$ 4,20 e passa do CMV alvo de 30%', () => {
  const c = custear(ficha('Chope 300 ml'), 0.3);
  expect(c.total).toBeCloseTo(4.2);
  expect(c.cmv).toBeCloseTo(0.35);
  expect(c.acima).toBe(true);
  // Preço sugerido = custo ÷ CMV alvo.
  expect(c.sugerido).toBeCloseTo(14);
  expect(c.linhas[0]).toMatchObject({ unidade: 'ml', qtdUso: 300 });
});
test('pizza grande de calabresa soma os 5 insumos pelo preço de compra', () => {
  const c = custear(ficha('Pizza grande de calabresa'), 0.3);
  expect(c.linhas.map((l) => [l.insumo.id, l.qtdUso, l.unidade])).toEqual([
    ['mussarela', 200, 'g'], ['calabresa', 180, 'g'], ['farinha', 180, 'g'], ['molho', 120, 'g'], ['caixa', 1, 'un']]);
  // 7,60 + 5,40 + 1,008 + 1,05 + 1,80
  expect(c.total).toBeCloseTo(16.858);
  expect(c.acima).toBe(false);
});
test('custo segue o último preço de compra lançado', () => {
  const chope = insumo('boteco', 'chope')!;
  const c = custear(ficha('Chope 300 ml'), 0.3, [novaEntrada(chope, 1, 480)]);
  // Barril de 30 L a R$ 480 = R$ 16 o litro.
  expect(c.total).toBeCloseTo(4.8);
});
test('CMV alvo maior tira o prato do aviso', () => {
  expect(custear(ficha('Chope 300 ml'), 0.36).acima).toBe(false);
});
test('custo por porção divide pelo rendimento', () => {
  const c = custear({ ...ficha('Pizza grande de calabresa'), porcoes: 8 }, 0.3);
  expect(c.porPorcao).toBeCloseTo(16.858 / 8);
});
test('unidade de uso: grama, ml ou unidade', () => {
  expect(unidadeDeUso(insumo('boteco', 'picanha')!).nome).toBe('g');
  expect(unidadeDeUso(insumo('boteco', 'cachaca')!).nome).toBe('ml');
  expect(unidadeDeUso(insumo('boteco', 'cerveja')!).nome).toBe('un');
});
test('busca sem acento mostra no máximo dois e conta o resto', () => {
  const r = buscarFichas(FICHAS, 'PIZZA');
  expect(r.mostrar).toHaveLength(2);
  expect(r.mais).toBe(1);
  expect(buscarFichas(FICHAS, 'cafe').mostrar).toHaveLength(0);
  expect(buscarFichas(FICHAS, 'pão de').mostrar.map((f) => f.nome)).toEqual(['Porção de pão de queijo']);
  expect(buscarFichas(FICHAS, 'porcao de pao').mais).toBe(0);
  expect(buscarFichas(FICHAS, '  ').mostrar).toEqual([]);
});
test('CMV alvo digitado em %', () => {
  expect(lerAlvo('32')).toBe(0.32);
  expect(lerAlvo('27,5%')).toBe(0.275);
  expect(lerAlvo('0')).toMatch(/entre 5 e 80/);
  expect(lerAlvo('abc')).toMatch(/entre 5 e 80/);
  expect(porcento(0.275)).toBe('27,5%');
  expect(porcento(0.3)).toBe('30%');
});
test('ficha nova grava na unidade base e ignora linha vazia', () => {
  const r = lerFicha('boteco', { nome: 'Picanha na chapa', preco: '89,90', porcoes: '1',
    linhas: [{ insumo: 'picanha', qtd: '300' }, { insumo: 'batata', qtd: '250' }, { insumo: '', qtd: '' }] }, FICHAS, codigo);
  expect(typeof r).toBe('object');
  expect(r).toMatchObject({ casa: 'boteco', preco: 89.9, porcoes: 1, ficha: { picanha: 0.3, batata: 0.25 }, nova: true });
});
test('ficha nova inválida volta com a mensagem', () => {
  const base = { nome: 'Picanha na chapa', preco: '89,90', porcoes: '1', linhas: [{ insumo: 'picanha', qtd: '300' }] };
  expect(lerFicha('boteco', { ...base, nome: 'Pi' }, FICHAS, codigo)).toMatch(/Dê um nome/);
  expect(lerFicha('boteco', { ...base, preco: '0' }, FICHAS, codigo)).toMatch(/preço de venda/);
  expect(lerFicha('boteco', { ...base, preco: '8990' }, FICHAS, codigo)).toMatch(/passa de R\$ 5.000/);
  expect(lerFicha('boteco', { ...base, linhas: [{ insumo: 'picanha', qtd: '300000' }] }, FICHAS, codigo)).toMatch(/passa de 50 kg/);
  expect(lerFicha('boteco', { ...base, porcoes: '1,5' }, FICHAS, codigo)).toMatch(/porções inteiras/);
  expect(lerFicha('boteco', { ...base, nome: 'chope 300 ML' }, FICHAS, codigo)).toMatch(/Já existe/);
  expect(lerFicha('boteco', { ...base, linhas: [] }, FICHAS, codigo)).toMatch(/pelo menos um insumo/);
  expect(lerFicha('boteco', { ...base, linhas: [{ insumo: 'picanha', qtd: '' }] }, FICHAS, codigo)).toMatch(/quantidade de picanha/);
  expect(lerFicha('boteco', { ...base, linhas: [{ insumo: 'mussarela', qtd: '10' }] }, FICHAS, codigo)).toMatch(/Escolha o insumo da linha 1/);
  expect(lerFicha('boteco', { ...base, linhas: [{ insumo: 'picanha', qtd: '1' }, { insumo: 'picanha', qtd: '2' }] }, FICHAS, codigo)).toMatch(/duas vezes/);
});
