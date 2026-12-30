import { z } from 'zod';
import { daCasa, ESCALAS, type CasaId, type Pessoa } from './dados';

/**
 * Tarefa delegada a alguém da casa. `responsavel` é "gerente" ou "pessoa:<nome>" da equipe.
 * `pediu` é o perfil de quem criou: "dono" ou "gerente-<casa>".
 */
export interface Tarefa { id: string; casa: CasaId; titulo: string; responsavel: string; pediu: string; prazo: string; feita: boolean }

/** Quem pode receber tarefa na casa: o gerente e a equipe da escala. */
/** Recebe a escala atual, para o cargo mudado em Configurações aparecer aqui também. */
export const responsaveis = (casa: CasaId, escalas: Record<CasaId, Pessoa[]> = ESCALAS) => [
  { valor: 'gerente', nome: `Gerente ${daCasa(casa)}` },
  ...escalas[casa].map((p) => ({ valor: `pessoa:${p.nome}`, nome: `${p.nome}, ${p.funcao.toLowerCase()}` })),
];
export const nomeDoResponsavel = (t: Pick<Tarefa, 'casa' | 'responsavel'>, escalas: Record<CasaId, Pessoa[]> = ESCALAS) =>
  responsaveis(t.casa, escalas).find((r) => r.valor === t.responsavel)?.nome ?? 'Pessoa que saiu da equipe';
/** "pelo dono", "pelo gerente" ou "por Sônia", quando quem pediu é outra pessoa com login. */
export const pedidaPor = (pediu: string, pessoas: { id: string; nome: string }[] = []) => {
  if (pediu === 'dono') return 'pelo dono';
  const nome = pessoas.find((p) => p.id === pediu)?.nome;
  return pediu.startsWith('gerente-') || !nome ? 'pelo gerente' : `por ${nome}`;
};

export const atrasada = (t: Tarefa, hoje: string) => !t.feita && t.prazo < hoje;
/** Abertas primeiro, pelo prazo. Feitas no fim. */
export const ordenar = (lista: Tarefa[]) =>
  [...lista].sort((a, b) => Number(a.feita) - Number(b.feita) || a.prazo.localeCompare(b.prazo));

/**
 * Valida o que foi preenchido e devolve a tarefa nova, ou a mensagem de erro em texto.
 * Prevenir o erro: prazo antes de hoje não entra, e só aceita quem é da casa.
 */
export function lerTarefa(casa: CasaId, dados: Record<string, string>, pediu: string, hoje: string, novoId: () => string, escalas: Record<CasaId, Pessoa[]> = ESCALAS): Tarefa | string {
  const validos = responsaveis(casa, escalas).map((r) => r.valor);
  const Formulario = z.object({
    titulo: z.string().trim().min(3, 'Escreva o que precisa ser feito, como "Limpar a chopeira".').max(120, 'O texto passa de 120 caracteres. Resuma.'),
    responsavel: z.string().refine((v) => validos.includes(v), 'Escolha quem faz.'),
    prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o prazo.').refine((v) => v >= hoje, 'O prazo não pode ficar antes de hoje.'),
  });
  // Campo em branco pode nem vir no formulário (select sem escolha): vira texto vazio.
  const r = Formulario.safeParse({ titulo: dados.titulo ?? '', responsavel: dados.responsavel ?? '', prazo: dados.prazo ?? '' });
  if (!r.success) return r.error.issues[0].message;
  return { id: novoId(), casa, titulo: r.data.titulo, responsavel: r.data.responsavel, pediu, prazo: r.data.prazo, feita: false };
}

/** Quem pode apagar: o dono apaga qualquer uma, o gerente só as que ele criou. */
export const podeApagar = (t: Tarefa, perfilId: string) => perfilId === 'dono' || t.pediu === perfilId;

const t = (id: string, casa: CasaId, titulo: string, responsavel: string, pediu: string, prazo: string, feita = false): Tarefa =>
  ({ id, casa, titulo, responsavel, pediu, prazo, feita });

/** Tarefas fictícias da demo. Hoje é 19/12. */
export const TAREFAS: Tarefa[] = [
  t('t1', 'boteco', 'Limpar a chopeira e conferir a pressão do barril', 'gerente', 'dono', '2026-12-18'),
  t('t2', 'boteco', 'Conferir a validade dos queijos da câmara fria', 'pessoa:Ana', 'gerente-boteco', '2026-12-19'),
  t('t3', 'boteco', 'Separar as garrafas vazias para a distribuidora', 'pessoa:Elisa', 'gerente-boteco', '2026-12-20'),
  t('t4', 'pizzaria', 'Trocar a borracha da porta da câmara fria', 'gerente', 'dono', '2026-12-22'),
  t('t5', 'pizzaria', 'Revisar o forno antes do fim de semana', 'pessoa:Rafael', 'gerente-pizzaria', '2026-12-17', true),
  t('t6', 'cafe', 'Treinar a equipe nova na máquina de espresso', 'pessoa:Lia', 'dono', '2026-12-17'),
];
