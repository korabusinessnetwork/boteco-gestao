import { faltaDaCasa, faltasOrdenadas, faltaTotal, numero, perdasTotal, percentualDaVenda, reais, reaisRedondos, resumoContas, type Semana } from './calculos';
import { abaixoDoMinimo, sugestao, type Entrada } from './compras';
import { CASAS, META_FALTA, PERIODO, type Conta, type Transferencia } from './dados';

/** Compra a partir de quanto aparece no resumo do dono. */
export const COMPRA_GRANDE = 1000;

/** Mensagem da semana para o dono, pronta para colar no WhatsApp. */
export function resumoSemanal(s: Semana, contas: Conta[], entradas: Entrada[], hoje: string, transferencias: Transferencia[] = []) {
  const casas = [...CASAS].sort((a, b) => faltaDaCasa(b.id, s) - faltaDaCasa(a.id, s)).map((c) => {
    const maior = faltasOrdenadas(s, c.id)[0];
    const pct = percentualDaVenda(c.id, s);
    return `${c.nome}: ${reaisRedondos(faltaDaCasa(c.id, s))}, ${numero(pct, 1)}% da venda${pct > META_FALTA ? ' (acima da meta)' : ''}`
      + (maior ? `. Maior item: ${maior.insumo.nome.toLowerCase()}, ${reaisRedondos(maior.valor)}.` : '.');
  });
  const atrasadas = contas.filter((c) => !c.paga && c.vencimento < hoje);
  const r = resumoContas(contas, hoje);
  const compras = CASAS.flatMap((c) => abaixoDoMinimo(c.id, s.contados, entradas, transferencias).map((l) => ({ casa: c, insumo: l.insumo, valor: sugestao(l.insumo, l.saldo).valor })))
    .filter((x) => x.valor >= COMPRA_GRANDE).sort((a, b) => b.valor - a.valor);
  const perdas = perdasTotal(s);
  return [
    `*Boteco Gestão, semana de ${PERIODO}*`,
    '',
    `Faltam ${reaisRedondos(faltaTotal(s))} em estoque nas 3 casas. Meta: até ${numero(META_FALTA)}% da venda.`,
    ...casas.map((t) => `• ${t}`),
    perdas ? `Perdas lançadas com motivo: ${reaisRedondos(perdas)}, fora da falta.` : 'Nenhuma perda lançada com motivo.',
    '',
    atrasadas.length
      ? `Contas atrasadas: ${atrasadas.length}, ${reais(atrasadas.reduce((t, c) => t + c.valor, 0))}. Em aberto: ${reais(r.total)}.`
      : `Nenhuma conta atrasada. Em aberto: ${reais(r.total)}.`,
    compras.length
      ? `Compras grandes a fazer: ${compras.map((x) => `${x.insumo.nome.toLowerCase()} ${x.casa.artigo === 'a' ? 'da' : 'do'} ${x.casa.nome}, ${reais(x.valor)}`).join('; ')}.`
      : 'Nenhuma compra grande a fazer.',
  ].join('\n');
}
