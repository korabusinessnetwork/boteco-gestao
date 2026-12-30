// Pessoas no banco (ADR-006): quem tem login (membros) e quem está só na escala (funcionarios).
// O e-mail do login fica no Auth, fora do alcance do app: a tela mostra só "Com login".
import type { FunctionsHttpError } from '@supabase/supabase-js';
import type { Funcionario } from '../configuracoes';
import type { Cargo } from '../permissoes';
import { db, fraseDoBanco, gravar, idDaCasa, type Banco } from './base';

/** Marca de "tem login" quando o e-mail não está à mão. */
export const COM_LOGIN = 'login';

/** Quem não tem Criar login recebe só a própria linha: o banco não devolve as outras. */
export async function lerPessoas(b: Banco, cargos: Cargo[]): Promise<Funcionario[] | string> {
  const [m, mc, f] = await Promise.all([
    db().from('membros').select('id, nome, cargo_id, papel').eq('tenant_id', b.tenant).eq('ativo', true).neq('papel', 'dono').order('nome'),
    db().from('membro_casas').select('membro_id, casa_id').eq('tenant_id', b.tenant),
    db().from('funcionarios').select('id, casa_id, nome, funcao, membro_id').eq('tenant_id', b.tenant).eq('ativo', true).order('nome'),
  ]);
  for (const r of [m, mc, f]) if (r.error) return fraseDoBanco(r.error);
  const membros = new Map((m.data ?? []).map((x) => [x.id, x]));
  const porNome = (funcao: string) => cargos.find((c) => c.nome.toLowerCase() === funcao.trim().toLowerCase())?.id ?? '';
  const ligados = new Set<string>();
  const lista: Funcionario[] = (f.data ?? []).flatMap((x): Funcionario[] => {
    const casa = b.casaDe[x.casa_id]; if (!casa) return [];
    const membro = x.membro_id ? membros.get(x.membro_id) : undefined;
    if (membro) { ligados.add(membro.id); return [{ id: membro.id, nome: x.nome, casa, cargo: membro.cargo_id ?? '', usuario: COM_LOGIN, membro: membro.id, funcionario: x.id }]; }
    return [{ id: x.id, nome: x.nome, casa, cargo: porNome(x.funcao), usuario: null, funcionario: x.id }];
  });
  for (const x of m.data ?? []) {
    if (ligados.has(x.id)) continue;
    const casa = (mc.data ?? []).filter((c) => c.membro_id === x.id).map((c) => b.casaDe[c.casa_id]).find(Boolean) ?? null;
    lista.push({ id: x.id, nome: x.nome, casa, cargo: x.cargo_id ?? '', usuario: COM_LOGIN, membro: x.id });
  }
  return lista.sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR'));
}

/** Grava a mudança da pessoa. Devolve a pessoa como ficou, ou a frase do erro. */
export async function salvarPessoaNoBanco(b: Banco, antes: Funcionario, depois: Funcionario, email: string, senha: string, cargos: Cargo[]): Promise<Funcionario | string> {
  const nomeCargo = cargos.find((c) => c.id === depois.cargo)?.nome;
  // Função na escala acompanha o cargo, como na demonstração.
  const funcao = async () => (antes.funcionario && nomeCargo && antes.cargo !== depois.cargo
    ? gravar(() => db().from('funcionarios').update({ funcao: nomeCargo }).eq('id', antes.funcionario!)) : null);

  if (antes.membro && !depois.usuario) {
    const e = await gravar(() => db().rpc('desativar_membro', { p_membro: antes.membro! }));
    if (e) return e;
    // Solta a pessoa da escala do login antigo, para ela poder ganhar outro login depois.
    if (antes.funcionario) {
      const e2 = await gravar(() => db().from('funcionarios').update({ membro_id: null }).eq('id', antes.funcionario!));
      if (e2) return `O login saiu, mas ${antes.nome} ficou presa a ele na escala. ${e2}`;
      return { ...depois, id: antes.funcionario, membro: undefined, usuario: null };
    }
    return { ...depois, usuario: null };
  }
  if (antes.membro) {
    if (antes.cargo !== depois.cargo) {
      const e = await gravar(() => db().rpc('definir_cargo', { p_membro: antes.membro!, p_cargo: depois.cargo }));
      if (e) return e;
      const e2 = await funcao(); if (e2) return `O cargo mudou, mas a função na escala não. ${e2}`;
    }
    return { ...depois, usuario: COM_LOGIN };
  }
  if (!depois.usuario) {
    const e = await funcao(); if (e) return e;
    return depois;
  }
  // Login novo: a função criar-login cria o usuário no Auth e o banco confere o cargo.
  const { data, error } = await db().functions.invoke('criar-login', {
    body: {
      tenant_id: b.tenant, nome: antes.nome, email, senha, cargo_id: depois.cargo,
      casas: antes.casa ? [idDaCasa(b, antes.casa)] : [], ...(antes.funcionario ? { funcionario_id: antes.funcionario } : {}),
    },
  });
  if (error) {
    const corpo = await (error as FunctionsHttpError).context?.json?.().catch(() => null);
    return typeof corpo?.erro === 'string' ? corpo.erro : 'Não deu para criar o login agora. Confira a internet e tente de novo.';
  }
  const membro = (data as { membro_id?: string } | null)?.membro_id;
  if (!membro) return 'O servidor respondeu algo inesperado. Recarregue a página para conferir.';
  const e = await funcao(); if (e) return `O login foi criado, mas a função na escala não mudou. ${e}`;
  return { ...depois, id: membro, membro, usuario: COM_LOGIN };
}
