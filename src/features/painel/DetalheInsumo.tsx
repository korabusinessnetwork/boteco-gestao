import { Link, useParams } from 'react-router';
import { contadoDe, deveriaTer, faltaQtd, faltaValor, numero, reaisRedondos } from '../../lib/calculos';
import { insumo as acharInsumo, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function DetalheInsumo() {
  const { casa, id } = useParams();
  const [{ contados }] = useEstado();
  const insumo = acharInsumo(casa as CasaId, id ?? '');
  if (!insumo) return <header className="titulo"><h1>Insumo não encontrado</h1><p><Link to="/">Voltar ao painel</Link></p></header>;
  const qtd = (n: number) => `${numero(n)} ${insumo.unidade}`;
  return (
    <div className="estreito">
      <header className="titulo"><h1>Faltam {qtd(faltaQtd(insumo, contados))} de {insumo.nome.toLowerCase()}</h1><p>{reaisRedondos(faltaValor(insumo, contados))}</p></header>
      <dl className="conta">
        <div><dt>Deveria ter</dt><dd>{qtd(deveriaTer(insumo))}</dd></div>
        <div><dt>Foi contado</dt><dd>{qtd(contadoDe(insumo, contados))}</dd></div>
      </dl>
    </div>
  );
}
