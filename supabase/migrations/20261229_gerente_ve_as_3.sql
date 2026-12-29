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
