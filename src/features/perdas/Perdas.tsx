import { useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { custoBase, diaMes, faltaDaCasa, numero, reaisRedondos } from '../../lib/calculos';
import { daCasa, HOJE, insumo as acharInsumo, insumosDa, MOTIVOS, naCasa, PERIODO, PRODUTOS } from '../../lib/dados';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { lerPerda } from '../../lib/perdas';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { AbasEstoque } from '../estoque/AbasEstoque';

export function Perdas({ podeLancar = true }: { podeLancar?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const semana = useSemana();
  const [busca] = useSearchParams();
  const [item, setItem] = useState(busca.get('item') ?? '');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const daSemana = [...estado.perdas.filter((p) => p.casa === casa)].reverse();
  /** Valor de cada linha já em reais inteiros, para a lista e o total somarem igual. */
  const valor = (insumoId: string, qtd: number) => { const i = acharInsumo(casa, insumoId); return i ? Math.round(qtd * custoBase(i)) * 100 : 0; };
  const total = daSemana.reduce((t, p) => t + valor(p.insumo, p.qtd), 0);

  const [tipo, id] = item.split(':');
  const escolhido = tipo === 'insumo' ? acharInsumo(casa, id) : undefined;
  const unidade = tipo === 'prato' ? 'Pratos' : escolhido ? escolhido.contagem.nome : 'Quantidade';

  function lancar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = lerPerda(casa, f, HOJE, () => crypto.randomUUID());
    if (typeof r === 'string') {
      const campo = !f.item ? 'item' : r.startsWith('Escolha o motivo') ? 'motivo' : r.includes('observação') ? 'observacao' : 'qtd';
      (e.currentTarget.elements.namedItem(campo) as HTMLElement).focus();
      setAviso('');
      return setErro(r);
    }
    const depois = { ...semana, perdas: [...semana.perdas, ...r] };
    setEstado((s) => ({ ...s, perdas: [...s.perdas, ...r] }));
    const v = r.reduce((t, p) => t + valor(p.insumo, p.qtd), 0);
    setErro('');
    setAviso(`Perda de ${reaisRedondos(v)} lançada. A falta sem explicação ${daCasa(casa)} agora é ${reaisRedondos(faltaDaCasa(casa, depois))}.`);
    form.current?.reset(); setItem('');
  }

  return (
    <div className="estreito">
      <AbasEstoque />
      <SeletorCasa aoMudar={() => { setErro(''); setAviso(''); setItem(''); }} />
      <header className="titulo">
        <h1>Lançar perda</h1>
        <p>{naCasa(casa).replace(/^n/, 'N')}, semana de {PERIODO}. A perda lançada sai da falta sem explicação.</p>
      </header>
      {podeLancar ? (
        <form ref={form} className="entrada" onSubmit={lancar} noValidate>
          <label>O que se perdeu
            <select name="item" value={item} onChange={(e) => setItem(e.target.value)} aria-describedby={erro ? 'erro-perda' : undefined}>
              <option value="">Escolha</option>
              <optgroup label="Insumo">{insumosDa(casa).map((i) => <option key={i.id} value={`insumo:${i.id}`}>{i.nome}</option>)}</optgroup>
              <optgroup label="Prato devolvido ou perdido">{PRODUTOS.filter((p) => p.casa === casa).map((p) => <option key={p.codigo} value={`prato:${p.codigo}`}>{p.nome}</option>)}</optgroup>
            </select>
          </label>
          <label>{unidade}<input name="qtd" inputMode="decimal" autoComplete="off" aria-describedby={erro ? 'erro-perda' : undefined} /></label>
          <label>Motivo
            <select name="motivo" defaultValue="" aria-describedby={erro ? 'erro-perda' : undefined}>
              <option value="" disabled>Escolha</option>
              {Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Observação, se quiser<input name="observacao" maxLength={140} autoComplete="off" placeholder="Ex.: troca de barril" /></label>
          {erro && <p id="erro-perda" className="erro" role="alert">{erro}</p>}
          <button className="botao">Lançar perda</button>
        </form>
      ) : <p className="aviso">Você vê as perdas, mas só o dono e o gerente lançam.</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <p className="nota">Esta semana já foi contada. Lançar aqui muda a falta de {PERIODO}.</p>
      <section>
        <h2>Perdas da semana</h2>
        {daSemana.length === 0 ? <p className="nota">Nenhuma perda lançada {naCasa(casa)} nesta semana.</p> : (
          <ul className="perdas">
            {daSemana.map((p) => {
              const i = acharInsumo(casa, p.insumo)!;
              return (
                <li key={p.id}>
                  <div><strong>{i.nome}, {numero(p.qtd)} {i.unidade}</strong>
                    <span>{MOTIVOS[p.motivo]}, {diaMes(p.dia)}{p.observacao ? `. ${p.observacao}` : ''}</span></div>
                  <b>{reaisRedondos(valor(p.insumo, p.qtd))}</b>
                </li>
              );
            })}
            <li className="soma"><div><strong>Total com motivo</strong></div><b>{reaisRedondos(total)}</b></li>
          </ul>
        )}
      </section>
    </div>
  );
}
