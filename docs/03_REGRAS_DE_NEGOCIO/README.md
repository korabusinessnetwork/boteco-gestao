# 03 Regras de negócio

## Estoque: o cálculo central

Entre duas contagens fechadas da mesma casa, por insumo:

```
consumo real      = inicial + compras + transf. recebidas - transf. enviadas - final
consumo teórico   = soma (quantidade vendida x ficha técnica)
sem explicação    = consumo real - consumo teórico - perdas registradas
valor em reais    = sem explicação x custo médio das compras do período
```

**Exemplo (é o mesmo do teste automatizado):** chopp, inicial 20 L, compra 50 L por R$ 600, enviou 10 L, final 15 L. Consumo real 45 L. Vendeu 130 copos de 300 ml, teórico 39 L. Perda registrada 1 L. Sobram **5 L sem explicação, R$ 60**.

Regras:
1. A contagem vale para o fim do expediente da data. O período vai do dia seguinte à inicial até a data da final.
2. Só entra na conta o insumo presente nas duas contagens.
3. Sem compra no período, vale o custo da última compra anterior. Sem compra alguma, o valor fica vazio, nunca zero.
4. Resultado negativo não é lucro. Indica ficha errada, compra não lançada ou contagem errada.
5. Item vendido sem ficha técnica aparece em `vw_vendas_sem_ficha`. Enquanto houver pendência, a tela avisa que a perda pode estar superestimada.
6. Saldo do dia a dia é estimativa. Só a contagem confirma.

## Compras
- Nascem em rascunho. Ao receber, travam e passam a contar.
- Receber sugere criar a conta a pagar, ligada à compra.
- Lista de compras: insumos com saldo estimado abaixo do mínimo da casa.

## Transferência entre casas
- A origem envia e pode cancelar até o recebimento.
- Só o destino confirma, informando o que chegou. A diferença aparece para o dono.

## Vendas do PDV
- O mesmo arquivo não entra duas vezes. O mesmo item no mesmo dia também não.
- Para corrigir um dia, apaga-se a importação e importa de novo.

## Financeiro
- Toda conta tem casa, categoria, competência e vencimento.
- Resultado da casa = vendas do período - CMV real - demais despesas por competência.
- **CMV real substitui a categoria `insumos` no resultado.** Somar os dois contaria a mercadoria duas vezes.
- O resultado é gerencial. Não é contabilidade nem apuração de imposto.

## Equipe
- Turno de até 16 horas, podendo virar a madrugada.
- O sistema mostra horas previstas por pessoa. Não é controle de ponto.

## Permissões
| | Dono | Gerente | Financeiro |
|---|---|---|---|
| Casas visíveis | Todas | As dele | Todas |
| Usuários e catálogo | Edita | Lê catálogo | Lê catálogo |
| Estoque, compras, vendas | Edita | Edita | Lê compras, contagens, perdas e vendas |
| Transferências | Edita | Edita | Lê |
| Contas a pagar e fornecedores | Edita | Edita | Edita |
| Equipe e escalas | Edita | Edita | Sem acesso |
