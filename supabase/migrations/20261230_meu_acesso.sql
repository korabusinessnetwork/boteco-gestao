-- Login real (pedido do Matheus, 30/12/2026: "Manda fazer o login"). O app lê aqui quem entrou e o que o cargo libera.

-- Código curto da casa, o mesmo que o app usa na tela (pizzaria, boteco, cafe). Só letras minúsculas e hífen.
-- Não há como adivinhar o código das casas que já existem: o dono preenche (o seed fictício já traz).
alter table public.casas add column codigo text check (codigo ~ '^[a-z][a-z0-9-]{1,29}$');
create unique index casas_codigo on public.casas (tenant_id, codigo);

-- Quem entrou: grupo, nome, se é dono, cargo, permissões efetivas e casas. Uma linha por grupo ativo.
-- Sem membro ativo, nada volta e o app mostra "sem acesso".
create function public.meu_acesso() returns table (
  tenant_id uuid, grupo text, membro_id uuid, nome text, dono boolean, cargo text, permissoes text[], casas text[]
)
language sql stable security definer set search_path = '' as $$
  select m.tenant_id, t.nome, m.id, m.nome, m.papel = 'dono',
    case when m.papel = 'dono' then 'Dono' else coalesce(c.nome, 'Sem cargo') end,
    app.minhas_permissoes(m.tenant_id),
    coalesce(array(select ca.codigo from public.membro_casas mc join public.casas ca on ca.id = mc.casa_id
                   where mc.membro_id = m.id and ca.codigo is not null order by ca.codigo), '{}')
  from public.membros m join public.tenants t on t.id = m.tenant_id left join public.cargos c on c.id = m.cargo_id
  where m.user_id = (select auth.uid()) and m.ativo and t.status = 'ativo'
  order by t.nome
$$;
revoke all on function public.meu_acesso() from public, anon;
grant execute on function public.meu_acesso() to authenticated;
