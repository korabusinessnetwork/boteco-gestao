# 02 Design System

Paleta neutra (trocada em 20/12/2026, a pedido do Matheus, que tirou o bege e a terracota): fundo branco `#FFFFFF`, superfície `#F2F2F3`, bloco `#ECECEE`, texto `#18181B`, texto de apoio `#5B5B62`, linha `#E2E2E5`, borda de campo `#85858D`. Grafite `#4A4F57` marca a ação principal e o menu ativo nas telas das 3 casas juntas (Painel, Hoje, Contas com Todas), com texto branco por cima (hover `#363A40`). Ele não se confunde com a cor de nenhuma casa. A terracota saiu em 20/12/2026, a pedido do Matheus, inclusive do aviso de diferença nas transferências: exceção aparece em negrito na cor do texto, nunca em vermelho-tijolo. Todas as combinações passam AA. Os valores ficam como tokens em `src/styles/app.css` e serão o tema padrão do tenant.

**Cor de cada casa** (pedido do Matheus, 20/12/2026): Grammo Pizzaria marrom `#5E3A22`, Boteco 1538 preto `#1C1C1C`, Adora Rest Café verde escuro `#1F5C40`. Nas telas de uma casa só (Estoque, Compras, Equipe, Contas filtrada, detalhe do insumo), a cor da casa troca o grafite. Nessas telas o menu também fica na cor da casa escolhida, e o gerente vê o app inteiro na cor da casa dele. No painel do dono, cada casa aparece com o fundo na própria cor, e o grafite fica só no que é das 3 casas juntas (menu, título, Lançar conta, Resumo no WhatsApp). Nas listas das 3 casas, cada linha usa a cor da casa dela: os botões das contas e o nome da casa no que está faltando. A cor vem de `casas.cor` no banco. Todas passam AA com texto branco.

Comparativo das 3 paletas: https://claude.ai/artifact/9YjTp3e5PENh6Mc6WPuMvg

Tipografia: Barlow Condensed 700 em títulos, Barlow no resto.

Telas: https://claude.ai/artifact/F4iH2BKTH2cBrAJ1hR8KyT

## Já decidido
- Gerente: celular primeiro, alvo de toque de no mínimo 48 px, teclado numérico em quantidade.
- Dono: celular e computador. Financeiro: computador.
- Contraste mínimo AA. Cor nunca é o único sinal de alerta.
- Lançar, apagar e ações do gênero abrem um pop-up de confirmação (`src/shared/Confirmar.tsx`): título com o que vai acontecer, o número que muda, e os botões Cancelar e a ação. O foco começa em Cancelar e Esc fecha.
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
