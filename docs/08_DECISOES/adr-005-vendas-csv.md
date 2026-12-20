# ADR-005: Vendas entram por CSV com itens

**Status:** Proposto
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
As 3 casas usam o **Bitbar** como PDV. O que se sabe dele em 20/12/2026:
- Guarda os dados num banco Firebird instalado no computador de cada casa, segundo o manual de instalação.
- Tem o módulo BitBar Supply, com estoque e ficha técnica próprios.
- Já manda vendas para parceiros por API, como a Repediu. Não há documentação pública dizendo se esse canal manda os itens vendidos.
- Não há documentação pública do relatório de vendas por item nem do formato em que ele é exportado.

## Decisão
Importar CSV com quantidade por item e por dia, exportado do Bitbar pelo gerente. A integração por API só é avaliada depois de confirmar com o Bitbar o acesso de parceiro.

## Alternativas consideradas
- **API desde o início:** automática, mas depende de um fornecedor desconhecido.
- **Digitar o total do dia:** serve ao financeiro, mas impede o consumo teórico e o diagnóstico de perda.

## Consequências
**Positivas:** funciona com qualquer PDV que exporte itens.

**Negativas:** depende de alguém importar. **Se o Bitbar não exportar por item, o ADR-003 precisa ser revisto.**

## Andamento
- 20/12/2026: PDV identificado como Bitbar, a pedido do Matheus. A demo simula o export com as colunas de `docs/07` e valida cada linha com Zod. O status segue Proposto até chegar um arquivo real de uma semana de cada casa, que confirma colunas, separador e se traz o número de comandas para o ticket médio.
