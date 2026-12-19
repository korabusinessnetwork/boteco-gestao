import { CASAS, type CasaId } from '../lib/dados';

export function SeletorCasa({ valor, aoMudar }: { valor: CasaId; aoMudar: (c: CasaId) => void }) {
  return (
    <div className="seletor" role="group" aria-label="Casa">
      {CASAS.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === valor} onClick={() => aoMudar(c.id)}>{c.nome}</button>
      ))}
    </div>
  );
}
