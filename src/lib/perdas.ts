import { z } from 'zod';
import { lerNumero } from './calculos';
import { insumo as acharInsumo, MOTIVOS, PRODUTOS, type CasaId, type Motivo, type Perda } from './dados';

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** O que o gerente preencheu. `item` é "insumo:<id>" ou "prato:<codigo>". */
const Formulario = z.object({
  item: z.string().regex(/^(insumo|prato):[\w-]+$/, 'Escolha o que se perdeu.'),
  qtd: z.string().trim().min(1, 'Informe quanto se perdeu, como 1 ou 0,5.'),
  motivo: z.enum(Object.keys(MOTIVOS) as [Motivo, ...Motivo[]], { message: 'Escolha o motivo.' }),
  observacao: z.string().trim().max(140, 'A observação passa de 140 caracteres.'),
});

/**
 * Valida a perda e devolve as linhas que entram na tabela perdas, já na unidade base.
 * A quantidade vem na embalagem da contagem (barril, garrafa, quilo) ou em pratos.
 * Prato perdido vira uma linha por insumo da ficha técnica. Erro volta como texto.
 */
export function lerPerda(casa: CasaId, dados: Record<string, string>, dia: string, novoId: () => string): Perda[] | string {
  const f = Formulario.safeParse(dados);
  if (!f.success) return f.error.issues[0].message;
  const n = lerNumero(f.data.qtd);
  if (!n) return 'Informe quanto se perdeu, como 1 ou 0,5.';
  const [tipo, id] = f.data.item.split(':');
  const base = { casa, motivo: f.data.motivo, dia, lote: novoId() };
  if (tipo === 'insumo') {
    const i = acharInsumo(casa, id);
    if (!i) return 'Escolha o que se perdeu.';
    return [{ ...base, id: novoId(), insumo: i.id, qtd: r3(n * i.contagem.fator), observacao: f.data.observacao }];
  }
  const p = PRODUTOS.find((x) => x.casa === casa && x.codigo === id);
  if (!p) return 'Escolha o que se perdeu.';
  if (!Number.isInteger(n)) return 'Prato perdido vai em unidades inteiras, como 1 ou 2.';
  const nota = `${n} × ${p.nome}${f.data.observacao ? `. ${f.data.observacao}` : ''}`;
  return Object.entries(p.ficha).map(([insumoId, porPrato]) => ({ ...base, id: novoId(), insumo: insumoId, qtd: r3(n * porPrato), observacao: nota }));
}
