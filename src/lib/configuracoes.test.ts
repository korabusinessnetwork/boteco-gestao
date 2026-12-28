import { expect, test } from 'vitest';
import { CARGOS, cargosQuePodeDar, confirmacaoDaPessoa, FUNCIONARIOS, lerNomeDoCargo, lerPessoa, perfilAtual, perfilDe, perfisDe } from './configuracoes';
import { ESCALAS } from './dados';
import { DONO } from './permissoes';

const achar = (id: string) => FUNCIONARIOS.find((f) => f.id === id)!;
const gerente = perfilDe(achar('gerente-boteco'), CARGOS);
const ok = { cargo: 'garcom', login: 'sim', usuario: 'carla@boteco.com', senha: 'segredo123' };

test('toda a equipe da escala, um gerente por casa e o financeiro', () => {
  expect(FUNCIONARIOS).toHaveLength(Object.values(ESCALAS).flat().length + 4);
  expect(new Set(FUNCIONARIOS.map((f) => f.id)).size).toBe(FUNCIONARIOS.length);
  expect(achar('boteco-sonia')).toMatchObject({ nome: 'Sônia', cargo: 'caixa', usuario: 'sonia@boteco.demo' });
  expect(achar('boteco-carla').usuario).toBeNull();
  for (const f of FUNCIONARIOS) expect(CARGOS.some((c) => c.id === f.cargo)).toBe(true);
});
test('valida cargo, e-mail e senha provisória', () => {
  const carla = achar('boteco-carla');
  expect(lerPessoa(carla, ok, CARGOS, DONO, FUNCIONARIOS)).toMatchObject({ cargo: 'garcom', usuario: 'carla@boteco.com' });
  expect(lerPessoa(carla, { ...ok, usuario: 'carla' }, CARGOS, DONO, FUNCIONARIOS)).toMatch(/e-mail do login/);
  expect(lerPessoa(carla, { ...ok, senha: '123' }, CARGOS, DONO, FUNCIONARIOS)).toMatch(/8 caracteres/);
  expect(lerPessoa(carla, { ...ok, usuario: 'sonia@boteco.demo' }, CARGOS, DONO, FUNCIONARIOS)).toBe('Esse e-mail já é login de outra pessoa.');
  expect(lerPessoa(carla, { ...ok, cargo: 'nao-existe' }, CARGOS, DONO, FUNCIONARIOS)).toBe('Escolha um cargo da lista.');
  expect(lerPessoa(carla, { cargo: 'garcom', login: 'nao' }, CARGOS, DONO, FUNCIONARIOS)).toMatchObject({ usuario: null });
  expect(lerPessoa(achar('financeiro'), { ...ok, cargo: 'gerente' }, CARGOS, DONO, FUNCIONARIOS)).toMatch(/não é de uma casa só/);
  // Quem já tem login muda o cargo sem trocar a senha.
  expect(lerPessoa(achar('boteco-sonia'), { cargo: 'caixa', login: 'sim', usuario: 'sonia@boteco.demo', senha: '' }, CARGOS, DONO, FUNCIONARIOS)).toMatchObject({ cargo: 'caixa' });
});
test('gerente cria login nas 3 casas, mas não dá cargo acima do dele', () => {
  const dar = cargosQuePodeDar(gerente, CARGOS).map((c) => c.id);
  expect(dar).toContain('garcom');
  expect(dar).toContain('gerente');
  expect(dar).not.toContain('financeiro');
  expect(lerPessoa(achar('pizzaria-julia'), { ...ok, usuario: 'julia@boteco.com' }, CARGOS, gerente, FUNCIONARIOS)).toMatchObject({ usuario: 'julia@boteco.com' });
  expect(lerPessoa(achar('pizzaria-julia'), { ...ok, cargo: 'financeiro' }, CARGOS, gerente, FUNCIONARIOS)).toBe('Escolha um cargo da lista.');
});
test('o pop-up explica o que muda para a pessoa', () => {
  const carla = achar('boteco-carla');
  const depois = lerPessoa(carla, ok, CARGOS, DONO, FUNCIONARIOS) as typeof carla;
  expect(confirmacaoDaPessoa(carla, depois, CARGOS, true)).toEqual({ titulo: 'Criar o login de Carla?',
    texto: 'O cargo passa de Garçonete para Garçom, com as permissões dele. Entra com carla@boteco.com e a senha provisória, e troca a senha no primeiro acesso.' });
  expect(confirmacaoDaPessoa(carla, carla, CARGOS, false)).toBeNull();
  const helena = achar('financeiro');
  expect(confirmacaoDaPessoa(helena, { ...helena, usuario: null }, CARGOS, false)?.texto).toBe('Helena deixa de entrar no app.');
});
test('perfil em uso acompanha a mudança, e quem perde o login volta ao dono', () => {
  const sonia = perfisDe(FUNCIONARIOS, CARGOS).find((p) => p.id === 'boteco-sonia')!;
  const semLogin = FUNCIONARIOS.map((f) => (f.id === 'boteco-sonia' ? { ...f, usuario: null } : f));
  expect(perfilAtual(sonia, semLogin, CARGOS)).toBe(DONO);
  const caixaComPerda = CARGOS.map((c) => (c.id === 'caixa' ? { ...c, permissoes: [...c.permissoes, 'lancarPerda' as const] } : c));
  expect(perfilAtual(sonia, FUNCIONARIOS, caixaComPerda).permissoes).toContain('lancarPerda');
});
test('nome de cargo', () => {
  expect(lerNomeDoCargo('  Chefe de cozinha ', CARGOS)).toEqual({ nome: 'Chefe de cozinha' });
  expect(lerNomeDoCargo('garçom', CARGOS)).toBe('Já existe um cargo com esse nome.');
  expect(lerNomeDoCargo('x', CARGOS)).toMatch(/nome do cargo/);
});
