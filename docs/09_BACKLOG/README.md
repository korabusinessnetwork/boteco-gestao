# 09 Backlog

A primeira versão tem os 4 módulos, entregues nesta ordem.

## Antes de codar (com o dono)
- [x] Qual PDV cada casa usa: Bitbar nas 3 (ADR-005)
- [ ] Um arquivo real de vendas **por item** de cada casa, exportado do Bitbar
- [ ] Adiado por decisão do Matheus (20/12/2026): número de comandas no arquivo do Bitbar, para o ticket médio real. Até lá a demo usa comandas fictícias
- [ ] Os 20 insumos que mais custam
- [ ] Validar os itens "assumido, revisar" de `respostas-intake.md`

## Fase 1: estoque e compras
- [ ] Base: login, seletor de casa, tema do tenant
- [ ] Catálogo: insumos, embalagens, produtos e fichas
- [ ] Contagem no celular
- [ ] Compras, perdas e transferências
- [ ] Importação do CSV e ligação dos itens
- [ ] Lista do que está faltando

**Pronta quando:** uma casa fecha duas contagens e o dono vê a perda em reais por insumo.

## Fase 2: financeiro
- [ ] Contas a pagar com vencimentos

**Pronta quando:** as contas das 3 casas são pagas por esta lista durante um mês.

## Fase 3: painel consolidado
- [ ] Falta em estoque das 3 casas lado a lado, em reais e em % da venda

## Fase 4: escalas
- [ ] Escala semanal por casa, horas previstas e imagem para compartilhar

## Pedida pelo Matheus (27/12/2026)
- [x] **Configurações**: cargo e login de cada pessoa, e as permissões de cada cargo, ligadas pelo dono num botão, com a frase do que cada uma faz. Feito na demo (ADR-006)
- [x] **Cadeado do estoque**: item trancado não muda de quantidade. Feito na demo e no banco
- [x] Banco: `cargos`, `itens_trancados`, políticas por permissão, trigger de dono ativo e função `criar-login` no servidor (`supabase/migrations/20261227_cargos_permissoes.sql`)
- [x] Login real: entrar, criar a senha no primeiro acesso, menu e ações pelo cargo no banco. Na branch `claude/busy-edison-einj0z`
- [x] Ligar as telas ao banco: estoque, compras, transferências, contas, escala, tarefas, Configurações e cadeado lendo e gravando no Supabase (ADR-007 e ADR-008). Na branch
- [x] Ficha técnica no banco: ler, criar ficha e mudar o CMV alvo (ADR-009). Na branch
- [ ] Ligar ao banco importar vendas e o histórico de vendas do painel. Com login, as vendas vêm vazias
- [ ] Ficha técnica: editar e apagar pela tela, e ligar ficha nova a um código do PDV
- [ ] Segredo `APP_ORIGIN` da função `criar-login` no painel do Supabase, com o endereço do app com banco. Sem ele, o navegador recusa a chamada
- [ ] Cadastro de pessoa nova na escala pela tela (hoje entra só pelo banco)
- [ ] Transferência entre casas com fator de unidade diferente para o mesmo insumo: a diferença enviada menos recebida mistura as unidades
- [ ] Tarefa no banco: mostrar quem pediu pelo nome (hoje toda tarefa de outra pessoa aparece como "pelo gerente") e achar o responsável pelo id, não pelo nome
- [x] Criar login pelo app (Pessoas chamando a função `criar-login`). Na branch
- [ ] Redefinir senha esquecida e trocar o e-mail de um login
- [ ] Troca obrigatória da senha provisória no primeiro acesso

## Antes de entrar dado real
- [ ] Transferência: travar no banco o que hoje a demo trava na tela. Uma função `enviar_transferencia` que grava cabeçalho e itens de uma vez, recusa mais que o saldo estimado da origem e só aceita item que as duas casas usam. A tela real manda sempre a quantidade que chegou, item por item
- [ ] Decidir o ADR-004
- [ ] Testar a restauração de um backup
- [ ] Checklist de `docs/11_SEGURANCA/`

## Próximas, pedidas pelo Matheus (20/12/2026)
- [x] **Tarefas para delegar**, no jeito de um Notion simples: uma aba onde o dono ou o gerente cria a tarefa, escolhe quem faz, a casa e o prazo, e a pessoa marca como feita. Tarefa atrasada aparece na tela Hoje de quem precisa fazer e de quem pediu.
- [x] **Dashboard do admin central**, feito dentro do Painel do dono, na seção "Precisa de atenção". Ficam para quando houver dado: insumo que subiu de preço, compras contra a média, venda contra a semana anterior, casa que não contou na semana e item que pode acabar antes da entrega.: uma visão das 3 casas juntas, só com o que precisa de atenção. Levantamento inicial do que entra:
  - Estoque: falta em R$ e em % da venda contra a meta, os itens que mais pesam, itens abaixo do mínimo que podem acabar antes da próxima entrega, recontagens pedidas e casa que não contou na semana.
  - Perdas: total com motivo por casa e o motivo que mais aparece.
  - Financeiro: contas atrasadas, o que vence nos próximos 7 dias, compras da semana perto da média e insumo que subiu de preço.
  - Vendas: venda da semana contra a anterior e semana sem arquivo importado do Bitbar.
  - Equipe: turnos a definir e tarefas delegadas atrasadas.
  - Decidido (20/12/2026): vira o Painel do dono.

## Depois
Resultado por casa (vendas, CMV e despesas), comparativo financeiro das casas, copiar semana da escala. Integração por API, rateio de despesas, planos e cadastro de novos clientes.
