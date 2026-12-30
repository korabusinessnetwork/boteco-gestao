import { useState, type FormEvent } from 'react';
import { useEstado } from '../../lib/estado';
import * as banco from '../../lib/banco/cargos';
import { cargoDe, lerNomeDoCargo, novoIdDeCargo, perfilAtual, resumoDoCargo } from '../../lib/configuracoes';
import { AREAS, ajustar, dependeDe, mudancas, PERMISSOES, type Cargo, type Permissao } from '../../lib/permissoes';
import { useConfirmar } from '../../shared/Confirmar';
import { AbasConfig } from './AbasConfig';
import './configuracoes.css';

const juntar = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n.at(-1)}`);
const nomeDa = (p: Permissao) => PERMISSOES.find((x) => x.id === p)!.nome;

/** Configurações > Cargos e permissões: o dono abre um cargo e liga ou desliga cada permissão. Só o dono. */
export function Cargos() {
  const [estado, setEstado] = useEstado();
  const { cargos, funcionarios } = estado;
  const [confirmar, dialogo] = useConfirmar();
  const [id, setId] = useState(cargos[0].id);
  const cargo = cargoDe(cargos, id) ?? cargos[0];
  const [rascunho, setRascunho] = useState<Permissao[]>(ajustar(cargo.permissoes, cargo.nunca));
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [falha, setFalha] = useState('');
  const b = estado.banco;
  /** Com login, grava no banco antes; se o banco recusar, nada muda na tela e o erro aparece. */
  async function noBanco(f: () => Promise<string | null>, depois: () => void) {
    setFalha('');
    if (b) { const e = await f(); if (e) { setFalha(e); return; } }
    depois();
  }
  const salvo = ajustar(cargo.permissoes, cargo.nunca);
  const lista = mudancas(salvo, rascunho);
  const pessoas = funcionarios.filter((f) => f.cargo === cargo.id);

  function abrirCargo(novo: string, cargosAgora = cargos) {
    const c = cargoDe(cargosAgora, novo)!;
    setId(novo); setRascunho(ajustar(c.permissoes, c.nunca)); setErro(''); setAviso('');
  }
  /** Trocar de cargo com mudança não salva pergunta antes, para não perder o que foi marcado. */
  function trocar(novo: string) {
    if (!lista.length) return abrirCargo(novo);
    confirmar({ titulo: `Descartar as mudanças em ${cargo.nome}?`, texto: lista.join(' '), acao: 'Descartar', voltar: 'Continuar editando', aoConfirmar: () => abrirCargo(novo) });
  }
  const alternar = (p: Permissao) => { setRascunho((r) => ajustar(r.includes(p) ? r.filter((x) => x !== p) : [...r, p], cargo.nunca)); setAviso(''); };

  function salvar() {
    confirmar({
      titulo: `Salvar as permissões de ${cargo.nome}?`,
      texto: `${lista.join(' ')} ${pessoas.length ? `Vale na hora para ${juntar(pessoas.map((p) => p.nome))}.` : 'Ninguém tem esse cargo agora.'}`,
      acao: 'Salvar permissões',
      aoConfirmar: () => noBanco(() => banco.salvarPermissoes(cargo.id, rascunho), () => {
        setEstado((s) => {
          const novos = s.cargos.map((c) => (c.id === cargo.id ? { ...c, permissoes: rascunho } : c));
          // Com login, o perfil vem do banco e não do "Ver como".
          return { ...s, cargos: novos, perfil: s.banco ? s.perfil : perfilAtual(s.perfil, s.funcionarios, novos) };
        });
        setAviso(`Permissões de ${cargo.nome} salvas.`);
      }),
    });
  }
  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const r = lerNomeDoCargo(String(new FormData(e.currentTarget).get('nome') ?? ''), cargos);
    if (typeof r === 'string') { e.currentTarget.querySelector<HTMLInputElement>('input')?.focus(); return setErro(r); }
    confirmar({
      titulo: `Criar o cargo ${r.nome}?`, texto: 'Começa só com a tela Hoje. Depois você liga as permissões.', acao: 'Criar cargo',
      aoConfirmar: () => {
        const novo: Cargo = { id: b ? crypto.randomUUID() : novoIdDeCargo(r.nome, cargos), nome: r.nome, permissoes: [] };
        const todos = [...cargos, novo];
        return noBanco(() => banco.inserirCargo(b!, novo), () => {
          setEstado((s) => ({ ...s, cargos: [...s.cargos, novo] }));
          setCriando(false); abrirCargo(novo.id, todos); setAviso(`Cargo ${r.nome} criado. Ligue as permissões dele.`);
        });
      },
    });
  }
  function apagar() {
    confirmar({
      titulo: `Apagar o cargo ${cargo.nome}?`, texto: 'Ninguém tem esse cargo. Não dá para recuperar.', acao: 'Apagar cargo',
      aoConfirmar: () => noBanco(() => banco.apagarCargo(cargo.id), () => {
        const resto = cargos.filter((c) => c.id !== cargo.id);
        setEstado((s) => ({ ...s, cargos: s.cargos.filter((c) => c.id !== cargo.id) }));
        abrirCargo(resto[0].id, resto); setAviso(`Cargo ${cargo.nome} apagado.`);
      }),
    });
  }

  return (
    <div className="estreito configuracoes">
      <AbasConfig dono />
      <header className="titulo">
        <h1>Cargos e permissões</h1>
        <p>Abra um cargo e ligue o que ele pode fazer. O dono pode tudo, e isso não muda.</p>
      </header>
      <div className="escolher-cargo">
        <label>Cargo
          <select value={cargo.id} onChange={(e) => trocar(e.target.value)}>
            {cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}, {resumoDoCargo(c).toLowerCase()}</option>)}
          </select>
        </label>
        <button type="button" className="botao claro" aria-expanded={criando} onClick={() => { setCriando(!criando); setErro(''); }}>{criando ? 'Cancelar' : '+ Novo cargo'}</button>
      </div>
      {criando && (
        <form className="entrada" onSubmit={criar} noValidate>
          <label>Nome do cargo<input name="nome" maxLength={30} autoFocus autoComplete="off" placeholder="Ex.: Chefe de cozinha" aria-describedby={erro ? 'erro-cargo' : undefined} /></label>
          {erro && <p id="erro-cargo" className="erro" role="alert">{erro}</p>}
          <button className="botao">Criar cargo</button>
        </form>
      )}
      <p className="quem">
        {pessoas.length ? `${juntar(pessoas.map((p) => p.nome))} ${pessoas.length === 1 ? 'tem' : 'têm'} esse cargo.` : 'Ninguém tem esse cargo agora.'}
        {!pessoas.length && <button type="button" className="link" onClick={apagar}>Apagar cargo</button>}
      </p>
      {falha && <p className="erro" role="alert">{falha}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="areas">
        {AREAS.map((a) => {
          const [principal, ...acoes] = a.permissoes;
          return (
            <section key={a.nome} aria-label={a.nome}>
              <h2>{a.nome}</h2>
              {[principal, ...(a.tela && rascunho.includes(principal.id) ? acoes : a.tela ? [] : acoes)].map((p) => {
                const travada = cargo.nunca?.includes(p.id);
                const falta = dependeDe(p.id);
                const semBase = falta && !rascunho.includes(falta);
                const ligado = rascunho.includes(p.id);
                return (
                  <div key={p.id} className={`permissao${p === principal ? '' : ' acao'}`}>
                    <button type="button" role="switch" aria-checked={ligado} disabled={travada || semBase} id={`perm-${p.id}`}
                      aria-describedby={`desc-${p.id}`} onClick={() => alternar(p.id)}>
                      <span className="chave" aria-hidden="true" /><span className="nome">{p.nome}</span>
                    </button>
                    <p id={`desc-${p.id}`}>
                      {p.descricao}
                      {travada && <strong> Travado: o financeiro não vê dados da equipe.</strong>}
                      {!travada && semBase && <strong> Ligue {nomeDa(falta!)} antes.</strong>}
                    </p>
                  </div>
                );
              })}
              {a.tela && !rascunho.includes(principal.id) && acoes.length > 0 && <p className="fechada">Ligue {principal.nome} para ver {acoes.length === 1 ? 'a outra permissão' : `as outras ${acoes.length}`}.</p>}
            </section>
          );
        })}
      </div>
      {lista.length > 0 && (
        <div className="rodape fixo">
          <p className="mudancas">{lista.join(' ')}</p>
          <div className="acoes duas">
            <button type="button" className="botao claro" onClick={() => setRascunho(salvo)}>Desfazer</button>
            <button type="button" className="botao" onClick={salvar}>Salvar permissões</button>
          </div>
        </div>
      )}
      {dialogo}
    </div>
  );
}
