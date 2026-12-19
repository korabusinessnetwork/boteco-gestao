import { CASAS } from '../lib/dados';
import { useCasa, useEstado } from '../lib/estado';
import { casaFixa } from '../lib/permissoes';

export function SeletorCasa({ aoMudar }: { aoMudar?: () => void }) {
  const [valor, setCasa] = useCasa();
  const [{ perfil }] = useEstado();
  if (casaFixa(perfil)) return null;
  return (
    <div className="seletor" role="group" aria-label="Casa">
      {CASAS.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === valor} onClick={() => { setCasa(c.id); aoMudar?.(); }}>{c.curto}</button>
      ))}
    </div>
  );
}
