-- Contas fixas mensais, conta paga que não muda e perda desfeita por lançamento
-- (docs/03, "Financeiro" e "Perdas").

-- 1. Conta fixa: o molde que lança a conta de cada mês.
create table public.contas_fixas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  descricao text not null check (length(trim(descricao)) between 2 and 60),
  categoria text not null check (categoria in
    ('insumos','pessoal','aluguel','energia_agua_gas','impostos','marketing','manutencao','taxas','outros')),
  valor numeric(12,2) not null check (valor > 0),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  -- Nada é lançado com vencimento antes do cadastro: a primeira conta é a do próximo vencimento.
  criada_em date not null default current_date,
  -- Último mês já lançado. Conta apagada não volta quando o mês roda de novo.
  lancada_ate date,
  unique (tenant_id, casa_id, id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id)
);
alter table public.contas_fixas enable row level security;
revoke all on public.contas_fixas from anon, authenticated;
grant select, insert, update, delete on public.contas_fixas to authenticated;
create policy operar on public.contas_fixas for all to authenticated
  using (app.pode_casa(tenant_id, casa_id, '{dono,gerente,financeiro}'))
  with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente,financeiro}'));

-- Apagar a fixa para os próximos meses. A conta já lançada fica, só perde o vínculo.
alter table public.contas_pagar add column conta_fixa_id uuid,
  add foreign key (tenant_id, casa_id, conta_fixa_id)
    references public.contas_fixas(tenant_id, casa_id, id) on delete set null (conta_fixa_id);
create unique index contas_pagar_fixa_mes on public.contas_pagar (conta_fixa_id, competencia) where conta_fixa_id is not null;

-- Lança as contas fixas do mês de p_mes, uma vez só por fixa e mês. Roda com a permissão de quem chama.
-- Dia 29, 30 ou 31 em mês mais curto vence no último dia do mês.
create function public.lancar_contas_fixas(p_mes date) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  ini date := date_trunc('month', p_mes)::date;
  fim date := (date_trunc('month', p_mes) + interval '1 month' - interval '1 day')::date;
  n integer;
begin
  with devidas as (
    select f.id, f.tenant_id, f.casa_id, f.descricao, f.categoria, f.valor,
      least(ini + (f.dia_vencimento - 1), fim) as vence
    from public.contas_fixas f
    where f.lancada_ate is null or f.lancada_ate < ini
    for update
  ),
  inseridas as (
    insert into public.contas_pagar (tenant_id, casa_id, descricao, categoria, valor, competencia, vencimento, conta_fixa_id)
    select d.tenant_id, d.casa_id, d.descricao, d.categoria, d.valor, ini, d.vence, d.id
    from devidas d join public.contas_fixas f on f.id = d.id
    where d.vence >= f.criada_em
    on conflict (conta_fixa_id, competencia) where conta_fixa_id is not null do nothing
    returning 1
  ),
  marcadas as (
    update public.contas_fixas f set lancada_ate = ini
    from devidas d join public.contas_fixas g on g.id = d.id
    where f.id = d.id and d.vence >= g.criada_em
    returning 1
  )
  -- A CTE marcadas roda mesmo sem ser lida: o Postgres executa todo insert e update de um with.
  select count(*)::integer into n from inseridas;
  return n;
end;
$$;
revoke all on function public.lancar_contas_fixas(date) from public, anon;
grant execute on function public.lancar_contas_fixas(date) to authenticated;

-- 2. Conta paga não muda nem é apagada. Só dá para desfazer o pagamento (pago_em volta a nulo).
create function app.conta_paga_nao_muda() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.pago_em is not null and (tg_op = 'DELETE'
    or (new.casa_id, new.descricao, new.categoria, new.valor, new.competencia, new.vencimento)
       is distinct from (old.casa_id, old.descricao, old.categoria, old.valor, old.competencia, old.vencimento)) then
    raise exception 'CONTA_PAGA: desfaça o pagamento antes de mudar a conta' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger conta_paga_nao_muda before update or delete on public.contas_pagar
  for each row execute function app.conta_paga_nao_muda();

-- 3. Perda: as linhas de um mesmo lançamento (prato devolvido vira uma por insumo) saem juntas.
alter table public.perdas add column lancamento uuid not null default gen_random_uuid();
create index on public.perdas (lancamento);
