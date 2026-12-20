import { NavLink } from 'react-router';

/** Estoque é uma aba só no menu. Aqui dentro, as três coisas que se faz com ele. */
const ABAS = [
  { to: '/contar', nome: 'Contar' },
  { to: '/perdas', nome: 'Perdas' },
  { to: '/importar', nome: 'Importar vendas' },
];

export function AbasEstoque() {
  return (
    <nav className="abas" aria-label="Estoque">
      {ABAS.map((a) => <NavLink key={a.to} to={a.to} end>{a.nome}</NavLink>)}
    </nav>
  );
}
