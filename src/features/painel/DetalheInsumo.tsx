import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { faltaQtd, faltaValor, numero, reais } from '../../lib/calculos';
import { INSUMOS, nomeCasa, PERIODO, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';
import { SeletorCasa } from '../../shared/SeletorCasa';

export function DetalheInsumo() {
  const { id } = useParams();
  const insumo = INSUMOS.find((i) => i.id === id);
  const [casa, setCasa] = useState<CasaId>('beira');
  const [estado, setEstado] = useEstado();
  if (!insumo) return <header className="titulo"><h1>Insumo não encontrado</h1><p><Link to="/">Voltar ao painel</Link></p></header>;
  const { deveria, contado } = insumo.porCasa[casa];
  const qtd = (n: number) => `${numero(n)} ${insumo.unidade}`;
  const pedida = estado.recontagens.some((r) => r.casa === casa && r.insumo === insumo.id);
  return (
    <div className="estreito">
      <Link className="voltar" to="/"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" /></svg>Painel</Link>
      <SeletorCasa valor={casa} aoMudar={setCasa} />
      <header className="titulo">
        <h1>Faltam {qtd(faltaQtd(insumo, casa))} de {insumo.nome.toLowerCase()}</h1>
        <p>{reais(faltaValor(insumo, casa))} na {nomeCasa(casa)}, de {PERIODO}</p>
      </header>
      <dl className="conta">
        <div><dt>Deveria ter</dt><dd>{qtd(deveria)}</dd></div>
        <div><dt>Foi contado</dt><dd>{qtd(contado)}</dd></div>
        <div className="destaque"><dt>Está faltando</dt><dd>{qtd(faltaQtd(insumo, casa))}</dd></div>
      </dl>
      {insumo.dica?.[casa] && <p className="aviso"><strong>Vale pesar uma porção.</strong> {insumo.dica[casa]}</p>}
      <button type="button" className="botao" disabled={pedida}
        onClick={() => setEstado((s) => ({ ...s, recontagens: [...s.recontagens, { casa, insumo: insumo.id }], fechadas: s.fechadas.filter((c) => c !== casa) }))}>
        {pedida ? 'Recontagem pedida' : 'Pedir recontagem'}
      </button>
      {pedida && <p className="nota" role="status">O pedido aparece para o gerente da {nomeCasa(casa)} na tela Contar.</p>}
    </div>
  );
}
