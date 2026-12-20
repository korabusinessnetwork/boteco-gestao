import { Abas } from '../../shared/Abas';

/** Equipe é uma aba só no menu: a escala da semana e as tarefas delegadas. */
export const AbasEquipe = () => <Abas nome="Equipe" abas={[{ to: '/escalas', nome: 'Escala' }, { to: '/tarefas', nome: 'Tarefas' }]} />;
