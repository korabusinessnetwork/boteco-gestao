import type { CSSProperties } from 'react';
import { casa, type CasaId } from '../lib/dados';

/** Troca a cor de destaque para a da casa: botões, aba ativa, foco e gráficos dentro do elemento. */
export const temaDa = (id: CasaId): CSSProperties =>
  ({ '--cor-marca': casa(id).cor, '--cor-marca-escura': casa(id).corHover }) as CSSProperties;
