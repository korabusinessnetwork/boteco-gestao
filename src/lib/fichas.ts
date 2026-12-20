import { z } from 'zod';
import { custoBase, lerNumero } from './calculos';
import type { Entrada } from './compras';
import { insumo as acharInsumo, PRODUTOS, type CasaId, type Insumo } from './dados';

/** CMV alvo de quando o dono ainda não definiu o da casa (docs/03). Na versão real vem de tenants.config. */
export const CMV_ALVO_PADRAO = 0.3;

/** Ficha técnica: quanto de cada insumo sai numa receita, na unidade base, e quantas porções ela rende. */
export interface Ficha { casa: CasaId; codigo: string; nome: string; preco: number; porcoes: number; ficha: Record<string, number>; nova?: boolean }

/** As fichas dos produtos do PDV: as mesmas que calculam o consumo teórico da falta. */
export const FICHAS: Ficha[] = PRODUTOS.map((p) => ({ casa: p.casa, codigo: p.codigo, nome: p.nome, preco: p.preco, porcoes: 1, ficha: p.ficha }));

/** Unidade de uso na cozinha: grama para kg, ml para L, unidade para o resto. */
export function unidadeDeUso(i: Insumo) {
  if (i.unidade === 'kg') return { nome: 'g', fator: 1000 };
  if (i.unidade === 'L') return { nome: 'ml', fator: 1000 };
  return { nome: 'un', fator: 1 };
}

/** Custo de uma unidade base pelo último preço de compra: a entrada mais recente, ou o preço do cadastro. */
export function ultimoCusto(i: Insumo, entradas: Entrada[] = []) {
  const ultima = entradas.filter((e) => e.casa === i.casa && e.insumo === i.id && e.qtd > 0).at(-1);
  return ultima ? ultima.valor / ultima.qtd : custoBase(i);
}

export interface Linha { insumo: Insumo; qtdBase: number; qtdUso: number; unidade: string; custoUnitUso: number; custo: number }
export interface Custeio {
  linhas: Linha[]; total: number; porPorcao: number; cmv: number; alvo: number;
  sugerido: number; acima: boolean;
}

/** Custo, CMV e preço sugerido da ficha. Preço sugerido = custo por porção ÷ CMV alvo. */
export function custear(f: Ficha, alvo: number, entradas: Entrada[] = []): Custeio {
  const linhas = Object.entries(f.ficha).flatMap(([id, qtdBase]) => {
    const i = acharInsumo(f.casa, id);
    if (!i) return [];
    const u = unidadeDeUso(i);
    const custoBaseAtual = ultimoCusto(i, entradas);
    return [{ insumo: i, qtdBase, qtdUso: Math.round(qtdBase * u.fator * 1000) / 1000, unidade: u.nome, custoUnitUso: custoBaseAtual / u.fator, custo: qtdBase * custoBaseAtual }];
  });
  const total = linhas.reduce((t, l) => t + l.custo, 0);
  const porPorcao = total / (f.porcoes || 1);
  const cmv = f.preco > 0 ? porPorcao / f.preco : 0;
  return { linhas, total, porPorcao, cmv, alvo, sugerido: porPorcao / alvo, acima: cmv > alvo + 1e-9 };
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Busca por parte do nome, sem acento nem maiúscula. Devolve no máximo `limite` e quantos ficaram de fora. */
export function buscarFichas(fichas: Ficha[], termo: string, limite = 2) {
  const t = semAcento(termo);
  if (!t) return { mostrar: [] as Ficha[], mais: 0 };
  const achadas = fichas.filter((f) => semAcento(f.nome).includes(t));
  return { mostrar: achadas.slice(0, limite), mais: Math.max(0, achadas.length - limite) };
}

/** "30%" ou "32,5%". */
export const porcento = (v: number) => (Math.round(v * 1000) / 10).toLocaleString('pt-BR') + '%';

/** Lê o CMV alvo digitado em %, entre 5% e 80%. */
export function lerAlvo(texto: string): number | string {
  const n = lerNumero(texto.replace('%', ''));
  if (n === null || n < 5 || n > 80) return 'Digite o CMV alvo em %, entre 5 e 80, como 30.';
  return Math.round(n * 10) / 1000;
}

const FormFicha = z.object({
  nome: z.string().trim().min(3, 'Dê um nome ao prato, como ele sai no PDV.').max(60, 'O nome passa de 60 caracteres.'),
  preco: z.string().trim().min(1, 'Informe o preço de venda, como 39,90.'),
  porcoes: z.string().trim().min(1, 'Informe quantas porções a receita rende.'),
  linhas: z.array(z.object({ insumo: z.string(), qtd: z.string() })),
});

/**
 * Valida a ficha nova. Quantidades vêm na unidade de uso (g, ml, un) e são gravadas na unidade base.
 * Linha sem insumo e sem quantidade é ignorada. Erro volta como texto.
 */
export function lerFicha(casa: CasaId, dados: z.input<typeof FormFicha>, existentes: Ficha[], novoCodigo: () => string): Ficha | string {
  const f = FormFicha.safeParse(dados);
  if (!f.success) return f.error.issues[0].message;
  const preco = lerNumero(f.data.preco);
  if (!preco) return 'Informe o preço de venda, como 39,90.';
  if (preco > 5000) return 'O preço passa de R$ 5.000. Confira a vírgula.';
  const porcoes = lerNumero(f.data.porcoes);
  if (!porcoes || !Number.isInteger(porcoes) || porcoes > 200) return 'O rendimento vai em porções inteiras, como 1 ou 8.';
  if (existentes.some((x) => x.casa === casa && semAcento(x.nome) === semAcento(f.data.nome))) return 'Já existe uma ficha com esse nome nesta casa.';
  const ficha: Record<string, number> = {};
  for (const [n, l] of f.data.linhas.entries()) {
    if (!l.insumo && !l.qtd.trim()) continue;
    const i = acharInsumo(casa, l.insumo);
    if (!i) return `Escolha o insumo da linha ${n + 1}.`;
    const q = lerNumero(l.qtd);
    if (!q) return `Informe a quantidade de ${i.nome.toLowerCase()}, como 150.`;
    const u = unidadeDeUso(i);
    if (q / u.fator > 50) return `${i.nome} passa de 50 ${i.unidade} por receita. A quantidade vai em ${u.nome}.`;
    if (ficha[i.id] !== undefined) return `${i.nome} aparece duas vezes. Junte numa linha só.`;
    ficha[i.id] = Math.round((q / u.fator) * 100000) / 100000;
  }
  if (Object.keys(ficha).length === 0) return 'Adicione pelo menos um insumo.';
  return { casa, codigo: novoCodigo(), nome: f.data.nome, preco, porcoes, ficha, nova: true };
}
