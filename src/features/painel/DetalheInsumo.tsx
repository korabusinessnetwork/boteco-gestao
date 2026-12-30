import { Link, useParams } from 'react-router';
import { consumoTeorico, contadoDe, deveriaTer, faltaOuFaltam, faltaQtd, faltaValor, numero, perdaQtd, reaisRedondos, unidadeDe } from '../../lib/calculos';
import { DATA_FINAL, DATA_INICIAL, daCasa, insumo as acharInsumo, naCasa, PERIODO, type CasaId } from '../../lib/dados';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { useConfirmar } from '../../shared/Confirmar';
import { temaDa } from '../../shared/tema';
import { useState } from 'react';
import { pedirRecontagemNoBanco } from '../../lib/banco/estoque';

export function DetalheInsumo({ podePedir = true, podeLancarPerda = false }: { podePedir?: boolean; podeLancarPerda?: boolean }) {
  const { casa, id } = useParams();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const semana = useSemana();
  const [, setCasa] = useCasa();
  const [falha, setFalha] = useState('');
  const insumo = acharInsumo(casa as CasaId, id ?? '');
  if (!insumo) return <header className="titulo"><h1>Insumo não encontrado</h1><p><Link to="/painel">Voltar ao painel</Link></p></header>;
  const qtd = (n: number) => `${numero(n)} ${unidadeDe(insumo, n)}`;
  const falta = faltaQtd(insumo, semana);
  const perdido = perdaQtd(insumo, semana);
  const importado = Boolean(semana.vendas[insumo.casa]);
  const pedida = estado.recontagens.some((r) => r.casa === insumo.casa && r.insumo === insumo.id);
  const pedir = async () => {
    setFalha('');
    if (estado.banco) { const e = await pedirRecontagemNoBanco(estado.banco, insumo.casa, insumo.id); if (e) return setFalha(e); }
    setEstado((s) => ({
      ...s, recontagens: [...s.recontagens, { casa: insumo.casa, insumo: insumo.id }], fechadas: s.fechadas.filter((c) => c !== insumo.casa),
    }));
  };
  return (
    <div className="estreito detalhe" style={temaDa(insumo.casa)}>
      <Link className="voltar" to="/painel"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" /></svg>Painel</Link>
      <header className="titulo">
        {falta > 0
          ? <><h1>{faltaOuFaltam(falta)} {qtd(falta)} de {insumo.nome.toLowerCase()}</h1><p>{reaisRedondos(faltaValor(insumo, semana))} {naCasa(insumo.casa)}, de {PERIODO}</p></>
          : <><h1>Nada faltando de {insumo.nome.toLowerCase()}</h1><p>A contagem {naCasa(insumo.casa)} fechou com o que deveria ter.</p></>}
      </header>
      <dl className="conta">
        <div><dt>Contagem de {DATA_INICIAL}</dt><dd>{qtd(insumo.inicial)}</dd></div>
        <div><dt>Compras da semana</dt><dd>+ {qtd(insumo.comprado)}</dd></div>
        <div><dt>Vendido, pela ficha técnica <Link className="origem" to="/importar">{importado ? 'do arquivo importado' : 'de onde vem?'}</Link></dt><dd>− {qtd(consumoTeorico(insumo, semana))}</dd></div>
        {perdido > 0 && <div><dt>Perdas lançadas com motivo</dt><dd>− {qtd(perdido)}</dd></div>}
        <div className="soma"><dt>Deveria ter</dt><dd>{qtd(deveriaTer(insumo, semana))}</dd></div>
        <div><dt>Contado em {DATA_FINAL}</dt><dd>{qtd(contadoDe(insumo, semana.contados))}</dd></div>
        <div className="destaque"><dt>Falta sem explicação</dt><dd>{qtd(falta)}</dd></div>
      </dl>
      <div className="lado">
        {falta > 0 && insumo.dica && <p className="aviso"><strong>Onde olhar primeiro.</strong> {insumo.dica}</p>}
        {falta > 0 && podePedir && (
          <>
            <button type="button" className="botao" aria-disabled={pedida} onClick={pedida ? undefined : () => confirmar({
              titulo: `Pedir recontagem de ${insumo.nome.toLowerCase()}?`,
              texto: `${faltaOuFaltam(falta)} ${qtd(falta)}, ${reaisRedondos(faltaValor(insumo, semana))} ${naCasa(insumo.casa)}. O gerente vê o pedido em Hoje e em Estoque, e a contagem da casa reabre.`,
              acao: 'Pedir recontagem', aoConfirmar: pedir,
            })}>{pedida ? 'Recontagem pedida' : 'Pedir recontagem'}</button>
            {pedida && <p className="nota" role="status">O pedido aparece para o gerente {daCasa(insumo.casa)} em Hoje e em Estoque.</p>}
          </>
        )}
        {falta > 0 && podeLancarPerda && <Link className="botao claro como-link" to={`/perdas?item=insumo:${insumo.id}`} onClick={() => setCasa(insumo.casa)}>Foi perda? Lançar com o motivo</Link>}
      </div>
      {falha && <p className="erro" role="alert">{falha}</p>}
      {dialogo}
    </div>
  );
}
