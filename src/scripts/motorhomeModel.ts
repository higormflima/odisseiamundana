// Carrega o modelo 3D somente quando a seção se aproxima da tela; a cena e o three.js ficam em outro chunk.
export function initMotorhomeModels() {
  document.querySelectorAll<HTMLElement>('[data-motorhome-model]').forEach((root) => {
    const host = root.querySelector<HTMLElement>('[data-model-canvas]');
    if (!host) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      mount(root, host).catch((error) => {
        console.error('Falha ao carregar o modelo 3D:', error);
        root.classList.remove('is-loading');
        root.classList.add('is-unavailable');
      });
    }, { rootMargin: '200px' });
    observer.observe(host);
  });
}

async function mount(root: HTMLElement, host: HTMLElement) {
  root.classList.add('is-loading');
  const data = JSON.parse(root.querySelector('[data-model-data]')?.textContent ?? 'null');
  if (!data) throw new Error('Dados do modelo 3D ausentes.');
  const { mountModel } = await import('./motorhomeModelScene');
  await mountModel(root, host, data);
  for (const control of root.querySelectorAll<HTMLElement>('[data-model-controls]')) control.hidden = false;
  root.classList.remove('is-loading');
  root.classList.add('is-ready');
}
