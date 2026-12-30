// Equipe no banco (ADR-008): pessoas da escala, turnos da semana e tarefas.
import { CASAS, DATAS_ESCALA, type CasaId, type Pessoa, type Turno } from '../dados';
import type { Perfil } from '../permissoes';
import type { Tarefa } from '../tarefas';
import { apagarUm, db, fraseDoBanco, gravar, idDaCasa, type Banco } from './base';

export interface Equipe { escalas: Record<CasaId, Pessoa[]>; tarefas: Tarefa[] }

/** Quem não vê a equipe (o financeiro) recebe listas vazias: o banco não devolve nada. */
export async function lerEquipe(b: Banco, perfil: Perfil): Promise<Equipe | string> {
  const [f, e, t] = await Promise.all([
    db().from('funcionarios').select('id, casa_id, nome, funcao').eq('tenant_id', b.tenant).eq('ativo', true).order('nome'),
    db().from('escala').select('funcionario_id, dia, turno').eq('tenant_id', b.tenant).gte('dia', DATAS_ESCALA[0]).lte('dia', DATAS_ESCALA[6]),
    db().from('tarefas').select('id, casa_id, titulo, prazo, responsavel_gerente, responsavel_membro_id, responsavel_funcionario_id, criado_por, concluida_em').eq('tenant_id', b.tenant),
  ]);
  for (const r of [f, e, t]) if (r.error) return fraseDoBanco(r.error);
  const escalas = Object.fromEntries(CASAS.map((c) => [c.id, [] as Pessoa[]])) as Record<CasaId, Pessoa[]>;
  const nomeDe: Record<string, string> = {};
  for (const p of f.data ?? []) {
    const casa = b.casaDe[p.casa_id]; if (!casa) continue;
    nomeDe[p.id] = p.nome;
    const turnos = DATAS_ESCALA.map((dia): Turno => (e.data ?? []).find((x) => x.funcionario_id === p.id && x.dia === dia)?.turno as Turno ?? 'definir');
    escalas[casa].push({ id: p.id, nome: p.nome, funcao: p.funcao, turnos });
  }
  const meu = perfil.dono ? 'dono' : perfil.id;
  const tarefas: Tarefa[] = (t.data ?? []).flatMap((x) => {
    const casa = b.casaDe[x.casa_id]; if (!casa) return [];
    const responsavel = x.responsavel_funcionario_id ? `pessoa:${nomeDe[x.responsavel_funcionario_id] ?? ''}` : 'gerente';
    return [{ id: x.id, casa, titulo: x.titulo, responsavel, pediu: x.criado_por === b.usuario ? meu : `outro:${x.criado_por}`, prazo: x.prazo, feita: x.concluida_em !== null }];
  });
  return { escalas, tarefas };
}

/** Troca o turno de um dia. "A definir" é a falta de linha. */
export const trocarTurnoNoBanco = (b: Banco, casa: CasaId, funcionario: string, dia: number, turno: Turno) =>
  turno === 'definir'
    ? gravar(() => db().from('escala').delete().eq('funcionario_id', funcionario).eq('dia', DATAS_ESCALA[dia]))
    : gravar(() => db().from('escala').upsert({ tenant_id: b.tenant, casa_id: idDaCasa(b, casa), funcionario_id: funcionario, dia: DATAS_ESCALA[dia], turno }));

/** Tarefa nova: "gerente" vira o gerente da casa; "pessoa:<nome>" vira o funcionário da escala. */
export function criarTarefaNoBanco(b: Banco, t: Tarefa, equipe: Pessoa[]) {
  const pessoa = t.responsavel.startsWith('pessoa:') ? equipe.find((p) => `pessoa:${p.nome}` === t.responsavel)?.id : undefined;
  if (t.responsavel !== 'gerente' && !pessoa) return Promise.resolve('Essa pessoa não está mais na equipe. Escolha outra.');
  return gravar(() => db().from('tarefas').insert({
    id: t.id, tenant_id: b.tenant, casa_id: idDaCasa(b, t.casa), titulo: t.titulo, prazo: t.prazo,
    responsavel_gerente: !pessoa, responsavel_funcionario_id: pessoa ?? null,
  }));
}
export const marcarTarefaNoBanco = (id: string, feita: boolean) => gravar(() => db().rpc('marcar_tarefa', { p_id: id, p_feita: feita }));
export const apagarTarefaNoBanco = (id: string) => apagarUm(() => db().from('tarefas').delete().eq('id', id).select('id'), 'Essa tarefa não está mais na lista. Recarregue a página.');
