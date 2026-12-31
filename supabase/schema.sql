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

-- Permissões por cargo, login da equipe e cadeado do estoque (ADR-006, docs/03 "Configurações" e "Cadeado do estoque").
-- O dono liga e desliga cada permissão do cargo. O RLS lê a mesma lista que a tela.

-- 1. LISTA FECHADA DE PERMISSÕES ----------------------------------------------
-- Igual a src/lib/permissoes.ts (AREAS). Hoje é de todo mundo e não entra aqui.
create function app.permissoes_validas() returns text[]
language sql immutable set search_path = '' as $$
  select array['todasAsCasas','painel','pedirRecontagem','fichas','criarFicha','mudarCmvAlvo','contar','lancarPerda',
    'importarVendas','destrancarItem','compras','lancarCompra','contas','escalas','editarEscala','criarTarefa','criarLogin']
$$;

-- A ação só vale com a tela da área ligada, e o painel só vale com as 3 casas.
create function app.depende_de(p text) returns text
language sql immutable set search_path = '' as $$
  select case p
    when 'pedirRecontagem' then 'painel' when 'painel' then 'todasAsCasas'
    when 'criarFicha' then 'fichas' when 'mudarCmvAlvo' then 'fichas'
    when 'lancarPerda' then 'contar' when 'importarVendas' then 'contar' when 'destrancarItem' then 'contar'
    when 'lancarCompra' then 'compras' when 'editarEscala' then 'escalas' when 'criarTarefa' then 'escalas'
  end
$$;

-- O que o cargo libera de fato: tira o que ele nunca pode ter e o que ficou sem a base, até parar de cair.
create function app.permissoes_efetivas(p_permissoes text[], p_nunca text[]) returns text[]
language plpgsql immutable set search_path = '' as $$
declare r text[]; n text[];
begin
  r := array(select x from unnest(coalesce(p_permissoes, '{}')) x
             where x = any (app.permissoes_validas()) and not x = any (coalesce(p_nunca, '{}')));
  loop
    n := array(select x from unnest(r) x where app.depende_de(x) is null or app.depende_de(x) = any (r));
    exit when cardinality(n) = cardinality(r);
    r := n;
  end loop;
  return r;
end $$;

-- 2. CARGOS -------------------------------------------------------------------
create table public.cargos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  nome text not null check (length(trim(nome)) between 2 and 30),
  permissoes text[] not null default '{}' check (permissoes <@ app.permissoes_validas()),
  -- Trava que a tela não muda (o financeiro nunca vê a equipe).
  nunca text[] not null default '{}' check (nunca <@ app.permissoes_validas()),
  criado_em timestamptz not null default now(),
  unique (tenant_id, id)
);
create unique index cargos_nome on public.cargos (tenant_id, lower(trim(nome)));

-- A trava só cresce: nem o dono tira o "nunca" de um cargo.
create function app.trava_nao_diminui() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not new.nunca @> old.nunca then
    raise exception 'TRAVA_FIXA: essa permissão não pode ser ligada para esse cargo' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trava_nao_diminui before update on public.cargos for each row execute function app.trava_nao_diminui();

-- Cargos de partida de um grupo. Criados uma vez, depois o dono muda.
create function app.cargo_padrao(p_tenant uuid, p_papel text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_nome text; v_perm text[]; v_nunca text[] := '{}'; v_id uuid;
begin
  case p_papel
    when 'gerente' then v_nome := 'Gerente';
      v_perm := '{fichas,criarFicha,contar,lancarPerda,importarVendas,destrancarItem,compras,lancarCompra,contas,escalas,editarEscala,criarTarefa,criarLogin}';
    when 'financeiro' then v_nome := 'Financeiro';
      v_perm := '{todasAsCasas,painel,fichas,compras,contas}'; v_nunca := '{escalas,editarEscala,criarTarefa,criarLogin}';
    else v_nome := 'Equipe'; v_perm := '{escalas}';
  end case;
  select id into v_id from public.cargos where tenant_id = p_tenant and lower(nome) = lower(v_nome);
  if v_id is null then
    insert into public.cargos (tenant_id, nome, permissoes, nunca) values (p_tenant, v_nome, v_perm, v_nunca) returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function app.cargo_padrao(uuid, text) from public, anon, authenticated;

-- 3. MEMBROS: equipe com login e cargo ----------------------------------------
-- papel diz só quem é dono. O que cada um vê e faz vem do cargo.
alter table public.membros drop constraint membros_papel_check;
alter table public.membros add constraint membros_papel_check check (papel in ('dono','gerente','financeiro','equipe'));
alter table public.membros add column cargo_id uuid;
alter table public.membros add foreign key (tenant_id, cargo_id) references public.cargos(tenant_id, id);
create index on public.membros (cargo_id);
-- Quem não é dono precisa de cargo. Sem cargo informado, recebe o de partida do papel.
create function app.cargo_do_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.papel <> 'dono' and new.cargo_id is null then new.cargo_id := app.cargo_padrao(new.tenant_id, new.papel); end if;
  return new;
end $$;
create trigger cargo_do_membro before insert or update on public.membros for each row execute function app.cargo_do_membro();
alter table public.membros add constraint membros_cargo_check check (papel = 'dono' or cargo_id is not null);

-- O grupo nunca fica sem dono ativo (memory/bugs.md).
create function app.sempre_um_dono() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.papel = 'dono' and old.ativo
     and (tg_op = 'DELETE' or new.papel <> 'dono' or not new.ativo or new.tenant_id <> old.tenant_id)
     and not exists (select 1 from public.membros m where m.tenant_id = old.tenant_id and m.id <> old.id and m.papel = 'dono' and m.ativo) then
    raise exception 'ULTIMO_DONO: o grupo precisa de pelo menos um dono ativo' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger sempre_um_dono before update or delete on public.membros for each row execute function app.sempre_um_dono();

-- A pessoa da escala ganha o vínculo com o login dela, quando tem.
alter table public.funcionarios add column membro_id uuid unique;
alter table public.funcionarios add foreign key (tenant_id, membro_id) references public.membros(tenant_id, id) on delete set null (membro_id);

-- 4. FUNÇÕES DE PERMISSÃO -----------------------------------------------------
-- Membro ativo de grupo ativo.
create function app.membro(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and m.ativo and t.status = 'ativo')
$$;
create function app.dono(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select app.tem_papel(p_tenant, '{dono}') $$;

-- Permissões de quem chama no grupo. O dono tem todas.
create function app.minhas_permissoes(p_tenant uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select case when m.papel = 'dono' then app.permissoes_validas()
    -- Financeiro nunca vê a equipe, seja qual for o cargo.
    when m.papel = 'financeiro' then array(select x from unnest(app.permissoes_efetivas(c.permissoes, c.nunca)) x
                                           where not x = any ('{escalas,editarEscala,criarTarefa,criarLogin}'))
    else app.permissoes_efetivas(c.permissoes, c.nunca) end
  from public.membros m join public.tenants t on t.id = m.tenant_id left join public.cargos c on c.id = m.cargo_id
  where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and m.ativo and t.status = 'ativo'
$$;

-- Pode fazer p_perm na casa p_casa (ou no grupo, com p_casa nulo)? Sem Ver as 3 casas, só nas casas dele.
create function app.pode(p_tenant uuid, p_casa uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_perm = any (app.minhas_permissoes(p_tenant))
    and (p_casa is null or app.dono(p_tenant) or 'todasAsCasas' = any (app.minhas_permissoes(p_tenant))
      or exists (select 1 from public.membro_casas mc join public.membros m on m.id = mc.membro_id
                 where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and mc.casa_id = p_casa)), false)
$$;

-- Quem cria login só dá cargo que não passa das permissões dele.
create function app.cargo_cabe(p_tenant uuid, p_cargo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.dono(p_tenant) or coalesce((select app.permissoes_efetivas(c.permissoes, c.nunca) <@ app.minhas_permissoes(p_tenant)
    from public.cargos c where c.id = p_cargo and c.tenant_id = p_tenant), false)
$$;
revoke all on function app.membro(uuid), app.dono(uuid), app.minhas_permissoes(uuid), app.pode(uuid, uuid, text),
  app.cargo_cabe(uuid, uuid) from public;
grant execute on function app.membro(uuid), app.dono(uuid), app.minhas_permissoes(uuid), app.pode(uuid, uuid, text),
  app.cargo_cabe(uuid, uuid), app.permissoes_validas(), app.depende_de(text), app.permissoes_efetivas(text[], text[]) to authenticated;

-- 5. CADEADO DO ESTOQUE -------------------------------------------------------
create table public.itens_trancados (
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  trancado_por uuid not null default auth.uid(),
  trancado_em timestamptz not null default now(),
  primary key (casa_id, insumo_id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id)
);

create function app.trancado(p_casa uuid, p_insumo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.itens_trancados where casa_id = p_casa and insumo_id = p_insumo)
$$;

-- Perda e compra de item trancado não entram, não mudam e não saem.
create function app.recusa_trancado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if app.trancado(r.casa_id, r.insumo_id) or (tg_op = 'UPDATE' and app.trancado(old.casa_id, old.insumo_id)) then
    raise exception 'ITEM_TRANCADO: destranque o item antes de mudar a quantidade' using errcode = '42501';
  end if;
  return r;
end $$;
create trigger recusa_trancado before insert or update or delete on public.perdas for each row execute function app.recusa_trancado();
create trigger recusa_trancado before insert or update or delete on public.compra_itens for each row execute function app.recusa_trancado();

-- Na contagem, item trancado fica com a quantidade da última contagem fechada.
create function app.contagem_respeita_trancado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_antes numeric;
begin
  if app.trancado(new.casa_id, new.insumo_id) then
    select ci.quantidade into v_antes from public.contagem_itens ci join public.contagens c on c.id = ci.contagem_id
     where c.casa_id = new.casa_id and c.status = 'fechada' and ci.insumo_id = new.insumo_id and c.id <> new.contagem_id
     order by c.data desc limit 1;
    if v_antes is distinct from new.quantidade then
      raise exception 'ITEM_TRANCADO: item trancado fica com a quantidade da última contagem' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger respeita_trancado before insert or update on public.contagem_itens for each row execute function app.contagem_respeita_trancado();

-- Transferência: item trancado na origem não sai, e trancado no destino não chega.
create function app.transferencia_respeita_trancado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; t public.transferencias;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select * into t from public.transferencias where id = r.transferencia_id;
  if (tg_op <> 'UPDATE' and app.trancado(t.casa_origem_id, r.insumo_id))
     or (tg_op = 'UPDATE' and app.trancado(t.casa_destino_id, r.insumo_id)) then
    raise exception 'ITEM_TRANCADO: destranque o item antes de mudar a quantidade' using errcode = '42501';
  end if;
  return r;
end $$;
create trigger respeita_trancado before insert or update or delete on public.transferencia_itens
  for each row execute function app.transferencia_respeita_trancado();

-- 6. POLÍTICAS: todas refeitas por permissão ----------------------------------
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table public.cargos enable row level security;
alter table public.itens_trancados enable row level security;
revoke all on public.cargos, public.itens_trancados from anon, authenticated;
grant select, insert, update, delete on public.cargos to authenticated;
grant select, insert, delete on public.itens_trancados to authenticated;

-- Grupo, casas, cargos e catálogo: todo membro lê, o dono muda.
create policy ler on public.tenants for select to authenticated using (app.membro(id));
create policy editar on public.tenants for update to authenticated using (app.dono(id)) with check (app.dono(id));
do $$
declare t text;
begin
  foreach t in array array['casas','cargos','insumos','insumo_embalagens','produtos','ficha_itens'] loop
    execute format($p$create policy ler on public.%I for select to authenticated using (app.membro(tenant_id))$p$, t);
    execute format($p$create policy gerir on public.%I for all to authenticated
      using (app.dono(tenant_id)) with check (app.dono(tenant_id))$p$, t);
  end loop;
end $$;
-- Ficha técnica: quem tem Criar ficha cadastra o prato.
create policy criar_ficha on public.produtos for insert to authenticated with check (app.pode(tenant_id, null, 'criarFicha'));
create policy criar_ficha on public.ficha_itens for insert to authenticated with check (app.pode(tenant_id, null, 'criarFicha'));

-- Pessoas: cada um lê o próprio vínculo. Quem cria login lê todos; só o dono grava direto.
-- Quem cria login grava pelas funções registrar_membro e definir_cargo, que conferem o cargo.
create policy ler on public.membros for select to authenticated
  using (user_id = (select auth.uid()) or app.pode(tenant_id, null, 'criarLogin'));
create policy gerir on public.membros for all to authenticated using (app.dono(tenant_id)) with check (app.dono(tenant_id));
create policy ler on public.membro_casas for select to authenticated
  using (app.pode(tenant_id, null, 'criarLogin')
    or exists (select 1 from public.membros m where m.id = membro_id and m.user_id = (select auth.uid())));
create policy gerir on public.membro_casas for all to authenticated using (app.dono(tenant_id)) with check (app.dono(tenant_id));

create policy gerir on public.fornecedores for all to authenticated
  using (app.pode(tenant_id, null, 'compras') or app.pode(tenant_id, null, 'contas'))
  with check (app.pode(tenant_id, null, 'compras') or app.pode(tenant_id, null, 'contas'));

-- Operação da casa: ler com a tela, gravar com a ação.
do $$
declare r record;
begin
  for r in select * from (values
      ('estoque_minimo', array['compras','contar'], 'lancarCompra'),
      ('perdas', array['contar','painel'], 'lancarPerda'),
      ('importacoes', array['importarVendas','painel'], 'importarVendas'),
      ('produto_pdv', array['importarVendas','painel','fichas'], 'importarVendas'),
      ('vendas_itens', array['importarVendas','painel'], 'importarVendas'),
      ('funcionarios', array['escalas','criarLogin'], 'editarEscala'),
      ('turnos', array['escalas'], 'editarEscala'),
      ('contas_pagar', array['contas'], 'contas'),
      ('contas_fixas', array['contas'], 'contas')) v(tabela, ler, gravar) loop
    execute format($p$create policy ler on public.%I for select to authenticated
      using (exists (select 1 from unnest(%L::text[]) x where app.pode(tenant_id, casa_id, x)))$p$, r.tabela, r.ler);
    execute format($p$create policy gravar on public.%I for all to authenticated
      using (app.pode(tenant_id, casa_id, %L)) with check (app.pode(tenant_id, casa_id, %L))$p$, r.tabela, r.gravar, r.gravar);
  end loop;
end $$;
-- Quem cria login liga a pessoa da escala ao login dela.
create policy vincular on public.funcionarios for update to authenticated
  using (app.pode(tenant_id, casa_id, 'criarLogin')) with check (app.pode(tenant_id, casa_id, 'criarLogin'));

-- Compra recebida e contagem fechada não mudam mais: só rascunho é editável.
do $$
declare r record; t text;
begin
  for r in select * from (values ('compras','compra_itens','compra_id', array['compras','painel'], 'lancarCompra'),
                                 ('contagens','contagem_itens','contagem_id', array['contar','painel'], 'contar')) v(pai, item, fk, ler, gravar) loop
    foreach t in array array[r.pai, r.item] loop
      execute format($p$create policy ler on public.%I for select to authenticated
        using (exists (select 1 from unnest(%L::text[]) x where app.pode(tenant_id, casa_id, x)))$p$, t, r.ler);
    end loop;
    execute format($p$create policy criar on public.%I for insert to authenticated
      with check (app.pode(tenant_id, casa_id, %L) and status = 'rascunho')$p$, r.pai, r.gravar);
    execute format($p$create policy editar on public.%I for update to authenticated
      using (app.pode(tenant_id, casa_id, %L) and status = 'rascunho') with check (app.pode(tenant_id, casa_id, %L))$p$, r.pai, r.gravar, r.gravar);
    execute format($p$create policy apagar on public.%I for delete to authenticated
      using (app.pode(tenant_id, casa_id, %L) and status = 'rascunho')$p$, r.pai, r.gravar);
    execute format($p$create policy criar on public.%1$I for insert to authenticated
      with check (app.pode(tenant_id, casa_id, %4$L) and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$,
      r.item, r.pai, r.fk, r.gravar);
    execute format($p$create policy editar on public.%1$I for update to authenticated
      using (app.pode(tenant_id, casa_id, %4$L) and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))
      with check (app.pode(tenant_id, casa_id, %4$L) and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$,
      r.item, r.pai, r.fk, r.gravar);
    execute format($p$create policy apagar on public.%1$I for delete to authenticated
      using (app.pode(tenant_id, casa_id, %4$L) and exists (select 1 from public.%2$I p where p.id = %3$I and p.status = 'rascunho'))$p$,
      r.item, r.pai, r.fk, r.gravar);
  end loop;
end $$;

-- Transferência: as duas pontas leem, a origem cria ou cancela enquanto não recebida.
create policy ler on public.transferencias for select to authenticated
  using (app.pode(tenant_id, casa_origem_id, 'contar') or app.pode(tenant_id, casa_destino_id, 'contar')
    or app.pode(tenant_id, casa_origem_id, 'painel'));
create policy enviar on public.transferencias for insert to authenticated
  with check (app.pode(tenant_id, casa_origem_id, 'contar') and status = 'enviada');
create policy cancelar on public.transferencias for delete to authenticated
  using (app.pode(tenant_id, casa_origem_id, 'contar') and status = 'enviada');
create policy ler on public.transferencia_itens for select to authenticated
  using (exists (select 1 from public.transferencias t where t.id = transferencia_id));
create policy enviar on public.transferencia_itens for insert to authenticated
  with check (quantidade_recebida is null and exists (select 1 from public.transferencias t
    where t.id = transferencia_id and t.status = 'enviada' and app.pode(t.tenant_id, t.casa_origem_id, 'contar')));
create policy cancelar on public.transferencia_itens for delete to authenticated
  using (exists (select 1 from public.transferencias t
    where t.id = transferencia_id and t.status = 'enviada' and app.pode(t.tenant_id, t.casa_origem_id, 'contar')));

-- Tarefas: quem vê a equipe lê, quem cria tarefa cria. O dono apaga qualquer uma, os outros só as que criaram.
create policy ler on public.tarefas for select to authenticated using (app.pode(tenant_id, casa_id, 'escalas'));
create policy criar on public.tarefas for insert to authenticated
  with check (app.pode(tenant_id, casa_id, 'criarTarefa') and criado_por = (select auth.uid()) and concluida_em is null);
create policy editar on public.tarefas for update to authenticated
  using (app.pode(tenant_id, casa_id, 'criarTarefa') and concluida_em is null)
  with check (app.pode(tenant_id, casa_id, 'criarTarefa'));
create policy apagar on public.tarefas for delete to authenticated
  using (app.dono(tenant_id) or (criado_por = (select auth.uid()) and app.pode(tenant_id, casa_id, 'criarTarefa')));

-- Cadeado: quem conta ou compra vê o que está trancado; quem tem a permissão tranca e destranca.
create policy ler on public.itens_trancados for select to authenticated
  using (app.pode(tenant_id, casa_id, 'contar') or app.pode(tenant_id, casa_id, 'compras') or app.pode(tenant_id, casa_id, 'painel'));
create policy trancar on public.itens_trancados for insert to authenticated
  with check (app.pode(tenant_id, casa_id, 'destrancarItem') and trancado_por = (select auth.uid()));
create policy destrancar on public.itens_trancados for delete to authenticated
  using (app.pode(tenant_id, casa_id, 'destrancarItem'));

create policy registrar on public.activity_log for insert to authenticated
  with check (user_id = (select auth.uid()) and app.membro(tenant_id));
create policy ler on public.activity_log for select to authenticated using (app.dono(tenant_id));

-- 7. FUNÇÕES QUE CONFEREM PERMISSÃO -------------------------------------------
create or replace function public.confirmar_transferencia(p_id uuid, p_itens jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare t public.transferencias;
begin
  select * into t from public.transferencias where id = p_id for update;
  if not found or not app.pode(t.tenant_id, t.casa_destino_id, 'contar') then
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

create or replace function public.marcar_tarefa(p_id uuid, p_feita boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tarefas;
begin
  select * into t from public.tarefas where id = p_id for update;
  if not found or not app.pode(t.tenant_id, t.casa_id, 'escalas') then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  update public.tarefas set concluida_em = case when p_feita then coalesce(t.concluida_em, now()) end where id = p_id;
end;
$$;

-- 8. LOGIN DA EQUIPE ----------------------------------------------------------
-- A função criar-login (Edge Function) confere aqui, com o login de quem pede, antes de criar o usuário no Auth.
create function public.pode_criar_login(p_tenant uuid, p_cargo uuid, p_casas uuid[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select (app.dono(p_tenant) or app.pode(p_tenant, null, 'criarLogin'))
    and app.cargo_cabe(p_tenant, p_cargo)
    -- Cargo sem Ver as 3 casas precisa de pelo menos uma casa, e todas do mesmo grupo.
    and (cardinality(coalesce(p_casas, '{}')) > 0
      or 'todasAsCasas' = any (coalesce((select app.permissoes_efetivas(c.permissoes, c.nunca) from public.cargos c where c.id = p_cargo), '{}')))
    and not exists (select 1 from unnest(coalesce(p_casas, '{}')) x
                    where not exists (select 1 from public.casas c where c.id = x and c.tenant_id = p_tenant))
$$;

-- Grava o vínculo do login novo. Roda com o login de quem pede, que é conferido de novo aqui.
create function public.registrar_membro(p_tenant uuid, p_user uuid, p_nome text, p_cargo uuid, p_casas uuid[],
  p_funcionario uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_nunca text[];
begin
  if not public.pode_criar_login(p_tenant, p_cargo, p_casas) then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_nome, ''))) not between 2 and 60 then raise exception 'NOME_INVALIDO'; end if;
  -- Só login novo: ninguém traz para o grupo uma conta que já é de outro lugar.
  if exists (select 1 from public.membros where user_id = p_user) then raise exception 'LOGIN_JA_USADO'; end if;
  select nunca into v_nunca from public.cargos where id = p_cargo;
  insert into public.membros (tenant_id, user_id, nome, papel, cargo_id)
  values (p_tenant, p_user, trim(p_nome), case when v_nunca @> '{escalas}' then 'financeiro' else 'equipe' end, p_cargo)
  returning id into v_id;
  insert into public.membro_casas (tenant_id, membro_id, casa_id) select p_tenant, v_id, x from unnest(coalesce(p_casas, '{}')) x;
  if p_funcionario is not null then
    update public.funcionarios set membro_id = v_id where id = p_funcionario and tenant_id = p_tenant
      and casa_id = any (coalesce(p_casas, '{}')) and membro_id is null;
    if not found then raise exception 'FUNCIONARIO_INVALIDO'; end if;
  end if;
  return v_id;
end $$;

-- Muda o cargo de alguém. O dono muda qualquer um, menos outro dono por aqui.
-- Quem cria login só mexe em quem tem cargo que cabe nas permissões dele, nunca em si mesmo.
create function public.definir_cargo(p_membro uuid, p_cargo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.membros;
begin
  select * into m from public.membros where id = p_membro for update;
  if not found or m.papel = 'dono' or m.user_id = (select auth.uid())
     or not (app.dono(m.tenant_id) or (app.pode(m.tenant_id, null, 'criarLogin') and app.cargo_cabe(m.tenant_id, m.cargo_id)))
     or not app.cargo_cabe(m.tenant_id, p_cargo) then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if not exists (select 1 from public.cargos where id = p_cargo and tenant_id = m.tenant_id) then raise exception 'CARGO_INVALIDO'; end if;
  if not exists (select 1 from public.membro_casas where membro_id = m.id)
     and not 'todasAsCasas' = any (coalesce((select app.permissoes_efetivas(permissoes, nunca) from public.cargos where id = p_cargo), '{}')) then
    raise exception 'SEM_CASA: escolha um cargo que vê as 3 casas';
  end if;
  update public.membros set cargo_id = p_cargo,
    papel = case when (select nunca from public.cargos where id = p_cargo) @> '{escalas}' then 'financeiro' else 'equipe' end
  where id = m.id;
end $$;

-- Tira o login (desativa). Mesmas regras de definir_cargo.
create function public.desativar_membro(p_membro uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.membros;
begin
  select * into m from public.membros where id = p_membro for update;
  if not found or m.user_id = (select auth.uid())
     or not (app.dono(m.tenant_id) or (m.papel <> 'dono' and app.pode(m.tenant_id, null, 'criarLogin') and app.cargo_cabe(m.tenant_id, m.cargo_id))) then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  update public.membros set ativo = false where id = m.id;
end $$;

-- Primeiro dono de um grupo, para quem administra o projeto (SQL Editor). Não roda pelo app.
create function app.primeiro_dono(p_tenant uuid, p_email text, p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_id uuid;
begin
  if exists (select 1 from public.membros where tenant_id = p_tenant and papel = 'dono' and ativo) then raise exception 'JA_TEM_DONO'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'USUARIO_NAO_EXISTE: crie o usuário em Authentication antes'; end if;
  insert into public.membros (tenant_id, user_id, nome, papel) values (p_tenant, v_user, trim(p_nome), 'dono') returning id into v_id;
  return v_id;
end $$;
revoke all on function app.primeiro_dono(uuid, text, text) from public, anon, authenticated;

revoke all on function public.pode_criar_login(uuid, uuid, uuid[]), public.registrar_membro(uuid, uuid, text, uuid, uuid[], uuid),
  public.definir_cargo(uuid, uuid), public.desativar_membro(uuid) from public, anon;
grant execute on function public.pode_criar_login(uuid, uuid, uuid[]), public.registrar_membro(uuid, uuid, text, uuid, uuid[], uuid),
  public.definir_cargo(uuid, uuid), public.desativar_membro(uuid) to authenticated;
revoke all on function app.trancado(uuid, uuid) from public;
grant execute on function app.trancado(uuid, uuid) to authenticated;
-- O gerente vê as 3 casas (definição do Matheus, 29/12/2026). O que ele muda continua só na casa dele.
-- "Ver as 3 casas" passa a valer para ver. Para mudar, quem tem casa definida só muda a dele;
-- quem não tem casa (o financeiro, um gerente geral) muda nas 3. Ver docs/03, "Configurações".

-- 1. VER: a regra de antes. Com "Ver as 3 casas", lê qualquer casa do grupo.
create function app.pode_ver(p_tenant uuid, p_casa uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_perm = any (app.minhas_permissoes(p_tenant))
    and (p_casa is null or app.dono(p_tenant) or 'todasAsCasas' = any (app.minhas_permissoes(p_tenant))
      or exists (select 1 from public.membro_casas mc join public.membros m on m.id = mc.membro_id
                 where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and mc.casa_id = p_casa)), false)
$$;

-- 2. MUDAR: só nas casas da pessoa. "Ver as 3 casas" só libera as 3 para quem não tem casa definida.
create or replace function app.pode(p_tenant uuid, p_casa uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_perm = any (app.minhas_permissoes(p_tenant))
    and (p_casa is null or app.dono(p_tenant)
      or exists (select 1 from public.membro_casas mc join public.membros m on m.id = mc.membro_id
                 where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and mc.casa_id = p_casa)
      or ('todasAsCasas' = any (app.minhas_permissoes(p_tenant))
          and not exists (select 1 from public.membro_casas mc join public.membros m on m.id = mc.membro_id
                          where m.tenant_id = p_tenant and m.user_id = (select auth.uid())))), false)
$$;
revoke all on function app.pode_ver(uuid, uuid, text) from public;
grant execute on function app.pode_ver(uuid, uuid, text) to authenticated;

-- 3. POLÍTICAS DE LEITURA: passam a usar pode_ver. As de gravar seguem com pode.
do $$
declare r record;
begin
  for r in select * from (values
      ('estoque_minimo', array['compras','contar']),
      ('perdas', array['contar','painel']),
      ('importacoes', array['importarVendas','painel']),
      ('produto_pdv', array['importarVendas','painel','fichas']),
      ('vendas_itens', array['importarVendas','painel']),
      ('funcionarios', array['escalas','criarLogin']),
      ('turnos', array['escalas']),
      ('contas_pagar', array['contas']),
      ('contas_fixas', array['contas']),
      ('compras', array['compras','painel']),
      ('compra_itens', array['compras','painel']),
      ('contagens', array['contar','painel']),
      ('contagem_itens', array['contar','painel'])) v(tabela, ler) loop
    execute format('drop policy ler on public.%I', r.tabela);
    execute format($p$create policy ler on public.%I for select to authenticated
      using (exists (select 1 from unnest(%L::text[]) x where app.pode_ver(tenant_id, casa_id, x)))$p$, r.tabela, r.ler);
  end loop;
end $$;

drop policy ler on public.transferencias;
create policy ler on public.transferencias for select to authenticated
  using (app.pode_ver(tenant_id, casa_origem_id, 'contar') or app.pode_ver(tenant_id, casa_destino_id, 'contar')
    or app.pode_ver(tenant_id, casa_origem_id, 'painel'));
drop policy ler on public.tarefas;
create policy ler on public.tarefas for select to authenticated using (app.pode_ver(tenant_id, casa_id, 'escalas'));
drop policy ler on public.itens_trancados;
create policy ler on public.itens_trancados for select to authenticated
  using (app.pode_ver(tenant_id, casa_id, 'contar') or app.pode_ver(tenant_id, casa_id, 'compras') or app.pode_ver(tenant_id, casa_id, 'painel'));

-- 4. CARGO DE PARTIDA: o gerente já nasce vendo as 3 casas. Cargos que já existem ficam como o dono deixou.
create or replace function app.cargo_padrao(p_tenant uuid, p_papel text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_nome text; v_perm text[]; v_nunca text[] := '{}'; v_id uuid;
begin
  case p_papel
    when 'gerente' then v_nome := 'Gerente';
      v_perm := '{todasAsCasas,fichas,criarFicha,contar,lancarPerda,importarVendas,destrancarItem,compras,lancarCompra,contas,escalas,editarEscala,criarTarefa,criarLogin}';
    when 'financeiro' then v_nome := 'Financeiro';
      v_perm := '{todasAsCasas,painel,fichas,compras,contas}'; v_nunca := '{escalas,editarEscala,criarTarefa,criarLogin}';
    else v_nome := 'Equipe'; v_perm := '{escalas}';
  end case;
  select id into v_id from public.cargos where tenant_id = p_tenant and lower(nome) = lower(v_nome);
  if v_id is null then
    insert into public.cargos (tenant_id, nome, permissoes, nunca) values (p_tenant, v_nome, v_perm, v_nunca) returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function app.cargo_padrao(uuid, text) from public, anon, authenticated;
-- O gerente também muda os dados das 3 casas (Matheus, 29/12/2026: "Também altera").
-- "Ver as 3 casas" volta a valer para ver e para mudar, dentro das outras permissões do cargo.
-- app.pode_ver (20261229_gerente_ve_as_3.sql) segue nas políticas de leitura e agora dá o mesmo resultado que app.pode.
create or replace function app.pode(p_tenant uuid, p_casa uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.pode_ver(p_tenant, p_casa, p_perm)
$$;
-- Login real (pedido do Matheus, 30/12/2026: "Manda fazer o login"). O app lê aqui quem entrou e o que o cargo libera.

-- Código curto da casa, o mesmo que o app usa na tela (pizzaria, boteco, cafe). Só letras minúsculas e hífen.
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
-- Estoque no banco (pedido do Matheus, 30/12/2026: "Manda ligar as telas"). ADR-007.
-- O app chama o insumo por um código curto (chope, limao) e mostra a quantidade na unidade da casa (kg, L, garrafas).
-- O banco guarda tudo na unidade base (g, ml, un): aqui fica a ponte.

-- 1. Código do insumo, o mesmo que o app usa. Um código por grupo: o limão do Boteco e o do Café são o mesmo insumo.
alter table public.insumos add column codigo text check (codigo ~ '^[a-z][a-z0-9-]{1,29}$');
create unique index insumos_codigo on public.insumos (tenant_id, codigo);

-- 2. Como cada casa usa o insumo. Fator em unidade base: 1 kg = 1000 g; "Barril de 30 L" = 30000 ml.
create table public.insumo_casas (
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  -- Unidade da tela (kg, L, garrafas) e quantas unidades base ela tem.
  unidade text not null check (length(trim(unidade)) between 1 and 20),
  fator_unidade numeric(14,3) not null check (fator_unidade > 0),
  compra_embalagem text not null check (length(trim(compra_embalagem)) between 1 and 40),
  compra_fator numeric(14,3) not null check (compra_fator > 0),
  -- Preço de referência da embalagem de compra, para sugerir pedido e estimar o custo antes da primeira compra.
  compra_preco numeric(12,2) not null default 0 check (compra_preco >= 0),
  contagem_embalagem text not null check (length(trim(contagem_embalagem)) between 1 and 40),
  contagem_fator numeric(14,3) not null check (contagem_fator > 0),
  -- De quanto em quanto o botão de + e - anda, na embalagem da contagem.
  contagem_passo numeric(10,3) not null default 1 check (contagem_passo > 0),
  fornecedor text check (fornecedor is null or length(trim(fornecedor)) between 1 and 60),
  ativo boolean not null default true,
  primary key (casa_id, insumo_id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id) on delete cascade
);
alter table public.insumo_casas enable row level security;
revoke all on public.insumo_casas from anon, authenticated;
grant select, insert, update, delete on public.insumo_casas to authenticated;
-- Catálogo, como insumos: todo membro lê, o dono muda.
create policy ler on public.insumo_casas for select to authenticated using (app.membro(tenant_id));
create policy gerir on public.insumo_casas for all to authenticated using (app.dono(tenant_id)) with check (app.dono(tenant_id));

-- 3. Recontagem pedida pelo dono: o gerente conta de novo só esses itens.
create table public.recontagens (
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  pedido_por uuid not null default auth.uid(),
  pedido_em timestamptz not null default now(),
  primary key (casa_id, insumo_id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id) on delete cascade
);
alter table public.recontagens enable row level security;
revoke all on public.recontagens from anon, authenticated;
grant select, insert, delete on public.recontagens to authenticated;
create policy ler on public.recontagens for select to authenticated
  using (app.pode_ver(tenant_id, casa_id, 'contar') or app.pode_ver(tenant_id, casa_id, 'painel'));
create policy pedir on public.recontagens for insert to authenticated
  with check (app.pode(tenant_id, casa_id, 'pedirRecontagem') and pedido_por = (select auth.uid()));
create policy cancelar on public.recontagens for delete to authenticated
  using (app.pode(tenant_id, casa_id, 'pedirRecontagem'));

-- 4. Recontar: a contagem fechada não reabre. Só os itens com recontagem pedida mudam, e o pedido sai.
-- p_itens: {"<insumo_id>": quantidade na unidade base}.
create function public.recontar(p_contagem uuid, p_itens jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  c record;
  k text;
  n integer := 0;
begin
  select id, tenant_id, casa_id, status into c from public.contagens where id = p_contagem;
  if c.id is null or not app.pode(c.tenant_id, c.casa_id, 'contar') then
    raise exception 'SEM_PERMISSAO: você não conta o estoque dessa casa' using errcode = '42501';
  end if;
  if c.status <> 'fechada' or exists (select 1 from public.contagens x
      where x.casa_id = c.casa_id and x.status = 'fechada' and x.data > (select data from public.contagens where id = c.id)) then
    raise exception 'CONTAGEM_ANTIGA: só a última contagem fechada pode ser recontada' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(coalesce(p_itens, '{}')) loop
    if not exists (select 1 from public.recontagens r where r.casa_id = c.casa_id and r.insumo_id = k::uuid) then
      raise exception 'SEM_RECONTAGEM: esse item não teve recontagem pedida' using errcode = '22023';
    end if;
    if (p_itens->>k)::numeric < 0 then raise exception 'QUANTIDADE_INVALIDA' using errcode = '22023'; end if;
    insert into public.contagem_itens (tenant_id, casa_id, contagem_id, insumo_id, quantidade)
    values (c.tenant_id, c.casa_id, c.id, k::uuid, (p_itens->>k)::numeric)
    on conflict (contagem_id, insumo_id) do update set quantidade = excluded.quantidade;
    delete from public.recontagens r where r.casa_id = c.casa_id and r.insumo_id = k::uuid;
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.recontar(uuid, jsonb) from public, anon;
grant execute on function public.recontar(uuid, jsonb) to authenticated;
-- Pedido feito ao fornecedor e ainda não chegou (docs/03, Compras). Some quando a compra chega.
create table public.pedidos (
  tenant_id uuid not null,
  casa_id uuid not null,
  insumo_id uuid not null,
  pedido_por uuid not null default auth.uid(),
  pedido_em timestamptz not null default now(),
  primary key (casa_id, insumo_id),
  foreign key (tenant_id, casa_id) references public.casas(tenant_id, id),
  foreign key (tenant_id, insumo_id) references public.insumos(tenant_id, id) on delete cascade
);
alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select, insert, delete on public.pedidos to authenticated;
create policy ler on public.pedidos for select to authenticated
  using (app.pode_ver(tenant_id, casa_id, 'compras') or app.pode_ver(tenant_id, casa_id, 'painel'));
create policy pedir on public.pedidos for insert to authenticated
  with check (app.pode(tenant_id, casa_id, 'lancarCompra') and pedido_por = (select auth.uid()));
create policy tirar on public.pedidos for delete to authenticated
  using (app.pode(tenant_id, casa_id, 'lancarCompra'));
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
-- Ficha técnica no banco (pedido do Matheus, 31/12/2026: "Manda ligar a ficha"). ADR-009.

-- 1. O prato é de uma casa, com preço de venda e rendimento. O nome não repete na mesma casa.
alter table public.produtos
  add column casa_id uuid,
  add column preco numeric(10,2) check (preco > 0 and preco <= 5000),
  add column porcoes int not null default 1 check (porcoes between 1 and 200),
  add foreign key (tenant_id, casa_id) references public.casas(tenant_id, id);
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.produtos'::regclass and contype = 'u' and pg_get_constraintdef(oid) = 'UNIQUE (tenant_id, nome)';
  execute format('alter table public.produtos drop constraint %I', c);
end $$;
create unique index produtos_nome_na_casa on public.produtos (tenant_id, casa_id, lower(nome));

-- 2. CMV alvo da casa. Vazio é 30% (docs/03).
alter table public.casas add column cmv_alvo numeric(4,3) check (cmv_alvo between 0.05 and 0.8);

-- 3. Ficha nova só pela função criar_ficha: prato e itens de uma vez, e só insumo que a casa usa.
-- Sem o insert direto, ninguém com Criar ficha acrescenta insumo na ficha de um prato que já existe.
drop policy criar_ficha on public.produtos;
drop policy criar_ficha on public.ficha_itens;

create function public.criar_ficha(p_casa uuid, p_nome text, p_preco numeric, p_porcoes int, p_itens jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid; v_id uuid; v_item record; v_n int := 0;
begin
  select tenant_id into v_tenant from public.casas where id = p_casa;
  if v_tenant is null or not app.pode(v_tenant, p_casa, 'criarFicha') then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_nome, ''))) not between 3 and 60 then raise exception 'NOME_INVALIDO'; end if;
  if p_preco is null or p_preco <= 0 or p_preco > 5000 then raise exception 'PRECO_INVALIDO'; end if;
  if p_porcoes is null or p_porcoes not between 1 and 200 then raise exception 'PORCOES_INVALIDAS'; end if;
  if jsonb_typeof(p_itens) <> 'object' then raise exception 'FICHA_SEM_INSUMO'; end if;
  begin
    insert into public.produtos (tenant_id, casa_id, nome, preco, porcoes)
    values (v_tenant, p_casa, trim(p_nome), round(p_preco, 2), p_porcoes) returning id into v_id;
  exception when unique_violation then raise exception 'FICHA_REPETIDA';
  end;
  for v_item in select key, value from jsonb_each_text(p_itens) loop
    if not exists (select 1 from public.insumo_casas ic where ic.casa_id = p_casa and ic.insumo_id = v_item.key::uuid and ic.ativo) then
      raise exception 'INSUMO_FORA_DA_CASA';
    end if;
    if v_item.value::numeric <= 0 then raise exception 'QUANTIDADE_INVALIDA'; end if;
    insert into public.ficha_itens (tenant_id, produto_id, insumo_id, quantidade) values (v_tenant, v_id, v_item.key::uuid, v_item.value::numeric);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'FICHA_SEM_INSUMO'; end if;
  return v_id;
end $$;

-- Muda o CMV alvo da casa. Quem tem Mudar o CMV alvo (o dono sempre).
create function public.definir_cmv_alvo(p_casa uuid, p_alvo numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid;
begin
  select tenant_id into v_tenant from public.casas where id = p_casa;
  if v_tenant is null or not app.pode(v_tenant, p_casa, 'mudarCmvAlvo') then
    raise exception 'SEM_PERMISSAO' using errcode = '42501';
  end if;
  if p_alvo is null or p_alvo not between 0.05 and 0.8 then raise exception 'ALVO_INVALIDO'; end if;
  update public.casas set cmv_alvo = round(p_alvo, 3) where id = p_casa;
end $$;

revoke all on function public.criar_ficha(uuid, text, numeric, int, jsonb), public.definir_cmv_alvo(uuid, numeric) from public, anon;
grant execute on function public.criar_ficha(uuid, text, numeric, int, jsonb), public.definir_cmv_alvo(uuid, numeric) to authenticated;

-- 4. Consumo teórico respeita o rendimento: a ficha é da receita inteira.
create or replace function public.consumo_periodo(p_inicial uuid, p_final uuid)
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
      -- A ficha é da receita inteira: cada venda gasta uma porção (ADR-009).
      coalesce((select sum(v.quantidade * f.quantidade / pr.porcoes) from public.vendas_itens v
        join public.produto_pdv p on p.casa_id = v.casa_id and p.codigo_pdv = v.codigo_pdv
        join public.produtos pr on pr.id = p.produto_id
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
