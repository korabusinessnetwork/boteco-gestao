# Identidade: Boteco Gestão

## Objetivo
Fonte oficial do que o produto é e para quem.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Mudança de propósito ou público exige ADR.
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Matheus altera. Demais propõem.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`identity.updated`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

## Essência
Plataforma web para o dono de 3 restaurantes controlar estoque, dinheiro e equipe, por casa e no conjunto.

## Problema
O dono perde em estoque e não sabe onde. Nada hoje cruza o que foi vendido com o que falta na prateleira.

## Proposta
Mostrar, por insumo e por casa, **quanto está faltando e quanto isso custou**. O resto do sistema existe para alimentar ou agir sobre esse número.

## Momento "aha"
Ao fechar a segunda contagem, o dono vê a lista dos insumos com maior perda em reais, comparando as 3 casas.

## Personas (assumidas, validar com o dono)
- **Dono:** olha pelo celular entre uma casa e outra. Quer saber onde está perdendo.
- **Gerente da casa:** recebe mercadoria, conta estoque e monta escala. Quer terminar rápido.
- **Financeiro/contador:** usa computador. Quer contas em dia e resultado por casa.

## Tom
**Nunca usar "sumiu" ou "sumiram" nas telas: soa como acusação de roubo.** Usar "faltam" ou "está faltando".
Direto, de colega de trabalho. "Faltaram 5 litros de chopp", não "divergência de inventário identificada".

## Fases
Fase atual: fundação concluída. Ordem em `docs/09_BACKLOG/`.
