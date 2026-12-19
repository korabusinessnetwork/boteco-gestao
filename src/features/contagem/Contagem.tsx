import { lerNumero, numero } from '../../lib/calculos';
import { insumo, insumosDa, naCasa } from '../../lib/dados';
import { useCasa, useEstado } from '../../lib/estado';
import { SeletorCasa } from '../../shared/SeletorCasa';

export function Contagem() {
  const [casa] = useCasa();
  const ITENS_CONTAGEM = insumosDa(casa).map((i) => ({ id: i.id, nome: i.nome, embalagem: i.contagem.nome, fator: i.contagem.fator, unidade: i.unidade, passo: i.contagem.passo }));
  const [estado, setEstado] = useEstado();
  const q = estado.contagem[casa] ?? {};
  const anotar = (id: string, v: string) =>
    setEstado((s) => ({ ...s, contagem: { ...s.contagem, [casa]: { ...s.contagem[casa], [id]: v } } }));
  const faltam = ITENS_CONTAGEM.filter((i) => lerNumero(q[i.id] ?? '') === null).length;
  const pedidos = estado.recontagens.filter((r) => r.casa === casa).map((r) => insumo(casa, r.insumo)!.nome);
  const fechar = () => setEstado((s) => ({ ...s, fechadas: [...s.fechadas, casa], recontagens: s.recontagens.filter((r) => r.casa !== casa) }));
  const recomecar = () => setEstado((s) => ({ ...s, fechadas: s.fechadas.filter((c) => c !== casa), contagem: { ...s.contagem, [casa]: {} } }));

  return (
    <div className="estreito">
      <SeletorCasa />
      {estado.fechadas.includes(casa) ? (
        <>
          <header className="titulo" role="status"><h1>Contagem fechada. Tudo certo.</h1><p>Os {ITENS_CONTAGEM.length} itens {naCasa(casa)} foram registrados.</p></header>
          <button type="button" className="botao claro" onClick={recomecar}>Fazer outra contagem</button>
        </>
      ) : (
        <>
          <header className="titulo"><h1>Contar estoque</h1><p>{naCasa(casa)}, fim do dia 19/12</p></header>
          {pedidos.length > 0 && <p className="aviso"><strong>O dono pediu recontagem:</strong> {pedidos.join(', ')}.</p>}
          <ul className="itens">
            {ITENS_CONTAGEM.map((i) => {
              const texto = q[i.id] ?? '';
              const n = lerNumero(texto);
              const info = n !== null ? (n === 0 ? 'Acabou' : `${numero(n * i.fator)} ${i.unidade}`) : texto ? 'Digite só números' : 'Falta contar';
              const somar = (p: number) => anotar(i.id, String(Math.max(0, Math.round(((n ?? 0) + p) * 100) / 100)).replace('.', ','));
              return (
                <li key={i.id}>
                  <label htmlFor={i.id}><strong>{i.nome}</strong><span>{i.embalagem}</span><em>{info}</em></label>
                  <div className="passos">
                    <button type="button" aria-label={`Diminuir ${i.nome}`} onClick={() => somar(-i.passo)}><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12" /></svg></button>
                    <input id={i.id} inputMode="decimal" autoComplete="off" value={texto} onChange={(e) => anotar(i.id, e.target.value)} aria-invalid={texto !== '' && n === null} />
                    <button type="button" aria-label={`Aumentar ${i.nome}`} onClick={() => somar(i.passo)}><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12M10 4v12" /></svg></button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="rodape">
            <p role="status">{faltam ? `${faltam === 1 ? 'Falta 1 item' : `Faltam ${faltam} itens`}. Se acabou, digite 0.` : 'Tudo contado. Depois de fechar, não dá para mudar.'}</p>
            <button type="button" className="botao" disabled={faltam > 0} onClick={fechar}>Fechar contagem</button>
          </div>
        </>
      )}
    </div>
  );
}
