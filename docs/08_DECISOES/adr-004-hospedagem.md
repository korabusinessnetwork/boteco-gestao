# ADR-004: Hospedagem para uso real

**Status:** Proposto
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
O plano gratuito da Vercel é restrito a uso pessoal e não comercial. O plano gratuito do Supabase pausa após 1 semana sem atividade e não inclui backup.

## Decisão
**Recomendação:** desenvolver no gratuito. Antes de entrar dado real, contratar o Supabase Pro e escolher entre Cloudflare Pages e Vercel Pro para o front. A decidir pelo Matheus.

**Andamento (2026-12-19):** a demonstração, sem dado real, foi publicada no Cloudflare Pages a pedido do Matheus. A escolha para produção continua em aberto.

## Alternativas consideradas
- **Ficar tudo no gratuito:** custo zero, com risco de perder dados sem backup e de violar os termos da Vercel.
- **Vercel Pro desde já:** resolve os termos, mas paga antes de ter uso.

## Consequências
**Positivas:** nenhum gasto antes da hora, e o front estático muda de hospedagem com facilidade.

**Negativas:** custo mensal a partir de US$ 25 em produção, que precisa entrar no preço cobrado do dono.

## Referências
- https://vercel.com/docs/limits/fair-use-guidelines
- https://supabase.com/pricing
