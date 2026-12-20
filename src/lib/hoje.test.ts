import { expect, test } from 'vitest';
import { semanaInicial } from './calculos';
import { HOJE } from './dados';
import { estadoInicial, type Estado } from './estado';
import { pendencias } from './hoje';
import { PERFIS } from './permissoes';

const como = (id: string, mudar: Partial<Estado> = {}): Estado => ({ ...estadoInicial(), perfil: PERFIS.find((p) => p.id === id)!, ...mudar });
const ids = (e: Estado) => pendencias(e, semanaInicial(), HOJE).map((p) => p.id);
const textos = (e: Estado) => pendencias(e, semanaInicial(), HOJE).map((p) => `${p.titulo}. ${p.detalhe}`).join('\n');

test('dono vê contas até hoje e casas acima da meta', () => {
  const t = textos(como('dono'));
  expect(ids(como('dono'))).toEqual(['contas', 'meta', 'tarefas']);
  expect(t).toMatch(/em contas para pagar até hoje\. 2 atrasadas/);
  expect(t).toContain('3 casas com falta de itens no estoque acima da meta');
  expect(t).toContain('Boteco 1538, 1,9%');
  expect(t).not.toMatch(/sumi|—/);
});

test('recontagem pedida aparece para o dono e para o gerente daquela casa', () => {
  const recontagens = [{ casa: 'boteco' as const, insumo: 'chope' }];
  expect(textos(como('dono', { recontagens }))).toContain('Recontagem pedida no Boteco 1538, esperando o gerente');
  const g = pendencias(como('gerente-boteco', { recontagens }), semanaInicial(), HOJE);
  expect(g[0]).toMatchObject({ id: 'recontagem', titulo: 'O dono pediu recontagem de 1 item', link: '/contar' });
  expect(ids(como('gerente-pizzaria', { recontagens }))).not.toContain('recontagem');
});

test('gerente vê só a casa dele: compras, escala e vendas a importar', () => {
  const e = como('gerente-boteco', { transferencias: [] }); // a transferência cita a origem, testada abaixo
  expect(ids(e)).toEqual(expect.arrayContaining(['comprar', 'vendas']));
  expect(textos(e)).not.toMatch(/Pizzaria|Adora/);
});

test('pedido feito sai de "sem pedido" e vira "esperando chegar"', () => {
  const antes = pendencias(como('gerente-boteco'), semanaInicial(), HOJE).find((p) => p.id === 'comprar')!;
  const e = como('gerente-boteco', { comprados: ['boteco/chope'] });
  const t = textos(e);
  expect(t).toContain('1 pedido feito, esperando chegar');
  expect(t).toContain('Chope pilsen (Chope Sul)');
  const depois = pendencias(e, semanaInicial(), HOJE).find((p) => p.id === 'comprar');
  expect(depois?.titulo ?? '').not.toBe(antes.titulo);
});

test('contagem começada e não fechada pede para continuar', () => {
  const e = como('gerente-boteco', { contagem: { boteco: { chope: '1' } } });
  expect(textos(e)).toMatch(/Contagem começada e ainda não fechada\. Faltam \d+ itens/);
  expect(ids({ ...e, fechadas: ['boteco'] })).not.toContain('contagem');
});

test('vendas importadas e contas pagas saem da lista', () => {
  const base = estadoInicial();
  const pagas = base.contas.map((c) => ({ ...c, paga: true }));
  expect(ids(como('financeiro'))).toEqual(['contas']);
  expect(ids(como('financeiro', { contas: pagas }))).toEqual([]);
  expect(ids(como('gerente-boteco', { vendas: { boteco: {} } }))).not.toContain('vendas');
});

test('tarefas: o gerente vê as atrasadas e as de hoje da casa, o dono as atrasadas que pediu', () => {
  const g = pendencias(como('gerente-boteco'), semanaInicial(), HOJE).find((p) => p.id === 'tarefas')!;
  expect(g.titulo).toBe('2 tarefas da casa: 1 atrasada e 1 para hoje');
  expect(g.detalhe).toContain('Limpar a chopeira e conferir a pressão do barril (Gerente do Boteco 1538)');
  const d = pendencias(como('dono'), semanaInicial(), HOJE).find((p) => p.id === 'tarefas')!;
  expect(d.titulo).toBe('2 tarefas que você pediu: 2 atrasadas');
  expect(d.detalhe).toContain('(Adora Rest Café)');
  const feitas = estadoInicial().tarefas.map((t) => ({ ...t, feita: true }));
  expect(ids(como('dono', { tarefas: feitas }))).not.toContain('tarefas');
  expect(ids(como('financeiro'))).not.toContain('tarefas');
});

test('gerente do destino vê a transferência chegando; a origem não', () => {
  expect(textos(como('gerente-boteco'))).toContain('1 transferência chegando de outra casa. Refrigerante 2 L, 12 garrafas da Grammo Pizzaria. Confira o que chegou e confirme.');
  expect(ids(como('gerente-pizzaria'))).not.toContain('transferencias');
  expect(ids(como('gerente-boteco', { transferencias: [] }))).not.toContain('transferencias');
});
