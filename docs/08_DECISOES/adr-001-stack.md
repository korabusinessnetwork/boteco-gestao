# ADR-001: React, Vite e Supabase direto, em vez de API própria

**Status:** Aceito
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
Um desenvolvedor, fase gratuita e 4 módulos na primeira versão. A stack já é conhecida.

## Decisão
SPA em React, Vite e TypeScript, com Supabase acessado por uma camada de serviços. Regra sensível mora no banco.

## Alternativas consideradas
- **API própria em Node:** mais controle, porém mais infraestrutura e tempo antes da primeira entrega.
- **Evoluir o KORA PDV:** as casas usam outro PDV, e gestão de várias casas é outro produto.

## Consequências
**Positivas:** entrega rápida, pouco custo e login pronto.

**Negativas:** dependência do Supabase e regras em SQL, que exigem teste próprio.
