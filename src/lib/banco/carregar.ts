// Carrega do banco tudo o que as telas já leem de lá, logo depois do login.
import { definirSemana, substituirCatalogo } from '../dados';
import type { Estado } from '../estado';
import { lerCasas, type Banco } from './base';
import { lerCargos } from './cargos';
import { lerContas } from './contas';
import { lerEstoque } from './estoque';

/** Estoque: catálogo, contagens, cadeado, recontagem e perdas. Relido depois de fechar uma contagem. */
export async function carregarEstoque(banco: Banco): Promise<Partial<Estado> | string> {
  const e = await lerEstoque(banco);
  if (typeof e === 'string') return e;
  // Vendas e fichas ainda não vêm do banco: sem produtos, o vendido pela ficha fica zero.
  substituirCatalogo(e.insumos, []);
  if (e.semana) definirSemana(e.semana.inicial, e.semana.final);
  return { contados: e.contados, trancados: e.trancados, recontagens: e.recontagens, perdas: e.perdas, fechadas: e.fechadas, contagem: {}, vendas: {} };
}

export async function carregarDoBanco(tenant: string): Promise<Partial<Estado> | string> {
  const banco = await lerCasas(tenant);
  if (typeof banco === 'string') return banco;
  const [contas, cargos, estoque] = await Promise.all([lerContas(banco), lerCargos(banco), carregarEstoque(banco)]);
  if (typeof contas === 'string') return contas;
  if (typeof cargos === 'string') return cargos;
  if (typeof estoque === 'string') return estoque;
  return { banco, contas: contas.contas, fixas: contas.fixas, cargos, ...estoque };
}
