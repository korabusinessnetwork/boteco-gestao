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
