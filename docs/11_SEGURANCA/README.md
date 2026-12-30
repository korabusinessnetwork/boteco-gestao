# 11 Segurança

## Ameaças principais
| Ameaça | Controle | Situação |
|---|---|---|
| Gerente vê ou altera outra casa | RLS com `app.pode_casa` | Testado |
| Um grupo vê dados de outro | `tenant_id`, RLS e chave composta | Testado |
| Usuário se promove a dono | Só dono grava em `membros` | Testado |
| Ex-funcionário mantém acesso | `membros.ativo = false` corta na hora | Testado |
| Alterar contagem para esconder perda | Contagem fechada é imutável | Testado |
| CSV malicioso ou errado | Zod, limite de tamanho, prévia | A fazer na Fase 1 |
| Perda de dados | Backup | Depende do ADR-004 |

**Limite conhecido:** o sistema não impede que o gerente conte errado de propósito. Contagem surpresa pelo dono é o controle.

## LGPD
Dados pessoais: nome e contato da equipe, nome e e-mail de usuários. Prever exportação e exclusão a pedido. Definir com o dono quem é o responsável pelos dados.

## Checklist de release
- [ ] `npm test` em `supabase/tests` passando
- [ ] Nenhuma tabela nova sem RLS e teste
- [ ] `service_role` ausente do front e do repositório
- [ ] `.env` fora do Git, varredura de segredos ativa
- [ ] Cadastro público desativado no Supabase Auth, entrada só por convite
- [ ] Segundo fator para dono e financeiro
- [x] Rotas verificam login antes de renderizar (com banco configurado, o portão pede login antes de qualquer tela)
- [ ] `npm audit` sem falha crítica
- [ ] Nenhum log com dado pessoal ou financeiro

## Incidente
Conter (desativar membro ou trocar chave), corrigir com teste, registrar em `memory/learnings.md` e avaliar com o dono a comunicação aos afetados.
