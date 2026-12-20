import { Link } from 'react-router';
import { deveriaTer, faltaDaCasa, lerNumero, numero, reaisRedondos, unidadeDe } from '../../lib/calculos';
import { fecharContagem, itensParaContar } from '../../lib/contagem';
import { DATA_FINAL, casa as dadosCasa, daCasa, naCasa } from '../../lib/dados';
import { useConfirmar } from '../../shared/Confirmar';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { focarTitulo } from '../../shared/foco';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEstoque } from '../estoque/AbasEstoque';

export function Contagem({ verPainel = true }: { verPainel?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const semana = useSemana();
  const q = estado.contagem[casa] ?? {};
  const itens = itensParaContar(casa, estado.recontagens);
  const recontagem = itens.length < itensParaContar(casa, []).length;
  const anotar = (id: string, v: string) =>
    setEstado((s) => ({ ...s, contagem: { ...s.contagem, [casa]: { ...s.contagem[casa], [id]: v } } }));
  const faltam = itens.filter((i) => lerNumero(q[i.id] ?? '') === null).length;

  const fechar = () => (setEstado((s) => {
    const digitado = Object.fromEntries(itens.map((i) => [i.id, q[i.id] ?? '']));
    return {
      ...s,
      contados: fecharContagem(s.contados, casa, digitado),
      fechadas: [...s.fechadas, casa],
      atualizadas: s.atualizadas.includes(casa) ? s.atualizadas : [...s.atualizadas, casa],
      recontagens: s.recontagens.filter((r) => r.casa !== casa),
      contagem: { ...s.contagem, [casa]: {} },
    };
  }), focarTitulo());
  const recomecar = () => (setEstado((s) => ({ ...s, fechadas: s.fechadas.filter((c) => c !== casa) })), focarTitulo());

  if (estado.fechadas.includes(casa)) {
    const falta = faltaDaCasa(casa, semana);
    return (
      <div className="estreito" style={temaDa(casa)}>
        <AbasEstoque />
        <SeletorCasa />
        <header className="titulo" role="status">
          <h1>Contagem fechada</h1>
          <p>{falta ? `Agora faltam ${reaisRedondos(falta)} em estoque ${naCasa(casa)}.` : `Nada faltando ${naCasa(casa)}.`}</p>
        </header>
        {verPainel && <Link className="botao como-link" to="/painel">Ver no painel</Link>}
        <button type="button" className="botao claro" onClick={recomecar}>Fazer outra contagem</button>
      </div>
    );
  }
  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEstoque />
      <SeletorCasa />
      <header className="titulo">
        <h1>{recontagem ? 'Recontar estoque' : 'Contar estoque'}</h1>
        <p>{dadosCasa(casa).nome}, fim do dia {DATA_FINAL}</p>
      </header>
      {recontagem && <p className="aviso"><strong>O dono pediu recontagem.</strong> Conte de novo só {itens.length === 1 ? 'este item' : 'estes itens'}.</p>}
      <ul className="itens">
        {itens.map((i) => {
          const texto = q[i.id] ?? '';
          const n = lerNumero(texto);
          const base = n !== null ? n * i.contagem.fator : 0;
          /** Prevenir o erro: número muito acima do esperado pede conferência, sem bloquear. */
          const alto = base > 3 * Math.max(deveriaTer(i, semana), i.minimo, 1);
          const info = n !== null ? (n === 0 ? 'Acabou' : alto ? `Confira: ${numero(base)} ${unidadeDe(i, base)}?` : `${numero(base)} ${unidadeDe(i, base)}`) : texto ? 'Digite só números' : 'Falta contar';
          const somar = (p: number) => anotar(i.id, String(Math.max(0, Math.round(((n ?? 0) + p) * 100) / 100)).replace('.', ','));
          return (
            <li key={i.id}>
              <label htmlFor={i.id}><strong>{i.nome}</strong><span>{i.contagem.nome}</span><em>{info}</em></label>
              <div className="passos">
                <button type="button" aria-label={`Diminuir ${i.nome}`} onClick={() => somar(-i.contagem.passo)}><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12" /></svg></button>
                <input id={i.id} inputMode="decimal" autoComplete="off" value={texto} onChange={(e) => anotar(i.id, e.target.value)} aria-invalid={texto !== '' && n === null} />
                <button type="button" aria-label={`Aumentar ${i.nome}`} onClick={() => somar(i.contagem.passo)}><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12M10 4v12" /></svg></button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className={itens.length > 4 ? "rodape fixo" : "rodape"}>
        <p role="status">{faltam ? `${faltam === 1 ? 'Falta 1 item' : `Faltam ${faltam} itens`}. Se acabou, digite 0.` : 'Tudo contado. Depois de fechar, não dá para mudar.'}</p>
        <button type="button" className="botao" disabled={faltam > 0} onClick={() => confirmar({
          titulo: `Fechar a contagem ${daCasa(casa)}?`,
          texto: `${itens.length === 1 ? '1 item contado' : `${itens.length} itens contados`}. Depois de fechar, não dá para mudar.`,
          acao: 'Fechar contagem', aoConfirmar: fechar,
        })}>Fechar contagem</button>
      </div>
      {dialogo}
    </div>
  );
}
