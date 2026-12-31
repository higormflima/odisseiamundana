/** Liga o botão "Copiar código Pix" de cada bloco de contribuição da página. */
export function initCopyPix() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-solar-support]')) {
    const button = root.querySelector<HTMLButtonElement>('[data-copy-pix]');
    const status = root.querySelector<HTMLElement>('[data-copy-pix-status]');
    if (!button || !status || button.dataset.ready) continue;
    button.dataset.ready = 'true';
    button.addEventListener('click', async () => {
      const value = button.dataset.copyValue ?? '';
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = button.dataset.copied ?? '';
      } catch {
        // Sem acesso à área de transferência: mostra o código para copiar à mão.
        window.prompt(button.dataset.prompt ?? '', value);
      }
    });
  }
}
