import { pageLang } from '../i18n/config.ts';
import { getCourseText } from '../i18n/course.ts';

const STORAGE_KEY = 'odisseia-course-electrical-progress';

/** Lê a lista salva e descarta valores que não sejam aulas do curso. */
export function parseProgress(raw: string | null, lessonIds: readonly string[]): Set<string> {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]');
    return new Set(Array.isArray(saved) ? lessonIds.filter((id) => saved.includes(id)) : []);
  } catch {
    return new Set();
  }
}

export function initCourseProgress() {
  let storage: Storage;
  try {
    storage = window.localStorage;
    storage.getItem(STORAGE_KEY);
  } catch {
    return; // Navegador sem armazenamento: o bloco continua oculto.
  }

  const t = getCourseText(pageLang()).progress;
  for (const root of document.querySelectorAll<HTMLElement>('[data-course-progress]')) {
    if (root.dataset.ready) continue;
    root.dataset.ready = 'true';
    const lessonIds = (root.dataset.lessons ?? '').split(' ').filter(Boolean);
    const lessonId = root.dataset.lesson;
    const toggle = root.querySelector<HTMLButtonElement>('[data-progress-toggle]');
    const label = root.querySelector<HTMLElement>('[data-progress-label]');
    const text = root.querySelector<HTMLElement>('[data-progress-text]');
    const bar = root.querySelector<HTMLProgressElement>('[data-progress-bar]');

    const render = () => {
      const done = parseProgress(storage.getItem(STORAGE_KEY), lessonIds);
      if (text) {
        text.textContent = done.size === lessonIds.length
          ? t.complete(lessonIds.length)
          : t.count(done.size, lessonIds.length);
      }
      if (bar) bar.value = done.size;
      if (toggle && lessonId) {
        toggle.setAttribute('aria-pressed', String(done.has(lessonId)));
        if (label) label.textContent = done.has(lessonId) ? t.done : t.mark;
      }
      for (const card of document.querySelectorAll<HTMLElement>('[data-lesson-card]')) {
        const finished = done.has(card.dataset.lessonCard ?? '');
        card.classList.toggle('is-done', finished);
        card.querySelector('[data-lesson-done]')?.toggleAttribute('hidden', !finished);
      }
    };

    toggle?.addEventListener('click', () => {
      if (!lessonId) return;
      const done = parseProgress(storage.getItem(STORAGE_KEY), lessonIds);
      if (!done.delete(lessonId)) done.add(lessonId);
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify([...done]));
      } catch {
        return;
      }
      render();
    });
    window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) render(); });
    render();
    root.hidden = false;
  }
}
