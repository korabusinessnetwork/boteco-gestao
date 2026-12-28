# Respostas do intake: Boteco Gestão

Data: 2026-12-19. Conduzido com Matheus Bonato.

| Tema | Resposta | Origem |
|---|---|---|
| Nome | Boteco Gestão | Matheus |
| Essência | Plataforma web de gestão de 3 restaurantes do mesmo dono | Matheus |
| Primeira versão | Painel consolidado, financeiro, estoque e compras, equipe e escalas | Matheus |
| Maior dor | Perde em estoque | Matheus |
| Vendas | Vêm de outro PDV, que não é o KORA PDV | Matheus |
| Qual PDV | **Não informado** | Pendente |
| Modelo | Só este dono agora, pronta para virar SaaS | Matheus |
| Acessos | Dono, gerente de cada casa, financeiro/contador | Matheus |
| Stack | React, Vite, Supabase, Vercel | Matheus |
| Custo | Começar em planos gratuitos | Matheus |
| Dados da equipe | Sem CPF e sem salário | Matheus |

## Assumido, revisar

1. Vendas entram por CSV, com quantidade por item e por dia.
2. O gerente vê tudo da própria casa, inclusive contas a pagar e o resultado.
3. Só o dono edita o catálogo de insumos, produtos e fichas técnicas.
4. O financeiro lê compras, contagens, perdas e vendas, edita contas a pagar e não vê equipe.
5. ~~Funcionário não tem login.~~ Mudou em 27/12/2026: o Matheus pediu Configurações para definir cargos e acessos. A permissão é do cargo, ligada pelo dono. Dono e gerente criam login com e-mail e senha provisória para as 3 casas. Quem fica sem login recebe a escala pelo gerente, como antes (ADR-006).
6. Despesa é sempre de uma casa. Rateio entre casas fica para depois.
7. Identidade visual ainda não definida.
