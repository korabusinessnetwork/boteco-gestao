import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/app.css';
import { Compras } from './features/compras/Compras';
import { Contagem } from './features/contagem/Contagem';
import { Escalas } from './features/escalas/Escalas';
import { Financeiro } from './features/financeiro/Financeiro';
import { DetalheInsumo } from './features/painel/DetalheInsumo';
import { Painel } from './features/painel/Painel';
import { ProvedorEstado } from './lib/estado';

const MENU = [['/', 'Painel'], ['/contar', 'Contar'], ['/compras', 'Compras'], ['/contas', 'Contas'], ['/escalas', 'Escalas']];

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <div className="topo"><div>
        <Link to="/" className="marca">Boteco Gestão</Link>
        <nav aria-label="Principal">{MENU.map(([to, nome]) => <NavLink key={to} to={to} end>{nome}</NavLink>)}</nav>
      </div></div>
      <main>
        <Routes>
          <Route path="/" element={<Painel />} />
          <Route path="/insumo/:casa/:id" element={<DetalheInsumo />} />
          <Route path="/contar" element={<Contagem />} />
          <Route path="/compras" element={<Compras />} />
          <Route path="/contas" element={<Financeiro />} />
          <Route path="/escalas" element={<Escalas />} />
          <Route path="*" element={<header className="titulo"><h1>Página não encontrada</h1><p><Link to="/">Voltar ao painel</Link></p></header>} />
        </Routes>
      </main>
      <footer>Demonstração com dados fictícios. Nada é salvo: ao recarregar, tudo volta ao início.</footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><ProvedorEstado><BrowserRouter><App /></BrowserRouter></ProvedorEstado></StrictMode>,
);
