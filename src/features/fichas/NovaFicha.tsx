import { useRef, useState, type FormEvent } from 'react';
import { CASAS, casa as dadosCasa, insumosDa, naCasa, type CasaId } from '../../lib/dados';
import type { Entrada } from '../../lib/compras';
import { custear, lerFicha, porcento, unidadeDeUso, type Ficha } from '../../lib/fichas';
import { lerNumero } from '../../lib/calculos';
import { useConfirmar } from '../../shared/Confirmar';
import { temaDa } from '../../shared/tema';

type LinhaForm = { chave: number; insumo: string; qtd: string };
const centavos = (v: number) => 'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Criar ficha nova: nome, preço, rendimento e os insumos da casa, com a prévia do custo e do CMV. */
export function NovaFicha({ casaInicial, soCasa, existentes, alvoDa, entradas, aoCriar, aoCancelar }: {
  casaInicial: CasaId; soCasa: CasaId | null; existentes: Ficha[]; alvoDa: (c: CasaId) => number;
  entradas: Entrada[]; aoCriar: (f: Ficha) => Promise<string | null>; aoCancelar: () => void;
}) {
  const [casa, setCasa] = useState<CasaId>(casaInicial);
  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState('');
  const [porcoes, setPorcoes] = useState('1');
  const proxima = useRef(2);
  const [linhas, setLinhas] = useState<LinhaForm[]>([{ chave: 1, insumo: '', qtd: '' }]);
  const [erro, setErro] = useState('');
  const [confirmar, dialogo] = useConfirmar();
  const form = useRef<HTMLFormElement>(null);
  const insumos = insumosDa(casa);
  const alvo = alvoDa(casa);

  const mudar = (chave: number, campo: 'insumo' | 'qtd', valor: string) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, [campo]: valor } : l)));
  const dados = () => ({ nome, preco, porcoes, linhas: linhas.map(({ insumo, qtd }) => ({ insumo, qtd })) });

  /** Prévia enquanto digita: só as linhas completas entram. */
  const previa = (() => {
    const ficha: Record<string, number> = {};
    for (const l of linhas) {
      const i = insumos.find((x) => x.id === l.insumo);
      const q = lerNumero(l.qtd);
      if (i && q) ficha[i.id] = (ficha[i.id] ?? 0) + q / unidadeDeUso(i).fator;
    }
    if (!Object.keys(ficha).length) return null;
    return custear({ casa, codigo: '', nome, preco: lerNumero(preco) ?? 0, porcoes: lerNumero(porcoes) || 1, ficha }, alvo, entradas);
  })();

  /** Os insumos são da casa: trocar de casa limpa as linhas, então pergunta antes se já tem algo preenchido. */
  function trocarCasa(nova: CasaId) {
    const trocar = () => { setCasa(nova); setLinhas([{ chave: proxima.current++, insumo: '', qtd: '' }]); };
    if (!linhas.some((l) => l.insumo || l.qtd.trim())) return trocar();
    confirmar({ titulo: `Trocar para ${dadosCasa(nova).nome}?`, texto: `Os insumos já escolhidos são ${naCasa(casa).replace(/^n/, 'd')} e saem da ficha.`, acao: 'Trocar casa', voltar: 'Manter', aoConfirmar: trocar });
  }

  /** Erro de quantidade cita o insumo: foca a quantidade dessa linha. */
  const linhaComErro = (msg: string) => {
    const n = linhas.findIndex((l) => { const i = insumos.find((x) => x.id === l.insumo); return !!i && msg.toLowerCase().includes(i.nome.toLowerCase()); });
    return n >= 0 ? `qtd-${n}` : null;
  };

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const r = lerFicha(casa, dados(), existentes, () => `nova-${Date.now()}`);
    if (typeof r === 'string') {
      setErro(r);
      const campo = /nome|Já existe/i.test(r) ? 'nome' : /preço/.test(r) ? 'preco' : /porç/.test(r) ? 'porcoes' : null;
      const linha = r.match(/linha (\d+)/)?.[1];
      const qual = linha ? `insumo-${Number(linha) - 1}` : campo ?? linhaComErro(r);
      if (qual) (form.current?.elements.namedItem(qual) as HTMLElement | null)?.focus();
      return;
    }
    setErro('');
    const c = custear(r, alvo, entradas);
    confirmar({
      titulo: `Criar a ficha de ${r.nome} ${naCasa(casa)}?`,
      texto: `${Object.keys(r.ficha).length} insumos, custo de ${centavos(c.porPorcao)} por porção e CMV de ${porcento(c.cmv)} (alvo ${porcento(alvo)}).`,
      acao: 'Criar ficha',
      aoConfirmar: async () => { const e = await aoCriar(r); if (e) setErro(e); },
    });
  }

  return (
    <div className="estreito fichas" style={temaDa(casa)}>
      <header className="titulo">
        <h1>Criar ficha nova</h1>
        <p>Quantidade de cada insumo por receita, em gramas, ml ou unidades. O custo sai do último preço de compra.</p>
      </header>
      <form ref={form} className="entrada nova-ficha" onSubmit={salvar} noValidate>
        {!soCasa && (
          <label>Casa
            <select value={casa} onChange={(e) => trocarCasa(e.target.value as CasaId)}>
              {CASAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        )}
        <label>Nome do prato, como sai no PDV<input name="nome" value={nome} maxLength={60} autoComplete="off" placeholder="Ex.: Picanha na chapa" onChange={(e) => setNome(e.target.value)} /></label>
        <div className="dupla">
          <label>Preço de venda (R$)<input name="preco" value={preco} inputMode="decimal" autoComplete="off" placeholder="Ex.: 39,90" onChange={(e) => setPreco(e.target.value)} /></label>
          <label>Rende (porções)<input name="porcoes" value={porcoes} inputMode="numeric" autoComplete="off" onChange={(e) => setPorcoes(e.target.value)} /></label>
        </div>
        <fieldset>
          <legend>Insumos {dadosCasa(casa).artigo === 'a' ? 'da' : 'do'} {dadosCasa(casa).nome}</legend>
          {linhas.map((l, n) => {
            const i = insumos.find((x) => x.id === l.insumo);
            return (
              <div key={l.chave} className="linha-insumo">
                <label>Insumo {n + 1}
                  <select name={`insumo-${n}`} value={l.insumo} aria-describedby={erro ? 'erro-ficha' : undefined} onChange={(e) => mudar(l.chave, 'insumo', e.target.value)}>
                    <option value="">Escolha</option>
                    {insumos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </label>
                <label>Quantidade{i ? ` (${unidadeDeUso(i).nome})` : ''}
                  <input name={`qtd-${n}`} value={l.qtd} aria-describedby={erro ? 'erro-ficha' : undefined} inputMode="decimal" autoComplete="off" onChange={(e) => mudar(l.chave, 'qtd', e.target.value)} />
                </label>
                {linhas.length > 1 && (
                  <button type="button" className="link" aria-label={`Tirar insumo ${n + 1}${i ? `, ${i.nome}` : ''}`}
                    onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}>Tirar</button>
                )}
              </div>
            );
          })}
          <button type="button" className="botao claro" onClick={() => setLinhas((ls) => [...ls, { chave: proxima.current++, insumo: '', qtd: '' }])}>+ Adicionar insumo</button>
        </fieldset>
        <p className="previa" aria-live="polite">
          {previa
            ? <>Custo por porção <strong>{centavos(previa.porPorcao)}</strong>{lerNumero(preco) ? <>, CMV <strong>{porcento(previa.cmv)}</strong> (alvo {porcento(alvo)}){previa.acima ? '. Passa do alvo.' : '.'}</> : '. Informe o preço para ver o CMV.'}</>
            : 'Escolha um insumo e a quantidade para ver o custo.'}
        </p>
        {erro && <p id="erro-ficha" className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          <button type="button" className="botao claro" onClick={aoCancelar}>Cancelar</button>
          <button className="botao">Salvar ficha</button>
        </div>
      </form>
      {dialogo}
    </div>
  );
}
