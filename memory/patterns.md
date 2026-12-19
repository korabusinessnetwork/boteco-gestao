# Padrões: Boteco Gestão

## Objetivo
Como fazemos aqui.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Entra como padrão o que já foi adotado. Obsoleto ganha [DEPRECADO].
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Qualquer dev propõe, Matheus aprova.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`pattern.added`, `pattern.deprecated`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

## Banco
- Toda tabela tem `tenant_id`. Dado de operação tem também `casa_id`.
- Chave estrangeira composta (`tenant_id, casa_id`) impede ligar dados de grupos diferentes.
- Permissão só por `app.tem_papel` e `app.pode_casa`. Não repetir a regra na política.
- Documento fechado não é editado. Corrige-se com novo lançamento.
- View sempre com `security_invoker = true`.

## Front
```
src/
  features/estoque/   componentes, hooks e regras da feature
  shared/             componentes usados por 2 ou mais features
  lib/                único lugar que fala com o Supabase
  styles/             tokens
```
- Serviço devolve `{ data, error, meta }`, com `error.code` estável.
- Conversão de embalagem para unidade base é função pura e testada.
