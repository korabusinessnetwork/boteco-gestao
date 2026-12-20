import { useState, type FormEvent } from 'react';
import { contasDa, diaMes, lerNumero, reais, resumoContas } from '../../lib/calculos';
import { CASAS, HOJE, casa, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function Financeiro({ soCasa }: { soCasa?: CasaId }) {
  const [{ contas }, setEstado] = useEstado();
  const [escolha, setFiltro] = useState<CasaId | 'todas'>('todas');
  const filtro = soCasa ?? escolha;
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const lista = contasDa(contas, filtro);
  const r = resumoContas(lista, HOJE);
  const alternar = (id: string) => setEstado((s) => ({ ...s, contas: s.contas.map((c) => (c.id === id ? { ...c, paga: !c.paga } : c)) }));

  function lancar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nome = String(f.get('nome')).trim();
    const valor = lerNumero(String(f.get('valor')));
    const campo = (n: string) => (e.currentTarget.elements.namedItem(n) as HTMLInputElement).focus();
    if (!nome) return (campo('nome'), setErro('Escreva o fornecedor ou o nome da conta.'));
    if (!valor) return (campo('valor'), setErro('Informe um valor maior que zero, como 350,00.'));
    setEstado((s) => ({ ...s, contas: [...s.contas, { id: crypto.randomUUID(), nome, valor, casa: f.get('casa') as CasaId, vencimento: String(f.get('vencimento')), paga: false }] }));
    setErro(''); setAberto(false);
  }

  return (
    <>
      {!soCasa && (
        <div className="seletor" role="group" aria-label="Casa">
          {(['todas', ...CASAS.map((c) => c.id)] as const).map((id) => (
            <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{id === 'todas' ? 'Todas' : casa(id).curto}</button>
          ))}
        </div>
      )}
      <div className="cabeca">
        <header className="titulo">
          <h1>{r.quantas ? `${reais(r.total)} a pagar` : 'Nenhuma conta em aberto'}</h1>
          <p>{filtro === 'todas' ? 'Nas 3 casas. ' : `${casa(filtro).nome}. `}{r.atrasadas ? `${r.atrasadas} ${r.atrasadas === 1 ? 'conta atrasada' : 'contas atrasadas'}` : 'Nada atrasado'}</p>
        </header>
        <button type="button" className={aberto ? 'botao claro' : 'botao'} aria-expanded={aberto} onClick={() => { setAberto(!aberto); setErro(''); }}>{aberto ? 'Cancelar' : 'Lançar conta'}</button>
      </div>
      {aberto && (
        <form className="formulario" onSubmit={lancar} noValidate>
          <label>Fornecedor ou conta<input name="nome" autoFocus maxLength={60} placeholder="Ex.: Gelo Polar" aria-describedby={erro ? 'erro-conta' : undefined} /></label>
          {soCasa ? <input type="hidden" name="casa" value={soCasa} /> : (
            <label>Casa<select name="casa" defaultValue={filtro === 'todas' ? undefined : filtro}>{CASAS.map((c) => <option key={c.id} value={c.id}>{c.curto}</option>)}</select></label>
          )}
          <label>Vencimento<input name="vencimento" type="date" defaultValue={HOJE} required /></label>
          <label>Valor em reais<input name="valor" inputMode="decimal" placeholder="350,00" aria-describedby={erro ? 'erro-conta' : undefined} /></label>
          <button className="botao">Salvar conta</button>
          {erro && <p id="erro-conta" className="erro" role="alert">{erro}</p>}
        </form>
      )}
      <ul className="contas">
        {lista.map((c) => {
          const quando = c.paga ? 'Paga' : c.vencimento < HOJE ? `${diaMes(c.vencimento)}, atrasada` : c.vencimento === HOJE ? 'Vence hoje' : `Vence ${diaMes(c.vencimento)}`;
          return (
            <li key={c.id} className={c.paga ? 'paga' : ''}>
              <div><strong>{c.nome}</strong>{filtro === 'todas' && <span>{casa(c.casa).nome}</span>}</div>
              <span className={!c.paga && c.vencimento <= HOJE ? 'urgente' : ''}>{quando}</span>
              <b>{reais(c.valor)}</b>
              <button type="button" className="botao claro" aria-label={`${c.paga ? 'Desfazer pagamento' : 'Marcar paga'}: ${c.nome}`} onClick={() => alternar(c.id)}>{c.paga ? 'Desfazer' : 'Marcar paga'}</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
