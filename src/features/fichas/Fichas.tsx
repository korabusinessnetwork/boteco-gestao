import { useId, useRef, useState } from 'react';
import { reais } from '../../lib/calculos';
import { casa as dadosCasa, daCasa, naCasa, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';
import { buscarFichas, CMV_ALVO_PADRAO, custear, lerAlvo, porcento, type Ficha } from '../../lib/fichas';
import { criarFichaNoBanco, definirCmvAlvoNoBanco, lerFichas } from '../../lib/banco/fichas';
import { casaFixa, pode } from '../../lib/permissoes';
import { useConfirmar } from '../../shared/Confirmar';
import { focarTitulo } from '../../shared/foco';
import { temaDa } from '../../shared/tema';
import { NovaFicha } from './NovaFicha';
import './fichas.css';

const chave = (f: Ficha) => `${f.casa}:${f.codigo}`;
const centavos = (v: number) => 'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Ficha técnica: busca o prato, mostra custo, CMV contra o alvo e preço sugerido, e os insumos recolhidos. */
export function Fichas() {
  const [estado, setEstado] = useEstado();
  const { perfil, entradas, fichasNovas, cmvAlvo } = estado;
  const soCasa = casaFixa(perfil);
  const todas = [...estado.fichas, ...fichasNovas].filter((f) => !soCasa || f.casa === soCasa);
  const alvoDa = (c: CasaId) => cmvAlvo[c] ?? CMV_ALVO_PADRAO;

  const [termo, setTermo] = useState('');
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState('');
  const { mostrar, mais } = buscarFichas(todas, termo);
  const ficha = todas.find((f) => chave(f) === escolhida);

  /** Com login, grava pela função do banco e relê as fichas. Volta a frase do erro, ou null. */
  async function criada(f: Ficha): Promise<string | null> {
    const b = estado.banco;
    let nova = f;
    if (b) {
      const id = await criarFichaNoBanco(b, f);
      if (!id.ok) return id.erro;
      const lidas = await lerFichas(b);
      nova = { ...f, codigo: id.id, nova: true };
      if (typeof lidas === 'string') setEstado((s) => ({ ...s, fichas: [...s.fichas, nova] }));
      else setEstado((s) => ({ ...s, fichas: lidas.fichas, cmvAlvo: lidas.cmvAlvo }));
    } else setEstado((s) => ({ ...s, fichasNovas: [...s.fichasNovas, f] }));
    setCriando(false); setTermo(nova.nome); setEscolhida(chave(nova));
    setAviso(`Ficha de ${f.nome} criada ${naCasa(f.casa)}.`);
    focarTitulo();
    return null;
  }
  /** Com login, o alvo vai para o banco antes de mudar na tela. */
  async function mudarAlvo(casa: CasaId, v: number): Promise<string | null> {
    if (estado.banco) { const e = await definirCmvAlvoNoBanco(estado.banco, casa, v); if (e) return e; }
    setEstado((s) => ({ ...s, cmvAlvo: { ...s.cmvAlvo, [casa]: v } }));
    return null;
  }

  if (criando) {
    return <NovaFicha casaInicial={soCasa ?? ficha?.casa ?? estado.casa} soCasa={soCasa} existentes={todas} alvoDa={alvoDa}
      entradas={entradas} aoCriar={criada} aoCancelar={() => { setCriando(false); focarTitulo(); }} />;
  }

  return (
    <div className="estreito fichas">
      <header className="titulo">
        <h1>Ficha técnica</h1>
        <p>Custo de cada prato pelo último preço de compra, com o CMV contra o alvo da casa.</p>
      </header>
      <section className="busca" aria-label="Buscar prato">
        <label htmlFor="busca-ficha">Qual prato você quer ver?</label>
        <div className="campo-busca">
          <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="9" cy="9" r="6" /><path d="m17 17-3.6-3.6" /></svg>
          <input id="busca-ficha" type="search" value={termo} autoComplete="off" placeholder="Digite parte do nome, ex.: chope"
            aria-describedby="busca-ajuda" onChange={(e) => { setTermo(e.target.value); setAviso(''); }} />
        </div>
        {mostrar.length > 0 && (
          <ul className="resultados">
            {mostrar.map((f) => {
              const c = custear(f, alvoDa(f.casa), entradas);
              return (
                <li key={chave(f)}>
                  <button type="button" aria-pressed={chave(f) === escolhida} onClick={() => { setEscolhida(chave(f)); setAviso(''); }}>
                    <strong>{f.nome}</strong>
                    <span>{dadosCasa(f.casa).nome}, CMV {porcento(c.cmv)}{c.acima ? ', acima do alvo' : ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p id="busca-ajuda" className="ajuda" aria-live="polite">
          {!termo.trim() ? `Aparecem no máximo dois pratos. ${todas.length} fichas ${soCasa ? naCasa(soCasa) : 'nas 3 casas'}.`
            : mostrar.length === 0 ? 'Nenhum prato com esse nome. Confira a escrita ou crie a ficha.'
              : mais > 0 ? `Mais ${mais} com esse nome. Digite mais para refinar.` : ''}
        </p>
        {pode(perfil, 'criarFicha') && <button type="button" className="botao claro criar" onClick={() => setCriando(true)}>+ Criar ficha nova</button>}
      </section>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {ficha && <Detalhe key={chave(ficha)} ficha={ficha} alvo={alvoDa(ficha.casa)} podeMudarAlvo={pode(perfil, 'mudarCmvAlvo')}
        mudarAlvo={(v) => mudarAlvo(ficha.casa, v)} entradas={entradas} todas={todas} />}
    </div>
  );
}

function Detalhe({ ficha, alvo, podeMudarAlvo, mudarAlvo, entradas, todas }: {
  ficha: Ficha; alvo: number; podeMudarAlvo: boolean; mudarAlvo: (v: number) => Promise<string | null>;
  entradas: Parameters<typeof custear>[2]; todas: Ficha[];
}) {
  const c = custear(ficha, alvo, entradas);
  const [aberto, setAberto] = useState(false);
  const [editandoAlvo, setEditandoAlvo] = useState(false);
  const [erroAlvo, setErroAlvo] = useState('');
  const [confirmar, dialogo] = useConfirmar();
  const id = useId();
  const botaoAlvo = useRef<HTMLButtonElement>(null);
  /** Fechado o campo do alvo, o foco volta para o botão que abriu. */
  const fecharAlvo = () => { setEditandoAlvo(false); setErroAlvo(''); requestAnimationFrame(() => botaoAlvo.current?.focus()); };
  const porcao = ficha.porcoes > 1 ? `${ficha.porcoes} porções` : '1 porção';

  function salvarAlvo(texto: string) {
    const v = lerAlvo(texto);
    if (typeof v === 'string') return setErroAlvo(v);
    setErroAlvo('');
    const daCasaToda = todas.filter((f) => f.casa === ficha.casa);
    const acimaDepois = daCasaToda.filter((f) => custear(f, v, entradas).acima).length;
    confirmar({
      titulo: `Mudar o CMV alvo ${daCasa(ficha.casa)} para ${porcento(v)}?`,
      texto: `Hoje é ${porcento(alvo)}. Vale para as ${daCasaToda.length} fichas da casa, e ${acimaDepois === 0 ? 'nenhuma fica' : acimaDepois === 1 ? '1 fica' : `${acimaDepois} ficam`} acima do alvo novo.`,
      acao: 'Mudar alvo',
      aoConfirmar: async () => { const e = await mudarAlvo(v); if (e) setErroAlvo(e); else fecharAlvo(); },
    });
  }

  return (
    <article className="ficha" style={temaDa(ficha.casa)} aria-labelledby={`${id}-nome`}>
      <div className="ficha-topo">
        <h2 id={`${id}-nome`}>{ficha.nome}</h2>
        <p>{dadosCasa(ficha.casa).nome}, rende {porcao}{ficha.nova ? ', ficha nova (ainda sem venda)' : `, código ${ficha.codigo} no PDV`}</p>
      </div>
      {c.acima && (
        <p className="alerta" role="note">
          <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 3 2 17h16zM10 8.5v3.5M10 14.6v.1" /></svg>
          <span><strong>Passa do CMV alvo: {porcento(c.cmv)} contra {porcento(alvo)}.</strong> Para voltar ao alvo, o preço seria {centavos(c.sugerido)}, {centavos(c.sugerido - ficha.preco)} a mais.</span>
        </p>
      )}
      <dl className="resumo">
        <div><dt>Custo por porção</dt><dd>{centavos(c.porPorcao)}</dd></div>
        <div className={c.acima ? 'acima' : ''}><dt>CMV, alvo {porcento(alvo)}</dt><dd>{porcento(c.cmv)}{c.acima && <span className="sr">, acima do alvo</span>}</dd>
          {podeMudarAlvo && !editandoAlvo && <button type="button" className="link" ref={botaoAlvo} onClick={() => setEditandoAlvo(true)}>Mudar alvo</button>}</div>
        <div><dt>Preço de venda</dt><dd>{reais(ficha.preco)}</dd></div>
        <div><dt>Preço sugerido</dt><dd>{centavos(c.sugerido)}</dd><small>custo ÷ {porcento(alvo)}</small></div>
      </dl>
      {editandoAlvo && (
        <form className="mudar-alvo" noValidate onSubmit={(e) => { e.preventDefault(); salvarAlvo(String(new FormData(e.currentTarget).get('alvo'))); }}>
          <label>CMV alvo {daCasa(ficha.casa)}, em %
            <input name="alvo" inputMode="decimal" defaultValue={String(Math.round(alvo * 1000) / 10).replace('.', ',')} autoFocus
              aria-invalid={erroAlvo ? true : undefined} aria-describedby={erroAlvo ? `${id}-erro` : undefined} />
          </label>
          <div className="acoes">
            <button type="button" className="botao claro" onClick={fecharAlvo}>Cancelar</button>
            <button className="botao">Salvar alvo</button>
          </div>
          {erroAlvo && <p id={`${id}-erro`} className="erro" role="alert">{erroAlvo}</p>}
        </form>
      )}
      <button type="button" className="barra-insumos" aria-expanded={aberto} aria-controls={`${id}-insumos`} onClick={() => setAberto(!aberto)}>
        <span>Insumos ({c.linhas.length})</span>
        <span className="barra-direita"><span>Custo {centavos(c.total)}</span>
          <svg aria-hidden="true" viewBox="0 0 20 20"><path d={aberto ? 'm5 12.5 5-5 5 5' : 'm5 7.5 5 5 5-5'} /></svg></span>
      </button>
      <div id={`${id}-insumos`} hidden={!aberto} className="rolagem">
        <table className="tabela tabela-ficha">
          <caption className="sr">Insumos de {ficha.nome}, quantidade por receita</caption>
          <thead><tr><th scope="col">Insumo</th><th scope="col"><span className="longo">Unidade</span><abbr className="curto" title="Unidade">Un.</abbr></th><th scope="col"><span className="longo">Quantidade</span><abbr className="curto" title="Quantidade">Qtd.</abbr></th><th scope="col">Custo</th></tr></thead>
          <tbody>
            {c.linhas.map((l) => (
              <tr key={l.insumo.id}>
                <th scope="row">{l.insumo.nome}<small>{l.insumo.compra.embalagem} a {reais(Math.round(l.custo / l.qtdBase * l.insumo.compra.fator * 100) / 100)}</small></th>
                <td>{l.unidade}</td>
                <td>{l.qtdUso.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</td>
                <td>{centavos(l.custo)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row" colSpan={3}>Custo total{ficha.porcoes > 1 ? `, ${porcao}` : ''}</th><td>{centavos(c.total)}</td></tr>
          </tfoot>
        </table>
      </div>
      {dialogo}
    </article>
  );
}
