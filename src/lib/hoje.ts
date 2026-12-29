import { lerNumero, numero, percentualDaVenda, reais, type Semana } from './calculos';
import { abaixoDoMinimo } from './compras';
import { CASAS, casa as dadosCasa, daCasa, insumo as acharInsumo, insumosDa, META_FALTA, naCasa, PERIODO, type CasaId } from './dados';
import type { Estado } from './estado';
import { pode, tem, type Permissao } from './permissoes';
import { atrasada, nomeDoResponsavel, type Tarefa } from './tarefas';
import { aCaminho, quantidade } from './transferencias';

/** Uma coisa a resolver hoje: o que é, o número que explica e onde resolver. */
export interface Pendencia { id: string; titulo: string; detalhe: string; link: string; acao: string }

const lista = (nomes: string[]) => (nomes.length < 3 ? nomes.join(' e ') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

/** Tarefas atrasadas (e, para o gerente, as que vencem hoje) numa pendência só. */
function tarefasPendentes(tarefas: Tarefa[], hoje: string, comCasa: boolean, escalas?: Estado['escalas']): Pendencia {
  const atrasadas = tarefas.filter((t) => atrasada(t, hoje)).length;
  const deHoje = tarefas.length - atrasadas;
  const partes = [atrasadas && `${atrasadas} ${plural(atrasadas, 'atrasada', 'atrasadas')}`, deHoje && `${deHoje} para hoje`].filter(Boolean);
  const nomes = tarefas.slice(0, 2).map((t) => `${t.titulo} (${comCasa ? nomeDoResponsavel(t, escalas).split(',')[0] : dadosCasa(t.casa).nome})`);
  return { id: 'tarefas', titulo: `${plural(tarefas.length, '1 tarefa', `${tarefas.length} tarefas`)} ${comCasa ? 'da casa' : 'que você pediu'}: ${partes.join(' e ')}`,
    detalhe: `${lista(nomes)}${tarefas.length > 2 ? ' e outras' : ''}.`, link: '/tarefas', acao: 'Ver tarefas' };
}

/** Pendências do gerente, só da casa dele. */
function daCasaDoGerente(e: Estado, c: CasaId, hoje: string): Pendencia[] {
  const p: Pendencia[] = [];
  const recontar = e.recontagens.filter((r) => r.casa === c).map((r) => acharInsumo(c, r.insumo)!.nome);
  if (recontar.length) {
    p.push({ id: 'recontagem', titulo: `O dono pediu recontagem de ${plural(recontar.length, '1 item', `${recontar.length} itens`)}`,
      detalhe: `${lista(recontar)}. Conte de novo e feche a contagem.`, link: '/contar', acao: 'Recontar' });
  } else {
    const digitado = e.contagem[c] ?? {};
    const comecou = Object.values(digitado).some((v) => v !== '');
    if (comecou && !e.fechadas.includes(c)) {
      const faltam = insumosDa(c).filter((i) => lerNumero(digitado[i.id] ?? '') === null).length;
      p.push({ id: 'contagem', titulo: 'Contagem começada e ainda não fechada',
        detalhe: faltam ? `${plural(faltam, 'Falta 1 item', `Faltam ${faltam} itens`)} para fechar.` : 'Tudo contado, só falta fechar.', link: '/contar', acao: 'Continuar contagem' });
    }
  }
  const pedidos = e.comprados.filter((k) => k.startsWith(`${c}/`)).map((k) => acharInsumo(c, k.split('/')[1])!);
  if (pedidos.length) {
    p.push({ id: 'pedidos', titulo: `${plural(pedidos.length, '1 pedido feito', `${pedidos.length} pedidos feitos`)}, esperando chegar`,
      detalhe: `${lista(pedidos.map((i) => `${i.nome} (${i.fornecedor})`))}. ${pedidos.length > 1 ? 'Quando chegarem' : 'Quando chegar'}, lance em Compras.`, link: '/compras', acao: 'Ver pedidos' });
  }
  const chegando = aCaminho(e.transferencias).filter((t) => t.destino === c);
  if (chegando.length) {
    p.push({ id: 'transferencias', titulo: `${plural(chegando.length, '1 transferência chegando', `${chegando.length} transferências chegando`)} de outra casa`,
      detalhe: `${lista(chegando.map((t) => { const i = acharInsumo(c, t.insumo)!; return `${i.nome}, ${quantidade(i, t.qtd)} ${daCasa(t.origem)}`; }))}. Confira o que chegou e confirme.`,
      link: '/transferir', acao: 'Confirmar chegada' });
  }
  const semPedido = abaixoDoMinimo(c, e.contados, e.entradas, e.transferencias).filter((l) => !e.comprados.includes(`${c}/${l.insumo.id}`));
  if (semPedido.length) {
    p.push({ id: 'comprar', titulo: `${plural(semPedido.length, '1 item abaixo', `${semPedido.length} itens abaixo`)} do mínimo, sem pedido`,
      detalhe: `${lista(semPedido.slice(0, 3).map((l) => l.insumo.nome))}${semPedido.length > 3 ? ' e outros' : ''}.`, link: '/compras', acao: 'Ver compras' });
  }
  const definir = e.escalas[c].flatMap((x) => x.turnos).filter((t) => t === 'definir').length;
  if (definir) {
    p.push({ id: 'escala', titulo: `${plural(definir, '1 turno', `${definir} turnos`)} a definir na escala`,
      detalhe: 'Semana de 21 a 27 de dezembro.', link: '/escalas', acao: 'Abrir escala' });
  }
  const tarefas = e.tarefas.filter((t) => t.casa === c && !t.feita && t.prazo <= hoje).sort((a, b) => a.prazo.localeCompare(b.prazo));
  if (tarefas.length) p.push(tarefasPendentes(tarefas, hoje, true, e.escalas));
  if (!e.vendas[c]) {
    p.push({ id: 'vendas', titulo: 'Vendas da semana ainda não importadas',
      detalhe: `Sem o arquivo do Bitbar, o vendido de ${PERIODO} sai da estimativa da ficha técnica.`, link: '/importar', acao: 'Importar vendas' });
  }
  return p;
}

/** Contas atrasadas e que vencem hoje, numa pendência só. */
function contas(e: Estado, hoje: string, c?: CasaId): Pendencia[] {
  const abertas = e.contas.filter((x) => !x.paga && x.vencimento <= hoje && (!c || x.casa === c));
  if (!abertas.length) return [];
  const atrasadas = abertas.filter((x) => x.vencimento < hoje).length;
  const venceHoje = abertas.length - atrasadas;
  const partes = [atrasadas && `${atrasadas} ${plural(atrasadas, 'atrasada', 'atrasadas')}`, venceHoje && `${venceHoje} ${plural(venceHoje, 'vence', 'vencem')} hoje`].filter(Boolean);
  return [{ id: 'contas', titulo: `${reais(abertas.reduce((t, x) => t + x.valor, 0))} em contas para pagar até hoje`,
    detalhe: `${partes.join(' e ')}.`.replace(/^./, (l) => l.toUpperCase()), link: '/contas', acao: 'Ver contas' }];
}

/** Pendências do dono, nas 3 casas. */
function doDono(e: Estado, s: Semana, hoje: string): Pendencia[] {
  const acima = CASAS.map((c) => ({ c, pct: percentualDaVenda(c.id, s) })).filter((x) => x.pct > META_FALTA).sort((a, b) => b.pct - a.pct);
  const p = contas(e, hoje);
  if (acima.length) {
    p.push({ id: 'meta', titulo: `${plural(acima.length, '1 casa', `${acima.length} casas`)} com falta de itens no estoque acima da meta`,
      detalhe: `${lista(acima.map((x) => `${x.c.nome}, ${numero(x.pct, 1)}%`))} da venda. A meta é até ${numero(META_FALTA)}%.`, link: '/casas', acao: 'Comparar casas' });
  }
  const pedidas = e.tarefas.filter((t) => t.pediu === 'dono' && atrasada(t, hoje)).sort((a, b) => a.prazo.localeCompare(b.prazo));
  if (pedidas.length) p.push(tarefasPendentes(pedidas, hoje, false));
  for (const c of CASAS) {
    const itens = e.recontagens.filter((r) => r.casa === c.id).map((r) => acharInsumo(c.id, r.insumo)!.nome);
    if (itens.length) {
      p.push({ id: `recontagem-${c.id}`, titulo: `Recontagem pedida ${naCasa(c.id)}, esperando o gerente`,
        detalhe: `${lista(itens)}. O painel muda quando o gerente ${daCasa(c.id)} fechar a recontagem.`,
        link: `/insumo/${c.id}/${e.recontagens.find((r) => r.casa === c.id)!.insumo}`, acao: 'Ver insumo' });
    }
  }
  return p;
}

/** O que cada perfil precisa resolver hoje, na ordem em que aparece na tela. */
export function pendencias(e: Estado, s: Semana, hoje: string): Pendencia[] {
  /** A casa da pessoa, mesmo vendo as 3: o Hoje mostra o que ela resolve, e ela só muda a casa dela. */
  const c = e.perfil.dono ? null : e.perfil.casa;
  const todas = e.perfil.dono ? doDono(e, s, hoje)
    : c ? (pode(e.perfil, 'criarTarefa') ? [...daCasaDoGerente(e, c, hoje), ...contas(e, hoje, c)] : [...daPessoa(e, c, hoje), ...contas(e, hoje, c)])
    : contas(e, hoje);
  /** Pendência que pede uma permissão que o cargo não tem não aparece: as permissões de Configurações valem aqui também. */
  return todas.filter((p) => { const x = PRECISA[p.id.replace(/-.*$/, '')]; return !x || tem(e.perfil, x); });
}

/** Permissão que cada pendência pede para ser resolvida. */
const PRECISA: Record<string, Permissao> = {
  recontagem: 'contar', contagem: 'contar', pedidos: 'lancarCompra', comprar: 'lancarCompra', transferencias: 'contar',
  vendas: 'importarVendas', escala: 'editarEscala', tarefas: 'escalas', contas: 'contas', meta: 'painel',
};

/** Pessoa da equipe com acesso: as tarefas dela que estão atrasadas ou vencem hoje. */
function daPessoa(e: Estado, c: CasaId, hoje: string): Pendencia[] {
  const minhas = e.tarefas.filter((t) => t.casa === c && !t.feita && t.prazo <= hoje && t.responsavel === `pessoa:${e.perfil.nome}`);
  if (!minhas.length) return [];
  const atrasadas = minhas.filter((t) => atrasada(t, hoje)).length;
  return [{ id: 'tarefas', titulo: `${plural(minhas.length, '1 tarefa sua', `${minhas.length} tarefas suas`)}${atrasadas ? `, ${plural(atrasadas, '1 atrasada', `${atrasadas} atrasadas`)}` : ' para hoje'}`,
    detalhe: `${lista(minhas.slice(0, 2).map((t) => t.titulo))}${minhas.length > 2 ? ' e outras' : ''}.`, link: '/tarefas', acao: 'Ver tarefas' }];
}

/** Nome curto da casa do gerente, para o título da tela. */
export const casaDoPerfil = (e: Estado) => { const c = e.perfil.dono ? null : e.perfil.casa; return c ? dadosCasa(c).nome : null; };
