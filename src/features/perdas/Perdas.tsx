import { useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { custoBase, diaMes, faltaDaCasa, numero, reaisRedondos, unidadeDe } from '../../lib/calculos';
import { lancarPerdasNoBanco, apagarLoteNoBanco } from '../../lib/banco/estoque';
import { daCasa, HOJE, insumo as acharInsumo, insumosDa, MOTIVOS, naCasa, PERIODO, PRODUTOS } from '../../lib/dados';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { lerPerda } from '../../lib/perdas';
import { avisoDeTrancado, estaTrancado, primeiroTrancado } from '../../lib/cadeado';
import type { Perda } from '../../lib/dados';
import { useConfirmar } from '../../shared/Confirmar';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEstoque } from '../estoque/AbasEstoque';

/** "Chope pilsen, 18 L" para insumo; para prato, o que o gerente lançou ("2 × Pizza calabresa"). */
function descrever(linhas: Perda[]) {
  const p = linhas[0];
  if (linhas.length > 1) return p.observacao.split('. ')[0];
  const i = acharInsumo(p.casa, p.insumo)!;
  return `${i.nome}, ${numero(p.qtd)} ${unidadeDe(i, p.qtd)}`;
}

export function Perdas({ podeLancar = true }: { podeLancar?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const semana = useSemana();
  const [busca] = useSearchParams();
  const [item, setItem] = useState(busca.get('item') ?? '');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState<{ texto: string; desfazer?: () => void } | null>(null);
  const [confirmar, dialogo] = useConfirmar();
  const form = useRef<HTMLFormElement>(null);
  const daSemana = [...estado.perdas.filter((p) => p.casa === casa)].reverse();
  /** Um item da lista por lançamento: prato devolvido junta as linhas da ficha. */
  const lotes = [...new Set(daSemana.map((p) => p.lote))].map((lote) => daSemana.filter((p) => p.lote === lote));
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
      setAviso(null);
      return setErro(r);
    }
    const trancado = primeiroTrancado(estado.trancados, r);
    if (trancado) { (e.currentTarget.elements.namedItem('item') as HTMLElement).focus(); setAviso(null); return setErro(avisoDeTrancado(trancado)); }
    setErro('');
    const v = r.reduce((t, p) => t + valor(p.insumo, p.qtd), 0);
    const antes = faltaDaCasa(casa, semana);
    const depois = faltaDaCasa(casa, { ...semana, perdas: [...semana.perdas, ...r] });
    confirmar({
      titulo: `Lançar perda de ${reaisRedondos(v)} ${naCasa(casa)}?`,
      texto: `${descrever(r)}, ${MOTIVOS[r[0].motivo].toLowerCase()}. A falta sem explicação vai de ${reaisRedondos(antes)} para ${reaisRedondos(depois)}.`,
      acao: 'Lançar perda',
      aoConfirmar: async () => {
        if (estado.banco) { const e2 = await lancarPerdasNoBanco(estado.banco, r); if (e2) { setAviso(null); return setErro(e2); } }
        setEstado((s) => ({ ...s, perdas: [...s.perdas, ...r] }));
        setAviso({ texto: `Perda de ${reaisRedondos(v)} lançada. A falta sem explicação ${daCasa(casa)} agora é ${reaisRedondos(depois)}.`, desfazer: () => tirar(r[0].lote) });
        form.current?.reset(); setItem('');
      },
    });
  }

  /** Tira o lançamento inteiro e mostra a falta nova. */
  async function tirar(lote: string) {
    if (estado.banco) { const e = await apagarLoteNoBanco(lote); if (e) { setAviso(null); return setErro(e); } }
    setEstado((s) => {
      const perdas = s.perdas.filter((p) => p.lote !== lote);
      setAviso({ texto: `Perda apagada. A falta sem explicação ${daCasa(casa)} voltou para ${reaisRedondos(faltaDaCasa(casa, { ...semana, perdas }))}.` });
      return { ...s, perdas };
    });
  }

  function apagar(linhas: Perda[]) {
    const v = linhas.reduce((t, p) => t + valor(p.insumo, p.qtd), 0);
    const depois = faltaDaCasa(casa, { ...semana, perdas: semana.perdas.filter((p) => p.lote !== linhas[0].lote) });
    confirmar({
      titulo: `Apagar a perda de ${reaisRedondos(v)}?`,
      texto: `${descrever(linhas)}. A falta sem explicação ${daCasa(casa)} volta para ${reaisRedondos(depois)}.`,
      acao: 'Apagar perda',
      aoConfirmar: () => tirar(linhas[0].lote),
    });
  }

  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEstoque />
      <SeletorCasa aoMudar={() => { setErro(''); setAviso(null); setItem(''); }} />
      <header className="titulo">
        <h1>Lançar perda</h1>
        <p>{naCasa(casa).replace(/^n/, 'N')}, semana de {PERIODO}. A perda lançada sai da falta sem explicação.</p>
      </header>
      {podeLancar ? (
        <form ref={form} className="entrada" onSubmit={lancar} noValidate>
          <label>O que se perdeu
            <select name="item" value={item} onChange={(e) => setItem(e.target.value)} aria-describedby={erro ? 'erro-perda' : undefined}>
              <option value="">Escolha</option>
              <optgroup label="Insumo">{insumosDa(casa).map((i) => <option key={i.id} value={`insumo:${i.id}`} disabled={estaTrancado(estado.trancados, casa, i.id)}>{i.nome}{estaTrancado(estado.trancados, casa, i.id) ? ', trancado' : ''}</option>)}</optgroup>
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
      {aviso && (
        <p className="aviso com-acao" role="status">{aviso.texto}
          {aviso.desfazer && <button type="button" className="botao claro" onClick={aviso.desfazer}>Desfazer</button>}
        </p>
      )}
      <p className="nota">Esta semana já foi contada. Lançar aqui muda a falta de {PERIODO}.</p>
      <section>
        <h2>Perdas da semana</h2>
        {daSemana.length === 0 ? <p className="nota">Nenhuma perda lançada {naCasa(casa)} nesta semana.</p> : (
          <ul className="perdas">
            {lotes.map((linhas) => {
              const p = linhas[0];
              return (
                <li key={p.lote}>
                  <div><strong>{descrever(linhas)}</strong>
                    <span>{MOTIVOS[p.motivo]}, {diaMes(p.dia)}{linhas.length > 1 ? `, ${linhas.length} insumos da ficha` : p.observacao ? `. ${p.observacao}` : ''}</span>
                    {podeLancar && <button type="button" className="link" aria-label={`Apagar perda: ${descrever(linhas)}`} onClick={() => apagar(linhas)}>Apagar</button>}</div>
                  <b>{reaisRedondos(linhas.reduce((t, x) => t + valor(x.insumo, x.qtd), 0))}</b>
                </li>
              );
            })}
            <li className="soma"><div><strong>Total com motivo</strong></div><b>{reaisRedondos(total)}</b></li>
          </ul>
        )}
      </section>
      {dialogo}
    </div>
  );
}
