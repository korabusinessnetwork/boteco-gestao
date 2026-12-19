import { Link } from 'react-router';
import { faltaDaCasa, faltaTotal, faltaValor, numero, reais } from '../../lib/calculos';
import { CASAS, INSUMOS, OUTROS, PERIODO } from '../../lib/dados';

export function Painel() {
  const maior = Math.max(...CASAS.map((c) => faltaDaCasa(c.id)));
  return (
    <>
      <header className="titulo">
        <h1>Faltam {reais(faltaTotal())} em estoque</h1>
        <p>Diferença entre o que deveria ter e o que foi contado, de {PERIODO}.</p>
      </header>
      <div className="divisao" role="group" aria-label="Falta por casa">
        {CASAS.map((c) => {
          const v = faltaDaCasa(c.id);
          return (
            <div key={c.id} className={v === maior ? 'destaque' : ''} style={{ flexGrow: v }}>
              <span>{c.nome}</span><strong>{reais(v)}</strong><small>{numero((v / c.vendas) * 100, 1)}% da venda</small>
            </div>
          );
        })}
      </div>
      <section>
        <h2>O que está faltando</h2>
        <table className="tabela faltas">
          <thead><tr><th scope="col">Insumo</th>{CASAS.map((c) => <th key={c.id} scope="col">{c.nome}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>
            {INSUMOS.map((i) => (
              <tr key={i.id}>
                <th scope="row"><Link to={`/insumo/${i.id}`}>{i.nome}</Link></th>
                {CASAS.map((c) => <td key={c.id}>{reais(faltaValor(i, c.id))}</td>)}
                <td><strong>{reais(CASAS.reduce((s, c) => s + faltaValor(i, c.id), 0))}</strong></td>
              </tr>
            ))}
            <tr><th scope="row">Outros 15 insumos</th>{CASAS.map((c) => <td key={c.id}>{reais(OUTROS[c.id])}</td>)}
              <td><strong>{reais(CASAS.reduce((s, c) => s + OUTROS[c.id], 0))}</strong></td></tr>
          </tbody>
          <tfoot><tr><th scope="row">Total</th>{CASAS.map((c) => <td key={c.id}>{reais(faltaDaCasa(c.id))}</td>)}<td>{reais(faltaTotal())}</td></tr></tfoot>
        </table>
        <p className="nota">3 itens vendidos ainda não têm ficha técnica, então a falta real pode ser menor.</p>
      </section>
    </>
  );
}
