import { Link } from 'react-router';
import { DATA_FINAL, HOJE } from '../../lib/dados';
import { useEstado, useSemana } from '../../lib/estado';
import { casaDoPerfil, pendencias } from '../../lib/hoje';

/** Atalho principal de cada perfil quando não há nada pendente. */
const ATALHO = { dono: { to: '/painel', nome: 'Ver o painel' }, gerente: { to: '/contar', nome: 'Abrir o estoque' }, financeiro: { to: '/contas', nome: 'Ver as contas' } };

export function Hoje() {
  const [estado] = useEstado();
  const semana = useSemana();
  const lista = pendencias(estado, semana, HOJE);
  const casa = casaDoPerfil(estado);
  const atalho = ATALHO[estado.perfil.papel];
  return (
    <div className="estreito">
      <header className="titulo">
        <h1>{lista.length ? `${lista.length} ${lista.length === 1 ? 'coisa' : 'coisas'} para hoje` : 'Tudo em dia'}</h1>
        <p>{casa ? `${casa}, ` : 'Nas 3 casas, '}{DATA_FINAL}. {lista.length ? 'Toque para resolver.' : 'Nada pede ação agora.'}</p>
      </header>
      {lista.length > 0 ? (
        <ul className="pendencias">
          {lista.map((p) => (
            <li key={p.id}>
              <Link to={p.link}>
                <span><strong>{p.titulo}</strong><span>{p.detalhe}</span></span>
                <em>{p.acao}<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M8 4l6 6-6 6" /></svg></em>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Link className="botao como-link" to={atalho.to}>{atalho.nome}</Link>}
    </div>
  );
}
