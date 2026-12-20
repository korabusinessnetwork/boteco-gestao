import { faltasOrdenadas, numero, percentualDaVenda, perdasDaCasa, reais, reaisRedondos, type Semana } from './calculos';
import { abaixoDoMinimo, somarDias } from './compras';
import { daCasa, insumo as acharInsumo, META_FALTA, MOTIVOS, type CasaId, type Motivo } from './dados';
import type { Estado } from './estado';
import { atrasada } from './tarefas';
import { diferenca, quantidade, recebidas } from './transferencias';

export type Area = 'Estoque' | 'Perdas' | 'Contas' | 'Vendas' | 'Equipe';
/** Um ponto de atenção de uma casa: a área, o que é, o número que explica e onde resolver. */
export interface Alerta { id: string; area: Area; titulo: string; detalhe: string; link: string }

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const lista = (nomes: string[]) => (nomes.length < 3 ? nomes.join(' e ') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);
const soma = (valores: number[]) => valores.reduce((t, v) => t + v, 0);
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** O que pede atenção numa casa, na ordem: estoque, perdas, contas, vendas e equipe. */
export function atencaoDa(e: Estado, s: Semana, hoje: string, c: CasaId): Alerta[] {
  const a: Alerta[] = [];

  const pct = percentualDaVenda(c, s);
  if (pct > META_FALTA) {
    const maior = faltasOrdenadas(s, c)[0];
    a.push({ id: 'meta', area: 'Estoque', titulo: `Falta de ${numero(pct, 1)}% da venda, acima da meta de ${numero(META_FALTA)}%`,
      detalhe: maior ? `O que mais pesa: ${maior.insumo.nome}, ${reaisRedondos(maior.valor)}.` : '', link: maior ? `/insumo/${c}/${maior.insumo.id}` : '/casas' });
  }
  const recontar = e.recontagens.filter((r) => r.casa === c);
  if (recontar.length) {
    a.push({ id: 'recontagem', area: 'Estoque', titulo: 'Recontagem pedida, esperando o gerente',
      detalhe: `${lista(recontar.map((r) => acharInsumo(c, r.insumo)!.nome))}.`, link: `/insumo/${c}/${recontar[0].insumo}` });
  }
  const semPedido = abaixoDoMinimo(c, e.contados, e.entradas, e.transferencias).filter((l) => !e.comprados.includes(`${c}/${l.insumo.id}`));
  if (semPedido.length) {
    a.push({ id: 'minimo', area: 'Estoque', titulo: `${plural(semPedido.length, '1 item abaixo', `${semPedido.length} itens abaixo`)} do mínimo, sem pedido`,
      detalhe: `${lista(semPedido.slice(0, 3).map((l) => l.insumo.nome))}${semPedido.length > 3 ? ' e outros' : ''}.`, link: '/compras' });
  }

  // Transferência que chegou diferente do enviado: o dono precisa saber onde ficou a diferença.
  const comDiferenca = recebidas(e.transferencias).filter((t) => t.destino === c && diferenca(t) !== 0);
  if (comDiferenca.length) {
    const t = comDiferenca.at(-1)!;
    const i = acharInsumo(c, t.insumo)!;
    const d = diferenca(t);
    a.push({ id: 'transferencia', area: 'Estoque', titulo: `${plural(comDiferenca.length, 'Transferência chegou', `${comDiferenca.length} transferências chegaram`)} com diferença`,
      detalhe: `${i.nome} ${daCasa(t.origem)}: enviadas ${quantidade(i, t.qtd)}, chegaram ${quantidade(i, t.recebida!)}, ${d < 0 ? `faltaram ${quantidade(i, -d)}` : `sobraram ${quantidade(i, d)}`}.`,
      link: '/transferir' });
  }

  const perdas = perdasDaCasa(c, s);
  if (perdas > 0) {
    // Conta por lançamento: prato devolvido tem uma linha por insumo, mas é uma perda só.
    const lotes = new Map(s.perdas.filter((x) => x.casa === c).map((p) => [p.lote, p.motivo]));
    const vezes = new Map<Motivo, number>();
    for (const m of lotes.values()) vezes.set(m, (vezes.get(m) ?? 0) + 1);
    const [motivo] = [...vezes].sort((x, y) => y[1] - x[1])[0];
    a.push({ id: 'perdas', area: 'Perdas', titulo: `${reaisRedondos(perdas)} em perdas lançadas com motivo`,
      detalhe: `${vezes.size > 1 ? 'Motivo que mais aparece' : 'Motivo'}: ${MOTIVOS[motivo].toLowerCase()}.`, link: '/perdas' });
  }

  const abertas = e.contas.filter((x) => x.casa === c && !x.paga);
  const atrasadas = abertas.filter((x) => x.vencimento < hoje);
  if (atrasadas.length) {
    a.push({ id: 'atrasadas', area: 'Contas', titulo: `${reais(soma(atrasadas.map((x) => x.valor)))} em contas atrasadas`,
      detalhe: `${lista(atrasadas.map((x) => x.nome))}.`, link: '/contas' });
  }
  const ate = somarDias(hoje, 7);
  const vencem = abertas.filter((x) => x.vencimento >= hoje && x.vencimento <= ate);
  if (vencem.length) {
    a.push({ id: 'vencem', area: 'Contas', titulo: `${reais(soma(vencem.map((x) => x.valor)))} ${plural(vencem.length, 'vence', 'vencem')} até ${diaMes(ate)}`,
      detalhe: `${plural(vencem.length, '1 conta', `${vencem.length} contas`)}, a primeira em ${diaMes(vencem.map((x) => x.vencimento).sort()[0])}.`, link: '/contas' });
  }

  if (!e.vendas[c]) {
    a.push({ id: 'vendas', area: 'Vendas', titulo: 'Semana sem o arquivo do Bitbar',
      detalhe: 'O vendido sai da estimativa da ficha técnica até o gerente importar.', link: '/importar' });
  }

  const definir = e.escalas[c].flatMap((x) => x.turnos).filter((t) => t === 'definir').length;
  if (definir) {
    a.push({ id: 'escala', area: 'Equipe', titulo: `${plural(definir, '1 turno', `${definir} turnos`)} a definir na escala`,
      detalhe: 'Semana de 21 a 27 de dezembro.', link: '/escalas' });
  }
  const tarefas = e.tarefas.filter((t) => t.casa === c && atrasada(t, hoje));
  if (tarefas.length) {
    a.push({ id: 'tarefas', area: 'Equipe', titulo: `${plural(tarefas.length, '1 tarefa atrasada', `${tarefas.length} tarefas atrasadas`)}`,
      detalhe: `${lista(tarefas.slice(0, 2).map((t) => t.titulo))}${tarefas.length > 2 ? ' e outras' : ''}.`, link: '/tarefas' });
  }
  return a;
}
