import { expect, test } from 'vitest';
import { atencaoDa } from './atencao';
import { semanaInicial } from './calculos';
import { HOJE, type CasaId } from './dados';
import { estadoInicial, type Estado } from './estado';

const de = (c: CasaId, mudar: Partial<Estado> = {}) => atencaoDa({ ...estadoInicial(), ...mudar }, semanaInicial(), HOJE, c);
const texto = (c: CasaId, mudar: Partial<Estado> = {}) => de(c, mudar).map((a) => `${a.titulo}. ${a.detalhe}`).join('\n');

test('cada casa mostra estoque, perdas, contas, vendas e equipe, nessa ordem', () => {
  expect(de('boteco').map((a) => a.id)).toEqual(['meta', 'minimo', 'perdas', 'vencem', 'vendas', 'escala', 'tarefas']);
  expect(de('pizzaria').map((a) => a.area)).toEqual(['Estoque', 'Estoque', 'Perdas', 'Contas', 'Contas', 'Vendas', 'Equipe']);
});

test('números com contexto', () => {
  const b = texto('boteco');
  expect(b).toContain('Falta de 1,9% da venda, acima da meta de 1%. O que mais pesa: Picanha, R$\u00a0375.');
  expect(b).toContain('3 itens abaixo do mínimo, sem pedido');
  expect(b).toContain('Motivo: quebra ou descarte.');
  expect(b).toContain('1 tarefa atrasada');
  expect(texto('pizzaria')).toContain('R$\u00a0480 em contas atrasadas. Gás Pampa.');
  expect(texto('cafe')).toContain('R$\u00a03.180 vencem até 26/12. 2 contas, a primeira em 20/12.');
  expect(texto('cafe')).not.toContain('turno');
  for (const c of ['boteco', 'pizzaria', 'cafe'] as const) expect(texto(c)).not.toMatch(/sumi|somem|—|–/);
});

test('o que foi resolvido sai da lista', () => {
  const e = estadoInicial();
  const comprados = ['boteco/chope', 'boteco/picanha', 'boteco/batata'];
  const contas = e.contas.map((x) => ({ ...x, paga: true }));
  const tarefas = e.tarefas.map((t) => ({ ...t, feita: true }));
  const ids = de('boteco', { comprados, contas, tarefas, vendas: { boteco: {} } }).map((a) => a.id);
  expect(ids).toEqual(['meta', 'perdas', 'escala']);
});

test('recontagem pedida aparece até o gerente fechar', () => {
  const a = de('boteco', { recontagens: [{ casa: 'boteco', insumo: 'chope' }] });
  expect(a.find((x) => x.id === 'recontagem')).toMatchObject({ titulo: 'Recontagem pedida, esperando o gerente', detalhe: 'Chope pilsen.' });
});

test('transferência que chegou com diferença aparece para o dono', () => {
  const t = { id: 't', origem: 'pizzaria' as const, destino: 'boteco' as const, insumo: 'refri', qtd: 12, enviadaEm: HOJE };
  expect(texto('boteco', { transferencias: [{ ...t, recebida: 10, recebidaEm: HOJE }] }))
    .toContain('Transferência chegou com diferença. Refrigerante 2 L da Grammo Pizzaria: enviadas 12 garrafas, chegaram 10 garrafas, faltaram 2 garrafas.');
  expect(de('boteco', { transferencias: [{ ...t, recebida: 12, recebidaEm: HOJE }] }).map((a) => a.id)).not.toContain('transferencia');
  expect(de('pizzaria', { transferencias: [{ ...t, recebida: 10, recebidaEm: HOJE }] }).map((a) => a.id)).not.toContain('transferencia');
});
