# Diretrizes de Desenvolvimento: Boteco Gestão

## Princípio nº 1: intuitividade (inegociável)

O gerente conta estoque em pé, no celular, no fim do expediente. Ele precisa bater o olho e entender, sem treinamento.

- Uma ação principal por tela.
- Número sempre com contexto: "R$ 60 sem explicação no chopp", nunca só "5000".
- Quantidade exibida na embalagem do dia a dia (caixa, barril, kg), gravada na unidade base (g, ml, un).
- Carregando, vazio, erro e sucesso previstos em toda tela.
- Prevenir o erro vale mais que avisar do erro.
- Todo botão que lança, apaga ou faz algo do gênero pede confirmação num pop-up antes de agir, para ninguém errar o toque (pedido do Matheus, 20/12/2026). Use o componente `Confirmar` de `src/shared/`.

## Fonte de verdade

- `memory/`: consultar antes de decisão de produto ou arquitetura.
- `docs/`: regras, modelagem, fluxos, ADRs e segurança.
- Banco: `supabase/migrations/`. `supabase/schema.sql` é a foto consolidada.
- Documento e código em conflito: a documentação prevalece, e é corrigida quando estiver errada.

## Multi-tenant

Hoje há um cliente com 3 casas. O código assume vários grupos. Nome, logo, cor e regra de cliente vêm de `tenants.tema` e `tenants.config`, nunca do código. O nome "Boteco Gestão" também é configurável.

## Processo

1. Escrever ou atualizar a regra em `docs/03` antes da feature.
2. Decisão estrutural vira ADR em `docs/08_DECISOES/`.
3. Tabela nova: `tenant_id`, RLS, política e teste em `supabase/tests/` na mesma entrega.
4. Nada é dado como pronto sem teste rodado.
5. Antes da primeira tela, usar a skill `impeccable`. Antes de cada release, a `security-audit`.

## Trabalho em dupla de agentes

Pedido do Matheus: toda tarefa de construção neste repo roda com dois agentes ao mesmo tempo, para andar mais rápido. Esta linha vale como o pedido dele para abrir o segundo agente, sem perguntar de novo.

- O agente principal escreve o código e é o único que faz commit.
- Logo no começo, ele abre um segundo agente em paralelo com uma tarefa que não mexe nos mesmos arquivos: revisar o que muda, rodar testes e prints, pesquisar ou auditar textos e acessibilidade.
- O segundo agente só lê e devolve um relatório com arquivo:linha. O principal decide o que aplica.
- Tarefa pequena, de um arquivo só, dispensa a dupla.
- Push: o Matheus liberou push direto na `main` das edições (20/12/2026), depois de testes e build passarem. Cada push publica o site, então confira a publicação.

## Custo

Tudo gratuito durante a construção. O que for pago segue o quadro de `memory/restrictions.md` e a decisão é do Matheus.

## Segurança

- Nada de chave ou URL no código: `import.meta.env.VITE_*`.
- `service_role` nunca chega ao navegador.
- Sem `select *`. Campos explícitos.
- Todo input e toda linha de CSV validados com Zod antes do banco.
- Sem log de dado pessoal ou financeiro.
- CPF e salário não entram no sistema sem novo ADR.

## Código

- React em arquivos separados, organizado por feature em `src/features/`.
- Acesso ao Supabase só por `src/lib/`, nunca direto no componente.
- Domínio em português (`fecharContagem`), termos técnicos em inglês (`handleSubmit`).
- SQL em snake_case, JS/TS em camelCase, componentes em PascalCase.
- Migrations: `YYYYMMDD_descricao.sql`.
- CSS separado do JSX, com tokens do tenant.
- Toda chamada ao backend trata `.error`.
- Textos em português sem travessão, usar vírgula.

## Stack

React, Vite, TypeScript, React Router, Supabase (Auth, Postgres, RLS) e Zod. Hospedagem em aberto no ADR-004.
