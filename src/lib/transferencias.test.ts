import { describe, expect, it } from 'vitest';
import { contadosIniciais } from './calculos';
import { abaixoDoMinimo, saldo } from './compras';
import { insumo, type Transferencia } from './dados';
import { destinosDe, diferenca, emComum, lerChegada, lerEnvio } from './transferencias';

const ctx = { contados: contadosIniciais(), entradas: [], transferencias: [] as Transferencia[] };
const envio = (dados: Record<string, string>, c = ctx) => lerEnvio('pizzaria', dados, c, '2026-12-19', 'x');

describe('transferência entre casas', () => {
  it('só oferece o que as duas casas usam', () => {
    expect(emComum('pizzaria', 'boteco').map((i) => i.id)).toEqual(['refri']);
    expect(emComum('boteco', 'cafe').map((i) => i.id)).toEqual(['limao']);
    expect(emComum('pizzaria', 'cafe')).toEqual([]);
    expect(destinosDe('pizzaria')).toEqual(['boteco']);
    expect(destinosDe('boteco')).toEqual(['pizzaria', 'cafe']);
  });

  it('grava na unidade base e valida cada campo', () => {
    expect(envio({ destino: 'boteco', insumo: 'refri', qtd: '12' })).toMatchObject({ origem: 'pizzaria', destino: 'boteco', qtd: 12, enviadaEm: '2026-12-19' });
    expect(envio({ destino: '', insumo: 'refri', qtd: '1' })).toMatchObject({ campo: 'destino' });
    expect(envio({ destino: 'pizzaria', insumo: 'refri', qtd: '1' })).toMatchObject({ campo: 'destino' });
    expect(envio({ destino: 'boteco', insumo: 'mussarela', qtd: '1' })).toMatchObject({ campo: 'insumo' });
    expect(envio({ destino: 'boteco', insumo: 'refri', qtd: '0' })).toMatchObject({ campo: 'qtd' });
    expect(envio({ destino: 'boteco', insumo: 'refri', qtd: '-2' })).toMatchObject({ campo: 'qtd' });
  });

  it('não deixa enviar mais que o saldo da origem', () => {
    const r = envio({ destino: 'boteco', insumo: 'refri', qtd: '69' });
    expect(r).toMatchObject({ campo: 'qtd' });
    expect('erro' in r && r.erro).toContain('68 garrafas');
  });

  it('o envio sai da origem na hora e o destino só soma o que chegou', () => {
    const t: Transferencia = { id: 't', origem: 'pizzaria', destino: 'boteco', insumo: 'refri', qtd: 12, enviadaEm: '2026-12-19' };
    const c = contadosIniciais();
    expect(saldo(insumo('pizzaria', 'refri')!, c, [], [t])).toBe(56);
    expect(saldo(insumo('boteco', 'refri')!, c, [], [t])).toBe(30);
    const chegou = { ...t, recebida: 10 };
    expect(saldo(insumo('boteco', 'refri')!, c, [], [chegou])).toBe(40);
    expect(diferenca(chegou)).toBe(-2);
    expect(diferenca(t)).toBe(0);
  });

  it('a transferência pode deixar a origem abaixo do mínimo', () => {
    const t: Transferencia = { id: 't', origem: 'pizzaria', destino: 'boteco', insumo: 'refri', qtd: 24, enviadaEm: '2026-12-19' };
    expect(abaixoDoMinimo('pizzaria', contadosIniciais(), [], [t]).map((l) => l.insumo.id)).toContain('refri');
  });

  it('chegada aceita zero e recusa texto', () => {
    const t: Transferencia = { id: 't', origem: 'boteco', destino: 'cafe', insumo: 'limao', qtd: 2, enviadaEm: '2026-12-19' };
    expect(lerChegada(t, '1,5')).toBe(1.5);
    expect(lerChegada(t, '0')).toBe(0);
    expect(lerChegada(t, 'dois')).toMatchObject({ campo: 'qtd' });
  });
});

