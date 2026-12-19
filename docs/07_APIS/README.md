# 07 APIs

Sem API própria. O front usa o Supabase por meio de `src/lib/`.

| Serviço | Operação no banco | Erros |
|---|---|---|
| `calcularConsumo(inicial, final)` | `rpc consumo_periodo` | `CONTAGENS_INVALIDAS` |
| `confirmarTransferencia(id, itens)` | `rpc confirmar_transferencia` | `SEM_PERMISSAO`, `JA_RECEBIDA`, `ITEM_DESCONHECIDO` |
| `listarVendasSemFicha(casa)` | `vw_vendas_sem_ficha` | |

Resposta de todo serviço: `{ data, error: { code, message } | null, meta }`.

## CSV do PDV (formato interno, adaptar ao arquivo real)
| Campo | Tipo | Obrigatório |
|---|---|---|
| `data` | data | sim |
| `codigo_pdv` | texto | sim |
| `nome_pdv` | texto | sim |
| `quantidade` | número | sim |
| `valor_total` | reais | sim |

Uma linha por item por dia. Se o arquivo vier por venda, o importador soma antes de gravar.

## Eventos de auditoria
`compra.recebida`, `contagem.fechada`, `transferencia.enviada`, `transferencia.recebida`, `vendas.importadas`, `conta.paga`.
