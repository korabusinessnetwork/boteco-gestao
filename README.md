# Boteco Gestão

Plataforma web para um dono administrar 3 restaurantes: estoque e compras, financeiro, painel consolidado e escalas.

**Status:** demonstração no ar em https://boteco-gestao.pages.dev, com dados fictícios e sem banco. Próximo passo em `docs/09_BACKLOG/README.md`.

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

Publicar: `npm run build` e depois `npx wrangler pages deploy dist --project-name=boteco-gestao`.

## Testar o banco (não precisa de Supabase)

```powershell
cd supabase/tests
npm install
npm test
```
