import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { faltaDaCasa, numero, reais, reaisRedondos } from '../../lib/calculos';
import { soVerOutraCasa } from '../../lib/permissoes';
import { daCasa, naCasa, PERIODO, PRODUTOS } from '../../lib/dados';
import { useCasa, useEstado, useSemana } from '../../lib/estado';
import { arquivoExemplo, lerArquivoVendas, TAMANHO_MAXIMO, type Leitura } from '../../lib/importar';
import { useConfirmar } from '../../shared/Confirmar';
import { focarTitulo } from '../../shared/foco';
import { SeletorCasa } from '../../shared/SeletorCasa';
import { temaDa } from '../../shared/tema';
import { AbasEstoque } from '../estoque/AbasEstoque';

export function Importar({ podeImportar = true, verPainel = false }: { podeImportar?: boolean; verPainel?: boolean }) {
  const [casa] = useCasa();
  const [estado, setEstado] = useEstado();
  const [confirmar, dialogo] = useConfirmar();
  const semana = useSemana();
  const [leitura, setLeitura] = useState<(Leitura & { nome: string }) | null>(null);
  const [feito, setFeito] = useState('');
  const importada = estado.vendas[casa];
  const produtos = PRODUTOS.filter((p) => p.casa === casa);

  const ler = (texto: string, nome: string) => { setFeito(''); setLeitura({ ...lerArquivoVendas(texto, casa), nome }); };
  function escolher(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > TAMANHO_MAXIMO) { setFeito(''); setLeitura({ ok: false, erros: ['O arquivo passa de 1 MB. Exporte só a semana de uma casa.'], nome: f.name }); return; }
    f.text().then((t) => ler(t, f.name), () => setLeitura({ ok: false, erros: ['Não deu para abrir o arquivo.'], nome: f.name }));
  }
  function baixarExemplo() {
    const url = URL.createObjectURL(new Blob([arquivoExemplo(casa)], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `vendas-${casa}-13-a-19-12.csv` });
    a.click(); URL.revokeObjectURL(url);
  }
  function usar() {
    if (!leitura?.ok) return;
    const depois = { ...semana, vendas: { ...semana.vendas, [casa]: leitura.previa.vendas } };
    setEstado((s) => ({ ...s, vendas: { ...s.vendas, [casa]: leitura.previa.vendas } }));
    setFeito(`Vendas ${daCasa(casa)} importadas. A falta sem explicação agora é ${reaisRedondos(faltaDaCasa(casa, depois))}.`);
    setLeitura(null); focarTitulo();
  }

  return (
    <div className="estreito" style={temaDa(casa)}>
      <AbasEstoque />
      <SeletorCasa aoMudar={() => { setLeitura(null); setFeito(''); }} />
      <header className="titulo">
        <h1>{feito ? 'Vendas importadas' : 'Importar vendas da semana'}</h1>
        <p>{naCasa(casa).replace(/^n/, 'N')}, de {PERIODO}. O vendido pela ficha técnica sai deste arquivo: quantidade vendida de cada prato vezes o que ele usa de cada insumo.</p>
      </header>
      {feito && <p className="aviso" role="status">{feito}</p>}
      {feito && verPainel && <Link className="botao como-link" to="/painel">Ver no painel</Link>}
      {!feito && importada && !leitura && <p className="aviso">A semana {daCasa(casa)} já veio de um arquivo. Importar de novo substitui.</p>}

      {podeImportar && !leitura && (
        <>
          <ol className="passos-importar">
            <li>No Bitbar, abra o relatório de vendas por item e escolha de 13 a 19/12.</li>
            <li>Exporte em CSV, com as colunas data, codigo_pdv, nome_pdv, quantidade e valor_total.</li>
            <li>Envie o arquivo aqui. Antes de entrar, você confere a prévia.</li>
          </ol>
          <label className="botao como-link arquivo">Escolher arquivo CSV<input type="file" accept=".csv,text/csv" onChange={escolher} /></label>
          <div className="acoes">
            <button type="button" className="botao claro" onClick={baixarExemplo}>Baixar exemplo</button>
            <button type="button" className="botao claro" onClick={() => ler(arquivoExemplo(casa), 'Arquivo de exemplo do Bitbar')}>Usar arquivo de exemplo</button>
          </div>
        </>
      )}
      {!podeImportar && <p className="aviso">{soVerOutraCasa(estado.perfil, casa, 'de onde vêm as vendas', 'Importar') ?? 'Você vê de onde vêm as vendas, mas só o dono e o gerente importam.'}</p>}

      {leitura && !leitura.ok && (
        <div className="aviso erro-lista" role="alert">
          <p><strong>Nada foi importado.</strong> Corrija {leitura.erros.length === 1 ? 'isto' : 'estes pontos'} no arquivo e envie de novo:</p>
          <ul>{leitura.erros.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul>
          {leitura.erros.length > 8 && <p>E mais {leitura.erros.length - 8} linhas com problema.</p>}
          <button type="button" className="botao claro" onClick={() => setLeitura(null)}>Escolher outro arquivo</button>
        </div>
      )}
      {leitura?.ok && (
        <section className="previa" aria-labelledby="titulo-previa">
          <h2 id="titulo-previa">Confira antes de usar</h2>
          <p className="nota">{leitura.nome}: {leitura.previa.linhas} linhas, venda de {reais(leitura.previa.total)}.</p>
          <table className="tabela">
            <thead><tr><th scope="col">Produto</th><th scope="col">Vendidos</th></tr></thead>
            <tbody>
              {produtos.map((p) => (
                <tr key={p.codigo}><th scope="row">{p.nome}</th><td>{numero(leitura.previa.vendas[p.codigo] ?? 0)}</td></tr>
              ))}
            </tbody>
          </table>
          {leitura.previa.semProduto.length > 0 && (
            <p className="aviso">Sem ficha técnica, fica fora da conta da falta: {leitura.previa.semProduto.map((s) => `${s.nome} (${numero(s.quantidade)})`).join(', ')}. Na versão real, você liga ao produto uma vez e ele passa a contar.</p>
          )}
          <div className="acoes">
            <button type="button" className="botao claro" onClick={() => setLeitura(null)}>Cancelar</button>
            <button type="button" className="botao" onClick={() => leitura.ok && confirmar({
              titulo: `Usar estas vendas ${naCasa(casa)}?`,
              texto: `${leitura.previa.linhas} linhas, venda de ${reais(leitura.previa.total)}.${estado.vendas[casa] ? ' Isso substitui as vendas importadas antes.' : ''}`,
              acao: 'Usar vendas', aoConfirmar: usar,
            })}>Usar estas vendas</button>
          </div>
        </section>
      )}
      {dialogo}
    </div>
  );
}
