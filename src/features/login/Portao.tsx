// Portão do app com banco: sem login, pede login; com senha provisória, pede a troca; sem cargo, explica.
// Sem banco configurado (demonstração), não aparece.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { lerAcesso, perfilDoAcesso, precisaTrocarSenha, entrar, sair, semCasa, trocarSenha } from '../../lib/sessao';
import { supabase } from '../../lib/supabase';
import { estadoInicial, useEstado } from '../../lib/estado';
import { carregarDoBanco } from '../../lib/banco/carregar';
import { definirHoje } from '../../lib/dados';
import type { Session } from '@supabase/supabase-js';
import './login.css';

type Etapa = 'carregando' | 'entrar' | 'trocar' | 'sem-acesso' | 'erro' | 'pronto';

export function Portao({ children }: { children: ReactNode }) {
  const [, setEstado] = useEstado();
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [etapa, setEtapa] = useState<Etapa>('carregando');
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    supabase!.auth.getSession().then(({ data, error }) => setSessao(error ? null : data.session));
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Depende só de quem entrou e da marca de senha provisória: a renovação do token (a cada hora) não recarrega o app.
  const usuario = sessao === undefined ? undefined : sessao?.user.id ?? null;
  const trocar = precisaTrocarSenha(sessao?.user.user_metadata);
  useEffect(() => {
    if (usuario === undefined) return;
    // Saiu: nada do que a pessoa anterior viu ou mudou fica na memória.
    if (!usuario) { setEstado(estadoInicial()); setEtapa('entrar'); return; }
    if (trocar) { setEtapa('trocar'); return; }
    let vivo = true;
    setEtapa('carregando');
    (async () => {
      const r = await lerAcesso();
      if (!vivo) return;
      if (!r.ok) { setErro(r.erro); setEtapa('erro'); return; }
      const perfil = r.acesso && perfilDoAcesso(r.acesso);
      if (!r.acesso || !perfil || semCasa(perfil)) { setEtapa('sem-acesso'); return; }
      definirHoje();
      const dados = await carregarDoBanco(r.acesso.tenant_id, perfil);
      if (!vivo) return;
      if (typeof dados === 'string') { setErro(dados); setEtapa('erro'); return; }
      setEstado((s) => ({ ...s, ...dados, perfil, casa: perfil.casa ?? s.casa }));
      setEtapa('pronto');
    })();
    return () => { vivo = false; };
  }, [usuario, trocar, tentativa, setEstado]);

  if (etapa === 'pronto') return <>{children}</>;
  return (
    <main className="portao">
      <div className="estreito">
        <p className="marca">Boteco Gestão</p>
        {etapa === 'carregando' && <header className="titulo"><h1 role="status">Abrindo o app...</h1></header>}
        {etapa === 'entrar' && <Entrar />}
        {etapa === 'trocar' && <TrocarSenha />}
        {etapa === 'sem-acesso' && (
          <>
            <header className="titulo"><h1>Seu login ainda não tem acesso</h1>
              <p>Ele não está ligado a nenhum grupo ou casa, ou foi desativado. Peça ao dono para conferir em Configurações, Pessoas.</p></header>
            <Sair />
          </>
        )}
        {etapa === 'erro' && (
          <>
            <header className="titulo"><h1>Não deu para abrir o app</h1><p role="alert">{erro}</p></header>
            <button type="button" className="botao" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>
            <Sair />
          </>
        )}
      </div>
    </main>
  );
}

function Entrar() {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true); setErro('');
    const r = await entrar({ email: f.get('email'), senha: f.get('senha') });
    setEnviando(false);
    if (!r.ok) setErro(r.erro);
  }
  return (
    <>
      <header className="titulo"><h1>Entrar</h1><p>Use o e-mail e a senha que o dono ou o gerente criou para você.</p></header>
      <form className="entrada login" onSubmit={enviar} noValidate>
        <label>E-mail<input name="email" type="email" autoComplete="username" inputMode="email" autoFocus
          aria-invalid={Boolean(erro)} aria-describedby={erro ? 'erro-login' : undefined} /></label>
        <label>Senha<input name="senha" type="password" autoComplete="current-password" maxLength={72}
          aria-invalid={Boolean(erro)} aria-describedby={erro ? 'erro-login' : undefined} /></label>
        {erro && <p id="erro-login" className="erro" role="alert">{erro}</p>}
        <button className="botao" disabled={enviando}>{enviando ? 'Entrando...' : 'Entrar'}</button>
      </form>
      <p className="nota">Esqueceu a senha? Fale com o dono.</p>
    </>
  );
}

function TrocarSenha() {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true); setErro('');
    const r = await trocarSenha({ senha: f.get('senha'), repetir: f.get('repetir') });
    setEnviando(false);
    if (!r.ok) setErro(r.erro);
  }
  return (
    <>
      <header className="titulo"><h1>Crie sua senha</h1><p>Você entrou com a senha provisória. Escolha uma senha só sua para continuar.</p></header>
      <form className="entrada login" onSubmit={enviar} noValidate>
        <label>Senha nova<input name="senha" type="password" autoComplete="new-password" maxLength={72} autoFocus
          aria-invalid={Boolean(erro)} aria-describedby={erro ? 'dica-senha erro-senha' : 'dica-senha'} />
          <span id="dica-senha" className="dica-campo">Pelo menos 8 caracteres.</span></label>
        <label>Repita a senha nova<input name="repetir" type="password" autoComplete="new-password" maxLength={72}
          aria-invalid={Boolean(erro)} aria-describedby={erro ? 'erro-senha' : undefined} /></label>
        {erro && <p id="erro-senha" className="erro" role="alert">{erro}</p>}
        <button className="botao" disabled={enviando}>{enviando ? 'Salvando...' : 'Salvar senha e entrar'}</button>
      </form>
      <Sair />
    </>
  );
}

/** Sair da conta. Só desconecta este aparelho e não apaga nada salvo, então não pede confirmação. */
export function Sair({ className = 'botao claro' }: { className?: string }) {
  const [erro, setErro] = useState('');
  return (
    <>
      <button type="button" className={className} onClick={async () => { const r = await sair(); if (!r.ok) setErro(r.erro); }}>Sair</button>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </>
  );
}
