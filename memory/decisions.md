# Decisões: Boteco Gestão

## Objetivo
Índice dos ADRs e das decisões leves de produto.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Decisão estrutural vira ADR. ADR aceito não é reescrito, é substituído por outro.
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Matheus aprova.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`decision.added`, `decision.superseded`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

## ADRs
| ID | Decisão | Status |
|---|---|---|
| 001 | React, Vite e Supabase direto, com camada de serviços | Aceito |
| 002 | Grupo, casas e usuários, isolados por RLS | Aceito |
| 003 | Contagem física é a verdade do estoque | Proposto |
| 004 | Hospedagem para uso real | Proposto |
| 005 | Vendas entram por CSV com itens | Proposto |

## Decisões leves
| Data | Decisão | Autor |
|---|---|---|
| 2026-12-19 | Estoque é o primeiro módulo, por ser a maior dor | Matheus |
| 2026-12-19 | Sem CPF e salário na primeira versão | Matheus |
| 2026-12-19 | Funcionário não tem login (substituída em 27/12 pelo ADR-006) | Matheus |
| 2026-12-19 | Telas dizem "está faltando", nunca "sumiu" | Matheus |
| 2026-12-19 | Paleta branca, preta e cinza (trocada em 20/12) | Matheus |
| 2026-12-19 | MVP mais enxuto: resultado por casa sai das primeiras telas (corte proposto, confirmar) | Matheus pediu enxugar |
| 2026-12-20 | Paleta Chope e madeira: creme, terracota e marrom | Matheus |
| 2026-12-20 | Dashboard do admin central é o Painel do dono, não tela à parte | Matheus |
| 2026-12-20 | Cor por casa (Grammo marrom, Boteco preto, Adora verde) e grafite no lugar da terracota nas telas das 3 casas | Matheus |
| 2026-12-20 | Transferência entre casas: o envio sai do saldo na hora, o destino soma o que confirmou e a diferença vai para o dono. Trava de saldo fica na tela até a função no banco (backlog) | Matheus pediu a feature |
| 2026-12-20 | Ficha técnica vira item do menu (Fichas), lendo a mesma ficha que calcula a falta. CMV alvo por casa, padrão 30%, só o dono muda | Matheus pediu a tela |
| 2026-12-20 | A casa se chama Boteco 1538 | Matheus |
| 2026-12-20 | Paleta neutra: branco e cinzas no lugar do creme e da madeira, sem terracota. Cor da casa continua | Matheus |
| 2026-12-20 | No computador, tudo num bloco de 1200px no centro: telas de coluna com 760px, telas largas com a largura do bloco | Matheus |
| 2026-12-27 | Permissão por cargo: o dono liga e desliga cada permissão do cargo num botão, com a frase do que ela faz. Dono e gerente criam login (e-mail e senha provisória) para as 3 casas; o gerente só dá cargo que cabe nas permissões dele. Cadeado no estoque, que dono e gerente trancam e destrancam. Dono sempre com tudo, financeiro nunca vê a equipe (ADR-006) | Matheus |
