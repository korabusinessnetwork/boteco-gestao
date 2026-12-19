import { useState, type FormEvent } from 'react';
import { diaMes, lerNumero, reais, resumoContas } from '../../lib/calculos';
import { CASAS, HOJE, casa, type CasaId } from '../../lib/dados';
import { useEstado } from '../../lib/estado';

export function Financeiro() {
  const [{ contas }, setEstado] = useEstado();
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const r = resumoContas(contas, HOJE);
  const lista = [...contas].sort((a, b) => Number(a.paga) - Number(b.paga) || a.vencimento.localeCompare(b.vencimento));
  const alternar = (id: string) => setEstado((s) => ({ ...s, contas: s.contas.map((c) => (c.id === id ? { ...c, paga: !c.paga } : c)) }));

  function lancar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nome = String(f.get('nome')).trim();
    const valor = lerNumero(String(f.get('valor')));
    if (!nome) return setErro('Escreva o nome da conta.');
    if (!valor) return setErro('Informe um valor maior que zero, como 350,00.');
    setEstado((s) => ({ ...s, contas: [...s.contas, { id: crypto.randomUUID(), nome, valor, casa: f.get('casa') as CasaId, vencimento: String(f.get('vencimento')), paga: false }] }));
    setErro(''); setAberto(false);
  }

  return (
    <>
      <div className="cabeca">
        <header className="titulo">
          <h1>{r.quantas ? `${reais(r.total)} a pagar` : 'Nenhuma conta em aberto'}</h1>
          <p>{r.atrasadas ? `${r.atrasadas} ${r.atrasadas === 1 ? 'conta atrasada' : 'contas atrasadas'}` : 'Nada atrasado'}</p>
        </header>
        <button type="button" className={aberto ? 'botao claro' : 'botao'} aria-expanded={aberto} onClick={() => { setAberto(!aberto); setErro(''); }}>{aberto ? 'Cancelar' : 'Lançar conta'}</button>
      </div>
      {aberto && (
        <form className="formulario" onSubmit={lancar} noValidate>
          <label>Conta<input name="nome" autoFocus maxLength={60} placeholder="Ex.: Gelo Polar" /></label>
          <label>Casa<select name="casa">{CASAS.map((c) => <option key={c.id} value={c.id}>{c.curto}</option>)}</select></label>
          <label>Vencimento<input name="vencimento" type="date" defaultValue={HOJE} required /></label>
          <label>Valor em reais<input name="valor" inputMode="decimal" placeholder="350,00" /></label>
          <button className="botao">Salvar conta</button>
          {erro && <p className="erro" role="alert">{erro}</p>}
        </form>
      )}
      <ul className="contas">
        {lista.map((c) => {
          const quando = c.paga ? 'Paga' : c.vencimento < HOJE ? `${diaMes(c.vencimento)}, atrasada` : c.vencimento === HOJE ? 'Vence hoje' : `Vence ${diaMes(c.vencimento)}`;
          return (
            <li key={c.id} className={c.paga ? 'paga' : ''}>
              <div><strong>{c.nome}</strong><span>{casa(c.casa).nome}</span></div>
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
