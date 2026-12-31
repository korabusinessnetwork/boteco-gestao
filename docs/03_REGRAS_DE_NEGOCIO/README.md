# 03 Regras de negócio

## Estoque: o cálculo central

Entre duas contagens fechadas da mesma casa, por insumo:

```
consumo real      = inicial + compras + transf. recebidas - transf. enviadas - final
consumo teórico   = soma (quantidade vendida x ficha técnica)
sem explicação    = consumo real - consumo teórico - perdas registradas
valor em reais    = sem explicação x custo médio das compras do período
```

**Exemplo (é o mesmo do teste automatizado):** chopp, inicial 20 L, compra 50 L por R$ 600, enviou 10 L, final 15 L. Consumo real 45 L. Vendeu 130 copos de 300 ml, teórico 39 L. Perda registrada 1 L. Sobram **5 L sem explicação, R$ 60**.

Regras:
1. A contagem vale para o fim do expediente da data. O período vai do dia seguinte à inicial até a data da final.
2. Só entra na conta o insumo presente nas duas contagens.
3. Sem compra no período, vale o custo da última compra anterior. Sem compra alguma, o valor fica vazio, nunca zero.
4. Resultado negativo não é lucro. Indica ficha errada, compra não lançada ou contagem errada.
5. Item vendido sem ficha técnica aparece em `vw_vendas_sem_ficha`. Enquanto houver pendência, a tela avisa que a perda pode estar superestimada.
6. Saldo do dia a dia é estimativa. Só a contagem confirma.

## Compras
- Nascem em rascunho. Ao receber, travam e passam a contar.
- Receber sugere criar a conta a pagar, ligada à compra.
- Lista de compras: insumos com saldo estimado abaixo do mínimo da casa.
- Dois passos com nome do que aconteceu: **Pedido feito** marca que o pedido saiu para o fornecedor e ainda não conta no saldo. **Chegou** lança a entrada, conta no saldo e sugere a conta a pagar.
- **Chegou** vale para qualquer item da lista, com ou sem pedido marcado antes. Mercadoria que chegou não espera um passo anterior.

## Transferência entre casas
- A origem envia e pode cancelar até o recebimento.
- Só o destino confirma, informando o que chegou. A diferença aparece para o dono.
- Dono e gerente transferem. Quem não vê as 3 casas envia só da casa dele e confirma só o que chega nela. O gerente, que vê as 3, faz nas 3. O financeiro só lê.
- Só vai item que as duas casas usam. A quantidade é digitada na embalagem da contagem (barril, garrafa, quilo) e gravada na unidade base.
- Não dá para enviar mais que o saldo estimado da origem.
- Enviar, cancelar e confirmar a chegada pedem confirmação num pop-up.
- O envio sai do saldo da origem na hora. O destino só soma o que confirmou que chegou. A transferência mexe no saldo de compras e mínimo, não na falta da semana já contada.
- Chegou menos ou mais que o enviado: a diferença fica na transferência e vira ponto de atenção no painel do dono.
- O gerente vê em Hoje as transferências chegando na casa dele.

## Perdas
- Dono e gerente lançam a perda da casa, com motivo, quantidade e observação opcional. O financeiro só lê.
- Motivos aceitos, os mesmos do banco: quebra ou descarte, erro no preparo ou prato devolvido, vencido, consumo da equipe, outro.
- A quantidade é digitada na embalagem da contagem (barril, garrafa, quilo) e gravada na unidade base do insumo.
- Prato devolvido ou perdido vira uma perda por insumo da ficha técnica, com o prato e a quantidade na observação.
- Perda com motivo sai da conta "sem explicação" e aparece separada, como perda explicada.
- Lançar perda com data dentro de um período já contado muda o resultado desse período. A tela avisa.
- Perda lançada por engano pode ser desfeita logo depois de lançar ou apagada na lista da semana, por quem pode lançar. Prato devolvido sai inteiro, com todas as linhas da ficha. Apagar volta a perda para a falta sem explicação, e a tela mostra a falta nova.

## Ficha técnica e CMV
- A ficha diz quanto de cada insumo sai num prato, na unidade base (kg, L, unidade). É a mesma ficha que calcula o consumo teórico da falta.
- Na tela, a quantidade aparece na unidade de uso: grama para kg, ml para L, unidade para o resto.
- Custo de cada linha = quantidade x último preço de compra do insumo (preço da embalagem ÷ conteúdo). Custo do prato = soma das linhas.
- Rendimento em porções, 1 quando não dito. Custo por porção = custo do prato ÷ porções.
- CMV do prato = custo por porção ÷ preço de venda.
- Preço sugerido = custo por porção ÷ CMV alvo (markup divisor do Sebrae). Somar a porcentagem por cima dá preço baixo demais.
- CMV alvo por casa, 30% quando o dono não definiu. Só o dono muda, com confirmação. A troca vale para todas as fichas da casa.
- Prato acima do CMV alvo ganha aviso com o CMV, o alvo e o preço sugerido.
- Busca por parte do nome, sem acento e sem diferença de maiúscula. Mostra no máximo dois pratos e diz quantos mais existem.
- Dono e gerente criam ficha nova, com nome, preço, rendimento e pelo menos um insumo da casa, validada no Zod e com confirmação. O gerente, nas 3 casas. O financeiro só lê.
- Na demo, a ficha nova não entra na conta da falta, porque ainda não tem venda.
- Com login, a ficha fica no banco (ADR-009): o prato é de uma casa, e o nome não repete na mesma casa. O banco só aceita insumo que a casa usa. O CMV alvo fica na casa, e muda quem tem Mudar o CMV alvo.
- A ficha é da receita inteira. No consumo teórico, cada venda gasta uma porção: a ficha dividida pelo rendimento.

## Vendas do PDV
- O mesmo arquivo não entra duas vezes. O mesmo item no mesmo dia também não.
- Para corrigir um dia, apaga-se a importação e importa de novo.
- Arquivo CSV com as colunas de `docs/07`, separado por ponto e vírgula, decimal com vírgula e data em dd/mm/aaaa. Até 1 MB.
- Toda linha passa pelo Zod. Se uma linha estiver errada, nada entra e a tela lista linha e motivo.
- Antes de gravar, a pessoa confere a prévia: linhas, venda total e vendidos por produto.
- Produto sem ficha técnica fica fora da conta da falta e aparece na prévia, para ligar ao produto.
- Na demo, o arquivo simula o export do Bitbar. O formato real ainda depende de um arquivo de verdade do dono (ver `docs/09`).

## Comparativo das casas
- Lado a lado, por casa: venda da semana, comandas, ticket médio, falta sem explicação em R$ e em % da venda, perdas com motivo e o insumo que mais pesa.
- `ticket médio = venda da semana / comandas fechadas`. As comandas vêm do PDV junto com as vendas.
- A casa pior é a de maior falta em % da venda, não em reais, para não punir a casa que vende mais.

## Tendência e meta de falta de itens no estoque
- Gráfico das últimas 8 semanas por casa, em % da venda, todas na mesma escala.
- A meta é por cliente, em `tenants.config` (`meta_falta_pct`). Na demo, 1% da venda.
- A última semana sai da contagem fechada. As anteriores vêm do histórico de contagens.

## Resumo semanal para o dono
- Um botão no painel monta a mensagem e abre o compartilhar do celular. Sem ele, copia o texto para colar no WhatsApp.
- Conteúdo: falta total e por casa, com % da venda e se está acima da meta, maior item de cada casa, perdas com motivo, contas atrasadas e compras de R$ 1.000 ou mais.
- Nada é enviado sozinho. Quem manda é a pessoa.

## Painel do dono: o que precisa de atenção
- O dashboard do admin central é o próprio Painel do dono (decisão do Matheus, 20/12/2026), não uma tela à parte.
- Abaixo da falta por casa, um bloco por casa lista só o que pede atenção, cada linha com o número que explica e um link para a tela que resolve. Casa sem nada mostra "Tudo em dia".
- **Estoque:** falta acima da meta em % da venda, com o insumo que mais pesa; recontagem pedida e ainda não feita; itens abaixo do mínimo sem pedido.
- **Perdas:** total lançado com motivo na semana e o motivo que mais aparece.
- **Contas:** atrasadas e as que vencem nos próximos 7 dias.
- **Vendas:** semana sem o arquivo do Bitbar importado.
- **Equipe:** turnos a definir na escala e tarefas atrasadas, de quem quer que tenha pedido.
- A tabela "O que está faltando" tem filtro por casa, com a opção Todos, que é a de entrada.
- Ficam para quando houver dado: insumo que subiu de preço, compras da semana contra a média e venda contra a semana anterior.

## Tela Hoje
- É a primeira tela de todos os perfis. Mostra só o que pede ação hoje, cada pendência com o número que explica e um link para a tela que resolve.
- **Gerente**, só da casa dele: recontagem pedida pelo dono, contagem começada e ainda não fechada, pedidos feitos esperando chegar, itens abaixo do mínimo sem pedido, turnos a definir na escala e vendas da semana ainda não importadas.
- **Dono**, nas 3 casas: contas atrasadas ou vencendo hoje, casas com falta acima da meta e recontagens pedidas que o gerente ainda não fez.
- **Financeiro**: contas atrasadas ou vencendo hoje. Não vê equipe nem escala.
- **Outros cargos da casa** (sem Criar tarefa): as tarefas da própria pessoa que estão atrasadas ou vencem hoje. Em todos os cargos, a pendência só aparece para quem tem a permissão de resolvê-la.
- Pendência que leva a uma tela fechada para o perfil não aparece.
- Sem pendência, a tela diz que está tudo em dia e mostra o atalho principal do perfil.

## Tarefas para delegar
- Fica no menu **Equipe**, ao lado da Escala. Cada tarefa tem casa, o que fazer, quem faz, quem pediu e prazo.
- Quem faz é o gerente da casa ou alguém da equipe da casa. Quem tem login com a permissão Ver a equipe vê e marca as tarefas da casa. Quem não tem login recebe a tarefa pelo gerente, que marca como feita.
- O dono cria tarefa em qualquer casa. O gerente cria nas 3, porque vê as 3 casas. Cargo sem Ver as 3 casas cria só na casa dele. O financeiro não vê tarefas, porque elas citam a equipe.
- Prazo não pode ficar antes de hoje. O texto vai de 3 a 120 letras.
- Feita pode ser desfeita, para corrigir um toque errado. Ninguém apaga tarefa de outra pessoa: o dono apaga qualquer uma, o gerente só as que ele criou.
- Atrasada é a tarefa aberta com prazo antes de hoje. Na tela Hoje, o gerente vê as atrasadas e as que vencem hoje da casa dele, e o dono vê as atrasadas que ele pediu.

## Financeiro
- Toda conta tem casa, categoria, competência e vencimento.
- Resultado da casa = vendas do período - CMV real - demais despesas por competência.
- **CMV real substitui a categoria `insumos` no resultado.** Somar os dois contaria a mercadoria duas vezes.
- O resultado é gerencial. Não é contabilidade nem apuração de imposto.
- **Conta fixa mensal** (aluguel, energia, internet): nome, casa, dia do vencimento e valor. Cada mês o sistema lança sozinho a conta daquele mês, uma vez só. Ao cadastrar, a primeira conta é a do próximo vencimento: deste mês se o dia ainda não passou, senão do mês seguinte. Dia 29, 30 ou 31 em mês mais curto vence no último dia do mês.
- Apagar a conta fixa para os próximos meses. A conta do mês que já foi lançada continua na lista.
- Conta em aberto pode ser editada (nome, vencimento e valor) ou apagada, com Desfazer logo depois. Conta paga não muda: primeiro desfaz o pagamento.
- Quem lança conta também edita e apaga: dono, financeiro e gerente nas 3 casas. Cargo sem Ver as 3 casas, só na casa dele.
- Conta marcada como paga sai da lista a pagar e vai para **Contas pagas**, com a data do pagamento. A lista de pagas filtra por mês (começa no mês atual) ou por um período de/até, mostra o total pago no filtro e respeita a casa escolhida. Desfazer o pagamento devolve a conta para a lista a pagar.

## Equipe
- Turno de até 16 horas, podendo virar a madrugada.
- Com login, o dia do expediente vira às 6h da manhã, no horário de Brasília. A contagem fechada à 1h é do dia anterior.
- O sistema mostra horas previstas por pessoa. Não é controle de ponto.
- Com login, a escala é a da próxima semana, de segunda a domingo, e cada toque no turno grava na hora (ADR-008). Turno sem marca fica "a definir".
- Tarefa para o gerente vai para quem for gerente da casa, sem apontar um login.

## Configurações (ADR-006)
- Entra pela engrenagem do topo. Tem duas abas: **Pessoas** e **Cargos e permissões**.
- **Pessoas**: todos das 3 casas, com nome, cargo, casa e se tem login.
  - O dono edita qualquer pessoa.
  - Quem tem a permissão **Criar login** (o gerente, por padrão) edita pessoas das 3 casas. Mas só dá cargos que não passam das permissões dele, e não muda o próprio cargo.
  - Login é e-mail e senha provisória de 8 a 72 caracteres. A pessoa troca a senha no primeiro acesso. O e-mail não repete entre pessoas.
  - A senha nunca fica em tabela do app: vai direto para o login (Supabase Auth), por uma função no servidor.
  - Sem login, a pessoa não entra no app e recebe escala e tarefas pelo gerente.
  - Com o banco, o e-mail de um login já criado não aparece nem muda na tela, porque fica só no Supabase Auth. Para trocar o e-mail ou a senha esquecida: tirar o login e criar de novo. Tirar o login desativa a pessoa e a solta da escala, para ela poder ganhar outro login com outro e-mail.
  - Mudar o cargo também muda a função da pessoa na escala.
  - Salvar pede confirmação e diz o que muda.
- **Cargos e permissões**: só o dono.
  - Ele escolhe um cargo e liga ou desliga cada permissão num botão. Cada permissão tem uma frase que diz exatamente o que libera.
  - A ação de uma área só aparece depois que a tela dela é ligada.
  - Salvar mostra o que liga e o que desliga e quem é afetado. Vale na hora.
  - O dono cria cargo novo, que começa só com Hoje. Ele apaga cargo que ninguém tem.
  - Trocar de cargo com mudança não salva pergunta antes.
- **O cargo aparece na escala** como a função da pessoa.
- **Travas que não mudam**:
  - o dono vê e faz tudo e não aparece para edição, então o grupo nunca fica sem quem cuide das configurações;
  - Hoje é de todo mundo;
  - o financeiro não vê a equipe;
  - ação sem a tela dela não vale;
  - o painel compara as 3 casas, então só vale com **Ver as 3 casas**.
- **Ver as 3 casas** (Matheus, 29/12/2026: "Gerente vê as 3" e "Também altera"):
  - quem tem a permissão vê e muda os dados das 3 casas, dentro das outras permissões do cargo;
  - o gerente tem por padrão, então lança, conta, tranca, transfere e edita nas 3;
  - sem ela, a pessoa vê e muda só a casa onde trabalha;
  - quem tem casa definida começa na casa dele, e em Hoje vê as pendências dela.
- Da equipe só entram nome, cargo, casa, turnos e o e-mail do login. CPF e salário continuam fora.

## Login (pedido do Matheus, 30/12/2026)
- Com o banco configurado (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`), o app pede login antes de qualquer tela. Sem as duas, roda como demonstração, com "Ver como".
- Entrar: e-mail e senha. Erro em frase curta, sem dizer se o e-mail existe: "E-mail ou senha não conferem."
- Primeiro acesso: quem entra com a senha provisória cria a senha dele antes de ver o app (8 caracteres ou mais, até 72 bytes, digitada duas vezes).
- O que a pessoa vê vem do cargo dela no banco (`meu_acesso`): menu, ações e casa. Quem tem casa começa nela.
- Login desativado, ou sem grupo, ou sem casa e sem Ver as 3 casas: tela "Seu login ainda não tem acesso", com Sair.
- Sair desconecta só este aparelho e limpa da memória o que a pessoa viu. Não pede confirmação, porque não apaga nada.
- A marca "trocar a senha" fica nos dados do próprio login: serve de lembrete e nunca decide acesso no banco.
- Esqueceu a senha: fala com o dono. Ainda não há redefinição pelo app.
- Por enquanto as telas mostram dados fictícios mesmo com login: ler e gravar os dados do banco é a próxima etapa.

## Estoque no banco (ADR-007)
- Cada casa diz como usa o insumo: unidade da tela, embalagem de compra e de contagem, preço de referência e fornecedor. O banco guarda em g, ml ou un.
- Fechar a contagem grava todos os insumos da casa: o que foi digitado e, para o resto e para o item trancado, a quantidade da última contagem.
- Uma contagem por casa por dia. Fechada, não reabre.
- Recontagem: o dono pede por item. O gerente conta de novo só esses itens, e a correção vale na última contagem fechada.
- A semana do painel vai da penúltima à última contagem fechada da casa.
- Pedido feito ao fornecedor fica gravado até a mercadoria chegar. A chegada grava a compra e, se marcada, a conta a pagar em 7 dias, na categoria insumos.
- A transferência é confirmada pelo banco, que grava o dia da chegada.

## Cadeado do estoque
- Item trancado não muda de quantidade até alguém destrancar (pedido do Matheus, 27/12/2026).
- Quem tranca e destranca: dono e quem tem a permissão **Trancar e destrancar item** (o gerente, por padrão).
- Na tela de contagem, item trancado sai da lista de contar e aparece em **Trancados**, com a quantidade que fica.
- Fechar a contagem não muda item trancado.
- Perda, chegada de compra e transferência (envio e chegada) de item trancado são recusadas com a mensagem "X está trancado. Peça a quem pode destrancar antes de mudar a quantidade."
- Trancar e destrancar pedem confirmação.
- No banco, o cadeado é garantido por trigger, não só pela tela.

## Permissões
Cada cargo tem uma lista de permissões, ligadas pelo dono em Configurações > Cargos e permissões. A lista e a frase de cada uma estão em `src/lib/permissoes.ts` (`AREAS`).

| Permissão | O que libera | Gerente | Financeiro | Caixa | Outros cargos da casa |
|---|---|---|---|---|---|
| Ver as 3 casas | Escolher a casa no topo, ver e mudar os dados das 3. Sem ela, só a casa onde trabalha | Sim | Sim | Não | Não |
| Ver o painel | Falta em R$ e % da venda, comparação, detalhe do insumo | Não | Sim | Não | Não |
| Pedir recontagem | Pedir ao gerente para contar de novo | Não | Não | Não | Não |
| Ver fichas técnicas | Custo, CMV e preço sugerido | Sim | Sim | Não | Não |
| Criar ficha | Cadastrar prato | Sim | Não | Não | Não |
| Mudar o CMV alvo | Trocar a meta de custo da casa | Não | Não | Não | Não |
| Contar o estoque | Contagem, perdas (ver) e transferências | Sim | Não | Sim | Não |
| Lançar perda | Registrar quebra, vencimento ou descarte | Sim | Não | Não | Não |
| Importar vendas | Subir o arquivo do PDV | Sim | Não | Não | Não |
| Trancar e destrancar item | Cadeado do estoque | Sim | Não | Não | Não |
| Ver compras | Abaixo do mínimo e pedidos | Sim | Sim | Não | Não |
| Lançar compra | Pedido feito e chegada, com conta a pagar | Sim | Não | Não | Não |
| Contas a pagar | Ver, lançar, editar, apagar, pagar | Sim | Sim | Não | Não |
| Ver a equipe | Escala e tarefas, marcar tarefa feita | Sim | Nunca | Sim | Sim |
| Mudar a escala | Trocar turnos | Sim | Nunca | Não | Não |
| Criar tarefa | Pedir algo a alguém da casa | Sim | Nunca | Não | Não |
| Criar login | Login e cargo de pessoas das 3 casas | Sim | Não | Não | Não |

O dono tem todas, sempre. A pendência do Hoje só aparece para quem tem a permissão de resolvê-la.
