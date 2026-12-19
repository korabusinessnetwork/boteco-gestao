import { Link } from 'react-router';
import { faltaDaCasa, faltaTotal, faltaValor, reaisRedondos } from '../../lib/calculos';
import { CASAS, INSUMOS, PERIODO } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function Painel() {
  const [{ contados }] = useEstado();
  const linhas = INSUMOS.map((i) => ({ i, v: faltaValor(i, contados) })).filter((l) => l.v > 0);
  return (
    <>
      <header className="titulo">
        <h1>Faltam {reaisRedondos(faltaTotal(contados))} em estoque</h1>
        <p>De {PERIODO}.</p>
      </header>
      <div className="divisao" role="group" aria-label="Falta por casa">
        {CASAS.map((c) => <div key={c.id}><span>{c.curto}</span><strong>{reaisRedondos(faltaDaCasa(c.id, contados))}</strong></div>)}
      </div>
      <ul>{linhas.map(({ i, v }) => <li key={i.casa + i.id}><Link to={`/insumo/${i.casa}/${i.id}`}>{i.nome}</Link> {reaisRedondos(v)}</li>)}</ul>
    </>
  );
}
