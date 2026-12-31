# ADR-009: Ficha técnica no banco

**Status:** Proposto (decisão do agente, para o Matheus revisar)
**Data:** 2026-12-31
**Decisor:** Matheus Bonato

## Contexto
Para ligar a ficha técnica ao banco ("Manda ligar a ficha", 31/12/2026), o prato precisa ter casa, preço de venda e rendimento, que a tabela `produtos` não tinha. O CMV alvo da casa também só existia na tela. E a política de insert em `ficha_itens` deixava quem tem Criar ficha acrescentar insumo na ficha de qualquer prato.

## Decisão
- `produtos` ganha `casa_id`, `preco` (até R$ 5.000) e `porcoes` (1 a 200). O nome não repete na mesma casa; em casas diferentes, pode.
- Ficha nova só pela função `criar_ficha`: confere Criar ficha na casa, grava o prato e os insumos de uma vez, e só aceita insumo que a casa usa (`insumo_casas`). Acabou o insert direto em `produtos` e `ficha_itens` para quem não é dono.
- `casas.cmv_alvo` (5% a 80%), mudado pela função `definir_cmv_alvo`, que confere a permissão Mudar o CMV alvo. Vazio vale 30%.
- A ficha é da receita inteira. O consumo teórico divide pelo rendimento: cada venda gasta uma porção.
- O código da ficha é o do PDV (`produto_pdv`). Ficha sem código aparece como nova, ainda sem venda.

## Consequências
- Editar e apagar ficha continuam só com o dono, direto no banco, até a tela ganhar essas ações.
- Ligar uma ficha nova a um código do PDV fica para a tela de importar vendas.

## Alternativas consideradas
- Prato do grupo com preço por casa (como `insumo_casas`): a ficha muda de casa para casa, porque os insumos são da casa. Ficaria uma tabela a mais sem ganho hoje.
- CMV alvo em `tenants.config`: só o dono grava o grupo inteiro, e a permissão Mudar o CMV alvo não teria efeito.
