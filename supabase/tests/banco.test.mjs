// Testes do banco em Postgres local (PGlite), sem precisar de projeto no Supabase.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [T1, T2, A, B, C, X] = [1, 2, 11, 12, 13, 21].map(id);
const U = { dono: id(101), gerA: id(102), gerB: id(103), fin: id(104), dono2: id(105), inativo: id(106) };
const [CHOPP, CARNE, COPO] = [201, 202, 301].map(id);
const [C0, C1, TR, CR] = [401, 402, 501, 601].map(id);
const GER1 = id(801);

async function como(user, fn) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
    await tx.exec('set local role authenticated');
    return fn(tx);
  });
}
const linhas = (user, sql, p) => como(user, async (tx) => (await tx.query(sql, p)).rows);
const afeta = (user, sql, p) => como(user, async (tx) => (await tx.query(sql, p)).affectedRows);
const bloqueia = (user, sql, re = /row-level security|permission denied|SEM_PERMISSAO/) =>
  assert.rejects(() => linhas(user, sql), re);

before(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated, anon;`);
  const dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort())
    await db.exec(readFileSync(new URL(f, dir), 'utf8'));
  await db.exec(`
    insert into auth.users values ${Object.values(U).map((u) => `('${u}')`).join(',')};
    insert into tenants (id,nome,slug) values ('${T1}','Grupo 1','g1'),('${T2}','Grupo 2','g2');
    insert into casas (id,tenant_id,nome) values ('${A}','${T1}','A'),('${B}','${T1}','B'),('${C}','${T1}','C'),('${X}','${T2}','X');
    insert into membros (id,tenant_id,user_id,nome,papel,ativo) values
      ('${id(901)}','${T1}','${U.dono}','Dono','dono',true),('${id(902)}','${T1}','${U.gerA}','GA','gerente',true),
      ('${id(903)}','${T1}','${U.gerB}','GB','gerente',true),('${id(904)}','${T1}','${U.fin}','Fin','financeiro',true),
      ('${id(905)}','${T2}','${U.dono2}','Dono 2','dono',true),('${id(906)}','${T1}','${U.inativo}','Ex','dono',false);
    insert into membro_casas values ('${T1}','${id(902)}','${A}'),('${T1}','${id(903)}','${B}');
    insert into insumos (id,tenant_id,nome,categoria,unidade_base) values
      ('${CHOPP}','${T1}','Chopp','bebidas','ml'),('${CARNE}','${T1}','Carne','carnes','g');
    insert into produtos (id,tenant_id,nome) values ('${COPO}','${T1}','Chopp 300 ml');
    insert into ficha_itens values ('${T1}','${COPO}','${CHOPP}',300);
    insert into produto_pdv values ('${T1}','${A}','10','${COPO}');
    insert into contas_pagar (tenant_id,casa_id,descricao,categoria,valor,competencia,vencimento)
      select tenant_id,id,'Luz','energia_agua_gas',100,'2026-12-01','2026-12-10' from casas;
    insert into funcionarios (tenant_id,casa_id,nome,funcao) select tenant_id,id,'F '||nome,'garcom' from casas;
    insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${A}','${CHOPP}','2026-12-03',1000,'quebra');
    insert into contagens (id,tenant_id,casa_id,data,status) values
      ('${C0}','${T1}','${A}','2026-12-01','fechada'),('${C1}','${T1}','${A}','2026-12-08','fechada');
    insert into contagem_itens values ('${T1}','${A}','${C0}','${CHOPP}',20000),('${T1}','${A}','${C1}','${CHOPP}',15000);
    insert into compras (id,tenant_id,casa_id,data_recebimento,status) values
      ('${CR}','${T1}','${A}','2026-12-02','recebida'),
      ('${id(602)}','${T1}','${A}','2026-12-01','recebida'),('${id(603)}','${T1}','${A}','2026-12-05','rascunho');
    insert into compra_itens (tenant_id,casa_id,compra_id,insumo_id,quantidade,custo_total) values
      ('${T1}','${A}','${CR}','${CHOPP}',50000,600),
      ('${T1}','${A}','${id(602)}','${CHOPP}',9999,999),('${T1}','${A}','${id(603)}','${CHOPP}',9999,999);
    insert into transferencias (id,tenant_id,casa_origem_id,casa_destino_id,data_envio) values ('${TR}','${T1}','${A}','${B}','2026-12-04');
    insert into transferencia_itens values ('${T1}','${TR}','${CHOPP}',10000,null);
    insert into importacoes (id,tenant_id,casa_id,arquivo_nome,arquivo_hash) values ('${id(701)}','${T1}','${A}','v.csv','h1');
    insert into vendas_itens (tenant_id,casa_id,importacao_id,data,codigo_pdv,nome_pdv,quantidade,valor_total) values
      ('${T1}','${A}','${id(701)}','2026-12-05','10','CHOPP 300',130,1300),
      ('${T1}','${A}','${id(701)}','2026-12-05','99','PICANHA',5,400);`);
  // Os testes de "fica na casa dele" usam um gerente de uma casa só: o Gerente padrão sem Ver as 3 casas.
  await db.exec(`insert into cargos (id,tenant_id,nome,permissoes) select '${GER1}',tenant_id,'Gerente da casa',array_remove(permissoes,'todasAsCasas')
      from cargos where tenant_id='${T1}' and nome='Gerente';
    update membros set cargo_id='${GER1}' where id in ('${id(902)}','${id(903)}');`);
});

test('toda tabela tem RLS ativa, política e nada para anon', async () => {
  const { rows } = await db.query(`select c.relname from pg_class c where relnamespace='public'::regnamespace and relkind='r'
    and (not relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid=c.oid) or has_table_privilege('anon',c.oid,'select'))`);
  assert.deepEqual(rows, []);
});
test('dono de um grupo não vê nada do outro', async () => {
  const { rows } = await db.query(`select table_name t from information_schema.columns where table_schema='public' and column_name='tenant_id'`);
  for (const { t } of rows)
    assert.equal((await linhas(U.dono2, `select 1 from ${t} where tenant_id='${T1}'`)).length, 0, t);
});
test('gerente padrão vê e muda as 3 casas; sem Ver as 3 casas, fica na dele', async () => {
  const n = async (u, t) => (await linhas(u, `select 1 from ${t}`)).length;
  // Gerente de uma casa só.
  assert.equal(await n(U.gerA, 'contas_pagar'), 1);
  assert.equal(await afeta(U.gerA, `update contas_pagar set valor=101 where casa_id='${B}'`), 0);
  // Gerente padrão: Ver as 3 casas ligado.
  await db.exec(`update membros set cargo_id=(select id from cargos where tenant_id='${T1}' and nome='Gerente') where id in ('${id(902)}','${id(903)}')`);
  assert.equal(await n(U.gerA, 'contas_pagar'), 3);
  assert.equal(await n(U.gerA, 'funcionarios'), 3);
  assert.equal(await n(U.gerB, 'perdas'), 1);
  assert.equal(await afeta(U.gerA, `update contas_pagar set valor=101 where casa_id in ('${A}','${B}')`), 2);
  assert.equal(await afeta(U.fin, `update contas_pagar set valor=100 where casa_id in ('${A}','${B}')`), 2);
  assert.equal(await afeta(U.gerA, `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${B}','${CHOPP}','2026-12-09',1,'outro')`), 1);
  await db.exec(`delete from perdas where casa_id='${B}'; update membros set cargo_id='${GER1}' where id in ('${id(902)}','${id(903)}')`);
  assert.equal(await n(U.dono, 'contas_pagar'), 3);
  assert.equal(await n(U.fin, 'contas_pagar'), 3);
});
test('financeiro não vê equipe e não mexe em estoque', async () => {
  assert.equal((await linhas(U.fin, 'select 1 from funcionarios')).length, 0);
  await bloqueia(U.fin, `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${A}','${CHOPP}','2026-12-09',1,'outro')`);
});
test('membro inativo perde o acesso', async () =>
  assert.equal((await linhas(U.inativo, 'select 1 from casas')).length, 0));
test('gerente de uma casa não escreve em outra nem se promove', async () => {
  await bloqueia(U.gerA, `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${B}','${CHOPP}','2026-12-09',1,'outro')`);
  assert.equal(await afeta(U.gerA, `update membros set papel='dono'`), 0);
  await bloqueia(U.gerA, `insert into membro_casas values ('${T1}','${id(902)}','${B}')`);
});
test('dono não altera o próprio plano', async () => {
  await bloqueia(U.dono, `update tenants set plano='pro'`);
  assert.equal(await afeta(U.dono, `update tenants set nome='Novo'`), 1);
});
test('compra recebida e contagem fechada são imutáveis', async () => {
  assert.equal(await afeta(U.dono, `update compras set data_recebimento='2026-12-03' where id='${CR}'`), 0);
  assert.equal(await afeta(U.dono, `update contagem_itens set quantidade=0 where contagem_id='${C1}'`), 0);
  assert.equal(await afeta(U.dono, `delete from contagens where id='${C1}'`), 0);
});
test('rascunho de compra pode ser recebido pelo gerente', async () => {
  const r = await linhas(U.gerB, `insert into compras (tenant_id,casa_id,data_recebimento) values ('${T1}','${B}','2026-12-09') returning id`);
  assert.equal(await afeta(U.gerB, `update compras set status='recebida' where id='${r[0].id}'`), 1);
});
test('consumo real x teórico fecha com a conta feita à mão', async () => {
  // real: 20000 + 50000 - 10000 - 15000 = 45000; teórico: 130 x 300 = 39000
  // sem explicação: 45000 - 39000 - 1000 = 5000 ml; custo 600/50000 = 0,012; valor R$ 60
  for (const u of [U.gerA, U.dono, U.fin]) {
    const [r, ...resto] = await linhas(u, `select * from consumo_periodo('${C0}','${C1}')`);
    assert.equal(resto.length, 0);
    assert.deepEqual([r.consumo_real, r.consumo_teorico, r.perda_registrada, r.diferenca_sem_explicacao, r.valor_sem_explicacao].map(Number),
      [45000, 39000, 1000, 5000, 60]);
  }
  await bloqueia(U.gerB, `select * from consumo_periodo('${C0}','${C1}')`, /CONTAGENS_INVALIDAS/);
});
test('venda sem ficha técnica aparece na lista de pendências', async () => {
  const r = await linhas(U.gerA, 'select nome_pdv from vw_vendas_sem_ficha');
  assert.deepEqual(r.map((x) => x.nome_pdv), ['PICANHA']);
});
test('só o destino confirma a transferência, e só uma vez', async () => {
  await bloqueia(U.gerA, `select confirmar_transferencia('${TR}')`);
  await linhas(U.gerB, `select confirmar_transferencia('${TR}', '{"${CHOPP}": 9500}')`);
  const [i] = await linhas(U.gerA, 'select quantidade_recebida q from transferencia_itens');
  assert.equal(Number(i.q), 9500);
  await bloqueia(U.gerB, `select confirmar_transferencia('${TR}')`, /JA_RECEBIDA/);
  assert.equal(await afeta(U.gerA, `delete from transferencias`), 0);
});
test('mesmo arquivo e mesmo dia do PDV não duplicam vendas', async () => {
  await bloqueia(U.gerA, `insert into importacoes (tenant_id,casa_id,arquivo_nome,arquivo_hash) values ('${T1}','${A}','v2.csv','h1')`, /unique/);
  await bloqueia(U.gerA, `insert into vendas_itens (tenant_id,casa_id,importacao_id,data,codigo_pdv,nome_pdv,quantidade,valor_total)
    values ('${T1}','${A}','${id(701)}','2026-12-05','10','x',1,1)`, /unique/);
});
test('tarefas: gerente só na casa dele, financeiro não vê, funcionário da mesma casa', async () => {
  const [fa] = await linhas(U.dono, `select id from funcionarios where casa_id='${A}'`);
  const [fb] = await linhas(U.dono, `select id from funcionarios where casa_id='${B}'`);
  const nova = (u, casa, resp, t = 'Limpar a chopeira') => linhas(u,
    `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_funcionario_id) values ('${T1}','${casa}','${t}','2026-12-22','${resp}') returning id`);
  const [t1] = await nova(U.gerA, A, fa.id);
  await linhas(U.dono, `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_membro_id) values ('${T1}','${B}','Trocar a borracha','2026-12-22','${id(903)}')`);
  await bloqueia(U.gerA, `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_funcionario_id) values ('${T1}','${B}','Fora da casa','2026-12-22','${fb.id}')`);
  await bloqueia(U.gerA, `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_funcionario_id,criado_por) values ('${T1}','${A}','Em nome de outro','2026-12-22','${fa.id}','${U.dono}')`);
  await assert.rejects(() => nova(U.dono, A, fb.id), /foreign key/);
  await assert.rejects(() => linhas(U.dono, `insert into tarefas (tenant_id,casa_id,titulo,prazo) values ('${T1}','${A}','Sem ninguém','2026-12-22')`), /check/);
  await assert.rejects(() => nova(U.dono, A, fa.id, 'ok'), /check/);
  assert.equal((await linhas(U.gerA, 'select 1 from tarefas')).length, 1);
  assert.equal((await linhas(U.dono, 'select 1 from tarefas')).length, 2);
  assert.equal((await linhas(U.fin, 'select 1 from tarefas')).length, 0);
  assert.equal((await linhas(U.inativo, 'select 1 from tarefas')).length, 0);
  // Feita só pela função, e pode ser desfeita.
  await bloqueia(U.gerA, `update tarefas set concluida_em=now() where id='${t1.id}'`);
  await bloqueia(U.gerB, `select marcar_tarefa('${t1.id}', true)`);
  await bloqueia(U.fin, `select marcar_tarefa('${t1.id}', true)`);
  await linhas(U.gerA, `select marcar_tarefa('${t1.id}', true)`);
  assert.equal(await afeta(U.gerA, `update tarefas set titulo='Mudou depois de feita' where id='${t1.id}'`), 0);
  await linhas(U.gerA, `select marcar_tarefa('${t1.id}', false)`);
  const [aberta] = await linhas(U.dono, `select concluida_em from tarefas where id='${t1.id}'`);
  assert.equal(aberta.concluida_em, null);
  // Apagar: o gerente só as que criou, o dono qualquer uma.
  assert.equal(await afeta(U.gerB, `delete from tarefas`), 0);
  assert.equal(await afeta(U.gerA, `delete from tarefas where id='${t1.id}'`), 1);
  assert.equal(await afeta(U.dono, `delete from tarefas`), 1);
});

test('contas fixas: lança o mês uma vez, respeita casa e dia curto, conta paga não muda', async () => {
  const fixa = (u, casa, dia, nome = 'Aluguel') => linhas(u, `insert into contas_fixas (tenant_id,casa_id,descricao,categoria,valor,dia_vencimento,criada_em)
    values ('${T1}','${casa}','${nome}','aluguel',6500,${dia},'2026-12-01') returning id`);
  const [f] = await fixa(U.gerA, A, 31);
  await fixa(U.fin, B, 10, 'Internet');
  await bloqueia(U.gerA, `insert into contas_fixas (tenant_id,casa_id,descricao,categoria,valor,dia_vencimento) values ('${T1}','${B}','Fora','outros',10,5)`);
  await assert.rejects(() => fixa(U.dono, C, 32), /check/);
  // O gerente só lança a da casa dele. O dono lança o resto. Rodar de novo não duplica.
  assert.deepEqual(await linhas(U.gerA, `select lancar_contas_fixas('2027-02-10') as n`), [{ n: 1 }]);
  assert.deepEqual(await linhas(U.dono, `select lancar_contas_fixas('2027-02-10') as n`), [{ n: 1 }]);
  assert.deepEqual(await linhas(U.dono, `select lancar_contas_fixas('2027-02-28') as n`), [{ n: 0 }]);
  const [fev] = await linhas(U.dono, `select vencimento::text v, competencia::text c from contas_pagar where conta_fixa_id='${f.id}'`);
  assert.deepEqual(fev, { v: '2027-02-28', c: '2027-02-01' });
  // Fixa cadastrada depois do dia não lança conta já vencida naquele mês.
  await linhas(U.dono, `insert into contas_fixas (tenant_id,casa_id,descricao,categoria,valor,dia_vencimento,criada_em)
    values ('${T1}','${C}','Gás','energia_agua_gas',300,5,'2027-03-20')`);
  await linhas(U.dono, `select lancar_contas_fixas('2027-03-01')`);
  assert.equal((await linhas(U.dono, `select 1 from contas_pagar where descricao='Gás'`)).length, 0);
  await linhas(U.dono, `select lancar_contas_fixas('2027-04-01')`);
  assert.equal((await linhas(U.dono, `select 1 from contas_pagar where descricao='Gás'`)).length, 1);
  // Conta em aberto edita e apaga. Paga, não: só desfaz o pagamento.
  const [c] = await linhas(U.gerA, `select id from contas_pagar where conta_fixa_id='${f.id}'`);
  assert.equal(await afeta(U.gerA, `update contas_pagar set valor=7000 where id='${c.id}'`), 1);
  await linhas(U.gerA, `update contas_pagar set pago_em='2027-02-27' where id='${c.id}'`);
  await bloqueia(U.gerA, `update contas_pagar set valor=1 where id='${c.id}'`, /CONTA_PAGA/);
  await bloqueia(U.dono, `delete from contas_pagar where id='${c.id}'`, /CONTA_PAGA/);
  assert.equal(await afeta(U.gerA, `update contas_pagar set pago_em=null where id='${c.id}'`), 1);
  // Apagar a fixa para os próximos meses e deixa a conta lançada.
  assert.equal(await afeta(U.gerA, `delete from contas_fixas where id='${f.id}'`), 1);
  assert.equal((await linhas(U.dono, `select conta_fixa_id from contas_pagar where id='${c.id}'`))[0].conta_fixa_id, null);
  assert.equal(await afeta(U.gerA, `delete from contas_pagar where id='${c.id}'`), 1);
  // Conta apagada não volta quando o mês roda de novo.
  const [luz] = await linhas(U.dono, `select id from contas_pagar where descricao='Internet'`);
  assert.equal(await afeta(U.dono, `delete from contas_pagar where id='${luz.id}'`), 1);
  assert.deepEqual(await linhas(U.dono, `select lancar_contas_fixas('2027-02-15') as n`), [{ n: 0 }]);
});

test('perda apagada sai com o lançamento inteiro, só por dono e gerente da casa', async () => {
  const L = id(801);
  await linhas(U.gerA, `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo,lancamento) values
    ('${T1}','${A}','${CHOPP}','2026-12-09',300,'erro_producao','${L}'),('${T1}','${A}','${CARNE}','2026-12-09',200,'erro_producao','${L}')`);
  assert.equal(await afeta(U.fin, `delete from perdas where lancamento='${L}'`), 0);
  assert.equal(await afeta(U.gerB, `delete from perdas where lancamento='${L}'`), 0);
  assert.equal(await afeta(U.gerA, `delete from perdas where lancamento='${L}'`), 2);
});

test('cor da casa: só hexadecimal, e só o dono muda', async () => {
  assert.equal(await afeta(U.dono, `update casas set cor='#1f5c40' where id='${A}'`), 1);
  await assert.rejects(() => linhas(U.dono, `update casas set cor='verde' where id='${A}'`), /check/);
  assert.equal(await afeta(U.gerA, `update casas set cor='#000000' where id='${A}'`), 0);
});

// Permissões por cargo, login da equipe e cadeado (ADR-006). Pessoas novas entram aqui, com ids 11xx.
const N = { garconete: id(1101), novo: id(1102), outro: id(1103) };
const GARC = id(1201);
test('cargo liga e desliga o acesso, e quem não vê as 3 casas fica na dele', async () => {
  await db.exec(`insert into auth.users values ('${N.garconete}'),('${N.novo}'),('${N.outro}');
    insert into cargos (id,tenant_id,nome,permissoes) values ('${GARC}','${T1}','Garçonete','{escalas}');
    insert into membros (id,tenant_id,user_id,nome,papel,cargo_id) values ('${id(1301)}','${T1}','${N.garconete}','Carla','equipe','${GARC}');
    insert into membro_casas values ('${T1}','${id(1301)}','${A}');`);
  const perda = (casa) => `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${casa}','${CARNE}','2026-12-09',1,'outro')`;
  assert.equal((await linhas(N.garconete, 'select 1 from funcionarios')).length, 1);
  assert.equal((await linhas(N.garconete, 'select 1 from perdas')).length, 0);
  await bloqueia(N.garconete, perda(A));
  // Ação sem a tela não vale: Lançar perda sem Contar o estoque.
  await db.exec(`update cargos set permissoes='{escalas,lancarPerda}' where id='${GARC}'`);
  await bloqueia(N.garconete, perda(A));
  await db.exec(`update cargos set permissoes='{escalas,contar,lancarPerda}' where id='${GARC}'`);
  assert.equal(await afeta(N.garconete, perda(A)), 1);
  await bloqueia(N.garconete, perda(B));
  // Só o dono muda cargo.
  assert.equal(await afeta(U.gerA, `update cargos set permissoes='{}' where id='${GARC}'`), 0);
  assert.equal(await afeta(U.dono, `update cargos set nome='Garçonete' where id='${GARC}'`), 1);
});
test('painel só vale com as 3 casas, e o financeiro nunca vê a equipe', async () => {
  assert.deepEqual((await db.query(`select app.permissoes_efetivas('{painel,pedirRecontagem}','{}') p`)).rows[0].p, []);
  assert.deepEqual((await db.query(`select app.permissoes_efetivas('{todasAsCasas,painel,pedirRecontagem}','{}') p`)).rows[0].p,
    ['todasAsCasas', 'painel', 'pedirRecontagem']);
  await assert.rejects(() => linhas(U.dono, `update cargos set nunca='{}' where nome='Financeiro'`), /TRAVA_FIXA/);
  // Mesmo que o cargo ligue a equipe, o papel financeiro barra.
  await db.exec(`update cargos set permissoes=permissoes||'{escalas}' where nome='Financeiro'`);
  assert.equal((await linhas(U.fin, 'select 1 from funcionarios')).length, 0);
  assert.equal((await linhas(U.fin, 'select 1 from tarefas')).length, 0);
});
test('cadeado: item trancado não muda, só quem tem a permissão destranca', async () => {
  const perda = `insert into perdas (tenant_id,casa_id,insumo_id,data,quantidade,motivo) values ('${T1}','${A}','${CHOPP}','2026-12-09',1,'outro')`;
  await bloqueia(N.garconete, `insert into itens_trancados (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CHOPP}')`);
  await bloqueia(U.gerB, `insert into itens_trancados (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CHOPP}')`);
  assert.equal(await afeta(U.gerA, `insert into itens_trancados (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CHOPP}')`), 1);
  await assert.rejects(() => linhas(U.gerA, perda), /ITEM_TRANCADO/);
  await assert.rejects(() => linhas(N.garconete, perda), /ITEM_TRANCADO/);
  await linhas(U.dono, `insert into compras (id,tenant_id,casa_id,data_recebimento) values ('${id(1401)}','${T1}','${A}','2026-12-09')`);
  await assert.rejects(() => linhas(U.dono, `insert into compra_itens (tenant_id,casa_id,compra_id,insumo_id,quantidade,custo_total) values ('${T1}','${A}','${id(1401)}','${CHOPP}',1000,10)`), /ITEM_TRANCADO/);
  await linhas(U.gerA, `insert into transferencias (id,tenant_id,casa_origem_id,casa_destino_id,data_envio) values ('${id(1402)}','${T1}','${A}','${B}','2026-12-09')`);
  await assert.rejects(() => linhas(U.gerA, `insert into transferencia_itens (tenant_id,transferencia_id,insumo_id,quantidade_enviada) values ('${T1}','${id(1402)}','${CHOPP}',100)`), /ITEM_TRANCADO/);
  // Na contagem, fica com a quantidade da última contagem fechada.
  const { rows: [ult] } = await db.query(`select ci.quantidade from contagem_itens ci join contagens c on c.id=ci.contagem_id
    where c.casa_id='${A}' and c.status='fechada' and ci.insumo_id='${CHOPP}' order by c.data desc limit 1`);
  await linhas(U.gerA, `insert into contagens (id,tenant_id,casa_id,data) values ('${id(1403)}','${T1}','${A}','2026-12-20')`);
  await assert.rejects(() => linhas(U.gerA, `insert into contagem_itens values ('${T1}','${A}','${id(1403)}','${CHOPP}',1)`), /ITEM_TRANCADO/);
  assert.equal(await afeta(U.gerA, `insert into contagem_itens values ('${T1}','${A}','${id(1403)}','${CHOPP}',${ult.quantidade})`), 1);
  assert.equal(await afeta(N.garconete, `delete from itens_trancados where insumo_id='${CHOPP}'`), 0);
  assert.equal(await afeta(U.gerA, `delete from itens_trancados where insumo_id='${CHOPP}'`), 1);
  assert.equal(await afeta(U.gerA, perda), 1);
});
test('login: quem cria só dá cargo que cabe nas permissões dele, e nunca a si mesmo', async () => {
  const equipe = (await db.query(`select app.cargo_padrao('${T1}','equipe') id`)).rows[0].id;
  const fin = (await db.query(`select id from cargos where tenant_id='${T1}' and nome='Financeiro'`)).rows[0].id;
  const registrar = (u, user, cargo, casas) => linhas(u, `select registrar_membro('${T1}','${user}','Pessoa nova','${cargo}','{${casas}}') m`);
  assert.deepEqual(await linhas(U.gerA, `select pode_criar_login('${T1}','${fin}','{}') p`), [{ p: false }]);
  assert.deepEqual(await linhas(N.garconete, `select pode_criar_login('${T1}','${equipe}','{${A}}') p`), [{ p: false }]);
  await assert.rejects(() => registrar(U.gerA, N.novo, equipe, ''), /SEM_PERMISSAO/);
  await assert.rejects(() => registrar(U.gerA, N.novo, fin, ''), /SEM_PERMISSAO/);
  // O gerente cria login nas 3 casas, não só na dele.
  const [{ m }] = await registrar(U.gerA, N.novo, equipe, B);
  assert.ok(m);
  await assert.rejects(() => registrar(U.gerA, N.novo, equipe, A), /LOGIN_JA_USADO/);
  await assert.rejects(() => registrar(U.gerA, U.dono2, equipe, A), /LOGIN_JA_USADO/);
  await assert.rejects(() => linhas(U.gerA, `select definir_cargo('${id(902)}','${equipe}')`), /SEM_PERMISSAO/);
  await assert.rejects(() => linhas(U.gerA, `select definir_cargo('${m}','${fin}')`), /SEM_PERMISSAO/);
  await assert.rejects(() => linhas(U.gerA, `select definir_cargo('${id(901)}','${equipe}')`), /SEM_PERMISSAO/);
  await linhas(U.gerA, `select definir_cargo('${m}','${GARC}')`);
  assert.equal((await db.query(`select cargo_id from membros where id='${m}'`)).rows[0].cargo_id, GARC);
  // Sem a permissão, nada feito.
  await db.exec(`update cargos set permissoes=array_remove(permissoes,'criarLogin') where nome='Gerente da casa' and tenant_id='${T1}'`);
  await assert.rejects(() => registrar(U.gerA, N.outro, equipe, A), /SEM_PERMISSAO/);
  assert.equal((await linhas(U.gerA, 'select 1 from membros')).length, 1);
  await db.exec(`update cargos set permissoes=permissoes||'{criarLogin}' where nome='Gerente da casa' and tenant_id='${T1}'`);
});
test('o grupo nunca fica sem dono ativo', async () => {
  await assert.rejects(() => linhas(U.dono, `update membros set ativo=false where id='${id(901)}'`), /ULTIMO_DONO/);
  await assert.rejects(() => linhas(U.dono, `delete from membros where id='${id(901)}'`), /ULTIMO_DONO/);
  await assert.rejects(() => linhas(U.dono, `update membros set papel='gerente' where id='${id(901)}'`), /ULTIMO_DONO/);
  await assert.rejects(() => linhas(U.dono, `insert into cargos (tenant_id,nome,permissoes) values ('${T1}','Sem nome','{voar}')`), /check/);
});
test('meu acesso: quem entrou vê o próprio cargo, permissões e casas, e mais nada', async () => {
  await db.exec(`update casas set codigo='casa-a' where id='${A}'`);
  const [g] = await linhas(U.gerA, 'select nome, dono, cargo, permissoes, casas from meu_acesso()');
  assert.equal(g.dono, false);
  assert.equal(g.cargo, 'Gerente da casa');
  assert.ok(g.permissoes.includes('contar') && !g.permissoes.includes('todasAsCasas'));
  assert.deepEqual(g.casas, ['casa-a']);
  const [d] = await linhas(U.dono, 'select dono, cargo, permissoes from meu_acesso()');
  assert.equal(d.dono, true);
  assert.ok(d.permissoes.includes('criarLogin'));
  assert.equal((await linhas(U.inativo, 'select 1 from meu_acesso()')).length, 0);
  await assert.rejects(() => db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from meu_acesso()'); }), /permission denied/);
  await assert.rejects(() => db.exec(`update casas set codigo='Casa A' where id='${B}'`), /check/);
});
test('insumo na casa: todo membro lê, só o dono muda', async () => {
  await db.exec(`update insumos set codigo='carne' where id='${CARNE}'`);
  const linha = `('${T1}','${A}','${CARNE}','kg',1000,'Quilo',1000,40,'Quilo',1000,0.5,'Açougue')`;
  const cols = 'tenant_id,casa_id,insumo_id,unidade,fator_unidade,compra_embalagem,compra_fator,compra_preco,contagem_embalagem,contagem_fator,contagem_passo,fornecedor';
  await bloqueia(U.gerA, `insert into insumo_casas (${cols}) values ${linha}`);
  await linhas(U.dono, `insert into insumo_casas (${cols}) values ${linha}`);
  assert.equal((await linhas(U.gerA, 'select unidade from insumo_casas')).length, 1);
  assert.equal((await linhas(U.dono2, 'select 1 from insumo_casas')).length, 0);
  assert.equal(await afeta(U.gerA, `update insumo_casas set compra_preco=1`), 0);
  await assert.rejects(() => db.exec(`update insumos set codigo='Carne!' where id='${CARNE}'`), /check/);
  await assert.rejects(() => db.exec(`update insumo_casas set fator_unidade=0`), /check/);
});
test('recontagem: o dono pede, o gerente conta de novo só o pedido, na última contagem fechada', async () => {
  const [ANT, ULT] = [id(701), id(702)];
  await db.exec(`delete from itens_trancados where casa_id='${A}';
    insert into contagens (id,tenant_id,casa_id,data,status) values ('${ANT}','${T1}','${A}','2027-01-04','fechada'),('${ULT}','${T1}','${A}','2027-01-05','fechada');
    insert into contagem_itens values ('${T1}','${A}','${ULT}','${CHOPP}',9000),('${T1}','${A}','${ULT}','${CARNE}',4000);`);
  // Só quem pode pedir recontagem pede.
  await bloqueia(U.gerA, `insert into recontagens (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CARNE}')`);
  await linhas(U.dono, `insert into recontagens (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CARNE}')`);
  assert.equal((await linhas(U.gerA, 'select 1 from recontagens')).length, 1);
  // Gerente de outra casa não reconta; item sem pedido e contagem antiga ficam de fora.
  await assert.rejects(() => linhas(U.gerB, `select recontar('${ULT}','{"${CARNE}":3500}')`), /SEM_PERMISSAO/);
  await assert.rejects(() => linhas(U.gerA, `select recontar('${ULT}','{"${CHOPP}":1}')`), /SEM_RECONTAGEM/);
  await assert.rejects(() => linhas(U.gerA, `select recontar('${ANT}','{"${CARNE}":3500}')`), /CONTAGEM_ANTIGA/);
  await assert.rejects(() => linhas(U.gerA, `select recontar('${ULT}','{"${CARNE}":-1}')`), /QUANTIDADE_INVALIDA/);
  const [{ recontar }] = await linhas(U.gerA, `select recontar('${ULT}','{"${CARNE}":3500}')`);
  assert.equal(recontar, 1);
  assert.equal(Number((await db.query(`select quantidade from contagem_itens where contagem_id='${ULT}' and insumo_id='${CARNE}'`)).rows[0].quantidade), 3500);
  assert.equal((await db.query(`select 1 from recontagens`)).rows.length, 0);
  // A contagem fechada continua sem aceitar mudança direta.
  assert.equal(await afeta(U.gerA, `update contagem_itens set quantidade=1 where contagem_id='${ULT}'`), 0);
  await db.exec(`delete from contagem_itens where contagem_id in ('${ANT}','${ULT}'); delete from contagens where id in ('${ANT}','${ULT}')`);
});
test('pedido feito: quem lança compra marca e tira, na casa que pode', async () => {
  await linhas(U.gerA, `insert into pedidos (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CARNE}')`);
  await bloqueia(U.gerA, `insert into pedidos (tenant_id,casa_id,insumo_id) values ('${T1}','${B}','${CARNE}')`);
  await bloqueia(U.fin, `insert into pedidos (tenant_id,casa_id,insumo_id) values ('${T1}','${A}','${CHOPP}')`);
  assert.equal((await linhas(U.fin, 'select 1 from pedidos')).length, 1);
  assert.equal((await linhas(U.gerB, 'select 1 from pedidos')).length, 0);
  assert.equal((await linhas(U.dono2, 'select 1 from pedidos')).length, 0);
  assert.equal(await afeta(U.gerB, 'delete from pedidos'), 0);
  assert.equal(await afeta(U.gerA, 'delete from pedidos'), 1);
});
test('escala: quem edita a escala muda só a da casa que pode; financeiro não vê', async () => {
  const fa = (await db.query(`select id from funcionarios where casa_id='${A}'`)).rows[0].id;
  const fb = (await db.query(`select id from funcionarios where casa_id='${B}'`)).rows[0].id;
  await linhas(U.gerA, `insert into escala (tenant_id,casa_id,funcionario_id,dia,turno) values ('${T1}','${A}','${fa}','2027-01-04','noite')`);
  await bloqueia(U.gerA, `insert into escala (tenant_id,casa_id,funcionario_id,dia,turno) values ('${T1}','${B}','${fb}','2027-01-04','dia')`);
  await assert.rejects(() => linhas(U.gerA, `insert into escala (tenant_id,casa_id,funcionario_id,dia,turno) values ('${T1}','${A}','${fa}','2027-01-05','madrugada')`), /check/);
  // Funcionário de outra casa não entra na escala desta.
  await assert.rejects(() => db.exec(`insert into escala (tenant_id,casa_id,funcionario_id,dia,turno) values ('${T1}','${A}','${fb}','2027-01-05','dia')`), /foreign key/);
  assert.equal(await afeta(U.gerA, `update escala set turno='folga' where funcionario_id='${fa}'`), 1);
  assert.equal((await linhas(U.fin, 'select 1 from escala')).length, 0);
  assert.equal((await linhas(U.gerB, 'select 1 from escala')).length, 0);
  assert.equal((await linhas(U.dono2, 'select 1 from escala')).length, 0);
  await db.exec('delete from escala');
});
test('tarefa para o gerente da casa: um responsável só', async () => {
  const fa = (await db.query(`select id from funcionarios where casa_id='${A}'`)).rows[0].id;
  const [t] = await linhas(U.gerA, `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_gerente) values ('${T1}','${A}','Limpar a chopeira','2027-01-10',true) returning id`);
  await assert.rejects(() => linhas(U.gerA, `insert into tarefas (tenant_id,casa_id,titulo,prazo,responsavel_gerente,responsavel_funcionario_id) values ('${T1}','${A}','Duas pessoas','2027-01-10',true,'${fa}')`), /tarefas_um_responsavel/);
  await assert.rejects(() => linhas(U.gerA, `insert into tarefas (tenant_id,casa_id,titulo,prazo) values ('${T1}','${A}','Ninguém','2027-01-10')`), /tarefas_um_responsavel/);
  await linhas(U.gerA, `select marcar_tarefa('${t.id}', true)`);
  assert.ok((await db.query(`select concluida_em from tarefas where id='${t.id}'`)).rows[0].concluida_em);
  await db.exec(`delete from tarefas where id='${t.id}'`);
});
test('ficha técnica: só pela função, na casa que pode, com insumo da casa', async () => {
  // CARNE é usada na casa A (teste "insumo na casa"); na casa B, não.
  const ficha = (casa, nome, itens, preco = 39.9, porcoes = 1) =>
    `select criar_ficha('${casa}', '${nome}', ${preco}, ${porcoes}, '${JSON.stringify(itens)}'::jsonb) as id`;
  const [f] = await linhas(U.gerA, ficha(A, 'Picanha na chapa', { [CARNE]: 400 }));
  assert.ok(f.id);
  assert.equal((await linhas(U.fin, `select casa_id, preco, porcoes from produtos where id='${f.id}'`))[0].porcoes, 1);
  await bloqueia(U.gerA, ficha(B, 'Outra casa', { [CARNE]: 1 }));
  await bloqueia(U.fin, ficha(A, 'Financeiro não cria', { [CARNE]: 1 }));
  await assert.rejects(() => linhas(U.dono, ficha(B, 'Sem carne aqui', { [CARNE]: 1 })), /INSUMO_FORA_DA_CASA/);
  await assert.rejects(() => linhas(U.gerA, ficha(A, 'picanha na chapa', { [CARNE]: 1 })), /FICHA_REPETIDA/);
  await assert.rejects(() => linhas(U.gerA, ficha(A, 'Vazia', {})), /FICHA_SEM_INSUMO/);
  await assert.rejects(() => linhas(U.gerA, ficha(A, 'Cara demais', { [CARNE]: 1 }, 9000)), /PRECO_INVALIDO/);
  // O mesmo nome em outra casa pode.
  await db.exec(`insert into insumo_casas (tenant_id,casa_id,insumo_id,unidade,fator_unidade,compra_embalagem,compra_fator,compra_preco,contagem_embalagem,contagem_fator,contagem_passo)
    values ('${T1}','${B}','${CARNE}','kg',1000,'Quilo',1000,40,'Quilo',1000,0.5)`);
  await linhas(U.gerB, ficha(B, 'Picanha na chapa', { [CARNE]: 300 }));
  // Ninguém acrescenta insumo na ficha de um prato existente, nem apaga sem ser dono.
  await bloqueia(U.gerA, `insert into ficha_itens values ('${T1}','${COPO}','${CARNE}',10)`);
  assert.equal(await afeta(U.gerA, `delete from produtos where id='${f.id}'`), 0);
  await db.exec(`delete from produtos where nome='Picanha na chapa'; delete from insumo_casas where casa_id='${B}'`);
});
test('CMV alvo: quem tem a permissão muda, entre 5% e 80%', async () => {
  await bloqueia(U.gerA, `select definir_cmv_alvo('${A}', 0.32)`);
  await assert.rejects(() => linhas(U.dono, `select definir_cmv_alvo('${A}', 0.9)`), /ALVO_INVALIDO/);
  await bloqueia(U.dono2, `select definir_cmv_alvo('${A}', 0.32)`);
  await linhas(U.dono, `select definir_cmv_alvo('${A}', 0.32)`);
  assert.equal(Number((await linhas(U.gerA, `select cmv_alvo from casas where id='${A}'`))[0].cmv_alvo), 0.32);
  await db.exec(`update casas set cmv_alvo=null`);
});
test('consumo teórico divide a ficha pelo rendimento', async () => {
  const teo = async () => Number((await db.query(`select consumo_teorico from consumo_periodo('${C0}','${C1}')`)).rows[0].consumo_teorico);
  const um = await teo();
  await db.exec(`update produtos set porcoes=2 where id='${COPO}'`);
  assert.equal(await teo(), um / 2);
  await db.exec(`update produtos set porcoes=1 where id='${COPO}'`);
});
