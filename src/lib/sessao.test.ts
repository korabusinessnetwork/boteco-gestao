import { expect, test } from 'vitest';
import { Entrada, frase, ler, NovaSenha, perfilDoAcesso, precisaTrocarSenha, semCasa } from './sessao';

test('entrar: e-mail válido e senha preenchida', () => {
  expect(ler(Entrada, { email: ' Sonia@Boteco.com ', senha: 'x' })).toEqual({ email: 'sonia@boteco.com', senha: 'x' });
  expect(ler(Entrada, { email: 'sonia', senha: 'x' })).toMatch(/e-mail do seu login/);
  expect(ler(Entrada, { email: 'sonia@boteco.com', senha: '' })).toBe('Escreva a senha.');
});
test('senha nova: 8 a 72 caracteres e as duas iguais', () => {
  expect(ler(NovaSenha, { senha: 'curta', repetir: 'curta' })).toMatch(/8 caracteres/);
  expect(ler(NovaSenha, { senha: 'senhaboa1', repetir: 'senhaboa2' })).toMatch(/não são iguais/);
  expect(ler(NovaSenha, { senha: 'senhaboa1', repetir: 'senhaboa1' })).toMatchObject({ senha: 'senhaboa1' });
  // 72 bytes: 40 letras com acento passam de 72.
  expect(ler(NovaSenha, { senha: 'ã'.repeat(40), repetir: 'ã'.repeat(40) })).toMatch(/longa demais/);
});
test('erro do servidor vira frase, sem repetir e-mail', () => {
  expect(frase('invalid_credentials', 'Invalid login credentials')).toBe('E-mail ou senha não conferem. Confira e tente de novo.');
  expect(frase('same_password')).toMatch(/diferente da provisória/);
  expect(frase(undefined, 'Failed to fetch')).toMatch(/Sem conexão/);
  expect(frase('x', 'sonia@boteco.com qualquer')).not.toMatch(/sonia/);
});
test('senha provisória pede troca', () => {
  expect([precisaTrocarSenha({ trocar_senha: true }), precisaTrocarSenha({ trocar_senha: false }), precisaTrocarSenha(undefined)]).toEqual([true, false, false]);
});
test('perfil vem do banco: cargo, permissões conhecidas e casa do app', () => {
  const p = perfilDoAcesso({ tenant_id: '00000000-0000-4000-8000-000000000001', grupo: 'G', membro_id: '00000000-0000-4000-8000-000000000002',
    nome: 'Rodrigo', dono: false, cargo: 'Gerente', permissoes: ['contar', 'todasAsCasas', 'inventada'], casas: ['outra', 'boteco'] });
  expect(p).toEqual({ id: '00000000-0000-4000-8000-000000000002', nome: 'Rodrigo', dono: false, casa: 'boteco', cargo: 'Gerente', permissoes: ['contar', 'todasAsCasas'] });
});
test('sem casa e sem Ver as 3 casas, fica sem acesso; dono e financeiro não', () => {
  const base = { id: 'x', nome: 'N', cargo: 'C' };
  expect(semCasa({ ...base, dono: false, casa: null, permissoes: ['escalas'] })).toBe(true);
  expect(semCasa({ ...base, dono: false, casa: null, permissoes: ['todasAsCasas'] })).toBe(false);
  expect(semCasa({ ...base, dono: true, casa: null, permissoes: [] })).toBe(false);
  expect(semCasa({ ...base, dono: false, casa: 'boteco', permissoes: [] })).toBe(false);
});
