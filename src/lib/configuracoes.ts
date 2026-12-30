// Cargos com as permissões de cada um, e as pessoas das 3 casas com cargo e login (ADR-006).
import { z } from 'zod';
import { CASAS, ESCALAS, type CasaId } from './dados';
import { ajustar, DONO, PERMISSOES, type Cargo, type Perfil, type Permissao } from './permissoes';

/** Da equipe só entram nome, casa, cargo e o usuário do login. CPF e salário ficam fora (memory/restrictions.md). Senha nunca fica aqui. */
/** Com login no banco, `membro` e `funcionario` são os ids de lá; `usuario` vira só a marca de que tem login. */
export interface Funcionario { id: string; nome: string; casa: CasaId | null; cargo: string; usuario: string | null; membro?: string; funcionario?: string }

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const VER_EQUIPE: Permissao[] = ['escalas'];

/** Cargos de partida: os da escala, mais gerente e financeiro. O dono muda tudo em Configurações. */
export const CARGOS: Cargo[] = [
  { id: 'gerente', nome: 'Gerente', permissoes: ['todasAsCasas', 'fichas', 'criarFicha', 'contar', 'lancarPerda', 'importarVendas', 'destrancarItem', 'compras', 'lancarCompra', 'contas', 'escalas', 'editarEscala', 'criarTarefa', 'criarLogin'] },
  /** Financeiro não vê dados da equipe: trava que a tela não muda (memory/restrictions.md). */
  { id: 'financeiro', nome: 'Financeiro', permissoes: ['todasAsCasas', 'painel', 'fichas', 'compras', 'contas'], nunca: ['escalas', 'editarEscala', 'criarTarefa'] },
  ...[...new Set(Object.values(ESCALAS).flat().map((p) => p.funcao))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((nome): Cargo => ({ id: slug(nome), nome, permissoes: nome === 'Caixa' ? ['escalas', 'contar'] : VER_EQUIPE })),
];
export const cargoDe = (cargos: Cargo[], id: string) => cargos.find((c) => c.id === id);

const GERENTES: Record<CasaId, string> = { pizzaria: 'Fernanda', boteco: 'Rodrigo', cafe: 'Camila' };
/** Usuário de login de partida: gerentes, financeiro e a caixa do Boteco 1538. */
const usuarioDe = (nome: string) => `${slug(nome)}@boteco.demo`;
export const FUNCIONARIOS: Funcionario[] = [
  ...CASAS.flatMap((c) => [
    { id: `gerente-${c.id}`, nome: GERENTES[c.id], casa: c.id, cargo: 'gerente', usuario: usuarioDe(GERENTES[c.id]) },
    ...ESCALAS[c.id].map((p): Funcionario => {
      const id = `${c.id}-${slug(p.nome)}`;
      return { id, nome: p.nome, casa: c.id, cargo: slug(p.funcao), usuario: id === 'boteco-sonia' ? usuarioDe(p.nome) : null };
    }),
  ]),
  { id: 'financeiro', nome: 'Helena', casa: null, cargo: 'financeiro', usuario: usuarioDe('Helena') },
];

/** Perfil de quem tem login, com as permissões atuais do cargo. */
export function perfilDe(f: Funcionario, cargos: Cargo[]): Perfil {
  const c = cargoDe(cargos, f.cargo);
  return { id: f.id, nome: f.nome, dono: false, casa: f.casa, cargo: c?.nome ?? 'Sem cargo', permissoes: c ? ajustar(c.permissoes, c.nunca) : [] };
}
/** Perfis do "Ver como": o dono e quem tem login. */
export const perfisDe = (lista: Funcionario[], cargos: Cargo[]): Perfil[] => [DONO, ...lista.filter((f) => f.usuario).map((f) => perfilDe(f, cargos))];
/** O perfil em uso, refeito depois de mudar cargo ou pessoa. Quem perdeu o login volta para o dono. */
export const perfilAtual = (atual: Perfil, lista: Funcionario[], cargos: Cargo[]) =>
  perfisDe(lista, cargos).find((p) => p.id === atual.id) ?? DONO;

/** Quem cria login só dá cargo que não passa das permissões dele: ninguém se promove por tabela. */
export const cargosQuePodeDar = (quem: Perfil, cargos: Cargo[]) =>
  cargos.filter((c) => quem.dono || ajustar(c.permissoes, c.nunca).every((p) => quem.permissoes.includes(p)));

const FormPessoa = z.object({
  cargo: z.string().min(1, 'Escolha o cargo.'),
  login: z.enum(['sim', 'nao']),
  usuario: z.string().trim().toLowerCase(),
  senha: z.string(),
});

/** Valida a edição de uma pessoa. A senha é só conferida: na versão real vai direto para o login, nunca para a tabela. */
export function lerPessoa(f: Funcionario, dados: Record<string, string>, cargos: Cargo[], quem: Perfil, existentes: Funcionario[]): Funcionario | string {
  const r = FormPessoa.safeParse({ cargo: dados.cargo ?? '', login: dados.login ?? 'nao', usuario: dados.usuario ?? '', senha: dados.senha ?? '' });
  if (!r.success) return r.error.issues[0].message;
  const cargo = cargoDe(cargosQuePodeDar(quem, cargos), r.data.cargo);
  if (!cargo) return 'Escolha um cargo da lista.';
  if (!f.casa && !ajustar(cargo.permissoes, cargo.nunca).includes('todasAsCasas')) return `${f.nome} não é de uma casa só. Escolha um cargo que vê as 3 casas.`;
  if (r.data.login === 'nao') return { ...f, cargo: cargo.id, usuario: null };
  if (!z.email().safeParse(r.data.usuario).success) return 'Escreva o e-mail do login, como sonia@boteco.com.';
  if (existentes.some((x) => x.id !== f.id && x.usuario === r.data.usuario)) return 'Esse e-mail já é login de outra pessoa.';
  const nova = !f.usuario || f.usuario !== r.data.usuario;
  if (nova && r.data.senha.length < 8) return 'A senha provisória precisa de pelo menos 8 caracteres.';
  if (r.data.senha && r.data.senha.length > 72) return 'A senha passa de 72 caracteres.';
  return { ...f, cargo: cargo.id, usuario: r.data.usuario };
}

/** Título e texto do pop-up antes de salvar a pessoa. Null quando nada mudou. */
export function confirmacaoDaPessoa(antes: Funcionario, depois: Funcionario, cargos: Cargo[], senhaNova: boolean) {
  const nomeCargo = (id: string) => cargoDe(cargos, id)?.nome ?? 'Sem cargo';
  const partes: string[] = [];
  if (antes.cargo !== depois.cargo) partes.push(`O cargo passa de ${nomeCargo(antes.cargo)} para ${nomeCargo(depois.cargo)}, com as permissões dele.`);
  if (!antes.usuario && depois.usuario) partes.push(`Entra com ${depois.usuario} e a senha provisória, e troca a senha no primeiro acesso.`);
  else if (antes.usuario && !depois.usuario) partes.push(`${antes.nome} deixa de entrar no app.${antes.casa ? ' Continua na escala da casa.' : ''}`);
  else if (antes.usuario !== depois.usuario) partes.push(`O login passa a ser ${depois.usuario}.`);
  if (senhaNova && antes.usuario && antes.usuario === depois.usuario) partes.push('A senha provisória é trocada.');
  if (!partes.length) return null;
  const titulo = !antes.usuario && depois.usuario ? `Criar o login de ${antes.nome}?` : antes.usuario && !depois.usuario ? `Tirar o login de ${antes.nome}?` : `Salvar ${antes.nome}?`;
  return { titulo, texto: partes.join(' ') };
}

const FormCargo = z.string().trim().min(2, 'Escreva o nome do cargo, como Garçom.').max(30, 'O nome passa de 30 caracteres.');
/** Valida o nome de um cargo novo ou renomeado. */
export function lerNomeDoCargo(nome: string, cargos: Cargo[], id?: string): string | { nome: string } {
  const r = FormCargo.safeParse(nome);
  if (!r.success) return r.error.issues[0].message;
  if (cargos.some((c) => c.id !== id && c.nome.toLowerCase() === r.data.toLowerCase())) return 'Já existe um cargo com esse nome.';
  return { nome: r.data };
}
export const novoIdDeCargo = (nome: string, cargos: Cargo[]) => {
  const base = slug(nome) || 'cargo';
  let id = base; let n = 2;
  while (cargos.some((c) => c.id === id)) id = `${base}-${n++}`;
  return id;
};
/** Nomes curtos das permissões ligadas, para a lista de cargos. */
export const resumoDoCargo = (c: Cargo) => {
  const n = ajustar(c.permissoes, c.nunca).length;
  return n === 0 ? 'Só a tela Hoje' : `${n} ${n === 1 ? 'permissão' : 'permissões'} de ${PERMISSOES.length}`;
};
