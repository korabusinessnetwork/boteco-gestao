-- Dados FICTÍCIOS para o projeto de testes. Nenhum dado real de cliente.
-- Roda uma vez, depois das migrations. Não cria login: o primeiro dono entra pelo passo a passo do ADR-006 ("Primeiro acesso").
-- Ids fixos para dar para rodar de novo sem duplicar (on conflict do nothing).

insert into public.tenants (id, nome, slug) values
  ('d0000000-0000-4000-8000-000000000001', 'Grupo Demonstração', 'grupo-demo')
on conflict do nothing;

insert into public.casas (id, tenant_id, nome, cor, codigo) values
  ('d0000000-0000-4000-8000-000000000011', 'd0000000-0000-4000-8000-000000000001', 'Pizzaria Demo', '#5e3a22', 'pizzaria'),
  ('d0000000-0000-4000-8000-000000000012', 'd0000000-0000-4000-8000-000000000001', 'Boteco Demo', '#1c1c1c', 'boteco'),
  ('d0000000-0000-4000-8000-000000000013', 'd0000000-0000-4000-8000-000000000001', 'Café Demo', '#1f5c40', 'cafe')
on conflict do nothing;

-- Cargos de partida (docs/03, tabela de permissões).
insert into public.cargos (id, tenant_id, nome, permissoes, nunca) values
  ('d0000000-0000-4000-8000-000000000021', 'd0000000-0000-4000-8000-000000000001', 'Gerente',
   '{todasAsCasas,fichas,criarFicha,contar,lancarPerda,importarVendas,destrancarItem,compras,lancarCompra,contas,escalas,editarEscala,criarTarefa,criarLogin}', '{}'),
  ('d0000000-0000-4000-8000-000000000022', 'd0000000-0000-4000-8000-000000000001', 'Financeiro',
   '{todasAsCasas,painel,fichas,compras,contas}', '{escalas,editarEscala,criarTarefa,criarLogin}'),
  ('d0000000-0000-4000-8000-000000000023', 'd0000000-0000-4000-8000-000000000001', 'Caixa', '{escalas,contar}', '{}'),
  ('d0000000-0000-4000-8000-000000000024', 'd0000000-0000-4000-8000-000000000001', 'Garçom', '{escalas}', '{}'),
  ('d0000000-0000-4000-8000-000000000025', 'd0000000-0000-4000-8000-000000000001', 'Garçonete', '{escalas}', '{}'),
  ('d0000000-0000-4000-8000-000000000026', 'd0000000-0000-4000-8000-000000000001', 'Cozinha', '{escalas}', '{}'),
  ('d0000000-0000-4000-8000-000000000027', 'd0000000-0000-4000-8000-000000000001', 'Bartender', '{escalas}', '{}')
on conflict do nothing;

insert into public.insumos (id, tenant_id, nome, categoria, unidade_base) values
  ('d0000000-0000-4000-8000-000000000101', 'd0000000-0000-4000-8000-000000000001', 'Chope pilsen', 'bebidas', 'ml'),
  ('d0000000-0000-4000-8000-000000000102', 'd0000000-0000-4000-8000-000000000001', 'Muçarela', 'laticinios', 'g'),
  ('d0000000-0000-4000-8000-000000000103', 'd0000000-0000-4000-8000-000000000001', 'Café em grão', 'mercearia', 'g'),
  ('d0000000-0000-4000-8000-000000000104', 'd0000000-0000-4000-8000-000000000001', 'Picanha', 'carnes', 'g')
on conflict do nothing;

insert into public.insumo_embalagens (tenant_id, insumo_id, nome, fator)
select 'd0000000-0000-4000-8000-000000000001', i, n, f from (values
  ('d0000000-0000-4000-8000-000000000101'::uuid, 'Barril de 30 L', 30000),
  ('d0000000-0000-4000-8000-000000000102'::uuid, 'Quilo', 1000),
  ('d0000000-0000-4000-8000-000000000103'::uuid, 'Pacote de 1 kg', 1000),
  ('d0000000-0000-4000-8000-000000000104'::uuid, 'Quilo', 1000)) v(i, n, f)
where not exists (select 1 from public.insumo_embalagens e where e.insumo_id = v.i);

-- Equipe fictícia, sem login. Só nome, casa e função.
insert into public.funcionarios (id, tenant_id, casa_id, nome, funcao) values
  ('d0000000-0000-4000-8000-000000000201', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000012', 'Carla', 'Garçonete'),
  ('d0000000-0000-4000-8000-000000000202', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000012', 'Sônia', 'Caixa'),
  ('d0000000-0000-4000-8000-000000000203', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000011', 'Júlia', 'Garçonete'),
  ('d0000000-0000-4000-8000-000000000204', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000013', 'Bruno', 'Cozinha')
on conflict do nothing;

-- O chope do Boteco Demo começa trancado, como na demo. Sem login ainda, o "quem trancou" é o próprio grupo.
-- Uma conta de luz fictícia por casa, para testar quem vê e quem muda contas.
insert into public.contas_pagar (tenant_id, casa_id, descricao, categoria, valor, competencia, vencimento)
select 'd0000000-0000-4000-8000-000000000001', id, 'Luz (fictícia)', 'energia_agua_gas', 100, '2026-12-01', '2026-12-10' from public.casas
 where tenant_id = 'd0000000-0000-4000-8000-000000000001'
   and not exists (select 1 from public.contas_pagar c where c.casa_id = casas.id and c.descricao = 'Luz (fictícia)');

insert into public.itens_trancados (tenant_id, casa_id, insumo_id, trancado_por) values
  ('d0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000012', 'd0000000-0000-4000-8000-000000000101',
   'd0000000-0000-4000-8000-000000000001')
on conflict do nothing;
