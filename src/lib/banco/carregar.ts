// Carrega do banco tudo o que as telas já leem de lá, logo depois do login.
import { definirSemana, substituirCatalogo } from '../dados';
import type { Estado } from '../estado';
import { lerCasas, type Banco } from './base';
import { lerCargos } from './cargos';
import { lerContas } from './contas';
import { lerEstoque } from './estoque';
import { lerMovimentos } from './movimentos';
import { lerEquipe } from './equipe';
import { lerPessoas } from './pessoas';
import { lerFichas } from './fichas';
import type { Perfil } from '../permissoes';
import { definirSemanaDaEscala, HOJE } from '../dados';
import type { Conta } from '../dados';

/** Estoque: catálogo, contagens, cadeado, recontagem e perdas. Relido depois de fechar uma contagem. */
export async function carregarEstoque(banco: Banco, contas: Conta[]): Promise<Partial<Estado> | string> {
  const e = await lerEstoque(banco);
  if (typeof e === 'string') return e;
  const m = await lerMovimentos(banco, e.insumos, contas);
  if (typeof m === 'string') return m;
  // Vendas e fichas ainda não vêm do banco: sem produtos, o vendido pela ficha fica zero.
  substituirCatalogo(e.insumos, []);
  if (e.semana) definirSemana(e.semana.inicial, e.semana.final);
  return { contados: e.contados, trancados: e.trancados, recontagens: e.recontagens, perdas: e.perdas, fechadas: e.fechadas, contagem: {}, vendas: {}, ...m };
}

export async function carregarDoBanco(tenant: string, perfil: Perfil): Promise<Partial<Estado> | string> {
  const banco = await lerCasas(tenant);
  if (typeof banco === 'string') return banco;
  const [contas, cargos] = await Promise.all([lerContas(banco), lerCargos(banco)]);
  if (typeof contas === 'string') return contas;
  if (typeof cargos === 'string') return cargos;
  definirSemanaDaEscala(HOJE);
  const [estoque, equipe, funcionarios] = await Promise.all([carregarEstoque(banco, contas.contas), lerEquipe(banco, perfil), lerPessoas(banco, cargos)]);
  if (typeof equipe === 'string') return equipe;
  if (typeof funcionarios === 'string') return funcionarios;
  if (typeof estoque === 'string') return estoque;
  // A ficha usa os códigos e fatores dos insumos que o estoque acabou de ler.
  const fichas = await lerFichas(banco);
  if (typeof fichas === 'string') return fichas;
  return { banco, contas: contas.contas, fixas: contas.fixas, cargos, funcionarios, ...estoque, ...equipe, fichas: fichas.fichas, cmvAlvo: fichas.cmvAlvo, fichasNovas: [] };
}
