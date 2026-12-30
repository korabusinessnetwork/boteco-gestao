// Login, troca da senha provisória e leitura do acesso de quem entrou (ADR-006).
// Toda chamada ao Supabase passa por aqui e trata .error. Nada de log com e-mail ou senha.
import { z } from 'zod';
import { CASAS, type CasaId } from './dados';
import { PERMISSOES, type Perfil, type Permissao } from './permissoes';
import { supabase } from './supabase';

/** O login guarda no máximo 72 bytes: letra com acento conta como 2. */
const cabe72 = (s: string) => new TextEncoder().encode(s).length <= 72;
const Email = z.string().trim().toLowerCase().email('Escreva o e-mail do seu login, como sonia@boteco.com.').max(254);
export const Entrada = z.object({ email: Email, senha: z.string().min(1, 'Escreva a senha.').max(72, 'A senha passa de 72 caracteres.') });
export const NovaSenha = z.object({
  senha: z.string().min(8, 'A senha nova precisa de pelo menos 8 caracteres.').refine(cabe72, 'A senha está longa demais. Use até 72 letras sem acento.'),
  repetir: z.string(),
}).refine((x) => x.senha === x.repetir, { message: 'As duas senhas não são iguais. Digite de novo.', path: ['repetir'] });

/** Primeira mensagem de erro do Zod, ou os dados lidos. */
export function ler<T>(esquema: z.ZodType<T>, dados: unknown): T | string {
  const r = esquema.safeParse(dados);
  return r.success ? r.data : r.error.issues[0].message;
}

/** Erro do Supabase em frase para o gerente, sem repetir e-mail nem senha. */
export function frase(codigo: string | undefined, mensagem = ''): string {
  const m = `${codigo ?? ''} ${mensagem}`.toLowerCase();
  if (m.includes('invalid_credentials') || m.includes('invalid login')) return 'E-mail ou senha não conferem. Confira e tente de novo.';
  if (m.includes('same_password') || m.includes('different from the old')) return 'A senha nova precisa ser diferente da provisória.';
  if (m.includes('reauthentication')) return 'Por segurança, saia e entre de novo com a senha provisória antes de trocar.';
  if (m.includes('weak_password')) return 'Essa senha é fraca. Use pelo menos 8 caracteres, com letras e números.';
  if (m.includes('rate') || m.includes('too many')) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  if (m.includes('fetch') || m.includes('network')) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  return 'Não deu certo. Tente de novo.';
}

export type Resultado = { ok: true } | { ok: false; erro: string };

export async function entrar(dados: unknown): Promise<Resultado> {
  const d = ler(Entrada, dados);
  if (typeof d === 'string') return { ok: false, erro: d };
  const { error } = await supabase!.auth.signInWithPassword({ email: d.email, password: d.senha });
  return error ? { ok: false, erro: frase(error.code, error.message) } : { ok: true };
}

export async function sair(): Promise<Resultado> {
  // Sai só deste aparelho: o login segue aberto no celular de outra pessoa da casa, se houver.
  const { error } = await supabase!.auth.signOut({ scope: 'local' });
  return error ? { ok: false, erro: frase(error.code, error.message) } : { ok: true };
}

/** Troca a senha provisória e tira a marca de "trocar no primeiro acesso". */
export async function trocarSenha(dados: unknown): Promise<Resultado> {
  const d = ler(NovaSenha, dados);
  if (typeof d === 'string') return { ok: false, erro: d };
  const { error } = await supabase!.auth.updateUser({ password: d.senha, data: { trocar_senha: false } });
  return error ? { ok: false, erro: frase(error.code, error.message) } : { ok: true };
}

/** A pessoa ainda está com a senha provisória que o dono ou o gerente criou. */
export const precisaTrocarSenha = (metadados: Record<string, unknown> | undefined) => metadados?.trocar_senha === true;

const Acesso = z.object({
  tenant_id: z.string().uuid(), grupo: z.string(), membro_id: z.string().uuid(), nome: z.string(),
  dono: z.boolean(), cargo: z.string(), permissoes: z.array(z.string()), casas: z.array(z.string()),
});
export type Acesso = z.infer<typeof Acesso>;

/** Quem não é dono, não vê as 3 casas e não tem casa ligada ao app fica sem acesso: não dá para saber que casa mostrar. */
export const semCasa = (p: Perfil) => !p.dono && !p.casa && !p.permissoes.includes('todasAsCasas');

/** Perfil do app a partir do que o banco diz. Permissão desconhecida e casa sem código do app ficam de fora. */
export function perfilDoAcesso(a: Acesso): Perfil {
  const validas = new Set(PERMISSOES.map((p) => p.id));
  const casa = a.casas.find((c): c is CasaId => CASAS.some((x) => x.id === c)) ?? null;
  return { id: a.membro_id, nome: a.nome, dono: a.dono, casa, cargo: a.cargo,
    permissoes: a.permissoes.filter((p): p is Permissao => validas.has(p as Permissao)) };
}

/** Acesso de quem entrou. Sem membro ativo, volta null: o app mostra "sem acesso". */
export async function lerAcesso(): Promise<{ ok: true; acesso: Acesso | null } | { ok: false; erro: string }> {
  const { data, error } = await supabase!.rpc('meu_acesso');
  if (error) return { ok: false, erro: frase(error.code, error.message) };
  const linhas = z.array(Acesso).safeParse(data);
  if (!linhas.success) return { ok: false, erro: 'O servidor respondeu algo inesperado. Tente de novo.' };
  return { ok: true, acesso: linhas.data[0] ?? null };
}
