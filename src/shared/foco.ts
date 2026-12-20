/**
 * Depois de uma ação que troca o conteúdo, leva o foco para o título da tela,
 * para quem usa teclado ou leitor de tela não voltar para o topo da página.
 */
export function focarTitulo() {
  requestAnimationFrame(() => {
    const h1 = document.querySelector<HTMLElement>('main h1');
    if (!h1) return;
    h1.tabIndex = -1;
    h1.focus();
  });
}
