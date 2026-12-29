-- O gerente também muda os dados das 3 casas (Matheus, 29/12/2026: "Também altera").
-- "Ver as 3 casas" volta a valer para ver e para mudar, dentro das outras permissões do cargo.
-- app.pode_ver (20261229_gerente_ve_as_3.sql) segue nas políticas de leitura e agora dá o mesmo resultado que app.pode.
create or replace function app.pode(p_tenant uuid, p_casa uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.pode_ver(p_tenant, p_casa, p_perm)
$$;
