# ADR-003: Contagem física é a verdade do estoque

**Status:** Proposto
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
A maior dor é perda em estoque. Saldo calculado por baixa automática sempre bate com o próprio sistema e esconde a perda.

## Decisão
O estoque real vem de contagens. Vendas geram só consumo teórico. A diferença entre os dois é o produto.

## Alternativas consideradas
- **Baixa automática por venda:** saldo em tempo real, mas errado sempre que a ficha ou o porcionamento falha, sem denunciar.
- **Só controlar compras:** simples, mas não mostra desperdício.

## Consequências
**Positivas:** mede a perda em reais e tolera falha de lançamento.

**Negativas:** depende da disciplina de contar. Sugestão: semanal, começando pelos 20 insumos de maior custo.
