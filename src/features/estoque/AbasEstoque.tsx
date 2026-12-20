import { Abas } from '../../shared/Abas';

/** Estoque é uma aba só no menu. Aqui dentro, as coisas que se faz com ele. */
export const AbasEstoque = () => (
  <Abas nome="Estoque" abas={[{ to: '/contar', nome: 'Contar' }, { to: '/perdas', nome: 'Perdas' }, { to: '/transferir', nome: 'Transferir' }, { to: '/importar', nome: 'Importar vendas' }]} />
);
