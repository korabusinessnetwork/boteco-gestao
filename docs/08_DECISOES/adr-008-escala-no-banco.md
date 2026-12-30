# ADR-008: Escala da semana e tarefa para o gerente

**Status:** Proposto (decisão do agente, para o Matheus revisar)
**Data:** 2026-12-30
**Decisor:** Matheus Bonato

## Contexto
Para ligar a Equipe ao banco ("Manda ligar as telas", 30/12/2026), a tela de escala precisa gravar dia, noite, folga, casa fechada e "a definir" por pessoa e dia. A tabela `turnos` guarda início e fim exatos, o que serve a um futuro ponto, mas não sabe dizer folga nem "a definir". A tarefa também não tinha como ir para "o gerente da casa" sem apontar um login.

## Decisão
- Tabela `escala`: um turno por funcionário e dia (`dia`, `noite`, `folga` ou `fechado`). Sem linha, o turno está "a definir". O horário de dia e noite é o da casa.
- Lê quem vê a equipe da casa; muda quem tem Editar a escala na casa. O financeiro não vê.
- `tarefas.responsavel_gerente`: a tarefa vai para o gerente da casa. Cada tarefa tem um responsável só: o gerente, um membro ou um funcionário.
- A tela mostra a próxima semana, de segunda a domingo.

## Consequências
- `turnos` fica para o ponto, se um dia houver. A escala não depende dele.
- Trocar de pessoa na equipe (entrar, sair, mudar de função) ainda é feito no banco, até a tela de equipe ganhar esse cadastro.

## Alternativas consideradas
- Gravar a escala em `turnos`, com folga como turno de zero hora: confunde o ponto futuro e não diz "a definir".
