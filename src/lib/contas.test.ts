import { expect, test } from 'vitest';
import { lancarFixas, lerConta, limitesDoMes, mesesPagos, nomeDoMes, novaFixa, pagasDa, pagasEntre, quandoVence, vencimentoNoMes } from './contas';
import { CONTAS, FIXAS } from './dados';

const seq = () => { let n = 0; return () => `id${++n}`; };
const base = { nome: 'Internet', casa: 'boteco', vencimento: '2026-12-25', valor: '120,50' };

test('valida o formulário e aponta o campo com erro', () => {
  expect(lerConta(base)).toEqual({ nome: 'Internet', casa: 'boteco', vencimento: '2026-12-25', valor: 120.5, fixa: false });
  expect(lerConta({ ...base, fixa: 'sim' })).toMatchObject({ fixa: true });
  expect(lerConta({ ...base, nome: ' ' })).toEqual({ erro: 'Escreva o fornecedor ou o nome da conta.', campo: 'nome' });
  expect(lerConta({ ...base, vencimento: '' })).toEqual({ erro: 'Escolha o dia do vencimento.', campo: 'vencimento' });
  expect(lerConta({ ...base, valor: '0' })).toMatchObject({ campo: 'valor' });
  expect(lerConta({ ...base, casa: 'outra' })).toMatchObject({ campo: 'casa' });
  expect(lerConta({ nome: 'Luz', casa: 'cafe' })).toMatchObject({ campo: 'vencimento' });
});

test('dia que o mês não tem vence no último dia', () => {
  expect(vencimentoNoMes(31, '2027-02-01')).toBe('2027-02-28');
  expect(vencimentoNoMes(31, '2028-02-01')).toBe('2028-02-29');
  expect(vencimentoNoMes(31, '2027-04-01')).toBe('2027-04-30');
  expect(vencimentoNoMes(10, '2027-01-01')).toBe('2027-01-10');
  expect(quandoVence(31)).toBe('Todo dia 31, ou no último dia do mês');
});

test('a primeira conta é a do próximo vencimento, nunca uma já atrasada', () => {
  const c = lerConta({ ...base, fixa: 'sim' }) as Exclude<ReturnType<typeof lerConta>, { erro: string }>;
  const deste = novaFixa(c, '2026-12-19', seq());
  expect(deste.conta).toMatchObject({ vencimento: '2026-12-25', fixa: deste.fixa.id, valor: 120.5 });
  const passou = novaFixa({ ...c, vencimento: '2026-12-10' }, '2026-12-19', seq());
  expect(passou.conta.vencimento).toBe('2027-01-10');
  expect(passou.fixa).toMatchObject({ dia: 10, lancadaAte: '2027-01-01' });
});

test('cada mês lança uma vez só, e a conta apagada não volta', () => {
  expect(lancarFixas(FIXAS, '2026-12-19', seq()).novas).toEqual([]);
  const jan = lancarFixas(FIXAS, '2027-01-03', seq());
  expect(jan.novas).toEqual([{ id: 'id1', casa: 'pizzaria', nome: 'Aluguel', valor: 6500, vencimento: '2027-01-22', paga: false, fixa: 'f1' }]);
  expect(lancarFixas(jan.fixas, '2027-01-20', seq()).novas).toEqual([]);
});

test('contas pagas filtram por casa, mês e período', () => {
  const todas = pagasDa(CONTAS, 'todas');
  expect(todas.map((c) => c.pagaEm)).toEqual(['2026-12-12', '2026-12-05', '2026-12-04', '2026-11-27', '2026-11-21']);
  expect(pagasDa(CONTAS, 'boteco').map((c) => c.id)).toEqual(['16', '13']);
  expect(mesesPagos(CONTAS, '2026-12-19')).toEqual(['2026-12', '2026-11']);
  expect(mesesPagos([], '2027-01-05')).toEqual(['2027-01']);
  expect(limitesDoMes('2027-02')).toEqual(['2027-02-01', '2027-02-28']);
  expect(pagasEntre(todas, ...limitesDoMes('2026-12')).length).toBe(3);
  expect(pagasEntre(todas, '2026-11-25', '2026-12-04').map((c) => c.id)).toEqual(['14', '13']);
  expect(nomeDoMes('2026-12')).toBe('dezembro de 2026');
});
