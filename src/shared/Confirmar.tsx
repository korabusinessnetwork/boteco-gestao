import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** O que o pop-up pergunta: o que vai acontecer, o número que muda e o rótulo da ação. */
export interface Pedido { titulo: string; texto?: ReactNode; acao: string; aoConfirmar: () => void;
  /** Rótulo do botão que desiste. Troque quando a ação também começa com "Cancelar". */
  voltar?: string }

/**
 * Confirmação antes de lançar ou apagar, para ninguém errar o toque (CLAUDE.md).
 * Uso: `const [confirmar, dialogo] = useConfirmar();` e `{dialogo}` no JSX.
 */
export function useConfirmar() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const dialogo = pedido ? <Confirmar {...pedido} aoFechar={() => setPedido(null)} /> : null;
  return [setPedido, dialogo] as const;
}

function Confirmar({ titulo, texto, acao, aoConfirmar, voltar = 'Cancelar', aoFechar }: Pedido & { aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const confirmado = useRef(false);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    // Cancelado, o foco volta para o botão que abriu. Confirmado, a tela decide para onde vai.
    return () => { if (!confirmado.current && antes?.isConnected) antes.focus(); };
  }, []);
  return (
    <dialog ref={ref} className="confirmar" aria-labelledby={`${id}-t`} aria-describedby={texto ? `${id}-d` : undefined}
      onClose={aoFechar} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div>
        <h2 id={`${id}-t`}>{titulo}</h2>
        {texto && <p id={`${id}-d`}>{texto}</p>}
        <div className="acoes duas">
          <button type="button" className="botao claro" autoFocus onClick={() => ref.current?.close()}>{voltar}</button>
          <button type="button" className="botao" onClick={() => { confirmado.current = true; aoConfirmar(); ref.current?.close(); }}>{acao}</button>
        </div>
      </div>
    </dialog>
  );
}
