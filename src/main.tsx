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
import { Contagem } from './features/contagem/Contagem';
import { Escalas } from './features/escalas/Escalas';
import { Financeiro } from './features/financeiro/Financeiro';
import { Importar } from './features/importar/Importar';
import { DetalheInsumo } from './features/painel/DetalheInsumo';
import { Painel } from './features/painel/Painel';
import { Perdas } from './features/perdas/Perdas';
import { ProvedorEstado, useEstado } from './lib/estado';
import { casaFixa, PERFIS, pode, telasDo, type Tela } from './lib/permissoes';

const MENU: { tela: Tela; to: string; nome: string }[] = [
  { tela: 'painel', to: '/', nome: 'Painel' }, { tela: 'contar', to: '/contar', nome: 'Contar' },
  { tela: 'compras', to: '/compras', nome: 'Compras' }, { tela: 'contas', to: '/contas', nome: 'Contas' },
  { tela: 'escalas', to: '/escalas', nome: 'Escalas' },
];

function App() {
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [{ perfil }, setEstado] = useEstado();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  /** Título da aba acompanha a tela, para achar a aba certa e para o leitor de tela. */
  useEffect(() => {
    const extras: Record<string, string> = { '/casas': 'Comparar casas', '/perdas': 'Lançar perda', '/importar': 'Importar vendas' };
    const nome = pathname.startsWith('/insumo') ? 'Detalhe do insumo' : extras[pathname] ?? MENU.find((m) => m.to === pathname)?.nome;
    document.title = nome ? `${nome} · Boteco Gestão` : 'Boteco Gestão';
  }, [pathname]);
  const telas = telasDo(perfil);
  const menu = MENU.filter((m) => telas.includes(m.tela));
  const inicio = menu[0].to;
  /** Tela que o perfil não pode ver volta para a primeira que ele pode. */
  const so = (tela: Tela, el: React.ReactNode) => (telas.includes(tela) ? el : <Navigate to={inicio} replace />);

  function trocarPerfil(id: string) {
    const novo = PERFIS.find((p) => p.id === id)!;
    setEstado((s) => ({ ...s, perfil: novo }));
    navegar(MENU.find((m) => telasDo(novo).includes(m.tela))!.to);
  }
  return (
    <>
      <header className="topo"><div>
        <Link to={inicio} className="marca">Boteco Gestão</Link>
        <label className="ver-como">Ver como
          <select value={perfil.id} onChange={(e) => trocarPerfil(e.target.value)}>
            {PERFIS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <nav aria-label="Principal">{menu.map((m) => <NavLink key={m.to} to={m.to} end>{m.nome}</NavLink>)}</nav>
      </div></header>
      <main>
        {perfil.papel !== 'dono' && (
          <p className="aviso faixa">Vendo como <strong>{perfil.nome.charAt(0).toLowerCase() + perfil.nome.slice(1)}</strong>. Na versão real, cada pessoa entra com o próprio login e vê só isto.</p>
        )}
        <Routes>
          <Route path="/" element={so('painel', <Painel />)} />
          <Route path="/casas" element={so('painel', <Casas />)} />
          <Route path="/insumo/:casa/:id" element={so('painel', <DetalheInsumo podePedir={pode(perfil, 'pedirRecontagem')} podeLancarPerda={pode(perfil, 'lancarPerda')} />)} />
          <Route path="/contar" element={so('contar', <Contagem verPainel={telas.includes('painel')} atalhos />)} />
          <Route path="/perdas" element={so('contar', <Perdas podeLancar={pode(perfil, 'lancarPerda')} />)} />
          <Route path="/importar" element={so('contar', <Importar podeImportar={pode(perfil, 'importarVendas')} verPainel={telas.includes('painel')} />)} />
          <Route path="/compras" element={so('compras', <Compras podeEditar={pode(perfil, 'lancarCompra')} />)} />
          <Route path="/contas" element={so('contas', <Financeiro soCasa={casaFixa(perfil) ?? undefined} />)} />
          <Route path="/escalas" element={so('escalas', <Escalas />)} />
          <Route path="*" element={<header className="titulo"><h1>Página não encontrada</h1><p><Link to={inicio}>Voltar ao início</Link></p></header>} />
        </Routes>
      </main>
      <footer>Demonstração com dados fictícios. Nada fica salvo, ao recarregar a página tudo volta ao início.</footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><ProvedorEstado><BrowserRouter><App /></BrowserRouter></ProvedorEstado></StrictMode>,
);
