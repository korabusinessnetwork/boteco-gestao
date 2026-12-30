import { useState, type FormEvent } from 'react';
import { CASAS, casa as dadosCasa, naCasa, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';
import { cargoDe, cargosQuePodeDar, confirmacaoDaPessoa, lerPessoa, perfilAtual, type Funcionario } from '../../lib/configuracoes';
import { COM_LOGIN, salvarPessoaNoBanco } from '../../lib/banco/pessoas';
import { useConfirmar } from '../../shared/Confirmar';
import { AbasConfig } from './AbasConfig';
import './configuracoes.css';

/** Configurações > Pessoas: cargo e login de cada pessoa das 3 casas. Dono, e quem tem a permissão Criar login. */
export function Pessoas() {
  const [estado, setEstado] = useEstado();
  const { perfil, cargos, funcionarios } = estado;
  const [confirmar, dialogo] = useConfirmar();
  const [filtro, setFiltro] = useState<CasaId | 'todas'>('todas');
  const [editando, setEditando] = useState<string | null>(null);
  const [comLogin, setComLogin] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const b = estado.banco;
  const lista = funcionarios.filter((f) => filtro === 'todas' || f.casa === filtro);
  const logins = lista.filter((f) => f.usuario).length;
  const podeDar = cargosQuePodeDar(perfil, cargos);
  /** Pessoa com cargo acima de quem edita fica só para o dono. Ninguém muda o próprio cargo. Sem cargo, quem cria login dá um. */
  const podeEditar = (f: Funcionario) => perfil.dono || (f.id !== perfil.id && (!f.cargo || podeDar.some((c) => c.id === f.cargo)));
  const nomeCargo = (id: string) => cargoDe(cargos, id)?.nome ?? 'Sem cargo';

  function abrir(f: Funcionario | null) { setEditando(f?.id ?? null); setComLogin(Boolean(f?.usuario)); setErro(''); setAviso(''); }
  const focarLinha = (id: string) => requestAnimationFrame(() => document.getElementById(`pessoa-${id}`)?.focus());
  function salvar(e: FormEvent<HTMLFormElement>, antes: Funcionario) {
    e.preventDefault();
    const form = e.currentTarget;
    const dados = Object.fromEntries(new FormData(form)) as Record<string, string>;
    // Com login no banco, o e-mail de quem já entra não muda por aqui: só cargo, ou tirar o login.
    const mantem = Boolean(b && antes.usuario && dados.login === 'sim');
    const lido = lerPessoa(antes, mantem ? { ...dados, login: 'nao' } : dados, cargos, perfil, funcionarios);
    const r = typeof lido === 'string' || !mantem ? lido : { ...lido, usuario: COM_LOGIN };
    if (typeof r === 'string') {
      const campo = /senha/i.test(r) ? 'senha' : /e-mail/i.test(r) ? 'usuario' : 'cargo';
      form.querySelector<HTMLElement>(`[name=${campo}]`)?.focus();
      return setErro(r);
    }
    const pedido = confirmacaoDaPessoa(antes, r, cargos, Boolean(dados.senha));
    if (!pedido) { abrir(null); focarLinha(antes.id); return setAviso(`Nada mudou em ${antes.nome}.`); }
    confirmar({
      ...pedido, acao: 'Salvar',
      aoConfirmar: async () => {
        let novo: Funcionario = r;
        if (b) {
          setSalvando(true);
          const g = await salvarPessoaNoBanco(b, antes, r, r.usuario ?? '', dados.senha ?? '', cargos);
          setSalvando(false);
          if (typeof g === 'string') return setErro(g);
          novo = g;
        }
        setEstado((s) => {
          const nova = s.funcionarios.map((f) => (f.id === antes.id ? novo : f));
          return {
            ...s, funcionarios: nova, perfil: s.banco ? s.perfil : perfilAtual(s.perfil, nova, s.cargos),
            /** O cargo é a função que aparece na escala. */
            escalas: r.casa ? { ...s.escalas, [r.casa]: s.escalas[r.casa].map((p) => (p.nome === r.nome ? { ...p, funcao: nomeCargo(r.cargo) } : p)) } : s.escalas,
          };
        });
        abrir(null);
        setAviso(`${r.nome}: ${nomeCargo(r.cargo)}, ${!r.usuario ? 'sem login' : b ? (antes.usuario ? 'com login' : `entra com ${r.usuario} e troca a senha no primeiro acesso`) : `entra com ${r.usuario}`}.`);
        focarLinha(novo.id);
      },
    });
  }

  return (
    <div className="estreito configuracoes">
      <AbasConfig dono={perfil.dono} />
      <header className="titulo">
        <h1>Pessoas</h1>
        <p>{lista.length} pessoas{filtro === 'todas' ? ' nas 3 casas' : ` ${naCasa(filtro)}`}, {logins} com login no app.</p>
      </header>
      <div className="seletor" role="group" aria-label="Casa">
        {[{ id: 'todas' as const, curto: 'Todas' }, ...CASAS].map((c) => (
          <button key={c.id} type="button" aria-pressed={filtro === c.id} onClick={() => { setFiltro(c.id); abrir(null); }}>{c.curto}</button>
        ))}
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <ul className="pessoas">
        {lista.map((f) => (
          <li key={f.id}>
            <div>
              <strong>{f.nome}</strong>
              <span>{nomeCargo(f.cargo)}{filtro === 'todas' ? `, ${f.casa ? dadosCasa(f.casa).curto : '3 casas'}` : ''}</span>
            </div>
            <span className={`acesso${f.usuario ? '' : ' sem'}`}>{f.usuario ? 'Com login' : 'Sem login'}</span>
            {editando !== f.id && (podeEditar(f)
              ? <button id={`pessoa-${f.id}`} type="button" className="link" aria-label={`Editar ${f.nome}`} onClick={() => abrir(f)}>Editar</button>
              : <span className="so-dono">{f.id === perfil.id ? 'Você' : 'Só o dono'}</span>)}
            {editando === f.id && (
              <form className="entrada editar-pessoa" onSubmit={(e) => salvar(e, f)} noValidate>
                <label>Cargo
                  <select name="cargo" defaultValue={f.cargo} autoFocus aria-describedby={erro ? 'erro-pessoa' : 'ajuda-cargo'}>
                    {podeDar.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </label>
                <p id="ajuda-cargo" className="ajuda">O que cada cargo pode fazer fica em Cargos e permissões{perfil.dono ? '' : ', com o dono'}.</p>
                <fieldset>
                  <legend>Login no app</legend>
                  {[{ v: 'nao', nome: 'Sem login', resumo: 'Não entra no app. Recebe escala e tarefas pelo gerente.' },
                    { v: 'sim', nome: 'Com login', resumo: 'Entra com e-mail e senha e vê o que o cargo permite.' }].map((o) => (
                    <label key={o.v} className="opcao">
                      <input type="radio" name="login" value={o.v} checked={comLogin === (o.v === 'sim')} onChange={() => setComLogin(o.v === 'sim')} />
                      <span><b>{o.nome}</b><small>{o.resumo}</small></span>
                    </label>
                  ))}
                </fieldset>
                {comLogin && b && f.usuario && <p className="ajuda">O e-mail e a senha deste login não mudam por aqui. Se a pessoa esqueceu a senha, tire o login e crie de novo com outro e-mail.</p>}
                {comLogin && !(b && f.usuario) && (
                  <>
                    <label>E-mail do login<input name="usuario" type="email" inputMode="email" defaultValue={f.usuario ?? ''} autoComplete="off" aria-describedby={erro ? 'erro-pessoa' : undefined} /></label>
                    <label>{f.usuario ? 'Nova senha provisória, ou deixe vazio para manter' : 'Senha provisória'}
                      <input name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={72} aria-describedby={erro ? 'erro-pessoa' : 'ajuda-senha'} />
                    </label>
                    <p id="ajuda-senha" className="ajuda">Pelo menos 8 caracteres. A pessoa troca no primeiro acesso. A senha não fica salva nesta tela.</p>
                  </>
                )}
                {erro && <p id="erro-pessoa" className="erro" role="alert">{erro}</p>}
                <div className="acoes duas">
                  <button type="button" className="botao claro" onClick={() => { abrir(null); focarLinha(f.id); }}>Cancelar</button>
                  <button className="botao" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      <p className="nota">O dono não aparece na lista: vê e faz tudo, e isso não muda.</p>
      {dialogo}
    </div>
  );
}
