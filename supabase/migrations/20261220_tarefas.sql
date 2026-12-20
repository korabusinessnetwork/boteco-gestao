-- Tarefas para delegar (docs/03, "Tarefas para delegar").
-- Quem faz é um membro (o gerente) ou alguém da equipe da casa. O financeiro não vê tarefas,
-- porque elas citam a equipe. Marcar e desmarcar como feita passa pela função marcar_tarefa.

create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  titulo text not null check (length(trim(titulo)) between 3 and 120),
  prazo date not null,
  responsavel_membro_id uuid,
  responsavel_funcionario_id uuid,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  concluida_em timestamptz,
  check (num_nonnulls(responsavel_membro_id, responsavel_funcionario_id) = 1),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, responsavel_membro_id) references public.membros(tenant_id, id),
  -- Funcionário precisa ser da mesma casa da tarefa.
  foreign key (tenant_id, casa_id, responsavel_funcionario_id) references public.funcionarios(tenant_id, casa_id, id)
);
create index on public.tarefas (casa_id, prazo) where concluida_em is null;

-- A RLS da fundação foi ligada em laço só para as tabelas que existiam: aqui é à mão.
alter table public.tarefas enable row level security;
revoke all on public.tarefas from anon, authenticated;
grant select, insert, delete on public.tarefas to authenticated;
-- concluida_em fica fora: só a função marcar_tarefa muda.
grant update (titulo, prazo, responsavel_membro_id, responsavel_funcionario_id) on public.tarefas to authenticated;

create policy ler on public.tarefas for select to authenticated
  using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'));
create policy criar on public.tarefas for insert to authenticated
  with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}') and criado_por = (select auth.uid()) and concluida_em is null);
create policy editar on public.tarefas for update to authenticated
  using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}') and concluida_em is null)
  with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'));
-- O dono apaga qualquer uma. O gerente só as que ele criou, na casa dele.
create policy apagar on public.tarefas for delete to authenticated
  using (app.tem_papel(tenant_id, '{dono}')
    or (criado_por = (select auth.uid()) and app.pode_casa(tenant_id, casa_id, '{gerente}')));

-- Marca como feita ou desfaz, para corrigir um toque errado.
create function public.marcar_tarefa(p_id uuid, p_feita boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tarefas;
begin
  select * into t from public.tarefas where id = p_id for update;
  if not found or not app.pode_casa(t.tenant_id, t.casa_id, '{dono,gerente}') then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  update public.tarefas set concluida_em = case when p_feita then coalesce(t.concluida_em, now()) end where id = p_id;
end;
$$;
revoke all on function public.marcar_tarefa(uuid, boolean) from public, anon;
grant execute on function public.marcar_tarefa(uuid, boolean) to authenticated;
