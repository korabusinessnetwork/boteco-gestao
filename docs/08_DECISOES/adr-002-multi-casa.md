# ADR-002: Grupo, casas e usuários isolados por RLS

**Status:** Aceito
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
Um cliente hoje, SaaS possível depois. Gerente só pode ver a própria casa.

## Decisão
`tenant_id` em toda tabela e `casa_id` em toda operação. Permissão em duas funções centrais. Dono e financeiro alcançam todas as casas, gerente só as vinculadas.

## Alternativas consideradas
- **Cada casa como um tenant:** isola bem, mas complica o painel consolidado e o catálogo comum.
- **Filtrar por casa só no front:** qualquer pessoa contornaria pelo navegador.

## Consequências
**Positivas:** virar SaaS não exige refazer o banco, e o isolamento é testado.

**Negativas:** políticas mais complexas e consultas um pouco mais caras.
