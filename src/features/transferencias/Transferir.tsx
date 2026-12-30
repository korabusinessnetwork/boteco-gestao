import { useRef, useState, type FormEvent } from 'react';
import { diaMes, numero } from '../../lib/calculos';
import { saldo } from '../../lib/compras';
import { avisoDeTrancado, estaTrancado, primeiroTrancado } from '../../lib/cadeado';
import { casa as dadosCasa, daCasa, HOJE, insumo as acharInsumo, naCasa, type CasaId, type Transferencia } from '../../lib/dados';
import { useCasa, useEstado } from '../../lib/estado';
import { aCaminho, destinosDe, diferenca, emComum, lerChegada, lerEnvio, minuscula, quantidade, recebidas } from '../../lib/transferencias';
import { cancelarNoBanco, enviarNoBanco, receberTransferenciaNoBanco } from '../../lib/banco/movimentos';
import { useConfirmar } from '../../shared/Confirmar';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEstoque } from '../estoque/AbasEstoque';

const paraCasa = (c: CasaId) => `para ${dadosCasa(c).artigo} ${dadosCasa(c).nome}`;
const item = (t: Transferencia) => acharInsumo(t.origem, t.insumo)!;
/** "12 garrafas de refrigerante 2 L" */
const descrever = (t: Transferencia, qtd = t.qtd) => `${quantidade(item(t), qtd)} de ${minuscula(item(t).nome)}`;

export function Transferir() {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const form = useRef<HTMLFormElement>(null);
  const [destino, setDestino] = useState<CasaId | ''>('');
  const [insumoId, setInsumoId] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [recebendo, setRecebendo] = useState<string | null>(null);
  const [erroChegada, setErroChegada] = useState('');

  const ts = estado.transferencias;
  const chegando = aCaminho(ts).filter((t) => t.destino === casa);
  const enviadas = aCaminho(ts).filter((t) => t.origem === casa);
  const historico = recebidas(ts).filter((t) => t.origem === casa || t.destino === casa).reverse();
  const destinos = destinosDe(casa);
  const itens = destino ? emComum(casa, destino) : [];
  const escolhido = itens.find((i) => i.id === insumoId);
  const saldoDe = (id: string, c: CasaId, lista = ts) => saldo(acharInsumo(c, id)!, estado.contados, estado.entradas, lista);

  function limpar() { setDestino(''); setInsumoId(''); setErro(''); setAviso(''); setRecebendo(null); setErroChegada(''); }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = lerEnvio(casa, f, estado, HOJE, crypto.randomUUID());
    if ('erro' in r) {
      (e.currentTarget.elements.namedItem(r.campo) as HTMLElement).focus();
      setAviso('');
      return setErro(r.erro);
    }
    const trancado = primeiroTrancado(estado.trancados, [{ casa, insumo: r.insumo }, { casa: r.destino, insumo: r.insumo }]);
    if (trancado) { (e.currentTarget.elements.namedItem('insumo') as HTMLElement).focus(); setAviso(''); return setErro(avisoDeTrancado(trancado)); }
    setErro('');
    const antes = saldoDe(r.insumo, casa);
    const depois = saldoDe(r.insumo, casa, [...ts, r]);
    const i = item(r);
    confirmar({
      titulo: `Enviar ${descrever(r)} ${paraCasa(r.destino)}?`,
      texto: `Sai do saldo ${daCasa(casa)} agora, de ${quantidade(i, antes)} para ${quantidade(i, depois)}. Entra ${naCasa(r.destino)} quando o gerente de lá confirmar a chegada.`,
      acao: 'Enviar',
      aoConfirmar: async () => {
        if (estado.banco) { const e2 = await enviarNoBanco(estado.banco, r); if (e2) { setAviso(''); return setErro(e2); } }
        setEstado((s) => ({ ...s, transferencias: [...s.transferencias, r] }));
        setAviso(`Enviado: ${descrever(r)} ${paraCasa(r.destino)}. O saldo ${daCasa(casa)} agora é ${quantidade(i, depois)}.`);
        form.current?.reset(); setDestino(''); setInsumoId('');
      },
    });
  }

  function cancelar(t: Transferencia) {
    const i = item(t);
    const sem = ts.filter((x) => x.id !== t.id);
    confirmar({
      titulo: `Cancelar o envio de ${descrever(t)}?`,
      texto: `Ia ${paraCasa(t.destino)}. Volta para o saldo ${daCasa(casa)}: de ${quantidade(i, saldoDe(t.insumo, casa))} para ${quantidade(i, saldoDe(t.insumo, casa, sem))}.`,
      acao: 'Cancelar envio',
      voltar: 'Manter envio',
      aoConfirmar: async () => {
        if (estado.banco) { const e2 = await cancelarNoBanco(t.id); if (e2) { setAviso(''); return setErro(e2); } }
        setEstado((s) => ({ ...s, transferencias: s.transferencias.filter((x) => x.id !== t.id) }));
        setAviso(`Envio cancelado. ${descrever(t).replace(/^./, (l) => l.toUpperCase())} voltou para o saldo ${daCasa(casa)}.`);
      },
    });
  }

  function receber(e: FormEvent<HTMLFormElement>, t: Transferencia) {
    e.preventDefault();
    const campo = e.currentTarget.elements.namedItem('chegou') as HTMLInputElement;
    const r = lerChegada(t, campo.value);
    if (typeof r !== 'number') { campo.focus(); return setErroChegada(r.erro); }
    if (estaTrancado(estado.trancados, t.destino, t.insumo)) { campo.focus(); return setErroChegada(avisoDeTrancado(item(t).nome)); }
    setErroChegada('');
    const feito = { ...t, recebida: r, recebidaEm: HOJE };
    const d = diferenca(feito);
    const i = item(t);
    confirmar({
      titulo: `Confirmar a chegada de ${descrever(t, r)}?`,
      texto: `Saíram ${quantidade(i, t.qtd)} ${daCasa(t.origem)}. ${d === 0 ? 'Chegou tudo.' : d < 0 ? `Chegaram ${quantidade(i, -d)} a menos, e a diferença fica registrada para o dono.` : `Confira o número: chegaram ${quantidade(i, d)} a mais do que foi enviado.`} Depois de confirmar, não dá para mudar.`,
      acao: 'Confirmar chegada',
      aoConfirmar: async () => {
        if (estado.banco) { const e2 = await receberTransferenciaNoBanco(estado.banco, t, r); if (e2) return setErroChegada(e2); }
        setEstado((s) => ({ ...s, transferencias: s.transferencias.map((x) => (x.id === t.id ? feito : x)) }));
        setRecebendo(null);
        setAviso(`Chegada confirmada. O saldo de ${minuscula(i.nome)} ${daCasa(casa)} agora é ${quantidade(i, saldoDe(t.insumo, casa, ts.map((x) => (x.id === t.id ? feito : x))))}.`);
      },
    });
  }

  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEstoque />
      <SeletorCasa aoMudar={limpar} />
      <header className="titulo">
        <h1>Transferir entre casas</h1>
        <p>{naCasa(casa).replace(/^n/, 'N')}. Envie o que sobra aqui e confirme o que chega de outra casa.</p>
      </header>

      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {chegando.length > 0 && (
        <section>
          <h2>Chegando {naCasa(casa)}</h2>
          <ul className="perdas transferencias">
            {chegando.map((t) => {
              const i = item(t);
              return recebendo === t.id ? (
                <li key={t.id} className="editando">
                  <form className="entrada" onSubmit={(e) => receber(e, t)} noValidate>
                    <p><strong>{i.nome}</strong>, {quantidade(i, t.qtd)} enviadas {daCasa(t.origem)}</p>
                    <label>Quanto chegou, em {minuscula(i.contagem.nome)}
                      <input name="chegou" inputMode="decimal" autoComplete="off" autoFocus
                        defaultValue={numero(t.qtd / i.contagem.fator, 3)} aria-describedby={erroChegada ? 'erro-chegada' : undefined} />
                    </label>
                    {erroChegada && <p id="erro-chegada" className="erro" role="alert">{erroChegada}</p>}
                    <div className="edicao-rodape">
                      <button type="button" className="botao claro" onClick={() => { setRecebendo(null); setErroChegada(''); }}>Voltar</button>
                      <button className="botao">Confirmar chegada</button>
                    </div>
                  </form>
                </li>
              ) : (
                <li key={t.id}>
                  <div><strong>{i.nome}, {quantidade(i, t.qtd)}</strong>
                    <span>{daCasa(t.origem).replace(/^d/, 'D')}, enviado em {diaMes(t.enviadaEm)}</span></div>
                  <button type="button" className="botao" onClick={() => { setRecebendo(t.id); setErroChegada(''); setAviso(''); }}>Confirmar chegada</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2>Enviar para outra casa</h2>
        {destinos.length === 0 ? (
          <p className="nota">Nenhum item {daCasa(casa)} é usado em outra casa, então não há o que transferir daqui.</p>
        ) : (
          <form ref={form} className="entrada" onSubmit={enviar} noValidate>
            <label>Para qual casa
              <select name="destino" value={destino} onChange={(e) => { setDestino(e.target.value as CasaId); setInsumoId(''); setErro(''); }}
                aria-describedby={erro ? 'erro-envio' : undefined}>
                <option value="">Escolha</option>
                {destinos.map((c) => <option key={c} value={c}>{dadosCasa(c).nome}</option>)}
              </select>
            </label>
            <label>O que vai
              <select name="insumo" value={insumoId} onChange={(e) => { setInsumoId(e.target.value); setErro(''); }} disabled={!destino}
                aria-describedby={erro ? 'erro-envio' : 'so-em-comum'}>
                <option value="">{destino ? 'Escolha' : 'Escolha a casa antes'}</option>
                {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
              </select>
              <span id="so-em-comum" className="dica-campo">Só aparece o que as duas casas usam.</span>
            </label>
            <label>{escolhido ? `Quanto vai, em ${minuscula(escolhido.contagem.nome)}` : 'Quanto vai'}
              <input name="qtd" inputMode="decimal" autoComplete="off" aria-describedby={erro ? 'erro-envio' : escolhido ? 'saldo-envio' : undefined} />
              {escolhido && <span id="saldo-envio" className="dica-campo">Saldo estimado {daCasa(casa)}: {quantidade(escolhido, saldoDe(escolhido.id, casa))}.</span>}
            </label>
            {erro && <p id="erro-envio" className="erro" role="alert">{erro}</p>}
            <button className="botao">Enviar</button>
          </form>
        )}
      </section>

      {enviadas.length > 0 && (
        <section>
          <h2>Enviadas, a caminho</h2>
          <ul className="perdas transferencias">
            {enviadas.map((t) => (
              <li key={t.id}>
                <div><strong>{item(t).nome}, {quantidade(item(t), t.qtd)}</strong>
                  <span>{paraCasa(t.destino).replace(/^p/, 'P')}, enviado em {diaMes(t.enviadaEm)}. Esperando o gerente de lá confirmar.</span>
                  <button type="button" className="link perigo" aria-label={`Cancelar envio: ${descrever(t)}`} onClick={() => cancelar(t)}>Cancelar envio</button></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Já recebidas</h2>
        {historico.length === 0 ? <p className="nota">Nenhuma transferência {naCasa(casa)} foi recebida ainda.</p> : (
          <ul className="perdas transferencias">
            {historico.map((t) => {
              const i = item(t);
              const d = diferenca(t);
              const veio = t.destino === casa;
              return (
                <li key={t.id}>
                  <div><strong>{i.nome}</strong>
                    <span>{veio ? daCasa(t.origem).replace(/^d/, 'D') : paraCasa(t.destino).replace(/^p/, 'P')}, chegou em {diaMes(t.recebidaEm!)}</span></div>
                  <b className={d < 0 ? 'diferenca' : undefined}>
                    {quantidade(i, t.recebida!)} de {numero(t.qtd)}{d !== 0 && <small>{d < 0 ? `faltaram ${quantidade(i, -d)}` : `sobraram ${quantidade(i, d)}`}</small>}
                  </b>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {dialogo}
    </div>
  );
}
