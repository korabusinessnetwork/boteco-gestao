// Cargos e permissões no banco (ADR-006). Só o dono grava: a política "gerir" de cargos confere.
import { PERMISSOES, type Cargo, type Permissao } from '../permissoes';
import { db, fraseDoBanco, gravar, type Banco } from './base';

const conhecida = (p: string): p is Permissao => PERMISSOES.some((x) => x.id === p);

export async function lerCargos(b: Banco): Promise<Cargo[] | string> {
  const { data, error } = await db().from('cargos').select('id, nome, permissoes, nunca').eq('tenant_id', b.tenant).order('nome');
  if (error) return fraseDoBanco(error);
  return (data ?? []).map((c) => ({
    id: c.id, nome: c.nome, permissoes: (c.permissoes ?? []).filter(conhecida),
    ...(c.nunca?.length ? { nunca: c.nunca.filter(conhecida) } : {}),
  }));
}

export const inserirCargo = (b: Banco, c: Cargo) =>
  gravar(() => db().from('cargos').insert({ id: c.id, tenant_id: b.tenant, nome: c.nome, permissoes: c.permissoes }));
export const salvarPermissoes = (id: string, permissoes: Permissao[]) =>
  gravar(() => db().from('cargos').update({ permissoes }).eq('id', id));
export const apagarCargo = (id: string) => gravar(() => db().from('cargos').delete().eq('id', id));
