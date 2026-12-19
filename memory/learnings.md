# Aprendizados: Boteco Gestão

## Objetivo
O que funcionou e o que surpreendeu.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Só observação real. Repetiu em 2 casos, vira padrão.
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Qualquer pessoa do projeto escreve.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`learning.added`, `learning.promoted`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

| Data | Aprendizado | Ação |
|---|---|---|
| 2026-12-19 | O plano gratuito da Vercel proíbe uso comercial | ADR-004 |
| 2026-12-19 | No Chrome atual `window.scrollTo` devolve uma Promise. Usado como retorno direto de `useEffect`, quebra a troca de página | Usar chaves no efeito |
| 2026-12-19 | Dá para testar RLS em Postgres local com PGlite, sem projeto no Supabase | Manter `supabase/tests/` como porta de entrada de toda migration |
