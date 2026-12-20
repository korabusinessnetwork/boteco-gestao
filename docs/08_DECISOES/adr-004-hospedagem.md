# ADR-004: Hospedagem para uso real

**Status:** Proposto
**Data:** 2026-12-19
**Decisor:** Matheus Bonato

## Contexto
O plano gratuito da Vercel é restrito a uso pessoal e não comercial. O plano gratuito do Supabase pausa após 1 semana sem atividade e não inclui backup.

## Decisão
**Recomendação:** desenvolver no gratuito. Antes de entrar dado real, contratar o Supabase Pro e confirmar o Cloudflare Workers para o front (ou trocar pela Vercel Pro). A decidir pelo Matheus.

**Andamento (2026-12-19):** a demonstração, sem dado real, foi publicada no Cloudflare Pages a pedido do Matheus. A escolha para produção continua em aberto.

**Andamento (2026-12-19, depois):** a demonstração passou para o Cloudflare Workers com assets estáticos, ligado ao GitHub pelo Workers Builds. Cada push na `main` faz o build e publica em https://boteco-gestao.matheusbonato3561.workers.dev. O projeto do Pages, que era por upload direto, foi apagado, e o endereço boteco-gestao.pages.dev deixou de existir. Motivo: o Pages não permite ligar ao Git um projeto criado por upload direto, e publicar a partir das sessões na nuvem esbarrava na injeção de credencial do proxy. A configuração fica em `wrangler.jsonc`, com fallback de app de página única. Os cabeçalhos de `public/_headers` continuam valendo.

## Alternativas consideradas
- **Ficar tudo no gratuito:** custo zero, com risco de perder dados sem backup e de violar os termos da Vercel.
- **Vercel Pro desde já:** resolve os termos, mas paga antes de ter uso.

## Consequências
**Positivas:** nenhum gasto antes da hora, e o front estático muda de hospedagem com facilidade.

**Negativas:** custo mensal a partir de US$ 25 em produção, que precisa entrar no preço cobrado do dono.

## Referências
- https://vercel.com/docs/limits/fair-use-guidelines
- https://supabase.com/pricing
- https://developers.cloudflare.com/workers/static-assets/

**Andamento (2026-12-20):** o aviso de push do GitHub para o Workers Builds nunca chegou, e todos os builds até aqui foram disparados à mão. A configuração do lado do Cloudflare está correta. Para não depender disso, o workflow `.github/workflows/publicar.yml` chama o deploy hook do Worker a cada push na `main`. O endereço do hook é segredo e fica no GitHub como `CLOUDFLARE_DEPLOY_HOOK`, nunca no código. Se o aviso direto voltar a funcionar, cada push gera dois builds, e o workflow pode ser apagado.
