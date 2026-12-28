import { Abas } from '../../shared/Abas';

/** Configurações: Pessoas (cargo e login de cada um) e Cargos (o que cada cargo pode). Cargos é só do dono. */
export const AbasConfig = ({ dono }: { dono: boolean }) =>
  <Abas nome="Configurações" abas={[{ to: '/config', nome: 'Pessoas' }, ...(dono ? [{ to: '/config/cargos', nome: 'Cargos e permissões' }] : [])]} />;
