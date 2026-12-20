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

## Antes de entrar dado real
- [ ] Decidir o ADR-004
- [ ] Testar a restauração de um backup
- [ ] Checklist de `docs/11_SEGURANCA/`

## Depois
Resultado por casa (vendas, CMV e despesas), comparativo financeiro das casas, copiar semana da escala. Integração por API, rateio de despesas, login de funcionário, planos e cadastro de novos clientes.
