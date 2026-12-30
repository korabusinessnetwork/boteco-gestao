# ADR-006: Permissões por cargo, definidas pelo dono, login da equipe e cadeado do estoque

**Status:** Proposto
**Data:** 2026-12-27
**Decisor:** Matheus Bonato
**Supersede / Supersedido por:** substitui a decisão "Funcionário não tem login" de 19/12/2026 (`memory/decisions.md`) e o item 5 do intake.

## Contexto
Até aqui o app tinha 3 papéis fixos (dono, gerente por casa, financeiro), com telas e ações escritas em `src/lib/permissoes.ts` e no check de `membros.papel`. A equipe não tinha login. Em 27/12/2026 o Matheus pediu:
- um menu de Configurações para definir cargos e acessos;
- que o dono defina as permissões de cada cargo "por input de botão", cada uma "detalhadinha", dizendo exatamente o que faz;
- que os logins e senhas sejam criados no painel pelo dono ou pelo gerente, para as 3 casas;
- um cadeado no estoque, que dono e gerente trancam e destrancam.

## Decisão
- **A permissão é do cargo.** Cada cargo (Gerente, Financeiro, Garçonete, Caixa…) tem uma lista de permissões. O dono liga e desliga cada uma em Configurações > Cargos e permissões. A lista fechada de permissões, com a frase de cada uma, está em `docs/03` e em `src/lib/permissoes.ts`.
- **O dono não é cargo**: vê e faz tudo, sempre.
- **Casa**: quem não tem **Ver as 3 casas** fica preso à casa onde trabalha (`membro_casas`).
- **Login**: a pessoa da equipe pode ter login (e-mail e senha provisória) ou não. Quem cria é o dono ou quem tem **Criar login**. Esse alguém só dá cargos cujas permissões ele mesmo tem, para ninguém se promover por tabela.
- **Cadeado**: item trancado não muda de quantidade. Dono e quem tem **Trancar e destrancar item** trancam e destrancam.
- **Travas fixas**, que a tela não muda:
  - o dono vê e faz tudo;
  - Hoje é de todo mundo;
  - o financeiro nunca vê a equipe (`memory/restrictions.md`);
  - ação sem a tela dela não vale;
  - o painel só vale com Ver as 3 casas.

## No banco (migration `20261227_cargos_permissoes.sql`)
- `cargos` (tenant_id, nome, permissoes text[], nunca text[]), com check de que cada permissão é da lista fechada.
- `membros.cargo_id`. O `membros.papel` passa a aceitar `equipe`, e o dono continua `papel = 'dono'`.
- `app.tem_permissao(tenant, permissao)`: dono, ou membro ativo cujo cargo liga a permissão (respeitando `nunca` e a dependência da tela).
- `itens_trancados` (tenant_id, casa_id, insumo_id), com trigger que recusa mudar a quantidade contada, a perda, a entrada e a transferência de item trancado.
- Trigger que impede o grupo de ficar sem dono ativo.
- Criar login é a Edge Function `criar-login`: confere quem pede, o cargo e a casa, e cria o usuário no Auth com a `service_role`, que só existe no servidor.

## Alternativas consideradas
- **Nível fixo (gerente, financeiro, equipe) com acessos por nível:** foi a primeira versão da demo, mas não atende "o dono define as permissões de cada cargo".
- **Convite por e-mail em vez de senha provisória:** mais seguro, mas o Matheus pediu login e senha criados no painel. Fica a troca obrigatória da senha no primeiro acesso.

## Consequências
**Positivas:**
- o dono ajusta tudo sem mudança de código;
- o RLS lê a mesma lista de permissões que a tela.

**Negativas:**
- Nome e e-mail de quem tem login são dado pessoal, e a LGPD vale (`docs/11_SEGURANCA`).
- A senha provisória passa pela tela de quem cria. Ela não é gravada em tabela nem em log, e a pessoa troca no primeiro acesso.
- O RLS fica mais caro, porque cada política consulta o cargo. Tem índice por membro.

## Andamento
- 27/12/2026: feito na demo, com dados fictícios. O banco foi aplicado no projeto Supabase novo e vazio "boteco-gestao" (sa-east-1, plano gratuito), com dados fictícios. Fica Proposto até o Matheus aprovar as permissões padrão.
- 27/12/2026: aplicado no projeto "boteco-gestao" (as 5 migrations, o seed fictício e a função `criar-login`, que exige login). Testado no banco real dentro de uma transação desfeita no fim:
  - a garçonete vê a equipe da casa dela e não tranca item;
  - o financeiro não vê a equipe;
  - o gerente não lança perda de item trancado nem em outra casa;
  - o gerente cria login em outra casa, mas não dá o cargo Financeiro;
  - o gerente destranca o item;
  - o último dono não se desativa.
- Avisos do Supabase: 6 funções `security definer` que o app chama (`confirmar_transferencia`, `marcar_tarefa`, `pode_criar_login`, `registrar_membro`, `definir_cargo`, `desativar_membro`). É de propósito: cada uma confere a permissão por dentro.
- 29/12/2026: o Matheus definiu que o gerente vê as 3 casas. "Ver as 3 casas" virou só ver: quem tem casa definida muda dados só da casa dele, quem não tem (financeiro, gerente geral) muda nas 3. No banco, `app.pode_ver` cuida da leitura e `app.pode` da gravação (migration `20261229_gerente_ve_as_3.sql`). Se o gerente muda dados das outras casas ainda não foi definido.
- 29/12/2026: o Matheus completou: o gerente também altera as 3 casas. "Ver as 3 casas" voltou a valer para ver e mudar (migration `20261229_gerente_ve_as_3_e_muda.sql`), e a tela deixou de esconder os botões nas outras casas.
- 30/12/2026: login real na branch, a pedido do Matheus ("Manda fazer o login"): tela de entrar, troca da senha provisória e menu e ações vindos do cargo no banco (função `meu_acesso`, migration `20261230_meu_acesso.sql`, que também cria `casas.codigo`). As telas ainda usam os dados fictícios. A marca `trocar_senha` fica em `user_metadata`, que a própria pessoa pode mudar: é só lembrete, nunca entra em RLS.

## Primeiro acesso (projeto novo)
1. Em Authentication > Users, o Matheus cria o usuário do dono. A senha fica só com ele, nunca no repositório nem em mensagem.
2. No SQL Editor: `select app.primeiro_dono('<id do grupo>', '<e-mail do dono>', '<nome>');`. Só funciona enquanto o grupo não tem dono.
3. Em Edge Functions > Secrets, cria `APP_ORIGIN` com o endereço do app. Sem ele, o navegador não chama `criar-login`.
4. Em Authentication > Sign In / Providers, desliga "Allow new users to sign up". Entrada só por convite: login novo nasce pelo dono ou pelo gerente.
5. Para testar o login no próprio computador, cria um arquivo `.env` (fica fora do Git) com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do projeto (Project Settings > API, a chave publishable) e roda `npm run dev`. O site no endereço do dono não tem essas variáveis e segue como demonstração.
6. No primeiro acesso, o dono entra com a senha que criou no passo 1. Como ela não é provisória, o app não pede troca.
