import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/app.css';
import { Casas } from './features/casas/Casas';
import { Compras } from './features/compras/Compras';
import { Cargos } from './features/configuracoes/Cargos';
import { Pessoas } from './features/configuracoes/Pessoas';
import { Contagem } from './features/contagem/Contagem';
import { Escalas } from './features/escalas/Escalas';
import { Fichas } from './features/fichas/Fichas';
import { Financeiro } from './features/financeiro/Financeiro';
import { Hoje } from './features/hoje/Hoje';
import { Importar } from './features/importar/Importar';
import { DetalheInsumo } from './features/painel/DetalheInsumo';
import { Painel } from './features/painel/Painel';
import { Perdas } from './features/perdas/Perdas';
import { Tarefas } from './features/tarefas/Tarefas';
import { Transferir } from './features/transferencias/Transferir';
import { ProvedorEstado, useEstado } from './lib/estado';
import { comBanco } from './lib/supabase';
import { Portao, Sair } from './features/login/Portao';
import { casa as dadosCasa, type CasaId } from './lib/dados';
import { perfisDe } from './lib/configuracoes';
import { casaFixa, pode as podeNo, rotuloDoPerfil, telasDo, type Acao, type Tela } from './lib/permissoes';

/** Ícones do menu: traço simples, no tamanho do texto. */
const ICONE: Record<Tela, React.ReactNode> = {
  hoje: <><circle cx="10" cy="10" r="7.5" /><path d="M7 10.2l2 2 4-4.2" /></>,
  painel: <path d="M4 16.5V9M10 16.5V3.5M16 16.5v-5" />,
  fichas: <><path d="M5.5 2.5h9v15h-9z" /><path d="M8 6.5h4M8 10h4M8 13.5h2.5" /></>,
  contar: <path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5zM3 6.5 10 10l7-3.5M10 10v7" />,
  compras: <><path d="M2.5 3.5h2.2l1.8 9h9l1.5-6.5H5.4" /><circle cx="8" cy="16.2" r="1" /><circle cx="14.5" cy="16.2" r="1" /></>,
  contas: <path d="M5 2.5h10v15l-2.5-1.5-2.5 1.5-2.5-1.5L5 17.5zM8 7h4M8 10.5h4" />,
  escalas: <><circle cx="7.5" cy="7" r="2.8" /><path d="M2.5 16.5c.4-3 2.4-4.7 5-4.7s4.6 1.7 5 4.7M13 4.5a2.6 2.6 0 0 1 0 5M14.8 12.2c1.6.5 2.6 2 2.8 4.3" /></>,
};
const MENU: { tela: Tela; to: string; nome: string }[] = [
  { tela: 'hoje', to: '/hoje', nome: 'Hoje' }, { tela: 'painel', to: '/painel', nome: 'Painel' },
  { tela: 'fichas', to: '/fichas', nome: 'Fichas' },
  { tela: 'contar', to: '/contar', nome: 'Estoque' }, { tela: 'compras', to: '/compras', nome: 'Compras' },
  { tela: 'contas', to: '/contas', nome: 'Contas' }, { tela: 'escalas', to: '/escalas', nome: 'Equipe' },
];
/** Contar, Perdas, Transferir e Importar ficam dentro de Estoque. */
const DO_ESTOQUE = ['/contar', '/perdas', '/transferir', '/importar'];
/** Escala e Tarefas ficam dentro de Equipe. */
const DA_EQUIPE = ['/escalas', '/tarefas'];

function App() {
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [{ perfil, cargos, funcionarios }, setEstado] = useEstado();
  const perfis = perfisDe(funcionarios, cargos);
  const pode = (a: Acao) => podeNo(perfil, a);
  /** Configurações: o dono vê tudo, quem cria login vê só Pessoas. */
  const verConfig = perfil.dono || pode('criarLogin');
  /** Gerente vê o app inteiro, menu incluído, na cor da casa dele. */
  const [{ casa: casaEscolhida }] = useEstado();
  /** Tela de uma casa só (Estoque, Compras, Equipe, detalhe do insumo): o menu também fica na cor da casa. */
  const deUmaCasa = [...DO_ESTOQUE, ...DA_EQUIPE, '/compras'].includes(pathname);
  const doInsumo = pathname.match(/^\/insumo\/(\w+)\//)?.[1] as CasaId | undefined;
  const daCasa = casaFixa(perfil) ?? doInsumo ?? (deUmaCasa ? casaEscolhida : perfil.casa);
  useEffect(() => {
    const b = document.body.style;
    if (daCasa) { b.setProperty('--cor-marca', dadosCasa(daCasa).cor); b.setProperty('--cor-marca-escura', dadosCasa(daCasa).corHover); }
    else { b.removeProperty('--cor-marca'); b.removeProperty('--cor-marca-escura'); }
  }, [daCasa]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  /** Título da aba acompanha a tela, para achar a aba certa e para o leitor de tela. */
  useEffect(() => {
    const extras: Record<string, string> = { '/casas': 'Comparar casas', '/perdas': 'Perdas', '/transferir': 'Transferir entre casas', '/importar': 'Importar vendas', '/escalas': 'Escala', '/tarefas': 'Tarefas', '/fichas': 'Ficha técnica', '/config': 'Pessoas', '/config/cargos': 'Cargos e permissões' };
    const nome = pathname.startsWith('/insumo') ? 'Detalhe do insumo' : extras[pathname] ?? (pathname === '/contar' ? 'Contar estoque' : MENU.find((m) => m.to === pathname)?.nome);
    document.title = nome ? `${nome} · Boteco Gestão` : 'Boteco Gestão';
  }, [pathname]);
  const telas = telasDo(perfil);
  const menu = MENU.filter((m) => telas.includes(m.tela));
  const inicio = menu[0].to;
  /** Tela que o perfil não pode ver volta para a primeira que ele pode. */
  const so = (tela: Tela, el: React.ReactNode) => (telas.includes(tela) ? el : <Navigate to={inicio} replace />);

  function trocarPerfil(id: string) {
    const novo = perfis.find((p) => p.id === id)!;
    // Quem tem casa começa na dele, mesmo vendo as 3.
    setEstado((s) => ({ ...s, perfil: novo, casa: novo.casa ?? s.casa }));
    navegar(MENU.find((m) => telasDo(novo).includes(m.tela))!.to);
  }
  return (
    <>
      <header className="topo"><div>
        <Link to={inicio} className="marca">Boteco Gestão</Link>
        {comBanco ? <span className="ver-como">{rotuloDoPerfil(perfil)}<Sair className="link" /></span> : <label className="ver-como">Ver como
          <select value={perfil.id} onChange={(e) => trocarPerfil(e.target.value)}>
            {perfis.map((p) => <option key={p.id} value={p.id}>{rotuloDoPerfil(p)}</option>)}
          </select>
        </label>}
        {verConfig && (
          <Link to="/config" title="Configurações" className={`config${pathname.startsWith('/config') ? ' ativo' : ''}`} aria-current={pathname.startsWith('/config') ? 'page' : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
            <span>Configurações</span>
          </Link>
        )}
        <nav className="menu" aria-label="Principal">{menu.map((m) => {
          const ativo = m.tela === 'contar' ? DO_ESTOQUE.includes(pathname) : m.tela === 'escalas' ? DA_EQUIPE.includes(pathname) : pathname === m.to || (m.tela === 'painel' && (pathname === '/casas' || pathname.startsWith('/insumo')));
          return <NavLink key={m.to} to={m.to} end className={ativo ? 'active' : ''} aria-current={ativo ? 'page' : undefined}><svg aria-hidden="true" viewBox="0 0 20 20">{ICONE[m.tela]}</svg>{m.nome}</NavLink>;
        })}</nav>
      </div></header>
      <main>
        {!comBanco && !perfil.dono && (
          <p className="aviso faixa">Vendo como <strong>{rotuloDoPerfil(perfil)}</strong>. Na versão real, cada pessoa entra com o próprio login e vê só isto.</p>
        )}
        <Routes>
          <Route path="/" element={<Navigate to={inicio} replace />} />
          <Route path="/hoje" element={<Hoje />} />
          <Route path="/painel" element={so('painel', <Painel />)} />
          <Route path="/casas" element={so('painel', <Casas />)} />
          <Route path="/insumo/:casa/:id" element={so('painel', <DetalheInsumo podePedir={pode('pedirRecontagem')} podeLancarPerda={pode('lancarPerda')} />)} />
          <Route path="/fichas" element={so('fichas', <Fichas />)} />
          <Route path="/contar" element={so('contar', <Contagem verPainel={telas.includes('painel')} podeTrancar={pode('destrancarItem')} />)} />
          <Route path="/perdas" element={so('contar', <Perdas podeLancar={pode('lancarPerda')} />)} />
          <Route path="/transferir" element={so('contar', <Transferir />)} />
          <Route path="/importar" element={so('contar', <Importar podeImportar={pode('importarVendas')} verPainel={telas.includes('painel')} />)} />
          <Route path="/compras" element={so('compras', <Compras podeEditar={pode('lancarCompra')} />)} />
          <Route path="/contas" element={so('contas', <Financeiro soCasa={casaFixa(perfil) ?? undefined} />)} />
          <Route path="/escalas" element={so('escalas', <Escalas podeEditar={pode('editarEscala')} />)} />
          <Route path="/tarefas" element={so('escalas', <Tarefas podeCriar={pode('criarTarefa')} />)} />
          <Route path="/config" element={verConfig ? <Pessoas /> : <Navigate to={inicio} replace />} />
          <Route path="/config/cargos" element={perfil.dono ? <Cargos /> : <Navigate to={inicio} replace />} />
          <Route path="*" element={<header className="titulo"><h1>Página não encontrada</h1><p><Link to={inicio}>Voltar ao início</Link></p></header>} />
        </Routes>
      </main>
      <footer>{comBanco ? 'Contagem, cadeado, perdas, transferências, compras, escala, tarefas, contas, cargos e pessoas leem e gravam no banco. Ficha técnica, importar vendas e o histórico de vendas do painel ainda não.' : 'Demonstração com dados fictícios. Nada fica salvo. Ao recarregar a página, tudo volta ao início.'}</footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><ProvedorEstado><BrowserRouter>{comBanco ? <Portao><App /></Portao> : <App />}</BrowserRouter></ProvedorEstado></StrictMode>,
);
