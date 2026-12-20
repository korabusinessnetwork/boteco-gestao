# Boteco Gestão

Sistema web para o dono cuidar de 3 restaurantes: estoque e compras, contas a pagar, painel das casas e escalas.

**Status:** demonstração no ar em https://boteco-gestao.matheusbonato3561.workers.dev, com dados fictícios e sem banco. Próximo passo em `docs/09_BACKLOG/README.md`.

## Por onde começar

1. `CLAUDE.md`: regras do projeto
2. `memory/identity.md`: o que é e para quem
3. `docs/03_REGRAS_DE_NEGOCIO/README.md`: como o desperdício é calculado
4. `docs/08_DECISOES/`: por que foi decidido assim

## Rodar o app

```powershell
npm install
npm run dev
```

Publicar: é automático. Cada push na `main` roda o workflow `publicar.yml`, que dispara o build no Cloudflare (Workers Builds) pelo deploy hook guardado no segredo `CLOUDFLARE_DEPLOY_HOOK`. O build roda `npm run build` e `npx wrangler deploy` com a configuração de `wrangler.jsonc`.

## Testar o banco (não precisa de Supabase)

```powershell
cd supabase/tests
npm install
npm test
```
