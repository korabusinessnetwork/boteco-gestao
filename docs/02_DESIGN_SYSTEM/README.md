# 02 Design System

Paleta neutra: branco `#FFFFFF`, preto `#111111`, cinzas `#5C5C5C` (texto), `#E2E2E2` (linha) e `#F0F0F0` (superfície). Preto marca a ação principal e o ponto de atenção.

Tipografia: Barlow Condensed 700 em títulos, Barlow no resto.

Telas: https://claude.ai/artifact/F4iH2BKTH2cBrAJ1hR8KyT

## Já decidido
- Gerente: celular primeiro, alvo de toque de no mínimo 48 px, teclado numérico em quantidade.
- Dono: celular e computador. Financeiro: computador.
- Contraste mínimo AA. Cor nunca é o único sinal de alerta.
- Cores e logo vêm de `tenants.tema`.
- Menu: no celular fica fixo embaixo, ao alcance do polegar, com ícone e nome. No computador fica no topo.
- Estoque é uma aba só, com três abas internas: Contar, Perdas e Importar vendas.
- Equipe é uma aba só, com duas abas internas: Escala e Tarefas.

## Tokens que a interface consome
| Token | Uso |
|---|---|
| `--cor-marca` | Ação principal, vem do tenant |
| `--cor-fundo`, `--cor-superficie`, `--cor-texto` | Base |
| `--cor-falta`, `--cor-atencao`, `--cor-ok` | Estado, iguais em todos os tenants |
| `--espaco-1` a `--espaco-6` | 4, 8, 12, 16, 24 e 32 px |
