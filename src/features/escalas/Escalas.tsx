import { useState } from 'react';
import { horas } from '../../lib/calculos';
import { DIAS, SEMANA_ESCALA, casa as dadosCasa, daCasa, type Turno } from '../../lib/dados';
import { trocarTurnoNoBanco } from '../../lib/banco/equipe';
import { useCasa, useEstado } from '../../lib/estado';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEquipe } from '../tarefas/AbasEquipe';

const PROXIMO: Record<Turno, Turno> = { dia: 'noite', noite: 'folga', folga: 'dia', definir: 'dia', fechado: 'fechado' };

/** Quem não pode mudar a escala só lê: o turno vira texto, sem botão. */
export function Escalas({ podeEditar = true }: { podeEditar?: boolean }) {
  const [casa] = useCasa();
  const { horarios } = dadosCasa(casa);
  const ROTULO: Record<Turno, string> = { ...horarios, folga: 'Folga', fechado: 'Fechado', definir: 'Definir' };
  const [estado, setEstado] = useEstado();
  const [aviso, setAviso] = useState('');
  const equipe = estado.escalas[casa];
  const pendentes = equipe.flatMap((p) => p.turnos).filter((t) => t === 'definir').length;

  const [falha, setFalha] = useState('');
  async function trocar(pi: number, di: number) {
    const p = equipe[pi]; const novo = PROXIMO[p.turnos[di]];
    setFalha('');
    if (estado.banco && p.id) { const e = await trocarTurnoNoBanco(estado.banco, casa, p.id, di, novo); if (e) return setFalha(e); }
    setEstado((s) => ({
      ...s, escalas: { ...s.escalas, [casa]: s.escalas[casa].map((x, i) => (i === pi ? { ...x, turnos: x.turnos.map((t, d) => (d === di ? novo : t)) } : x)) },
    }));
  }
  async function compartilhar() {
    const texto = `Escala ${daCasa(casa)}, ${SEMANA_ESCALA}\n\n` + equipe.map((p) => `${p.nome} (${p.funcao})\n` + p.turnos.map((t, i) => `${DIAS[i]}: ${ROTULO[t]}`).join('\n')).join('\n\n');
    try {
      if (navigator.share) { await navigator.share({ text: texto }); setAviso(''); }
      else { await navigator.clipboard.writeText(texto); setAviso('Escala copiada. É só colar no WhatsApp.'); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setAviso('Não deu para compartilhar neste navegador.');
    }
  }
  return (
    <div className="tema-casa" style={temaDa(casa)}>
      <AbasEquipe />
      <SeletorCasa aoMudar={() => setAviso('')} />
      <div className="cabeca">
        <header className="titulo"><h1>Escala {daCasa(casa)}</h1>
          <p>{SEMANA_ESCALA}. {pendentes ? `Falta definir ${pendentes} turno${pendentes > 1 ? 's' : ''}.` : 'Semana completa.'}</p></header>
        <button type="button" className="botao" onClick={compartilhar}>Compartilhar escala</button>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {falha && <p className="erro" role="alert">{falha}</p>}
      {equipe.length === 0 && <p className="aviso">Ninguém na equipe {daCasa(casa)} ainda.</p>}
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela da escala">
        <table className="tabela escala">
          <thead><tr><th scope="col">Pessoa</th>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}<th scope="col">Previsto</th></tr></thead>
          <tbody>
            {equipe.map((p, pi) => (
              <tr key={p.nome}>
                <th scope="row">{p.nome}<small>{p.funcao}</small></th>
                {p.turnos.map((t, di) => (
                  <td key={di}>{t === 'fechado' ? <span className="turno fechado">Fechado</span>
                    : !podeEditar ? <span className={`turno ${t}`}>{ROTULO[t]}</span>
                    : <button type="button" className={`turno ${t}`} aria-label={`${p.nome}, ${DIAS[di]}: ${ROTULO[t]}. Trocar`} onClick={() => trocar(pi, di)}>{ROTULO[t]}</button>}</td>
                ))}
                <td><strong>{horas(p)} h</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">{podeEditar ? 'Toque num turno para trocar.' : 'Você vê a escala. Quem muda é quem tem a permissão Mudar a escala.'}<span className="dica-rolagem"> Arraste a tabela para o lado para ver a semana toda.</span></p>
    </div>
  );
}
