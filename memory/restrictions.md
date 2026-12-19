# Restrições: Boteco Gestão

## Objetivo
Limites que não se quebram sem decisão explícita.
## Contexto
Consultar antes de decidir produto ou arquitetura. Evita rediscutir o que já foi resolvido.
## Regras Gerais
Cada restrição tem categoria. Item pago traz custo, alternativa e recomendação.
## Validações
Toda entrada tem origem real. Suposição é marcada como "assumido, revisar".
## Permissões
Só o Matheus remove uma restrição.
## Exceções
Falha de segurança é registrada na hora e completada depois.
## Auditoria
Data e autor em cada entrada. Revisão ao fim de cada fase do backlog.
## Eventos
`restriction.added`, `restriction.lifted`
## Configurações Futuras
Nenhuma prevista.
## Casos de Uso
Início de feature, revisão de código e entrada de pessoa nova no projeto.
## Critérios de Aceite
- [ ] Entrada com data, contexto e ação clara

---

## Dados e LGPD
- Da equipe, só nome, contato, função e turnos. CPF e salário exigem novo ADR.
- Financeiro não acessa dados da equipe.
- Dado de um grupo ou casa não aparece para quem não tem acesso.

## Produto
- Nada de marca ou regra de cliente no código.
- O cliente pode exportar os próprios dados em CSV.
- O sistema não emite nota fiscal e não substitui o PDV nem o contador.

## Custo (consultado em 2026-12-19, confirmar antes de contratar)
| Item | Custo | Alternativa gratuita | Recomendação |
|---|---|---|---|
| Supabase Pro | a partir de US$ 25/mês | Plano gratuito: pausa após 1 semana sem atividade e não tem backup | Contratar quando entrar dado real |
| Vercel Pro | verificar no site | Cloudflare Workers, em uso na demo (confirmar os termos) | Ver ADR-004 |
| API do PDV | depende do fornecedor | Importação de CSV | Depois |
