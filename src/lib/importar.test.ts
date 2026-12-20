import { expect, test } from 'vitest';
import { faltaQtd, semanaInicial, vendasDaCasa } from './calculos';
import { insumo, PRODUTOS } from './dados';
import { arquivoExemplo, lerArquivoVendas } from './importar';

const CAB = 'data;codigo_pdv;nome_pdv;quantidade;valor_total';

test('arquivo de exemplo bate com as vendas da semana e separa o item sem ficha', () => {
  const r = lerArquivoVendas(arquivoExemplo('boteco'), 'boteco');
  if (!r.ok) throw new Error(r.erros.join(' '));
  const esperado = Object.fromEntries(PRODUTOS.filter((p) => p.casa === 'boteco').map((p) => [p.codigo, p.vendidos]));
  expect(r.previa.vendas).toEqual(esperado);
  expect(r.previa.itens).toBe(6);
  expect(r.previa.linhas).toBe(6 * 7 + 1);
  expect(r.previa.total).toBe(vendasDaCasa('boteco', semanaInicial()) + 252);
  expect(r.previa.semProduto).toEqual([{ codigo: '999', nome: 'Água sem gás 500 ml', quantidade: 42 }]);
});
test('vendas importadas mudam o vendido pela ficha e a falta', () => {
  const s = semanaInicial();
  const texto = `${CAB}\n19/12/2026;201;Chope 300 ml;1200;14.400,00\n`;
  const r = lerArquivoVendas(texto, 'boteco');
  if (!r.ok) throw new Error(r.erros.join(' '));
  const com = { ...s, vendas: { boteco: r.previa.vendas } };
  // 1.200 copos de 300 ml: deveria ter 60 + 360 - 360 = 60 L, contado 12 L.
  expect(faltaQtd(insumo('boteco', 'chope')!, com)).toBe(48);
  expect(faltaQtd(insumo('boteco', 'picanha')!, com)).toBe(5);
});
test('linha errada não deixa nada entrar e diz o que corrigir', () => {
  const errado = [
    CAB,
    '19/12/2026;201;Chope 300 ml;10;120,00',
    '19/12/2026;201;Chope 300 ml;5;60,00',
    '20/12/2026;202;Picanha;1;129,00',
    '2026-12-18;203;Fritas;1;35,00',
    '18/12/2026;203;Fritas;dois;70,00',
    '18/12/2026;204;Caipirinha;1,5;33,00',
    '18/12/2026;205;Espeto',
  ].join('\n');
  const r = lerArquivoVendas(errado, 'boteco');
  expect(r.ok).toBe(false);
  expect(!r.ok && r.erros).toEqual([
    'Linha 3: o mesmo produto aparece duas vezes no mesmo dia.',
    'Linha 4: data fora da semana de 13 a 19/12.',
    'Linha 5: data fora do formato dd/mm/aaaa.',
    'Linha 6: quantidade não é número.',
    'Linha 7: quantidade quebrada.',
    'Linha 8: tem 3 colunas, precisa de 5.',
  ]);
});
test('recusa cabeçalho diferente, arquivo vazio e arquivo grande', () => {
  expect(lerArquivoVendas('produto;qtd\n1;2', 'boteco')).toEqual({ ok: false, erros: [`A primeira linha precisa ser: ${CAB}`] });
  expect(lerArquivoVendas(`${CAB}\n\n`, 'boteco')).toEqual({ ok: false, erros: ['O arquivo não tem nenhuma venda.'] });
  expect(lerArquivoVendas('x'.repeat(1_000_001), 'boteco').ok).toBe(false);
});
