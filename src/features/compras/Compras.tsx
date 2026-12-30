import { useState, type FormEvent } from 'react';
import { diaMes, lerNumero, numero, reais, unidadeDe } from '../../lib/calculos';
import { abaixoDoMinimo, contaDaEntrada, lerEntrada, novaEntrada, somarDias, sugestao } from '../../lib/compras';
import { avisoDeTrancado, estaTrancado } from '../../lib/cadeado';
import { casa as dadosCasa, HOJE, insumo as acharInsumo, naCasa, type Insumo } from '../../lib/dados';
import { useCasa, useEstado } from '../../lib/estado';
import { pedirNoBanco, receberNoBanco } from '../../lib/banco/movimentos';
import { useConfirmar } from '../../shared/Confirmar';
import { focarTitulo } from '../../shared/foco';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export function Compras({ podeEditar = true }: { podeEditar?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const [aberto, setAberto] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const lista = abaixoDoMinimo(casa, estado.contados, estado.entradas, estado.transferencias);
  const entradasHoje = estado.entradas.filter((e) => e.casa === casa);
  const chave = (i: Insumo) => `${i.casa}/${i.id}`;
  /** "6 × barril de 30 L" ou, quando a embalagem é a própria unidade, "12 kg". */
  const emEmbalagens = (i: Insumo, n: number) => (i.compra.fator === 1 ? `${numero(n)} ${unidadeDe(i, n)}` : `${numero(n)} × ${minuscula(i.compra.embalagem)}`);

  const [falha, setFalha] = useState('');
  const b = estado.banco;
  async function marcarComprado(i: Insumo) {
    setFalha('');
    if (b) { const e = await pedirNoBanco(b, i.casa, i.id); if (e) return setFalha(e); }
    setEstado((s) => ({ ...s, comprados: [...s.comprados, chave(i)] }));
  }
  function lancar(e: FormEvent<HTMLFormElement>, i: Insumo) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const lido = lerEntrada(String(f.get('qtd')), String(f.get('valor')));
    if (typeof lido === 'string') {
      const campo = lerNumero(String(f.get('qtd'))) ? 'valor' : 'qtd';
      (e.currentTarget.elements.namedItem(campo) as HTMLInputElement).focus();
      return setErro(lido);
    }
    const entrada = novaEntrada(i, lido.embalagens, lido.valor, f.get('conta') === 'on');
    setErro('');
    confirmar({
      titulo: `Confirmar chegada de ${i.nome.toLowerCase()}?`,
      texto: `${emEmbalagens(i, entrada.embalagens)}, nota de ${reais(entrada.valor)}. ${entrada.comConta ? `Cria conta a pagar para ${i.fornecedor}, que vence em ${diaMes(somarDias(HOJE, 7))}.` : 'Sem conta a pagar.'}`,
      acao: 'Confirmar chegada',
      aoConfirmar: () => receber(i, entrada),
    });
  }
  async function receber(i: Insumo, entrada: ReturnType<typeof novaEntrada>) {
    const conta = entrada.comConta ? contaDaEntrada(entrada, HOJE, crypto.randomUUID()) : null;
    setFalha('');
    if (b) {
      const e = await receberNoBanco(b, entrada, conta);
      // Sem a conta, a compra já entrou: segue e avisa.
      if (e && !e.startsWith('A compra entrou')) return setErro(e);
      if (e) { setFalha(e); entrada = { ...entrada, comConta: false }; }
    }
    const criada = entrada.comConta ? conta : null;
    setEstado((s) => ({
      ...s,
      entradas: [...s.entradas, entrada],
      comprados: s.comprados.filter((k) => k !== chave(i)),
      contas: criada ? [...s.contas, criada] : s.contas,
    }));
    setAberto(null); setErro(''); focarTitulo();
  }

  return (
    <div className="estreito largo" style={temaDa(casa)}>
      <SeletorCasa aoMudar={() => { setAberto(null); setErro(''); }} />
      <header className="titulo">
        <h1>{lista.length ? `${lista.length} ${lista.length === 1 ? 'item abaixo' : 'itens abaixo'} do mínimo` : 'Nada abaixo do mínimo'}</h1>
        <p>{dadosCasa(casa).nome}. Saldo pela última contagem mais o que já chegou.</p>
      </header>
      {falha && <p className="erro" role="alert">{falha}</p>}
      {lista.length > 0 && (
        <ul className="compras">
          {lista.map(({ insumo: i, saldo }) => {
            const s = sugestao(i, saldo);
            const comprado = estado.comprados.includes(chave(i));
            const trancado = estaTrancado(estado.trancados, casa, i.id);
            return (
              <li key={i.id}>
                <div className="compra-topo">
                  <div><strong>{i.nome}</strong><span>Tem {numero(saldo)} {unidadeDe(i, saldo)}, mínimo {numero(i.minimo)} {unidadeDe(i, i.minimo)}</span></div>
                  {comprado && <span className="selo">Pedido feito</span>}
                </div>
                <p>Comprar {emEmbalagens(i, s.embalagens)}, cerca de {reais(s.valor)}, de {i.fornecedor}.</p>
                {podeEditar && aberto !== i.id && (
                  <div className={comprado ? 'acoes uma' : 'acoes duas'}>
                    {!comprado && <button type="button" className="botao claro" onClick={() => confirmar({
                      titulo: `Marcar pedido feito de ${i.nome.toLowerCase()}?`,
                      texto: `${emEmbalagens(i, s.embalagens)}, cerca de ${reais(s.valor)}, com ${i.fornecedor}.`,
                      acao: 'Pedido feito', aoConfirmar: () => marcarComprado(i),
                    })}>Pedido feito</button>}
                    <button type="button" className="botao" disabled={trancado} aria-describedby={trancado ? `trava-${i.id}` : undefined} onClick={() => { setAberto(i.id); setErro(''); }}>Chegou</button>
                  </div>
                )}
                {podeEditar && trancado && <p id={`trava-${i.id}`} className="nota">{avisoDeTrancado(i.nome)}</p>}
                {podeEditar && aberto === i.id && (
                  <form className="entrada" onSubmit={(e) => lancar(e, i)} noValidate>
                    <label>Chegou ({i.compra.fator === 1 ? i.unidade : minuscula(i.compra.embalagem)})<input name="qtd" inputMode="decimal" defaultValue={s.embalagens} autoFocus aria-describedby={erro ? 'erro-entrada' : undefined} /></label>
                    <label>Valor da nota<input name="valor" inputMode="decimal" defaultValue={numero(s.valor)} aria-describedby={erro ? 'erro-entrada' : undefined} /></label>
                    <label className="marcar"><input type="checkbox" name="conta" defaultChecked />Criar conta a pagar para {i.fornecedor}, que vence em {diaMes(somarDias(HOJE, 7))}</label>
                    {erro && <p id="erro-entrada" className="erro" role="alert">{erro}</p>}
                    <div className="acoes">
                      <button type="button" className="botao claro" onClick={() => { setAberto(null); setErro(''); }}>Cancelar</button>
                      <button className="botao">Confirmar chegada</button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {lista.length === 0 && <p className="aviso">Tudo {naCasa(casa)} está acima do mínimo. Nada para comprar agora.</p>}
      {entradasHoje.length > 0 && (
        <section>
          <h2>Chegou hoje</h2>
          <ul className="contas">
            {entradasHoje.map((e, n) => {
              const i = acharInsumo(e.casa, e.insumo)!;
              return (
                <li key={n} className="entrada-feita">
                  <div><strong>{i.nome}</strong><span>{i.compra.fator === 1 ? emEmbalagens(i, e.qtd) : `${emEmbalagens(i, e.embalagens)}, ${numero(e.qtd)} ${unidadeDe(i, e.qtd)}`}</span></div>
                  <span>{e.comConta ? 'Conta criada' : 'Sem conta'}</span>
                  <b>{reais(e.valor)}</b>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {!podeEditar && <p className="nota">Você vê as compras, mas só o dono e o gerente marcam pedido e chegada.</p>}
      {dialogo}
    </div>
  );
}
