# 05 Fluxos

## Ciclo do estoque
```mermaid
flowchart LR
  C1[Contagem inicial] --> M[Compras, perdas e transferências]
  M --> V[Importa vendas do PDV]
  V --> C2[Contagem final]
  C2 --> R[Lista do que está faltando, em reais]
  R --> A[Dono age] --> M
```

## Contagem, gerente no celular
1. Abre Estoque, na aba Contar. A lista vem por categoria.
2. Digita na embalagem do dia a dia. O sistema converte.
3. Não mostrar o saldo esperado durante a contagem, para não induzir o número.
4. Revisa os itens em branco e fecha. Depois disso, trava.

**Erro:** sem internet, o rascunho continua no aparelho e a tela mostra "ainda não enviado".

## Importação de vendas
1. Escolhe a casa e o arquivo. O sistema mostra prévia com período, itens e total.
2. Linha inválida é listada com o motivo. Nada é gravado pela metade.
3. Item novo do PDV vai para "ligar ao produto".

**Erro:** dia já importado. A tela mostra qual importação contém o dia e oferece substituir.

## Transferência
Origem envia, destino confere e confirma. Se chegou menos, a diferença fica visível para o dono.
