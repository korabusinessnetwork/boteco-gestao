import { useEffect, useState, type FormEvent } from 'react';
import { contasDa, diaMes, reais, resumoContas } from '../../lib/calculos';
import { lancarFixas, lerConta, limitesDoMes, mesesPagos, nomeDoMes, novaFixa, pagasDa, pagasEntre, quandoVence, type ContaLida } from '../../lib/contas';
import { CASAS, HOJE, casa, type CasaId, type Conta } from '../../lib/dados';
import { useEstado } from '../../lib/estado';
import * as banco from '../../lib/banco/contas';
import { focarTitulo } from '../../shared/foco';
import { useConfirmar } from '../../shared/Confirmar';
import { temaDa } from '../../shared/tema';

type Aviso = { texto: string; desfazer?: () => void } | null;
const novoId = () => crypto.randomUUID();

/** Lê o formulário; com erro, leva o foco ao campo e devolve a mensagem. */
function ler(form: HTMLFormElement): ContaLida | string {
  const r = lerConta(Object.fromEntries(new FormData(form)));
  if ('erro' in r) { (form.elements.namedItem(r.campo) as HTMLElement | null)?.focus(); return r.erro; }
  return r;
}

export function Financeiro({ soCasa }: { soCasa?: CasaId }) {
  const [{ contas, fixas, banco: b }, setEstado] = useEstado();
  /** Erro do banco: nada muda na tela. */
  const [falha, setFalha] = useState('');
  /** Com login, grava no banco antes; se o banco recusar, a tela não muda e diz por quê. */
  async function noBanco(f: () => Promise<string | null>, depois: () => void) {
    setFalha('');
    if (b) { const erro = await f(); if (erro) { setFalha(erro); return; } }
    depois();
  }
  const [escolha, setFiltro] = useState<CasaId | 'todas'>('todas');
  const filtro = soCasa ?? escolha;
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const [editando, setEditando] = useState<string | null>(null);
  const [erroEdicao, setErroEdicao] = useState('');
  const [aviso, setAviso] = useState<Aviso>(null);
  const [confirmar, dialogo] = useConfirmar();
  /** Filtro das pagas: um mês ("2026-12") ou "periodo", com de e até. */
  const [mesPago, setMesPago] = useState(HOJE.slice(0, 7));
  const [de, setDe] = useState(`${HOJE.slice(0, 7)}-01`);
  const [ate, setAte] = useState(HOJE);
  const lista = contasDa(contas, filtro);
  const r = resumoContas(lista, HOJE);
  const fixasVistas = fixas.filter((f) => filtro === 'todas' || f.casa === filtro);
  const meses = mesesPagos(contas, HOJE);
  const periodoInvertido = mesPago === 'periodo' && de > ate;
  const [ini, fim] = mesPago === 'periodo' ? [de, ate] : limitesDoMes(mesPago);
  const pagas = periodoInvertido ? [] : pagasEntre(pagasDa(contas, filtro), ini, fim);
  const totalPago = pagas.reduce((t, c) => t + c.valor, 0);
  const quandoFiltro = mesPago === 'periodo' ? `de ${diaMes(de)} a ${diaMes(ate)}` : `em ${nomeDoMes(mesPago)}`;
  const ondeCasa = (c: CasaId) => (filtro === 'todas' ? `, ${casa(c).nome}` : '');

  // Cada mês, a conta das fixas é lançada uma vez só.
  useEffect(() => {
    if (b) {
      // Com login, o banco lança e a tela relê. Erro aqui não impede de ver as contas.
      let vivo = true;
      banco.lancarFixasDoMes(HOJE).then(async (erro) => {
        if (erro || !vivo) return;
        const r = await banco.lerContas(b);
        if (vivo && typeof r !== 'string') setEstado((s) => ({ ...s, contas: r.contas, fixas: r.fixas }));
      });
      return () => { vivo = false; };
    }
    setEstado((s) => {
      const r = lancarFixas(s.fixas, HOJE, novoId);
      return r.novas.length ? { ...s, fixas: r.fixas, contas: [...s.contas, ...r.novas] } : s;
    });
  }, [setEstado, b]);

  const mudarContas = (f: (c: Conta[]) => Conta[]) => setEstado((s) => ({ ...s, contas: f(s.contas) }));

  function lancar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const c = ler(e.currentTarget);
    if (typeof c === 'string') return setErro(c);
    setErro('');
    if (c.fixa) {
      const { fixa, conta } = novaFixa(c, HOJE, novoId);
      return confirmar({
        titulo: `Cadastrar ${c.nome} como conta fixa?`,
        texto: `${reais(c.valor)}${ondeCasa(c.casa)}. ${quandoVence(fixa.dia)}. A primeira vence em ${diaMes(conta.vencimento)}.`,
        acao: 'Cadastrar conta fixa',
        aoConfirmar: () => noBanco(() => banco.inserirFixa(b!, fixa, conta), () => {
          setEstado((s) => ({ ...s, fixas: [...s.fixas, fixa], contas: [...s.contas, conta] }));
          setAberto(false); setAviso({ texto: `${c.nome} cadastrada. Todo mês a conta entra sozinha.` }); focarTitulo();
        }),
      });
    }
    const conta: Conta = { id: novoId(), nome: c.nome, valor: c.valor, casa: c.casa, vencimento: c.vencimento, paga: false };
    confirmar({
      titulo: `Salvar conta de ${reais(c.valor)}?`,
      texto: `${c.nome}${ondeCasa(c.casa)}, vence em ${diaMes(c.vencimento)}.`,
      acao: 'Salvar conta',
      aoConfirmar: () => noBanco(() => banco.inserirConta(b!, conta), () => { mudarContas((l) => [...l, conta]); setAberto(false); setAviso(null); focarTitulo(); }),
    });
  }

  function salvarEdicao(e: FormEvent<HTMLFormElement>, antes: Conta) {
    e.preventDefault();
    const c = ler(e.currentTarget);
    if (typeof c === 'string') return setErroEdicao(c);
    setErroEdicao('');
    confirmar({
      titulo: `Salvar as mudanças em ${antes.nome}?`,
      texto: `Fica ${c.nome}, ${reais(c.valor)}, vence em ${diaMes(c.vencimento)}.`,
      acao: 'Salvar mudanças',
      aoConfirmar: () => noBanco(() => banco.editarConta({ id: antes.id, nome: c.nome, valor: c.valor, vencimento: c.vencimento }), () => {
        mudarContas((l) => l.map((x) => (x.id === antes.id ? { ...x, nome: c.nome, valor: c.valor, vencimento: c.vencimento } : x)));
        setEditando(null); setAviso({ texto: `${c.nome} atualizada.` });
      }),
    });
  }

  function apagar(c: Conta) {
    confirmar({
      titulo: `Apagar a conta de ${reais(c.valor)}?`,
      texto: `${c.nome}${ondeCasa(c.casa)}, vence em ${diaMes(c.vencimento)}.${c.fixa ? ' A conta fixa continua lançando os próximos meses.' : ''}`,
      acao: 'Apagar conta',
      aoConfirmar: () => noBanco(() => banco.apagarConta(c.id), () => {
        mudarContas((l) => l.filter((x) => x.id !== c.id));
        setEditando(null); focarTitulo();
        setAviso({ texto: `Conta apagada: ${c.nome}, ${reais(c.valor)}.`, desfazer: () => noBanco(() => banco.inserirConta(b!, c), () => mudarContas((l) => [...l, c])) });
      }),
    });
  }

  function alternarPaga(c: Conta) {
    const virar = () => noBanco(() => banco.marcarPaga(c.id, c.paga ? null : HOJE),
      () => mudarContas((l) => l.map((x) => (x.id === c.id ? { ...x, paga: !x.paga, pagaEm: x.paga ? undefined : HOJE } : x))));
    if (c.paga) return confirmar({ titulo: 'Desfazer o pagamento?', texto: `${c.nome}, ${reais(c.valor)} volta para a lista de contas a pagar.`, acao: 'Desfazer pagamento', aoConfirmar: virar });
    confirmar({ titulo: `Marcar como paga a conta de ${reais(c.valor)}?`, texto: `${c.nome}${ondeCasa(c.casa)}, vence em ${diaMes(c.vencimento)}.`, acao: 'Marcar paga', aoConfirmar: virar });
  }

  function pararFixa(id: string) {
    const f = fixas.find((x) => x.id === id)!;
    confirmar({
      titulo: `Parar a conta fixa ${f.nome}?`,
      texto: `${reais(f.valor)}${ondeCasa(f.casa)}, ${quandoVence(f.dia).toLowerCase()}. As próximas não entram mais. A conta já lançada continua na lista.`,
      acao: 'Parar conta fixa',
      aoConfirmar: () => noBanco(() => banco.pararFixa(id), () => {
        setEstado((s) => ({ ...s, fixas: s.fixas.filter((x) => x.id !== id), contas: s.contas.map((c) => (c.fixa === id ? { ...c, fixa: undefined } : c)) }));
        setAviso({ texto: `${f.nome} não é mais conta fixa.` });
      }),
    });
  }

  return (
    <div className="tema-casa" style={filtro === 'todas' ? undefined : temaDa(filtro)}>
      {!soCasa && (
        <div className="seletor" role="group" aria-label="Casa">
          {(['todas', ...CASAS.map((c) => c.id)] as const).map((id) => (
            <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{id === 'todas' ? 'Todas' : casa(id).curto}</button>
          ))}
        </div>
      )}
      <div className="cabeca">
        <header className="titulo">
          <h1>{r.quantas ? `${reais(r.total)} a pagar` : 'Nenhuma conta em aberto'}</h1>
          <p>{filtro === 'todas' ? 'Nas 3 casas. ' : `${casa(filtro).nome}. `}{r.atrasadas ? `${r.atrasadas} ${r.atrasadas === 1 ? 'conta atrasada' : 'contas atrasadas'}` : 'Nada atrasado'}</p>
        </header>
        <button type="button" className={aberto ? 'botao claro' : 'botao'} aria-expanded={aberto} onClick={() => { setAberto(!aberto); setErro(''); }}>{aberto ? 'Cancelar' : 'Lançar conta'}</button>
      </div>
      {falha && <p className="erro" role="alert">{falha}</p>}
      {aviso && (
        <p className="aviso com-acao" role="status">{aviso.texto}
          {aviso.desfazer && <button type="button" className="botao claro" onClick={() => { aviso.desfazer!(); setAviso(null); }}>Desfazer</button>}
        </p>
      )}
      {aberto && (
        <form className="formulario conta-form" onSubmit={lancar} noValidate>
          <label>Fornecedor ou conta<input name="nome" autoFocus maxLength={60} placeholder="Ex.: Gelo Polar" aria-describedby={erro ? 'erro-conta' : undefined} /></label>
          {soCasa ? <input type="hidden" name="casa" value={soCasa} /> : (
            <label>Casa<select name="casa" defaultValue={filtro === 'todas' ? CASAS[0].id : filtro}>{CASAS.map((c) => <option key={c.id} value={c.id}>{c.curto}</option>)}</select></label>
          )}
          <label>Vencimento<input name="vencimento" type="date" defaultValue={HOJE} required aria-describedby={erro ? 'erro-conta' : undefined} /></label>
          <label>Valor em reais<input name="valor" inputMode="decimal" placeholder="350,00" aria-describedby={erro ? 'erro-conta' : undefined} /></label>
          <button className="botao">Salvar conta</button>
          <label className="marcar"><input type="checkbox" name="fixa" value="sim" />Repete todo mês no mesmo dia (aluguel, luz, internet)</label>
          {erro && <p id="erro-conta" className="erro" role="alert">{erro}</p>}
        </form>
      )}
      <ul className="contas">
        {lista.map((c) => {
          const quando = c.paga ? 'Paga' : c.vencimento < HOJE ? `${diaMes(c.vencimento)}, atrasada` : c.vencimento === HOJE ? 'Vence hoje' : `Vence em ${diaMes(c.vencimento)}`;
          if (editando === c.id) {
            return (
              <li key={c.id} className="editando" style={temaDa(c.casa)}>
                <form className="formulario" onSubmit={(e) => salvarEdicao(e, c)} noValidate aria-label={`Editar ${c.nome}`}>
                  <label>Fornecedor ou conta<input name="nome" autoFocus maxLength={60} defaultValue={c.nome} aria-describedby={erroEdicao ? 'erro-edicao' : undefined} /></label>
                  <input type="hidden" name="casa" value={c.casa} />
                  <label>Vencimento<input name="vencimento" type="date" defaultValue={c.vencimento} aria-describedby={erroEdicao ? 'erro-edicao' : undefined} /></label>
                  <label>Valor em reais<input name="valor" inputMode="decimal" defaultValue={String(c.valor).replace('.', ',')} aria-describedby={erroEdicao ? 'erro-edicao' : undefined} /></label>
                  <button className="botao">Salvar</button>
                  <div className="edicao-rodape">
                    <button type="button" className="link" onClick={() => { setEditando(null); setErroEdicao(''); }}>Cancelar</button>
                    <button type="button" className="link perigo" onClick={() => apagar(c)}>Apagar conta</button>
                  </div>
                  {erroEdicao && <p id="erro-edicao" className="erro" role="alert">{erroEdicao}</p>}
                </form>
              </li>
            );
          }
          return (
            <li key={c.id} className={c.paga ? 'paga' : ''} style={temaDa(c.casa)}>
              <div>
                <strong>{c.nome}</strong>
                <span>{[filtro === 'todas' && casa(c.casa).nome, c.fixa && 'Conta fixa'].filter(Boolean).join(', ')}</span>
                {!c.paga && <button type="button" className="link" aria-label={`Editar ${c.nome}`} onClick={() => { setEditando(c.id); setErroEdicao(''); setAviso(null); }}>Editar</button>}
              </div>
              <span className={!c.paga && c.vencimento <= HOJE ? 'urgente' : ''}>{quando}</span>
              <b>{reais(c.valor)}</b>
              <button type="button" className="botao claro" aria-label={`${c.paga ? 'Desfazer pagamento' : 'Marcar paga'}: ${c.nome}`} onClick={() => alternarPaga(c)}>{c.paga ? 'Desfazer' : 'Marcar paga'}</button>
            </li>
          );
        })}
      </ul>
      <section className="pagas" aria-labelledby="titulo-pagas">
        <h2 id="titulo-pagas">Contas pagas</h2>
        <div className="filtro-pagas">
          <label>Mês
            <select value={mesPago} onChange={(e) => setMesPago(e.target.value)}>
              {meses.map((m) => <option key={m} value={m}>{nomeDoMes(m).replace(/^./, (l) => l.toUpperCase())}</option>)}
              <option value="periodo">Escolher período</option>
            </select>
          </label>
          {mesPago === 'periodo' && (
            <>
              <label>De<input type="date" value={de} max={HOJE} onChange={(e) => setDe(e.target.value)} aria-invalid={periodoInvertido} aria-describedby={periodoInvertido ? 'erro-periodo' : undefined} /></label>
              <label>Até<input type="date" value={ate} max={HOJE} onChange={(e) => setAte(e.target.value)} aria-invalid={periodoInvertido} aria-describedby={periodoInvertido ? 'erro-periodo' : undefined} /></label>
            </>
          )}
        </div>
        {periodoInvertido ? <p id="erro-periodo" className="erro" role="alert">A data de início vem depois da data final. Troque uma das duas.</p> : (
          <p className="nota" role="status">{pagas.length ? `${reais(totalPago)} pagos ${quandoFiltro}, ${pagas.length === 1 ? '1 conta' : `${pagas.length} contas`}.` : `Nenhuma conta paga ${quandoFiltro}.`}</p>
        )}
        {pagas.length > 0 && (
          <ul className="contas">
            {pagas.map((c) => (
              <li key={c.id} className="paga" style={temaDa(c.casa)}>
                <div><strong>{c.nome}</strong><span>{[filtro === 'todas' && casa(c.casa).nome, c.fixa && 'Conta fixa'].filter(Boolean).join(', ')}</span></div>
                <span>Paga em {diaMes(c.pagaEm!)}</span>
                <b>{reais(c.valor)}</b>
                <button type="button" className="botao claro" aria-label={`Desfazer pagamento: ${c.nome}`} onClick={() => alternarPaga(c)}>Desfazer</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {fixasVistas.length > 0 && (
        <section className="fixas">
          <h2>Contas fixas</h2>
          <p className="nota">Entram sozinhas todo mês. Para mudar o valor dos próximos meses, pare a conta fixa e cadastre de novo.</p>
          <ul>
            {fixasVistas.map((f) => (
              <li key={f.id} style={temaDa(f.casa)}>
                <div><strong>{f.nome}</strong><span>{quandoVence(f.dia)}{ondeCasa(f.casa)}</span></div>
                <b>{reais(f.valor)}</b>
                <button type="button" className="link" aria-label={`Parar a conta fixa ${f.nome}`} onClick={() => pararFixa(f.id)}>Parar</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dialogo}
    </div>
  );
}
