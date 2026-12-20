import { useRef, useState } from 'react';
import { numero } from '../../lib/calculos';

const L = 300, A = 150, M = { esq: 34, dir: 46, topo: 22, base: 24 };

/**
 * Falta em % da venda nas últimas semanas de uma casa, com a linha da meta.
 * Todas as casas usam a mesma escala (`teto`), para dar para comparar de bater o olho.
 */
export function Tendencia({ titulo, valores, semanas, meta, teto }: { titulo: string; valores: number[]; semanas: string[]; meta: number; teto: number }) {
  const [foco, setFoco] = useState<number | null>(null);
  /** No toque, o ponto escolhido fica marcado: o navegador dispara mouseleave logo depois. */
  const tocou = useRef(false);
  const x = (i: number) => M.esq + (i * (L - M.esq - M.dir)) / (valores.length - 1);
  const y = (v: number) => M.topo + (1 - v / teto) * (A - M.topo - M.base);
  const ultimo = valores.length - 1;
  const linhas = Array.from({ length: Math.floor(teto) + 1 }, (_, k) => k);
  const pct = (v: number) => `${numero(v, 1)}%`;
  const mostrar = foco ?? ultimo;
  return (
    <figure className="grafico">
      <figcaption>
        <strong>{titulo}</strong>
        <span>{pct(valores[ultimo])} agora, era {pct(valores[0])} em {semanas[0]}</span>
      </figcaption>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${titulo}: falta em % da venda de ${semanas[0]} a ${semanas[ultimo]}, de ${pct(valores[0])} para ${pct(valores[ultimo])}. Meta de ${pct(meta)}.`}
        onMouseLeave={() => { if (!tocou.current) setFoco(null); }}>
        {linhas.map((v) => (
          <g key={v} className="grade">
            <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} />
            <text x={M.esq - 6} y={y(v)} dy="0.32em" textAnchor="end">{v}%</text>
          </g>
        ))}
        <line className="meta" x1={M.esq} x2={L - M.dir} y1={y(meta)} y2={y(meta)} />
        <text className="meta-rotulo" x={M.esq + 4} y={y(meta) + 15}>meta {pct(meta)}</text>
        {foco !== null && <line className="mira" x1={x(foco)} x2={x(foco)} y1={M.topo} y2={A - M.base} />}
        <polyline className="serie" points={valores.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
        {valores.map((v, i) => <circle key={i} className={i === mostrar ? 'ponto ativo' : 'ponto'} cx={x(i)} cy={y(v)} r={i === mostrar ? 5 : 3.5} />)}
        {mostrar === ultimo && foco === null
          ? <text className="valor" x={x(ultimo) + 9} y={y(valores[ultimo])} dy="0.35em">{pct(valores[ultimo])}</text>
          : <text className="valor" x={x(mostrar)} y={y(valores[mostrar]) - 12} textAnchor={mostrar === ultimo ? 'end' : mostrar === 0 ? 'start' : 'middle'}>
            {semanas[mostrar]}: {pct(valores[mostrar])}
          </text>}
        <text className="eixo" x={x(0)} y={A - 6} textAnchor="start">{semanas[0]}</text>
        <text className="eixo" x={x(ultimo)} y={A - 6} textAnchor="end">{semanas[ultimo]}</text>
        {valores.map((_, i) => (
          <rect key={i} className="alvo" x={x(i) - (L - M.esq - M.dir) / (2 * ultimo)} width={(L - M.esq - M.dir) / ultimo} y={0} height={A}
            onMouseEnter={() => setFoco(i)} onTouchStart={() => { tocou.current = true; setFoco(i); }} />
        ))}
      </svg>
      <details>
        <summary>Ver em tabela</summary>
        <table className="tabela">
          <thead><tr><th scope="col">Semana de</th><th scope="col">Falta</th></tr></thead>
          <tbody>{valores.map((v, i) => <tr key={i}><th scope="row">{semanas[i]}</th><td>{pct(v)}{v <= meta ? ', na meta' : ''}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
