import { useState } from 'react';
import { Link } from 'react-router';
import { casaEmDestaque, faltaDaCasa, faltasOrdenadas, faltaTotal, numero, perdasTotal, percentualDaVenda, reaisRedondos, unidadeDe } from '../../lib/calculos';
import { CASAS, casa, HOJE, naCasa, PERIODO, type CasaId } from '../../lib/dados';
import { atencaoDa } from '../../lib/atencao';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { temaDa } from '../../shared/tema';
import { resumoSemanal } from '../../lib/resumo';

export function Painel() {
  const [estado] = useEstado();
  const { atualizadas, contas, entradas, transferencias } = estado;
  const [, escolherCasa] = useCasa();
  const semana = useSemana();
  const [aviso, setAviso] = useState('');
  const [verCasa, setVerCasa] = useState<CasaId | 'todas'>('todas');
  const destaque = casaEmDestaque(semana);
  const linhas = faltasOrdenadas(semana, verCasa === 'todas' ? undefined : verCasa);
  const totalVisto = verCasa === 'todas' ? faltaTotal(semana) : faltaDaCasa(verCasa, semana);
  const perdas = perdasTotal(semana);

  async function mandarResumo() {
    const texto = resumoSemanal(semana, contas, entradas, HOJE, transferencias);
    try {
      if (navigator.share) { await navigator.share({ text: texto }); setAviso(''); }
      else { await navigator.clipboard.writeText(texto); setAviso('Resumo copiado. É só colar no WhatsApp do dono.'); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setAviso('Não deu para copiar neste navegador.');
    }
  }
  return (
    <>
      <div className="cabeca">
        <header className="titulo">
          <h1>Faltam {reaisRedondos(faltaTotal(semana))} em estoque</h1>
          <p>Diferença entre o que deveria ter e o que foi contado nas 3 casas, de {PERIODO}.
            {perdas > 0 && ` Perdas lançadas com motivo, ${reaisRedondos(perdas)}, já estão fora dessa conta.`}</p>
        </header>
        <div className="acoes-topo">
          <Link className="botao claro como-link" to="/casas">Comparar casas</Link>
          <button type="button" className="botao" onClick={mandarResumo}>Resumo no WhatsApp</button>
        </div>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="divisao" role="group" aria-label="Falta por casa">
        {CASAS.map((c) => {
          const v = faltaDaCasa(c.id, semana);
          return (
            <div key={c.id} className={c.id === destaque ? 'destaque' : ''} style={{ ...temaDa(c.id), flexGrow: Math.max(v, 1) }}>
              <span>{c.nome}</span><strong>{reaisRedondos(v)}</strong><small>{numero(percentualDaVenda(c.id, semana), 1)}% da venda{c.id === destaque ? ', a pior da semana' : ''}</small>
            </div>
          );
        })}
      </div>
      {atualizadas.length > 0 && (
        <p className="aviso" role="status">Atualizado pela recontagem de hoje: {atualizadas.map((c) => casa(c).nome).join(', ')}.</p>
      )}
      <section aria-labelledby="atencao">
        <h2 id="atencao">Precisa de atenção</h2>
        <div className="atencao">
          {CASAS.map((c) => {
            const alertas = atencaoDa(estado, semana, HOJE, c.id);
            return (
              <section key={c.id} aria-labelledby={`atencao-${c.id}`} style={temaDa(c.id)}>
                <h3 id={`atencao-${c.id}`}>{c.nome}<span>{alertas.length ? `${alertas.length} ${alertas.length === 1 ? 'ponto' : 'pontos'}` : 'Tudo em dia'}</span></h3>
                {alertas.length === 0 ? <p className="nota">Nada pede atenção nesta casa agora.</p> : (
                  <ul>
                    {alertas.map((a) => (
                      <li key={a.id}>
                        <Link to={a.link} onClick={() => escolherCasa(c.id)}>
                          <small>{a.area}</small><strong>{a.titulo}</strong>{a.detalhe && <span>{a.detalhe}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </section>
      <section className="tema-casa" style={verCasa === 'todas' ? undefined : temaDa(verCasa)} aria-labelledby="faltando">
        <h2 id="faltando">O que está faltando</h2>
        <div className="seletor" role="group" aria-label="Filtrar por casa">
          {(['todas', ...CASAS.map((c) => c.id)] as const).map((id) => (
            <button key={id} type="button" aria-pressed={verCasa === id} onClick={() => setVerCasa(id)}>{id === 'todas' ? 'Todos' : casa(id).curto}</button>
          ))}
        </div>
        {linhas.length === 0 ? <p className="nota">{verCasa === 'todas' ? 'Nada faltando nas 3 casas.' : `Nada faltando ${naCasa(verCasa)}.`} A contagem fechou com o que deveria ter.</p> : (
          <table className="tabela faltas">
            <thead><tr><th scope="col">Insumo</th><th scope="col">Quantidade</th><th scope="col">Valor</th></tr></thead>
            <tbody>
              {linhas.map(({ insumo: i, qtd, valor }) => (
                <tr key={i.casa + i.id} style={temaDa(i.casa)}>
                  <th scope="row"><Link to={`/insumo/${i.casa}/${i.id}`}>{i.nome}{verCasa === 'todas' && <small>{casa(i.casa).nome}</small>}</Link></th>
                  <td>{numero(qtd)} {unidadeDe(i, qtd)}</td>
                  <td><strong>{reaisRedondos(valor)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th scope="row">{verCasa === 'todas' ? 'Total' : `Total ${naCasa(verCasa)}`}</th><td /><td>{reaisRedondos(totalVisto)}</td></tr></tfoot>
          </table>
        )}
        <p className="nota">Toque num insumo para ver de onde sai a conta.</p>
      </section>
    </>
  );
}
