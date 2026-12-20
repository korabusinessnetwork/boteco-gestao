# 04 Modelagem

Fonte: `supabase/migrations/`. Este documento explica, não duplica colunas.

```mermaid
erDiagram
  tenants ||--o{ casas : tem
  tenants ||--o{ membros : tem
  membros ||--o{ membro_casas : acessa
  tenants ||--o{ insumos : catalogo
  produtos ||--o{ ficha_itens : receita
  insumos ||--o{ ficha_itens : usado_em
  casas ||--o{ compras : recebe
  compras ||--o{ compra_itens : contem
  casas ||--o{ contagens : conta
  contagens ||--o{ contagem_itens : contem
  casas ||--o{ perdas : registra
  casas ||--o{ transferencias : envia
  transferencias ||--o{ transferencia_itens : contem
  casas ||--o{ importacoes : importa
  importacoes ||--o{ vendas_itens : contem
  produtos ||--o{ produto_pdv : codigo_por_casa
  casas ||--o{ contas_pagar : deve
  casas ||--o{ contas_fixas : repete
  contas_fixas ||--o{ contas_pagar : lanca
  casas ||--o{ funcionarios : emprega
  funcionarios ||--o{ turnos : trabalha
  casas ||--o{ tarefas : delega
  funcionarios ||--o{ tarefas : faz
```

- **Catálogo é do grupo.** O mesmo insumo nas 3 casas é o que permite comparar.
- **Código do PDV é por casa** (`produto_pdv`), porque cada casa pode ter cadastro diferente.
- **Funções:** `consumo_periodo` calcula o desperdício, `confirmar_transferencia` recebe mercadoria, `marcar_tarefa` marca e desfaz tarefa feita, `lancar_contas_fixas` lança a conta do mês de cada conta fixa uma vez só (roda ao abrir Contas).
- **Travas:** conta paga não muda nem é apagada, só dá para desfazer o pagamento (trigger `conta_paga_nao_muda`). Perda tem `lancamento`, para o prato devolvido sair inteiro ao apagar.
- **Novo cliente:** `tenants` e o primeiro dono são criados pelo servidor, nunca pelo navegador.
