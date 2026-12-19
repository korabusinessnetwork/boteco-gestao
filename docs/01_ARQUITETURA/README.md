# 01 Arquitetura

```mermaid
flowchart LR
  PDV[PDV atual das casas] -->|CSV| APP
  U[Dono, gerente, financeiro] --> APP[React + Vite]
  APP --> LIB[src/lib: serviços + Zod]
  LIB --> AUTH[Supabase Auth]
  LIB --> DB[(Postgres com RLS)]
```

- **Modelo:** SPA falando direto com o Supabase (ADR-001).
- **Regra sensível fica no banco:** permissão, transferência e cálculo de consumo. O navegador só apresenta.
- **CSV:** lido e validado no navegador, gravado de forma que o mesmo arquivo ou dia não entre duas vezes.
- **Ambientes:** um projeto Supabase de desenvolvimento e um de produção. O plano gratuito permite 2 projetos ativos.
- **Sem internet:** a contagem guarda rascunho no aparelho e envia depois. Validar a necessidade com os gerentes.
