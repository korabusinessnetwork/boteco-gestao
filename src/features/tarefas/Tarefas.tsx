import { useState, type FormEvent } from 'react';
import { diaMes } from '../../lib/calculos';
import { somarDias } from '../../lib/compras';
import { casa as dadosCasa, daCasa, HOJE } from '../../lib/dados';
import { useCasa, useEstado } from '../../lib/estado';
import { atrasada, lerTarefa, pedidaPor, nomeDoResponsavel, ordenar, podeApagar, responsaveis, type Tarefa } from '../../lib/tarefas';
import { apagarTarefaNoBanco, criarTarefaNoBanco, marcarTarefaNoBanco } from '../../lib/banco/equipe';
import { useConfirmar } from '../../shared/Confirmar';
import { focarTitulo } from '../../shared/foco';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEquipe } from './AbasEquipe';

const quando = (t: Tarefa) =>
  t.feita ? 'Feita' : t.prazo < HOJE ? `Atrasada, era para ${diaMes(t.prazo)}` : t.prazo === HOJE ? 'Para hoje' : `Até ${diaMes(t.prazo)}`;

/** Sem a ação Criar tarefa, a pessoa vê e marca as tarefas, mas não cria. */
export function Tarefas({ podeCriar = true }: { podeCriar?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState<{ texto: string; desfazer?: string } | null>(null);
  const lista = ordenar(estado.tarefas.filter((t) => t.casa === casa));
  const abertas = lista.filter((t) => !t.feita);
  const feitas = lista.filter((t) => t.feita);
  const atrasadas = abertas.filter((t) => atrasada(t, HOJE)).length;
  const deHoje = abertas.filter((t) => t.prazo === HOJE).length;
  // Com login, o dono tem o id do banco: aqui ele continua sendo "dono", que apaga qualquer tarefa.
  const perfil = estado.banco && estado.perfil.dono ? 'dono' : estado.perfil.id;
  const b = estado.banco;
  const [falha, setFalha] = useState('');
  /** Com login, grava antes; se o banco recusar, nada muda e o erro aparece. */
  async function noBanco(f: () => Promise<string | null>): Promise<boolean> {
    setFalha('');
    if (!b) return true;
    const e = await f(); if (e) { setFalha(e); setAviso(null); return false; }
    return true;
  }

  async function marcar(id: string, feita: boolean) {
    if (!await noBanco(() => marcarTarefaNoBanco(id, feita))) return false;
    setEstado((s) => ({ ...s, tarefas: s.tarefas.map((t) => (t.id === id ? { ...t, feita } : t)) }));
    return true;
  }
  function concluir(t: Tarefa) {
    confirmar({
      titulo: 'Marcar a tarefa como feita?',
      texto: `${t.titulo}, de ${nomeDoResponsavel(t, estado.escalas)}, prazo ${diaMes(t.prazo)}.`,
      acao: 'Marcar feita',
      aoConfirmar: async () => { if (await marcar(t.id, true)) { setAviso({ texto: `Feita: ${t.titulo}.`, desfazer: t.id }); focarTitulo(); } },
    });
  }
  function apagar(t: Tarefa) {
    confirmar({
      titulo: 'Apagar a tarefa?',
      texto: `${t.titulo}, de ${nomeDoResponsavel(t, estado.escalas)}, prazo ${diaMes(t.prazo)}. Não dá para recuperar.`,
      acao: 'Apagar tarefa',
      aoConfirmar: async () => {
        if (!await noBanco(() => apagarTarefaNoBanco(t.id))) return;
        setEstado((s) => ({ ...s, tarefas: s.tarefas.filter((x) => x.id !== t.id) }));
        setAviso({ texto: `Tarefa apagada: ${t.titulo}.` }); focarTitulo();
      },
    });
  }
  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = lerTarefa(casa, f, perfil, HOJE, () => crypto.randomUUID(), estado.escalas);
    if (typeof r === 'string') {
      const campo = r.startsWith('Escolha quem') ? 'responsavel' : r.includes('prazo') ? 'prazo' : 'titulo';
      (e.currentTarget.elements.namedItem(campo) as HTMLElement).focus();
      return setErro(r);
    }
    setErro('');
    confirmar({
      titulo: `Criar tarefa para ${nomeDoResponsavel(r, estado.escalas)}?`,
      texto: `${r.titulo}, até ${diaMes(r.prazo)}.`,
      acao: 'Criar tarefa',
      aoConfirmar: async () => {
        if (!await noBanco(() => criarTarefaNoBanco(b!, r, estado.escalas[casa]))) return;
        setEstado((s) => ({ ...s, tarefas: [...s.tarefas, r] }));
        setAberto(false);
        setAviso({ texto: `Tarefa criada para ${nomeDoResponsavel(r, estado.escalas)}, até ${diaMes(r.prazo)}.` });
        focarTitulo();
      },
    });
  }

  const resumo = [atrasadas && `${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`, deHoje && `${deHoje} para hoje`].filter(Boolean).join(' e ');
  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEquipe />
      <SeletorCasa aoMudar={() => { setAberto(false); setErro(''); setAviso(null); }} />
      <div className="cabeca">
        <header className="titulo">
          <h1>{abertas.length ? `${abertas.length} ${abertas.length === 1 ? 'tarefa aberta' : 'tarefas abertas'}` : 'Nenhuma tarefa aberta'}</h1>
          <p>{dadosCasa(casa).nome}. {resumo ? `${resumo.charAt(0).toUpperCase()}${resumo.slice(1)}.` : 'Nada atrasado.'}</p>
        </header>
        {podeCriar && <button type="button" className={aberto ? 'botao claro' : 'botao'} aria-expanded={aberto} onClick={() => { setAberto(!aberto); setErro(''); }}>{aberto ? 'Cancelar' : 'Nova tarefa'}</button>}
      </div>
      {aberto && podeCriar && (
        <form className="entrada" onSubmit={criar} noValidate>
          <label>O que precisa ser feito<input name="titulo" autoFocus maxLength={120} autoComplete="off" placeholder="Ex.: Limpar a chopeira" aria-describedby={erro ? 'erro-tarefa' : undefined} /></label>
          <label>Quem faz
            <select name="responsavel" defaultValue="" aria-describedby={erro ? 'erro-tarefa' : undefined}>
              <option value="" disabled>Escolha</option>
              {responsaveis(casa, estado.escalas).map((r) => <option key={r.valor} value={r.valor}>{r.nome}</option>)}
            </select>
          </label>
          <label>Prazo<input name="prazo" type="date" min={HOJE} defaultValue={somarDias(HOJE, 1)} aria-describedby={erro ? 'erro-tarefa' : undefined} /></label>
          {erro && <p id="erro-tarefa" className="erro" role="alert">{erro}</p>}
          <button className="botao">Salvar tarefa</button>
        </form>
      )}
      {falha && <p className="erro" role="alert">{falha}</p>}
      {aviso && (
        <p className="aviso com-acao" role="status">{aviso.texto}
          {aviso.desfazer && <button type="button" className="botao claro" onClick={() => { marcar(aviso.desfazer!, false); setAviso(null); }}>Desfazer</button>}
        </p>
      )}
      {abertas.length === 0 && !aberto && podeCriar && <p className="nota">Toque em Nova tarefa para pedir algo a alguém {daCasa(casa)}.</p>}
      {abertas.length > 0 && (
        <ul className="tarefas">
          {abertas.map((t) => (
            <li key={t.id}>
              <div>
                <strong>{t.titulo}</strong>
                <span>{nomeDoResponsavel(t, estado.escalas)}. Pedida {pedidaPor(t.pediu, estado.funcionarios)}.</span>
                <span className={atrasada(t, HOJE) ? 'urgente' : t.prazo === HOJE ? 'hoje' : ''}>{quando(t)}</span>
              </div>
              <div className="tarefa-acoes">
                <button type="button" className="botao claro" aria-label={`Marcar como feita: ${t.titulo}`} onClick={() => concluir(t)}>Feita</button>
                {podeApagar(t, perfil) && <button type="button" className="link" aria-label={`Apagar: ${t.titulo}`} onClick={() => apagar(t)}>Apagar</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {feitas.length > 0 && (
        <section>
          <h2>Feitas</h2>
          <ul className="tarefas feitas">
            {feitas.map((t) => (
              <li key={t.id}>
                <div><strong>{t.titulo}</strong><span>{nomeDoResponsavel(t, estado.escalas)}. Prazo era {diaMes(t.prazo)}.</span></div>
                <div className="tarefa-acoes"><button type="button" className="botao claro" aria-label={`Desfazer: ${t.titulo}`} onClick={() => marcar(t.id, false)}>Desfazer</button></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dialogo}
    </div>
  );
}
