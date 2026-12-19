import { Link } from 'react-router';
import { casaEmDestaque, faltaDaCasa, faltasOrdenadas, faltaTotal, numero, percentualDaVenda, reaisRedondos } from '../../lib/calculos';
import { CASAS, casa, PERIODO } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function Painel() {
  const [{ contados, atualizadas }] = useEstado();
  const destaque = casaEmDestaque(contados);
  const linhas = faltasOrdenadas(contados);
  return (
    <>
      <header className="titulo">
        <h1>Faltam {reaisRedondos(faltaTotal(contados))} em estoque</h1>
        <p>Diferença entre o que deveria ter e o que foi contado nas 3 casas, de {PERIODO}.</p>
      </header>
      <div className="divisao" role="group" aria-label="Falta por casa">
        {CASAS.map((c) => {
          const v = faltaDaCasa(c.id, contados);
          return (
            <div key={c.id} className={c.id === destaque ? 'destaque' : ''} style={{ flexGrow: Math.max(v, 1) }}>
              <span>{c.nome}</span><strong>{reaisRedondos(v)}</strong><small>{numero(percentualDaVenda(c.id, contados), 1)}% da venda</small>
            </div>
          );
        })}
      </div>
      {atualizadas.length > 0 && (
        <p className="aviso" role="status">Atualizado pela recontagem de hoje: {atualizadas.map((c) => casa(c).nome).join(', ')}.</p>
      )}
      <section>
        <h2>O que está faltando</h2>
        {linhas.length === 0 ? <p className="nota">Nada faltando nas 3 casas. A contagem fechou com o que deveria ter.</p> : (
          <table className="tabela faltas">
            <thead><tr><th scope="col">Insumo</th><th scope="col">Quantidade</th><th scope="col">Valor</th></tr></thead>
            <tbody>
              {linhas.map(({ insumo: i, qtd, valor }) => (
                <tr key={i.casa + i.id}>
                  <th scope="row"><Link to={`/insumo/${i.casa}/${i.id}`}>{i.nome}<small>{casa(i.casa).nome}</small></Link></th>
                  <td>{numero(qtd)} {i.unidade}</td>
                  <td><strong>{reaisRedondos(valor)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th scope="row">Total</th><td /><td>{reaisRedondos(faltaTotal(contados))}</td></tr></tfoot>
          </table>
        )}
        <p className="nota">Toque num insumo para ver de onde sai a conta.</p>
      </section>
    </>
  );
}
