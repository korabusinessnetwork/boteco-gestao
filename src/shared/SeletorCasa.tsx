import { CASAS } from '../lib/dados';
import { useCasa } from '../lib/estado';

export function SeletorCasa({ aoMudar }: { aoMudar?: () => void }) {
  const [valor, setCasa] = useCasa();
  return (
    <div className="seletor" role="group" aria-label="Casa">
      {CASAS.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === valor} onClick={() => { setCasa(c.id); aoMudar?.(); }}>{c.curto}</button>
      ))}
    </div>
  );
}
