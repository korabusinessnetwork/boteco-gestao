import { useState } from 'react';
import { horas } from '../../lib/calculos';
import { DIAS, nomeCasa, type CasaId, type Turno } from '../../lib/dados';
import { useEstado } from '../../lib/estado';
import { SeletorCasa } from '../../shared/SeletorCasa';

const ROTULO: Record<Turno, string> = { dia: '10h às 18h', noite: '17h à 1h', folga: 'Folga', fechado: 'Fechado', definir: 'Definir' };
const PROXIMO: Record<Turno, Turno> = { dia: 'noite', noite: 'folga', folga: 'dia', definir: 'dia', fechado: 'fechado' };

export function Escalas() {
  const [casa, setCasa] = useState<CasaId>('beira');
  const [estado, setEstado] = useEstado();
  const [aviso, setAviso] = useState('');
  const equipe = estado.escalas[casa];
  const pendentes = equipe.flatMap((p) => p.turnos).filter((t) => t === 'definir').length;

  const trocar = (pi: number, di: number) => setEstado((s) => ({
    ...s, escalas: { ...s.escalas, [casa]: s.escalas[casa].map((p, i) => (i === pi ? { ...p, turnos: p.turnos.map((t, d) => (d === di ? PROXIMO[t] : t)) } : p)) },
  }));
  async function compartilhar() {
    const texto = `Escala ${nomeCasa(casa)}, 21 a 27 de dezembro\n\n` + equipe.map((p) => `${p.nome} (${p.funcao})\n` + p.turnos.map((t, i) => `${DIAS[i]}: ${ROTULO[t]}`).join('\n')).join('\n\n');
    try {
      if (navigator.share) { await navigator.share({ text: texto }); setAviso(''); }
      else { await navigator.clipboard.writeText(texto); setAviso('Escala copiada. É só colar no WhatsApp.'); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setAviso('Não deu para compartilhar neste navegador.');
    }
  }
  return (
    <>
      <SeletorCasa valor={casa} aoMudar={(c) => { setCasa(c); setAviso(''); }} />
      <div className="cabeca">
        <header className="titulo"><h1>Escala da {nomeCasa(casa)}</h1>
          <p>21 a 27 de dezembro. {pendentes ? `Falta definir ${pendentes} turno${pendentes > 1 ? 's' : ''}.` : 'Semana completa.'}</p></header>
        <button type="button" className="botao" onClick={compartilhar}>Compartilhar escala</button>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela da escala">
        <table className="tabela escala">
          <thead><tr><th scope="col">Pessoa</th>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}<th scope="col">Previsto</th></tr></thead>
          <tbody>
            {equipe.map((p, pi) => (
              <tr key={p.nome}>
                <th scope="row">{p.nome}<small>{p.funcao}</small></th>
                {p.turnos.map((t, di) => (
                  <td key={di}>{t === 'fechado' ? <span className="turno fechado">Fechado</span>
                    : <button type="button" className={`turno ${t}`} aria-label={`${p.nome}, ${DIAS[di]}: ${ROTULO[t]}. Trocar`} onClick={() => trocar(pi, di)}>{ROTULO[t]}</button>}</td>
                ))}
                <td><strong>{horas(p)} h</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">Toque em um turno para trocar.</p>
    </>
  );
}
