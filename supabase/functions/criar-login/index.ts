// Cria o login (e-mail e senha provisória) de uma pessoa da equipe (ADR-006).
// Quem pede manda o próprio token. O banco confere a permissão Criar login e o cargo, com o login de quem pede.
// A chave de serviço só existe aqui, no servidor, e só cria o usuário no Auth.
// Nada de dado pessoal nem senha em log.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const Pedido = z.object({
  tenant_id: z.string().uuid(),
  nome: z.string().trim().min(2, 'Escreva o nome.').max(60, 'O nome passa de 60 caracteres.'),
  email: z.string().trim().toLowerCase().email('Escreva o e-mail do login, como sonia@boteco.com.').max(254),
  senha: z.string().min(8, 'A senha provisória precisa de pelo menos 8 caracteres.').max(72, 'A senha passa de 72 caracteres.'),
  cargo_id: z.string().uuid(),
  casas: z.array(z.string().uuid()).max(20),
  funcionario_id: z.string().uuid().optional(),
});

/** Origem do app, configurada no painel do Supabase (Edge Functions > Secrets). Sem ela, nenhum navegador chama. */
const origem = Deno.env.get('APP_ORIGIN') ?? '';
const cabecalhos = {
  'Access-Control-Allow-Origin': origem,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const responder = (status: number, corpo: Record<string, unknown>) => new Response(JSON.stringify(corpo), { status, headers: cabecalhos });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabecalhos });
  if (req.method !== 'POST') return responder(405, { erro: 'Use POST.' });
  const token = req.headers.get('Authorization');
  if (!token?.startsWith('Bearer ')) return responder(401, { erro: 'Entre no app de novo.' });

  let corpo: unknown;
  try { corpo = await req.json(); } catch { return responder(400, { erro: 'Pedido sem dados.' }); }
  const lido = Pedido.safeParse(corpo);
  if (!lido.success) return responder(400, { erro: lido.error.issues[0].message });
  const p = lido.data;

  const url = Deno.env.get('SUPABASE_URL')!;
  const comoQuemPede = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: token } }, auth: { persistSession: false },
  });
  // 1. O banco diz se quem pede pode dar esse cargo nessas casas. Assim não sobra usuário solto no Auth.
  const { data: pode, error: erroPode } = await comoQuemPede.rpc('pode_criar_login', { p_tenant: p.tenant_id, p_cargo: p.cargo_id, p_casas: p.casas });
  if (erroPode || pode !== true) return responder(403, { erro: 'Você não pode criar login com esse cargo.' });

  // 2. Cria o usuário no Auth com a chave de serviço. A pessoa troca a senha no primeiro acesso.
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: criado, error: erroCriar } = await admin.auth.admin.createUser({
    email: p.email, password: p.senha, email_confirm: true, user_metadata: { trocar_senha: true },
  });
  if (erroCriar || !criado.user) {
    const repetido = erroCriar?.message?.toLowerCase().includes('already');
    return responder(repetido ? 409 : 500, { erro: repetido ? 'Esse e-mail já tem login.' : 'Não deu para criar o login. Tente de novo.' });
  }

  // 3. Grava o vínculo com o login de quem pede: o banco confere tudo de novo. Se recusar, o usuário criado sai.
  const { data: membro, error: erroVinculo } = await comoQuemPede.rpc('registrar_membro', {
    p_tenant: p.tenant_id, p_user: criado.user.id, p_nome: p.nome, p_cargo: p.cargo_id, p_casas: p.casas,
    p_funcionario: p.funcionario_id ?? null,
  });
  if (erroVinculo) {
    await admin.auth.admin.deleteUser(criado.user.id);
    return responder(403, { erro: 'Você não pode criar login com esse cargo.' });
  }
  return responder(201, { membro_id: membro });
});
