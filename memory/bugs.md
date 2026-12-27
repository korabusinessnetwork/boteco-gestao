# Bugs: Boteco Gestão

## Objetivo
Bugs conhecidos e ainda não resolvidos.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Severidade: crítica, alta, média ou baixa.
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Qualquer dev escreve.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`bug.reported`, `bug.fixed`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

Nenhum bug registrado. A demonstração não grava nada.

| ID | Data | Módulo | Descrição | Severidade | Status |
|---|---|---|---|---|---|

## Limitações conhecidas
- Nada impede o grupo de ficar sem dono ativo, caso ele se desative. A tela de Configurações já trava isso, porque o dono não aparece para edição. Falta o trigger no banco (ADR-006).
- Lançar compra ou perda com data dentro de um período já contado muda o resultado daquele período. A tela deve avisar.
