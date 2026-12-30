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
