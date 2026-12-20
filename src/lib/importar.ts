import { z } from 'zod';
import { lerNumero } from './calculos';
import { PRODUTOS, type CasaId } from './dados';

/** Colunas do arquivo de vendas, como em docs/07. Separador ponto e vírgula, decimal com vírgula. */
export const COLUNAS = ['data', 'codigo_pdv', 'nome_pdv', 'quantidade', 'valor_total'] as const;
export const TAMANHO_MAXIMO = 1_000_000;
const MAX_LINHAS = 5000;
/** Semana que a demo aceita, igual ao período da contagem. */
const DE = '2026-12-13';
const ATE = '2026-12-19';

const numero = (msg: string) => z.string().transform((t, ctx) => {
  const n = lerNumero(t);
  if (n === null) { ctx.addIssue({ code: 'custom', message: msg }); return z.NEVER; }
  return n;
});
const Linha = z.object({
  data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/, 'data fora do formato dd/mm/aaaa')
    .transform((d) => `${d.slice(6)}-${d.slice(3, 5)}-${d.slice(0, 2)}`)
    .refine((d) => d >= DE && d <= ATE, 'data fora da semana de 13 a 19/12'),
  codigo_pdv: z.string().trim().min(1, 'sem código do produto').max(30, 'código longo demais'),
  nome_pdv: z.string().trim().min(1, 'sem nome do produto').max(80, 'nome longo demais'),
  quantidade: numero('quantidade não é número').refine(Number.isInteger, 'quantidade quebrada'),
  valor_total: numero('valor não é número'),
});

export interface Previa {
  linhas: number;
  /** Vendidos na semana por código do produto, só dos que têm ficha. */
  vendas: Record<string, number>;
  itens: number;
  /** Venda da semana em reais, contando todas as linhas. */
  total: number;
  semProduto: { codigo: string; nome: string; quantidade: number }[];
}
export type Leitura = { ok: true; previa: Previa } | { ok: false; erros: string[] };

/** Lê o arquivo exportado do PDV. Se uma linha estiver errada, nada entra: volta a lista do que corrigir. */
export function lerArquivoVendas(texto: string, casa: CasaId): Leitura {
  if (texto.length > TAMANHO_MAXIMO) return { ok: false, erros: ['O arquivo passa de 1 MB. Exporte só a semana de uma casa.'] };
  const [cabecalho, ...resto] = texto.replace(/^\uFEFF/, '').split(/\r?\n/);
  const linhas = resto.map((l, n) => ({ l, n: n + 2 })).filter((x) => x.l.trim());
  const colunas = (cabecalho ?? '').split(';').map((c) => c.trim().toLowerCase());
  if (colunas.join(';') !== COLUNAS.join(';')) return { ok: false, erros: [`A primeira linha precisa ser: ${COLUNAS.join(';')}`] };
  if (!linhas.length) return { ok: false, erros: ['O arquivo não tem nenhuma venda.'] };
  if (linhas.length > MAX_LINHAS) return { ok: false, erros: ['O arquivo tem linhas demais para uma semana.'] };

  const erros: string[] = [];
  const vistos = new Set<string>();
  const porCodigo = new Map<string, { nome: string; quantidade: number }>();
  let total = 0;
  for (const { l, n } of linhas) {
    const partes = l.split(';');
    if (partes.length !== COLUNAS.length) { erros.push(`Linha ${n}: tem ${partes.length} colunas, precisa de ${COLUNAS.length}.`); continue; }
    const r = Linha.safeParse(Object.fromEntries(COLUNAS.map((c, k) => [c, partes[k]])));
    if (!r.success) { erros.push(`Linha ${n}: ${r.error.issues[0].message}.`); continue; }
    const chave = `${r.data.data}|${r.data.codigo_pdv}`;
    if (vistos.has(chave)) { erros.push(`Linha ${n}: o mesmo produto aparece duas vezes no mesmo dia.`); continue; }
    vistos.add(chave);
    const atual = porCodigo.get(r.data.codigo_pdv) ?? { nome: r.data.nome_pdv, quantidade: 0 };
    porCodigo.set(r.data.codigo_pdv, { ...atual, quantidade: atual.quantidade + r.data.quantidade });
    total += r.data.valor_total;
  }
  if (erros.length) return { ok: false, erros };

  const daCasa = new Set(PRODUTOS.filter((p) => p.casa === casa).map((p) => p.codigo));
  const vendas: Record<string, number> = {};
  const semProduto: Previa['semProduto'] = [];
  for (const [codigo, v] of porCodigo) {
    if (daCasa.has(codigo)) vendas[codigo] = v.quantidade;
    else semProduto.push({ codigo, ...v });
  }
  return { ok: true, previa: { linhas: linhas.length, vendas, itens: Object.keys(vendas).length, total: Math.round(total * 100) / 100, semProduto } };
}

/** Peso de cada dia da semana (seg a dom) na venda, para espalhar o total da semana no exemplo. */
const PESOS = [0.1, 0.1, 0.12, 0.13, 0.18, 0.21, 0.16];
const DIAS = ['14/12/2026', '15/12/2026', '16/12/2026', '17/12/2026', '18/12/2026', '19/12/2026', '13/12/2026'];
const dinheiro = (v: number) => v.toFixed(2).replace('.', ',');

/** Arquivo de exemplo no formato do export do Bitbar: um produto por dia, com um item que ainda não tem ficha. */
export function arquivoExemplo(casa: CasaId) {
  const linhas: string[] = [COLUNAS.join(';')];
  for (const p of PRODUTOS.filter((x) => x.casa === casa)) {
    let resta = p.vendidos;
    PESOS.forEach((peso, d) => {
      const q = d === PESOS.length - 1 ? resta : Math.round(p.vendidos * peso);
      resta -= q;
      linhas.push([DIAS[d], p.codigo, p.nome, q, dinheiro(q * p.preco)].join(';'));
    });
  }
  linhas.push(['19/12/2026', '999', 'Água sem gás 500 ml', 42, dinheiro(42 * 6)].join(';'));
  return linhas.join('\n') + '\n';
}
