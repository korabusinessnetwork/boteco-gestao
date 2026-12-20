import { NavLink } from 'react-router';

/** Abas internas de uma seção do menu, como Estoque e Equipe. */
export function Abas({ nome, abas }: { nome: string; abas: { to: string; nome: string }[] }) {
  return (
    <nav className="abas" aria-label={nome}>
      {abas.map((a) => <NavLink key={a.to} to={a.to} end>{a.nome}</NavLink>)}
    </nav>
  );
}
