# ADR-007: Insumo na casa e recontagem no banco

**Status:** Proposto (decisão do agente, para o Matheus revisar)
**Data:** 2026-12-30
**Decisor:** Matheus Bonato

## Contexto
Para ligar o estoque ao banco ("Manda ligar as telas", 30/12/2026), o app precisa saber, por casa, em que unidade mostrar o insumo, em que embalagem ele é comprado e contado, o preço de referência e o fornecedor. O banco tinha só o insumo do grupo, na unidade base (g, ml, un). A contagem fechada também não reabre, mas o dono pode pedir recontagem.

## Decisão
- `insumos.codigo`: o código curto que o app usa (chope, limao). Um por grupo.
- `insumo_casas`: como cada casa usa o insumo. Fatores sempre em unidade base, como pede o princípio de gravar na unidade base. Todo membro lê, o dono muda.
- O mínimo continua em `estoque_minimo`.
- `recontagens`: pedido do dono por item. A função `recontar` corrige só os itens pedidos, na última contagem fechada da casa, e apaga o pedido. A contagem fechada segue sem aceitar mudança direta.
- A semana do painel é o período entre as duas últimas contagens fechadas da casa, como em `consumo_periodo`.

## Alternativas consideradas
- **Reabrir a contagem fechada:** simples, mas apaga o histórico e deixa mudar itens que ninguém pediu para recontar.
- **Embalagem de compra e de contagem em `insumo_embalagens`:** já existe, mas não diz qual é de compra, qual é de contagem nem o passo do botão.

## Consequências
**Positivas:** o estoque aparece na unidade do dia a dia de cada casa e é gravado na unidade base. A recontagem fica registrada.

**Negativas:** o fornecedor do insumo é texto livre, separado da tabela `fornecedores` das contas. Juntar os dois fica para quando houver cadastro de fornecedor.
