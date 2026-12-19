# ADR-005: Vendas entram por CSV com itens

**Status:** Proposto
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
As casas usam outro PDV, ainda não identificado.

## Decisão
Importar CSV com quantidade por item e por dia. A integração por API só é avaliada depois de identificar o PDV.

## Alternativas consideradas
- **API desde o início:** automática, mas depende de um fornecedor desconhecido.
- **Digitar o total do dia:** serve ao financeiro, mas impede o consumo teórico e o diagnóstico de perda.

## Consequências
**Positivas:** funciona com qualquer PDV que exporte itens.

**Negativas:** depende de alguém importar. **Se o PDV não exportar por item, o ADR-003 precisa ser revisto.**
