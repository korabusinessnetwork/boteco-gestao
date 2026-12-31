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
