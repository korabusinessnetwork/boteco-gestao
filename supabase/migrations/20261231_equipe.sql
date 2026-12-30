-- Equipe no banco (pedido do Matheus, 30/12/2026: "Manda ligar as telas"). ADR-008.

-- 1. Tarefa para "o gerente da casa", sem apontar um login: quem for gerente da casa vê e faz.
alter table public.tarefas add column responsavel_gerente boolean not null default false;
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.tarefas'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%num_nonnulls%';
  execute format('alter table public.tarefas drop constraint %I', c);
end $$;
alter table public.tarefas add constraint tarefas_um_responsavel
  check (num_nonnulls(responsavel_membro_id, responsavel_funcionario_id) + responsavel_gerente::int = 1);
grant update (responsavel_gerente) on public.tarefas to authenticated;

-- 2. Escala da semana: um turno por pessoa e dia. Sem linha, o turno está "a definir".
-- O horário de cada turno é o da casa (dia ou noite); a hora exata fica em turnos, quando houver ponto.
create table public.escala (
  tenant_id uuid not null,
  casa_id uuid not null,
  funcionario_id uuid not null,
  dia date not null,
  -- "fechado": a casa não abre nesse dia.
  turno text not null check (turno in ('dia', 'noite', 'folga', 'fechado')),
  primary key (funcionario_id, dia),
  foreign key (tenant_id, casa_id, funcionario_id) references public.funcionarios(tenant_id, casa_id, id) on delete cascade
);
create index on public.escala (casa_id, dia);
alter table public.escala enable row level security;
revoke all on public.escala from anon, authenticated;
grant select, insert, update, delete on public.escala to authenticated;
create policy ler on public.escala for select to authenticated using (app.pode_ver(tenant_id, casa_id, 'escalas'));
create policy editar on public.escala for all to authenticated
  using (app.pode(tenant_id, casa_id, 'editarEscala')) with check (app.pode(tenant_id, casa_id, 'editarEscala'));
