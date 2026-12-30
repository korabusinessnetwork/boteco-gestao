// Carrega do banco tudo o que as telas já leem de lá, logo depois do login.
import type { Estado } from '../estado';
import { lerCasas } from './base';
import { lerContas } from './contas';
import { lerCargos } from './cargos';

export async function carregarDoBanco(tenant: string): Promise<Partial<Estado> | string> {
  const banco = await lerCasas(tenant);
  if (typeof banco === 'string') return banco;
  const contas = await lerContas(banco);
  if (typeof contas === 'string') return contas;
  const cargos = await lerCargos(banco);
  if (typeof cargos === 'string') return cargos;
  return { banco, contas: contas.contas, fixas: contas.fixas, cargos };
}
