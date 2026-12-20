import { Link } from 'react-router';
import {
  casaEmDestaque, faltaDaCasa, faltasOrdenadas, numero, perdasDaCasa, percentualDaVenda, reais, reaisRedondos, tendencia, ticketMedio, vendasDaCasa,
} from '../../lib/calculos';
import { CASAS, casa, COMANDAS, META_FALTA, PERIODO, SEMANAS } from '../../lib/dados';
import { useSemana } from '../../lib/estado';
import { Tendencia } from './Tendencia';
import { temaDa } from '../../shared/tema';

export function Casas() {
  const semana = useSemana();
  const pior = casaEmDestaque(semana);
  const maiorDaPior = faltasOrdenadas(semana, pior)[0];
  const pct = (v: number) => `${numero(v, 1)}%`;
  const series = CASAS.map((c) => ({ casa: c, valores: tendencia(c.id, semana) }));
  const teto = Math.max(3, Math.ceil(Math.max(META_FALTA, ...series.flatMap((s) => s.valores))));
  const linhas: { nome: string; valor: (id: typeof pior) => string }[] = [
    { nome: 'Venda da semana', valor: (id) => reais(vendasDaCasa(id, semana)) },
    { nome: 'Comandas', valor: (id) => numero(COMANDAS[id], 0) },
    { nome: 'Ticket médio', valor: (id) => reais(Math.round(ticketMedio(id, semana) * 100) / 100) },
    { nome: 'Falta sem explicação', valor: (id) => reaisRedondos(faltaDaCasa(id, semana)) },
    { nome: 'Falta em % da venda', valor: (id) => pct(percentualDaVenda(id, semana)) + (percentualDaVenda(id, semana) > META_FALTA ? ', acima da meta' : ', na meta') },
    { nome: 'Perdas com motivo', valor: (id) => reaisRedondos(perdasDaCasa(id, semana)) },
    { nome: 'Insumo que mais pesa', valor: (id) => { const m = faltasOrdenadas(semana, id)[0]; return m ? `${m.insumo.nome}, ${reaisRedondos(m.valor)}` : 'Nada faltando'; } },
  ];
  return (
    <>
      <Link className="voltar" to="/painel"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" /></svg>Painel</Link>
      <header className="titulo">
        <h1>{casa(pior).nome} está pior: falta {pct(percentualDaVenda(pior, semana))} da venda</h1>
        <p>{maiorDaPior ? `${maiorDaPior.insumo.nome} responde por ${reaisRedondos(maiorDaPior.valor)} de ${reaisRedondos(faltaDaCasa(pior, semana))}. ` : ''}Meta: até {pct(META_FALTA)} da venda. Semana de {PERIODO}.</p>
      </header>
      <div className="rolagem tabela-casas" tabIndex={0} role="region" aria-label="Casas lado a lado">
        <table className="tabela comparativo">
          <thead><tr><td />{CASAS.map((c) => <th key={c.id} scope="col" className={c.id === pior ? 'pior' : ''}>{c.nome}</th>)}</tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}><th scope="row">{l.nome}</th>{CASAS.map((c) => <td key={c.id} className={c.id === pior ? 'pior' : ''}>{l.valor(c.id)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="casas-lista" aria-label="Casas lado a lado">
        {CASAS.map((c) => (
          <li key={c.id} className={c.id === pior ? 'pior' : ''} style={temaDa(c.id)}>
            <h2>{c.nome}{c.id === pior ? ', a pior' : ''}</h2>
            <dl>{linhas.map((l) => <div key={l.nome}><dt>{l.nome}</dt><dd>{l.valor(c.id)}</dd></div>)}</dl>
          </li>
        ))}
      </ul>
      <section>
        <h2>Falta nas últimas 8 semanas</h2>
        <p className="nota">Em % da venda de cada semana. A linha tracejada é a meta. A última semana sai da contagem de {PERIODO}.</p>
        <div className="graficos">
          {series.map((s) => <div key={s.casa.id} style={temaDa(s.casa.id)}><Tendencia titulo={s.casa.nome} valores={s.valores} semanas={SEMANAS} meta={META_FALTA} teto={teto} /></div>)}
        </div>
      </section>
    </>
  );
}
