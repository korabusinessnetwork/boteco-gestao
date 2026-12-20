-- FOTO CONSOLIDADA do banco. Não rodar junto com as migrations. Atualizar a cada migration nova.
-- Boteco Gestão: fundação do banco
-- Hierarquia: tenant (grupo) > casas (restaurantes) > dados operacionais.
-- RLS ativa em toda tabela. Quantidades sempre na unidade base do insumo (g, ml ou un).

create schema if not exists app;
grant usage on schema app to authenticated;

-- 1. IDENTIDADE E ACESSO ------------------------------------------------------
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  tema jsonb not null default '{}',      -- logo e cores (white-label)
  config jsonb not null default '{}',    -- regras por cliente (ex.: meta de CMV)
  plano text not null default 'unico',
  status text not null default 'ativo' check (status in ('ativo','suspenso')),
  criado_em timestamptz not null default now()
);

create table public.casas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  nome text not null,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, nome)
);

create table public.membros (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  papel text not null check (papel in ('dono','gerente','financeiro')),
  ativo boolean not null default true,
  unique (tenant_id, user_id),
  unique (tenant_id, id)
);
create index on public.membros (user_id);

-- Casas de cada gerente. Dono e financeiro enxergam todas, sem linha aqui.
create table public.membro_casas (
  tenant_id uuid not null,
  membro_id uuid not null,
  casa_id uuid not null,
  primary key (membro_id, casa_id),
  foreign key (tenant_id, membro_id) references public.membros(tenant_id, id) on delete cascade,
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id) on delete cascade
);

-- Funções de permissão: único lugar onde a regra de acesso é escrita.
create function app.tem_papel(p_tenant uuid, p_papeis text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = (select auth.uid())
      and m.ativo and t.status = 'ativo' and m.papel = any (p_papeis)
  );
$$;

create function app.pode_casa(p_tenant uuid, p_casa uuid, p_papeis text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = (select auth.uid())
      and m.ativo and t.status = 'ativo' and m.papel = any (p_papeis)
      and (m.papel <> 'gerente' or exists (
        select 1 from public.membro_casas mc
        where mc.membro_id = m.id and mc.casa_id = p_casa))
  );
$$;
revoke all on function app.tem_papel(uuid, text[]), app.pode_casa(uuid, uuid, text[]) from public;
grant execute on function app.tem_papel(uuid, text[]), app.pode_casa(uuid, uuid, text[]) to authenticated;

-- 2. CATÁLOGO (compartilhado entre as casas do grupo) -------------------------
create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  nome text not null,
  contato text,
  ativo boolean not null default true,
  unique (tenant_id, id)
);

create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  nome text not null,
  categoria text not null,
  unidade_base text not null check (unidade_base in ('g','ml','un')),
  ativo boolean not null default true,
  unique (tenant_id, id),
  unique (tenant_id, nome)
);

-- Ex.: "Caixa 12 x 600 ml" = fator 7200 na unidade base.
create table public.insumo_embalagens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  insumo_id uuid not null,
  nome text not null,
  fator numeric(14,3) not null check (fator > 0),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id) on delete cascade
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  nome text not null,
  ativo boolean not null default true,
  unique (tenant_id, id),
  unique (tenant_id, nome)
);

-- Ficha técnica: quanto de cada insumo sai por 1 unidade vendida.
create table public.ficha_itens (
  tenant_id uuid not null,
  produto_id uuid not null,
  insumo_id uuid not null,
  quantidade numeric(14,3) not null check (quantidade > 0),
  primary key (produto_id, insumo_id),
  foreign key (tenant_id, produto_id) references public.produtos(tenant_id, id) on delete cascade,
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);

-- 3. ESTOQUE E COMPRAS --------------------------------------------------------
create table public.estoque_minimo (
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  quantidade numeric(14,3) not null check (quantidade >= 0),
  primary key (casa_id, insumo_id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);

create table public.compras (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  fornecedor_id uuid,
  data_recebimento date not null,
  status text not null default 'rascunho' check (status in ('rascunho','recebida')),
  criado_em timestamptz not null default now(),
  unique (tenant_id, casa_id, id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, fornecedor_id) references public.fornecedores(tenant_id, id)
);
create index on public.compras (casa_id, data_recebimento);

create table public.compra_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  compra_id uuid not null,
  insumo_id uuid not null,
  quantidade numeric(14,3) not null check (quantidade > 0),
  custo_total numeric(12,2) not null check (custo_total >= 0),
  foreign key (tenant_id, casa_id, compra_id) references public.compras(tenant_id, casa_id, id) on delete cascade,
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);
create index on public.compra_itens (compra_id);
create index on public.compra_itens (insumo_id);

-- Contagem física no fim do expediente da data. É a verdade do estoque (ADR-003).
create table public.contagens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  data date not null,
  status text not null default 'rascunho' check (status in ('rascunho','fechada')),
  criado_em timestamptz not null default now(),
  unique (tenant_id, casa_id, id),
  unique (casa_id, data),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id)
);

create table public.contagem_itens (
  tenant_id uuid not null,
  casa_id uuid not null,
  contagem_id uuid not null,
  insumo_id uuid not null,
  quantidade numeric(14,3) not null check (quantidade >= 0),
  primary key (contagem_id, insumo_id),
  foreign key (tenant_id, casa_id, contagem_id) references public.contagens(tenant_id, casa_id, id) on delete cascade,
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);

create table public.perdas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  data date not null,
  quantidade numeric(14,3) not null check (quantidade > 0),
  motivo text not null check (motivo in ('vencido','quebra','erro_producao','consumo_interno','outro')),
  observacao text,
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);
create index on public.perdas (casa_id, data);

create table public.transferencias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_origem_id uuid not null,
  casa_destino_id uuid not null,
  data_envio date not null,
  data_recebimento date,
  status text not null default 'enviada' check (status in ('enviada','recebida')),
  check (casa_origem_id <> casa_destino_id),
  check ((status = 'recebida') = (data_recebimento is not null)),
  check (data_recebimento >= data_envio),
  unique (tenant_id, id),
  foreign key (tenant_id, casa_origem_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, casa_destino_id) references public.casas(tenant_id, id)
);
create index on public.transferencias (casa_origem_id, data_envio);
create index on public.transferencias (casa_destino_id, data_recebimento);

create table public.transferencia_itens (
  tenant_id uuid not null,
  transferencia_id uuid not null,
  insumo_id uuid not null,
  quantidade_enviada numeric(14,3) not null check (quantidade_enviada > 0),
  quantidade_recebida numeric(14,3) check (quantidade_recebida >= 0),
  primary key (transferencia_id, insumo_id),
  foreign key (tenant_id, transferencia_id) references public.transferencias(tenant_id, id) on delete cascade,
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);

-- 4. VENDAS IMPORTADAS DO PDV -------------------------------------------------
create table public.importacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  arquivo_nome text not null,
  arquivo_hash text not null,
  criado_em timestamptz not null default now(),
  unique (casa_id, arquivo_hash),              -- o mesmo arquivo não entra duas vezes
  unique (tenant_id, casa_id, id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id)
);

-- Liga o código do item no PDV de cada casa ao produto do grupo.
create table public.produto_pdv (
  tenant_id uuid not null,
  casa_id uuid not null,
  codigo_pdv text not null,
  produto_id uuid not null,
  primary key (casa_id, codigo_pdv),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, produto_id) references public.produtos(tenant_id, id)
);

create table public.vendas_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  importacao_id uuid not null,
  data date not null,
  codigo_pdv text not null,
  nome_pdv text not null,
  quantidade numeric(14,3) not null,
  valor_total numeric(12,2) not null,
  unique (casa_id, data, codigo_pdv),          -- um dia não é somado duas vezes
  foreign key (tenant_id, casa_id, importacao_id)
    references public.importacoes(tenant_id, casa_id, id) on delete cascade
);

-- 5. FINANCEIRO ---------------------------------------------------------------
create table public.contas_pagar (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  fornecedor_id uuid,
  compra_id uuid,
  descricao text not null,
  categoria text not null check (categoria in
    ('insumos','pessoal','aluguel','energia_agua_gas','impostos','marketing','manutencao','taxas','outros')),
  valor numeric(12,2) not null check (valor > 0),
  competencia date not null,
  vencimento date not null,
  pago_em date,
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, fornecedor_id) references public.fornecedores(tenant_id, id),
  foreign key (tenant_id, casa_id, compra_id) references public.compras(tenant_id, casa_id, id)
);
create index on public.contas_pagar (casa_id, vencimento);

-- 6. EQUIPE (sem CPF e sem salário, por decisão do intake) --------------------
create table public.funcionarios (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  nome text not null,
  contato text,
  funcao text not null,
  ativo boolean not null default true,
  unique (tenant_id, casa_id, id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id)
);

create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  casa_id uuid not null,
  funcionario_id uuid not null,
  inicio timestamptz not null,
  fim timestamptz not null,
  check (fim > inicio and fim <= inicio + interval '16 hours'),
  foreign key (tenant_id, casa_id, funcionario_id) references public.funcionarios(tenant_id, casa_id, id)
);
create index on public.turnos (casa_id, inicio);

-- 7. AUDITORIA ----------------------------------------------------------------
create table public.activity_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id),
  casa_id uuid,
  user_id uuid not null default auth.uid(),
  evento text not null,                        -- dot.case: compra.recebida
  referencia_id uuid,                          -- nunca gravar dado pessoal ou valores aqui
  criado_em timestamptz not null default now(),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id)
);

-- 8. GRANTS E RLS -------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Tenant nasce só pelo servidor; dono não altera o próprio plano nem status.
revoke insert, update, delete on public.tenants from authenticated;
grant update (nome, tema, config) on public.tenants to authenticated;
revoke update, delete on public.activity_log from authenticated;
-- Recebimento de transferência só pela função confirmar_transferencia.
revoke update on public.transferencias, public.transferencia_itens from authenticated;

create policy ler on public.tenants for select to authenticated
  using (app.tem_papel(id, '{dono,gerente,financeiro}'));
create policy editar on public.tenants for update to authenticated
  using (app.tem_papel(id, '{dono}')) with check (app.tem_papel(id, '{dono}'));

create policy ler on public.casas for select to authenticated
  using (app.tem_papel(tenant_id, '{dono,gerente,financeiro}'));
create policy gerir on public.casas for all to authenticated
  using (app.tem_papel(tenant_id, '{dono}')) with check (app.tem_papel(tenant_id, '{dono}'));

-- Cada um lê o próprio vínculo; só o dono vê e gere todos.
create policy ler on public.membros for select to authenticated using (user_id = (select auth.uid()));
create policy gerir on public.membros for all to authenticated
  using (app.tem_papel(tenant_id, '{dono}')) with check (app.tem_papel(tenant_id, '{dono}'));
create policy ler on public.membro_casas for select to authenticated
  using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'));
create policy gerir on public.membro_casas for all to authenticated
  using (app.tem_papel(tenant_id, '{dono}')) with check (app.tem_papel(tenant_id, '{dono}'));

-- Catálogo: todos do grupo leem, dono edita.
do $$
declare t text;
begin
  foreach t in array array['insumos','insumo_embalagens','produtos','ficha_itens'] loop
    execute format($p$create policy ler on public.%I for select to authenticated
      using (app.tem_papel(tenant_id, '{dono,gerente,financeiro}'))$p$, t);
    execute format($p$create policy gerir on public.%I for all to authenticated
      using (app.tem_papel(tenant_id, '{dono}')) with check (app.tem_papel(tenant_id, '{dono}'))$p$, t);
  end loop;
end $$;

create policy gerir on public.fornecedores for all to authenticated
  using (app.tem_papel(tenant_id, '{dono,gerente,financeiro}'))
  with check (app.tem_papel(tenant_id, '{dono,gerente,financeiro}'));

-- Operação da casa: dono e gerente da casa.
do $$
declare t text;
begin
  foreach t in array array['estoque_minimo','perdas','importacoes','produto_pdv','vendas_itens',
                           'funcionarios','turnos'] loop
    execute format($p$create policy operar on public.%I for all to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'))
      with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'))$p$, t);
  end loop;
  -- Financeiro lê o que compõe o resultado. Não vê equipe nem escalas.
  foreach t in array array['compras','compra_itens','contagens','contagem_itens','perdas',
                           'importacoes','produto_pdv','vendas_itens'] loop
    execute format($p$create policy ler_financeiro on public.%I for select to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{financeiro}'))$p$, t);
  end loop;
end $$;

create policy operar on public.contas_pagar for all to authenticated
  using (app.pode_casa(tenant_id, casa_id, '{dono,gerente,financeiro}'))
  with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente,financeiro}'));

-- Compra recebida e contagem fechada não mudam mais: só rascunho é editável.
do $$
declare r record;
begin
  for r in select * from (values ('compras','compra_itens','compra_id'),
                                 ('contagens','contagem_itens','contagem_id')) v(pai, item, fk) loop
    execute format($p$create policy ler on public.%I for select to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'))$p$, r.pai);
    execute format($p$create policy criar on public.%I for insert to authenticated
      with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}') and status = 'rascunho')$p$, r.pai);
    execute format($p$create policy editar on public.%I for update to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}') and status = 'rascunho')
      with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'))$p$, r.pai);
    execute format($p$create policy apagar on public.%I for delete to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}') and status = 'rascunho')$p$, r.pai);
    execute format($p$create policy ler on public.%I for select to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}'))$p$, r.item);
    execute format($p$create policy criar on public.%1$I for insert to authenticated
      with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}')
        and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$, r.item, r.pai, r.fk);
    execute format($p$create policy editar on public.%1$I for update to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}')
        and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))
      with check (app.pode_casa(tenant_id, casa_id, '{dono,gerente}')
        and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$, r.item, r.pai, r.fk);
    execute format($p$create policy apagar on public.%1$I for delete to authenticated
      using (app.pode_casa(tenant_id, casa_id, '{dono,gerente}')
        and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$, r.item, r.pai, r.fk);
  end loop;
end $$;

-- Transferência: as duas pontas leem, a origem cria ou cancela enquanto não recebida.
create policy ler on public.transferencias for select to authenticated
  using (app.pode_casa(tenant_id, casa_origem_id, '{dono,gerente,financeiro}')
      or app.pode_casa(tenant_id, casa_destino_id, '{dono,gerente,financeiro}'));
create policy enviar on public.transferencias for insert to authenticated
  with check (app.pode_casa(tenant_id, casa_origem_id, '{dono,gerente}') and status = 'enviada');
create policy cancelar on public.transferencias for delete to authenticated
  using (app.pode_casa(tenant_id, casa_origem_id, '{dono,gerente}') and status = 'enviada');
create policy ler on public.transferencia_itens for select to authenticated
  using (exists (select 1 from public.transferencias t where t.id = transferencia_id));
create policy enviar on public.transferencia_itens for insert to authenticated
  with check (quantidade_recebida is null and exists (select 1 from public.transferencias t
    where t.id = transferencia_id and t.status = 'enviada'
      and app.pode_casa(t.tenant_id, t.casa_origem_id, '{dono,gerente}')));
create policy cancelar on public.transferencia_itens for delete to authenticated
  using (exists (select 1 from public.transferencias t
    where t.id = transferencia_id and t.status = 'enviada'
      and app.pode_casa(t.tenant_id, t.casa_origem_id, '{dono,gerente}')));

create policy registrar on public.activity_log for insert to authenticated
  with check (user_id = (select auth.uid()) and app.tem_papel(tenant_id, '{dono,gerente,financeiro}')
    and (casa_id is null or app.pode_casa(tenant_id, casa_id, '{dono,gerente,financeiro}')));
create policy ler on public.activity_log for select to authenticated
  using (app.tem_papel(tenant_id, '{dono}'));

-- 9. FUNÇÕES DE NEGÓCIO -------------------------------------------------------
-- p_itens: {"<insumo_id>": quantidade_recebida}. Item ausente = recebido igual ao enviado.
create function public.confirmar_transferencia(p_id uuid, p_itens jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare t public.transferencias;
begin
  select * into t from public.transferencias where id = p_id for update;
  if not found or not app.pode_casa(t.tenant_id, t.casa_destino_id, '{dono,gerente}') then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if t.status <> 'enviada' then raise exception 'JA_RECEBIDA'; end if;
  if exists (select 1 from jsonb_object_keys(p_itens) k where not exists (
      select 1 from public.transferencia_itens i
      where i.transferencia_id = p_id and i.insumo_id::text = k)) then
    raise exception 'ITEM_DESCONHECIDO';
  end if;
  update public.transferencia_itens
     set quantidade_recebida = coalesce((p_itens ->> insumo_id::text)::numeric, quantidade_enviada)
   where transferencia_id = p_id;
  update public.transferencias set status = 'recebida',
     data_recebimento = greatest(data_envio, (now() at time zone 'America/Sao_Paulo')::date)
   where id = p_id;
end $$;

-- Coração do produto: consumo real x teórico entre duas contagens fechadas.
-- Período: depois da contagem inicial até a data da final, inclusive.
-- Roda com a permissão de quem chama, então respeita a RLS.
create function public.consumo_periodo(p_inicial uuid, p_final uuid)
returns table (insumo_id uuid, insumo text, unidade text, estoque_inicial numeric, compras numeric,
  transferencias_recebidas numeric, transferencias_enviadas numeric, estoque_final numeric,
  consumo_real numeric, consumo_teorico numeric, perda_registrada numeric,
  diferenca_sem_explicacao numeric, custo_unitario numeric, valor_sem_explicacao numeric)
language plpgsql stable security invoker set search_path = '' as $$
declare v_casa uuid; v_de date; v_ate date;
begin
  select a.casa_id, a.data, b.data into v_casa, v_de, v_ate
    from public.contagens a join public.contagens b on b.casa_id = a.casa_id
   where a.id = p_inicial and b.id = p_final and a.status = 'fechada' and b.status = 'fechada' and b.data > a.data;
  if not found then raise exception 'CONTAGENS_INVALIDAS'; end if;

  return query
  with base as (
    select i.id, i.nome, i.unidade_base, ci.quantidade as ini, cf.quantidade as fin
      from public.contagem_itens ci
      join public.contagem_itens cf on cf.contagem_id = p_final and cf.insumo_id = ci.insumo_id
      join public.insumos i on i.id = ci.insumo_id
     where ci.contagem_id = p_inicial
  ), calc as (
    select b.*,
      coalesce((select sum(x.quantidade) from public.compra_itens x join public.compras c on c.id = x.compra_id
        where c.casa_id = v_casa and c.status = 'recebida' and x.insumo_id = b.id
          and c.data_recebimento > v_de and c.data_recebimento <= v_ate), 0) as comp,
      coalesce((select sum(x.quantidade_recebida) from public.transferencia_itens x
        join public.transferencias t on t.id = x.transferencia_id
        where t.casa_destino_id = v_casa and t.status = 'recebida' and x.insumo_id = b.id
          and t.data_recebimento > v_de and t.data_recebimento <= v_ate), 0) as t_in,
      coalesce((select sum(x.quantidade_enviada) from public.transferencia_itens x
        join public.transferencias t on t.id = x.transferencia_id
        where t.casa_origem_id = v_casa and x.insumo_id = b.id
          and t.data_envio > v_de and t.data_envio <= v_ate), 0) as t_out,
      coalesce((select sum(v.quantidade * f.quantidade) from public.vendas_itens v
        join public.produto_pdv p on p.casa_id = v.casa_id and p.codigo_pdv = v.codigo_pdv
        join public.ficha_itens f on f.produto_id = p.produto_id
        where v.casa_id = v_casa and f.insumo_id = b.id and v.data > v_de and v.data <= v_ate), 0) as teo,
      coalesce((select sum(x.quantidade) from public.perdas x
        where x.casa_id = v_casa and x.insumo_id = b.id and x.data > v_de and x.data <= v_ate), 0) as per,
      -- Custo médio do período; sem compra no período, usa a última compra anterior.
      coalesce(
        (select sum(x.custo_total) / sum(x.quantidade) from public.compra_itens x
          join public.compras c on c.id = x.compra_id
          where c.casa_id = v_casa and c.status = 'recebida' and x.insumo_id = b.id
            and c.data_recebimento > v_de and c.data_recebimento <= v_ate),
        (select x.custo_total / x.quantidade from public.compra_itens x
          join public.compras c on c.id = x.compra_id
          where c.casa_id = v_casa and c.status = 'recebida' and x.insumo_id = b.id
            and c.data_recebimento <= v_de
          order by c.data_recebimento desc, c.criado_em desc limit 1)) as custo
    from base b
  )
  select k.id, k.nome, k.unidade_base, k.ini, k.comp, k.t_in, k.t_out, k.fin,
    k.ini + k.comp + k.t_in - k.t_out - k.fin, k.teo, k.per,
    k.ini + k.comp + k.t_in - k.t_out - k.fin - k.teo - k.per,
    round(k.custo, 6),
    round((k.ini + k.comp + k.t_in - k.t_out - k.fin - k.teo - k.per) * k.custo, 2)
  from calc k order by 14 desc nulls last;
end $$;

-- Itens vendidos que ainda não entram no consumo teórico.
create view public.vw_vendas_sem_ficha with (security_invoker = true) as
select v.tenant_id, v.casa_id, v.codigo_pdv, max(v.nome_pdv) as nome_pdv,
       sum(v.quantidade) as quantidade, sum(v.valor_total) as valor_total
  from public.vendas_itens v
 where not exists (select 1 from public.produto_pdv p join public.ficha_itens f on f.produto_id = p.produto_id
                    where p.casa_id = v.casa_id and p.codigo_pdv = v.codigo_pdv)
 group by 1, 2, 3;

revoke all on public.vw_vendas_sem_ficha from anon, authenticated;
grant select on public.vw_vendas_sem_ficha to authenticated;
revoke all on function public.confirmar_transferencia(uuid, jsonb), public.consumo_periodo(uuid, uuid) from public, anon;
grant execute on function public.confirmar_transferencia(uuid, jsonb), public.consumo_periodo(uuid, uuid) to authenticated;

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

-- Cor de destaque de cada casa (docs/02): a tela da casa, o menu do gerente e a casa no painel do dono.
-- Vem do banco, nunca do código, porque cada cliente escolhe as suas.
alter table public.casas add column cor text check (cor ~* '^#[0-9a-f]{6}$');
