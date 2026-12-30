import { Link } from 'react-router';
import { deveriaTer, faltaDaCasa, lerNumero, numero, reaisRedondos, unidadeDe } from '../../lib/calculos';
import { minuscula } from '../../lib/transferencias';
import { fecharContagem, itensParaContar } from '../../lib/contagem';
import { useState } from 'react';
import { alternarTrava, estaTrancado } from '../../lib/cadeado';
import { DATA_FINAL, definirHoje, casa as dadosCasa, daCasa, insumosDa, naCasa, type Insumo } from '../../lib/dados';
import { useConfirmar } from '../../shared/Confirmar';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { focarTitulo } from '../../shared/foco';
import * as banco from '../../lib/banco/estoque';
import { carregarEstoque } from '../../lib/banco/carregar';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEstoque } from '../estoque/AbasEstoque';

export function Contagem({ verPainel = true, podeTrancar = false }: { verPainel?: boolean; podeTrancar?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const semana = useSemana();
  const q = estado.contagem[casa] ?? {};
  const pedidos = itensParaContar(casa, estado.recontagens);
  const recontagem = pedidos.length < itensParaContar(casa, []).length;
  /** Item trancado não entra na contagem: fica com a quantidade que tem. */
  const itens = pedidos.filter((i) => !estaTrancado(estado.trancados, casa, i.id));
  const trancados = insumosDa(casa).filter((i) => estaTrancado(estado.trancados, casa, i.id));
  const [paraTrancar, setParaTrancar] = useState('');
  const [aviso, setAviso] = useState('');
  const [falha, setFalha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const b = estado.banco;
  function trava(i: Insumo) {
    const trancar = !estaTrancado(estado.trancados, casa, i.id);
    const tem = estado.contados[casa]?.[i.id] ?? 0;
    confirmar({
      titulo: `${trancar ? 'Trancar' : 'Destrancar'} ${minuscula(i.nome)} ${naCasa(casa)}?`,
      texto: trancar
        ? `Fica com ${numero(tem)} ${unidadeDe(i, tem)}. Ninguém muda a quantidade, nem na contagem, perda, compra ou transferência, até destrancar.`
        : 'A quantidade volta a mudar na contagem, perda, compra e transferência.',
      acao: trancar ? 'Trancar' : 'Destrancar',
      aoConfirmar: async () => {
        setFalha('');
        if (b) {
          const e = await (trancar ? banco.trancarNoBanco(b, casa, i.id) : banco.destrancarNoBanco(b, casa, i.id));
          if (e) return setFalha(e);
        }
        setEstado((s) => ({ ...s, trancados: alternarTrava(s.trancados, casa, i.id), contagem: { ...s.contagem, [casa]: { ...s.contagem[casa], [i.id]: '' } } }));
        setParaTrancar('');
        setAviso(`${i.nome} ${trancar ? 'trancado' : 'destrancado'}.`);
      },
    });
  }
  const anotar = (id: string, v: string) =>
    setEstado((s) => ({ ...s, contagem: { ...s.contagem, [casa]: { ...s.contagem[casa], [id]: v } } }));
  const faltam = itens.filter((i) => lerNumero(q[i.id] ?? '') === null).length;

  /** Com login: grava no banco e relê o estoque. Sem login: só na memória. */
  async function fechar() {
    if (!b) return fecharNaMemoria();
    setFalha(''); setSalvando(true);
    const digitado = Object.fromEntries(itens.map((i) => [i.id, q[i.id] ?? '']));
    const fechados = fecharContagem(estado.contados, casa, digitado, estado.trancados)[casa];
    // Item trancado sem contagem anterior não vai: o banco recusaria o 0, e trancado não muda.
    const novos = Object.fromEntries(Object.entries(fechados).filter(([k]) => !estaTrancado(estado.trancados, casa, k) || b.naUltima.has(`${casa}/${k}`)));
    // Com o app aberto desde ontem, a data é a de agora.
    if (!recontagem) definirHoje();
    const erro = recontagem
      ? await banco.recontarNoBanco(b, casa, Object.fromEntries(itens.map((i) => [i.id, novos[i.id]])))
      : await banco.fecharContagemNoBanco(b, casa, novos);
    if (erro) { setSalvando(false); return setFalha(erro); }
    const e = await carregarEstoque(b, estado.contas);
    setSalvando(false);
    if (typeof e === 'string') return setFalha(`A contagem foi salva, mas não deu para atualizar a tela. ${e}`);
    setEstado((s) => ({ ...s, ...e, atualizadas: s.atualizadas.includes(casa) ? s.atualizadas : [...s.atualizadas, casa] }));
    focarTitulo();
  }
  const fecharNaMemoria = () => (setEstado((s) => {
    const digitado = Object.fromEntries(itens.map((i) => [i.id, q[i.id] ?? '']));
    return {
      ...s,
      contados: fecharContagem(s.contados, casa, digitado, s.trancados),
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
        {/* Com login, a contagem fechada não reabre: amanhã é outra contagem, e a correção vem por recontagem. */}
        {!b && <button type="button" className="botao claro" onClick={recomecar}>Fazer outra contagem</button>}
      </div>
    );
  }
  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEstoque />
      <SeletorCasa />
      <header className="titulo">
        <h1>{recontagem ? 'Recontar estoque' : 'Contar estoque'}</h1>
        <p>{dadosCasa(casa).nome}, {b ? 'hoje' : `fim do dia ${DATA_FINAL}`}</p>
      </header>
      {recontagem && <p className="aviso"><strong>O dono pediu recontagem.</strong> Conte de novo só {pedidos.length === 1 ? 'este item' : 'estes itens'}.</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {falha && <p className="erro" role="alert">{falha}</p>}
      {itens.length === 0 && <p className="aviso">Todos os itens para contar estão trancados. Destranque um para contar.</p>}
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
      <section className="cadeado" aria-labelledby="titulo-cadeado">
        <h2 id="titulo-cadeado"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>Trancados</h2>
        {trancados.length === 0 && <p>Nenhum item trancado {naCasa(casa)}.</p>}
        <ul>
          {trancados.map((i) => {
            const tem = estado.contados[casa]?.[i.id] ?? 0;
            return (
              <li key={i.id}>
                <div><strong>{i.nome}</strong><span>Fica com {numero(tem)} {unidadeDe(i, tem)}</span></div>
                {podeTrancar && <button type="button" className="botao claro" onClick={() => trava(i)}>Destrancar</button>}
              </li>
            );
          })}
        </ul>
        {podeTrancar && itens.length > 0 && (
          <div className="trancar">
            <label>Trancar um item
              <select value={paraTrancar} onChange={(e) => setParaTrancar(e.target.value)}>
                <option value="">Escolha o item</option>
                {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
              </select>
            </label>
            <button type="button" className="botao claro" disabled={!paraTrancar} onClick={() => trava(itens.find((i) => i.id === paraTrancar)!)}>Trancar</button>
          </div>
        )}
        {!podeTrancar && trancados.length > 0 && <p>Só quem tem a permissão Trancar e destrancar item muda.</p>}
      </section>
      <div className={itens.length > 4 ? "rodape fixo" : "rodape"}>
        <p role="status">{faltam ? `${faltam === 1 ? 'Falta 1 item' : `Faltam ${faltam} itens`}. Se acabou, digite 0.` : 'Tudo contado. Depois de fechar, não dá para mudar.'}</p>
        <button type="button" className="botao" disabled={faltam > 0 || itens.length === 0 || salvando} onClick={() => confirmar({
          titulo: `Fechar a contagem ${daCasa(casa)}?`,
          texto: `${itens.length === 1 ? '1 item contado' : `${itens.length} itens contados`}. Depois de fechar, não dá para mudar.`,
          acao: 'Fechar contagem', aoConfirmar: fechar,
        })}>{salvando ? 'Salvando...' : 'Fechar contagem'}</button>
      </div>
      {dialogo}
    </div>
  );
}
