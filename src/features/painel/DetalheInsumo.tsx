import { Link, useParams } from 'react-router';
import { consumoTeorico, contadoDe, deveriaTer, faltaOuFaltam, faltaQtd, faltaValor, numero, reaisRedondos } from '../../lib/calculos';
import { DATA_FINAL, DATA_INICIAL, daCasa, insumo as acharInsumo, naCasa, PERIODO, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function DetalheInsumo({ podePedir = true }: { podePedir?: boolean }) {
  const { casa, id } = useParams();
  const [estado, setEstado] = useEstado();
  const insumo = acharInsumo(casa as CasaId, id ?? '');
  if (!insumo) return <header className="titulo"><h1>Insumo não encontrado</h1><p><Link to="/">Voltar ao painel</Link></p></header>;
  const { contados } = estado;
  const qtd = (n: number) => `${numero(n)} ${insumo.unidade}`;
  const falta = faltaQtd(insumo, contados);
  const pedida = estado.recontagens.some((r) => r.casa === insumo.casa && r.insumo === insumo.id);
  const pedir = () => setEstado((s) => ({
    ...s, recontagens: [...s.recontagens, { casa: insumo.casa, insumo: insumo.id }], fechadas: s.fechadas.filter((c) => c !== insumo.casa),
  }));
  return (
    <div className="estreito detalhe">
      <Link className="voltar" to="/"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" /></svg>Painel</Link>
      <header className="titulo">
        {falta > 0
          ? <><h1>{faltaOuFaltam(falta)} {qtd(falta)} de {insumo.nome.toLowerCase()}</h1><p>{reaisRedondos(faltaValor(insumo, contados))} {naCasa(insumo.casa)}, de {PERIODO}</p></>
          : <><h1>Nada faltando de {insumo.nome.toLowerCase()}</h1><p>A contagem {naCasa(insumo.casa)} fechou com o que deveria ter.</p></>}
      </header>
      <dl className="conta">
        <div><dt>Contagem de {DATA_INICIAL}</dt><dd>{qtd(insumo.inicial)}</dd></div>
        <div><dt>Compras da semana</dt><dd>+ {qtd(insumo.comprado)}</dd></div>
        <div><dt>Vendido, pela ficha técnica</dt><dd>− {qtd(consumoTeorico(insumo))}</dd></div>
        {insumo.perdas > 0 && <div><dt>Perdas registradas</dt><dd>− {qtd(insumo.perdas)}</dd></div>}
        <div className="soma"><dt>Deveria ter</dt><dd>{qtd(deveriaTer(insumo))}</dd></div>
        <div><dt>Contado em {DATA_FINAL}</dt><dd>{qtd(contadoDe(insumo, contados))}</dd></div>
        <div className="destaque"><dt>Está faltando</dt><dd>{qtd(falta)}</dd></div>
      </dl>
      <div className="lado">
        {falta > 0 && insumo.dica && <p className="aviso"><strong>Onde olhar primeiro.</strong> {insumo.dica}</p>}
        {falta > 0 && podePedir && (
          <>
            <button type="button" className="botao" aria-disabled={pedida} onClick={pedida ? undefined : pedir}>{pedida ? 'Recontagem pedida' : 'Pedir recontagem'}</button>
            {pedida && <p className="nota" role="status">O pedido aparece para o gerente {daCasa(insumo.casa)} na tela Contar.</p>}
          </>
        )}
      </div>
    </div>
  );
}
