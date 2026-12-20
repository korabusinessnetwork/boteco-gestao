import { expect, test } from 'vitest';
import { HOJE } from './dados';
import { atrasada, lerTarefa, nomeDoResponsavel, ordenar, podeApagar, responsaveis, TAREFAS } from './tarefas';

const id = () => 'nova';
const ok = { titulo: '  Limpar a coifa  ', responsavel: 'pessoa:Ana', prazo: '2026-12-22' };

test('lê a tarefa válida, sem espaço sobrando e ainda aberta', () => {
  expect(lerTarefa('boteco', ok, 'gerente-boteco', HOJE, id)).toEqual(
    { id: 'nova', casa: 'boteco', titulo: 'Limpar a coifa', responsavel: 'pessoa:Ana', pediu: 'gerente-boteco', prazo: '2026-12-22', feita: false });
});

test('previne o erro: texto curto, prazo no passado e pessoa de outra casa', () => {
  expect(lerTarefa('boteco', { ...ok, titulo: 'ok' }, 'dono', HOJE, id)).toMatch(/^Escreva o que precisa ser feito/);
  expect(lerTarefa('boteco', { ...ok, titulo: 'x'.repeat(121) }, 'dono', HOJE, id)).toBe('O texto passa de 120 caracteres. Resuma.');
  expect(lerTarefa('boteco', { ...ok, prazo: '2026-12-18' }, 'dono', HOJE, id)).toBe('O prazo não pode ficar antes de hoje.');
  expect(lerTarefa('boteco', { ...ok, prazo: HOJE }, 'dono', HOJE, id)).not.toBeTypeOf('string');
  expect(lerTarefa('boteco', { ...ok, prazo: '' }, 'dono', HOJE, id)).toBe('Escolha o prazo.');
  expect(lerTarefa('boteco', { ...ok, responsavel: 'pessoa:Rafael' }, 'dono', HOJE, id)).toBe('Escolha quem faz.');
  expect(lerTarefa('boteco', { ...ok, responsavel: '' }, 'dono', HOJE, id)).toBe('Escolha quem faz.');
  expect(lerTarefa('boteco', { titulo: 'Limpar a coifa', prazo: '2026-12-22' }, 'dono', HOJE, id)).toBe('Escolha quem faz.');
});

test('responsáveis são o gerente e a equipe da casa', () => {
  const r = responsaveis('cafe').map((x) => x.nome);
  expect(r[0]).toBe('Gerente do Adora Rest Café');
  expect(r).toContain('Lia, barista');
  expect(nomeDoResponsavel({ casa: 'cafe', responsavel: 'pessoa:Fulano' })).toBe('Pessoa que saiu da equipe');
});

test('atrasada é aberta com prazo antes de hoje, e a lista põe abertas primeiro', () => {
  const [t1, t2, , , t5] = TAREFAS;
  expect(atrasada(t1, HOJE)).toBe(true);
  expect(atrasada(t2, HOJE)).toBe(false);
  expect(atrasada(t5, HOJE)).toBe(false);
  const o = ordenar(TAREFAS);
  expect(o.at(-1)!.feita).toBe(true);
  expect(o[0].prazo <= o[1].prazo).toBe(true);
});

test('o dono apaga qualquer tarefa, o gerente só as que criou', () => {
  const [doDono, doGerente] = TAREFAS;
  expect(podeApagar(doDono, 'dono')).toBe(true);
  expect(podeApagar(doDono, 'gerente-boteco')).toBe(false);
  expect(podeApagar(doGerente, 'gerente-boteco')).toBe(true);
});

test('textos sem travessão e sem "sumiu"', () => {
  expect(JSON.stringify(TAREFAS)).not.toMatch(/sumi|—/);
});
