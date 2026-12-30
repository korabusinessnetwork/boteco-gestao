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
