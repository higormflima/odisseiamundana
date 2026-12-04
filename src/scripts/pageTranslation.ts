import {
  formatProgress,
  isTranslatableText,
  languagePreferenceKey,
  skippedAncestorSelector,
  sourceLanguage,
  splitSurroundingWhitespace,
  targetLanguage,
  translatableAttributes,
} from '../lib/pageTranslation.mjs';

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface BrowserTranslator {
  translate(text: string): Promise<string>;
  destroy?(): void;
}

interface TranslatorFactory {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
    monitor?: (monitor: EventTarget) => void;
  }): Promise<BrowserTranslator>;
}

type LanguageState = 'pt' | 'translating' | 'en';

interface TranslatedValue {
  original: string;
  translated: string;
}

// Translator API (Chrome 138+ e Edge 148+ no computador): a tradução roda no próprio aparelho.
const translatorFactory = (globalThis as { Translator?: TranslatorFactory }).Translator;
const languagePair = { sourceLanguage, targetLanguage };
const textRecords = new Map<Text, TranslatedValue>();
const attributeRecords = new Map<Element, Map<string, TranslatedValue>>();
const translationCache = new Map<string, Promise<string>>();
const pendingRoots = new Set<Node>();
const switchers = [...document.querySelectorAll<HTMLElement>('[data-language-switcher]')];
const originalDocumentLanguage = document.documentElement.lang;
const originalDocumentTitle = document.title;

let translator: BrowserTranslator | undefined;
let observer: MutationObserver | undefined;
let generation = 0;
let pendingTimer: number | undefined;
let state: LanguageState = 'pt';

function readPreference() {
  try {
    return window.localStorage.getItem(languagePreferenceKey);
  } catch {
    return null;
  }
}

function writePreference(language: string | null) {
  try {
    if (language) window.localStorage.setItem(languagePreferenceKey, language);
    else window.localStorage.removeItem(languagePreferenceKey);
  } catch {
    // Sem armazenamento disponível, a escolha vale só para esta página.
  }
}

function isSkipped(element: Element | null) {
  return !element || Boolean(element.closest(skippedAncestorSelector));
}

function translateString(core: string) {
  let pending = translationCache.get(core);
  if (!pending) {
    pending = translator!.translate(core).catch(() => core);
    translationCache.set(core, pending);
  }
  return pending;
}

type TranslationTask = () => Promise<void>;

function collectTasks(root: Node, currentGeneration: number): TranslationTask[] {
  const tasks: TranslationTask[] = [];

  const addText = (node: Text) => {
    if (isSkipped(node.parentElement)) return;
    const record = textRecords.get(node);
    if (record && node.data === record.translated) return;
    const original = node.data;
    if (!isTranslatableText(original)) return;
    tasks.push(async () => {
      const { leading, core, trailing } = splitSurroundingWhitespace(original);
      const translated = `${leading}${await translateString(core)}${trailing}`;
      if (currentGeneration !== generation || node.data !== original) return;
      textRecords.set(node, { original, translated });
      node.data = translated;
    });
  };

  const addAttributes = (element: Element) => {
    if (isSkipped(element)) return;
    for (const name of translatableAttributes) {
      const original = element.getAttribute(name);
      if (original === null) continue;
      const record = attributeRecords.get(element)?.get(name);
      if (record && original === record.translated) continue;
      if (!isTranslatableText(original)) continue;
      tasks.push(async () => {
        const translated = await translateString(original.trim());
        if (currentGeneration !== generation || element.getAttribute(name) !== original) return;
        const records = attributeRecords.get(element) ?? new Map<string, TranslatedValue>();
        records.set(name, { original, translated });
        attributeRecords.set(element, records);
        element.setAttribute(name, translated);
      });
    }
  };

  if (root instanceof Text) {
    addText(root);
    return tasks;
  }
  if (!(root instanceof Element) || !root.isConnected) return tasks;

  addAttributes(root);
  const selector = translatableAttributes.map((name) => `[${name}]`).join(', ');
  root.querySelectorAll(selector).forEach(addAttributes);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) addText(node as Text);
  return tasks;
}

async function runTasks(tasks: TranslationTask[], onProgress?: (done: number, total: number) => void) {
  let done = 0;
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      await tasks[next++]();
      done += 1;
      onProgress?.(done, tasks.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, tasks.length) }, worker));
}

function flushPendingRoots() {
  pendingTimer = undefined;
  const currentGeneration = generation;
  const roots = [...pendingRoots];
  pendingRoots.clear();
  void runTasks(roots.flatMap((root) => collectTasks(root, currentGeneration)));
}

function watchDynamicContent() {
  observer?.disconnect();
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') mutation.addedNodes.forEach((node) => pendingRoots.add(node));
      else pendingRoots.add(mutation.target);
    }
    pendingTimer ??= window.setTimeout(flushPendingRoots, 50);
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: translatableAttributes,
  });
}

function restoreOriginal() {
  generation += 1;
  observer?.disconnect();
  observer = undefined;
  if (pendingTimer !== undefined) window.clearTimeout(pendingTimer);
  pendingTimer = undefined;
  pendingRoots.clear();
  textRecords.forEach((record, node) => {
    if (node.data === record.translated) node.data = record.original;
  });
  attributeRecords.forEach((records, element) => {
    records.forEach((record, name) => {
      if (element.getAttribute(name) === record.translated) element.setAttribute(name, record.original);
    });
  });
  textRecords.clear();
  attributeRecords.clear();
  document.documentElement.lang = originalDocumentLanguage;
  document.title = originalDocumentTitle;
}

function setState(next: LanguageState) {
  state = next;
  for (const switcher of switchers) {
    switcher.dataset.state = next;
    switcher.querySelector('[data-language-option="pt"]')?.setAttribute('aria-pressed', String(next === 'pt'));
    switcher.querySelector('[data-language-option="en"]')?.setAttribute('aria-pressed', String(next !== 'pt'));
  }
}

function setStatus(message: string) {
  for (const switcher of switchers) {
    const status = switcher.querySelector<HTMLElement>('[data-language-status]');
    if (status) status.textContent = message;
  }
}

function showHelp(show: boolean) {
  for (const switcher of switchers) {
    const help = switcher.querySelector<HTMLElement>('[data-language-help]');
    if (help) help.hidden = !show;
  }
}

function openPanel(switcher: HTMLElement) {
  for (const other of switchers) closePanel(other);
  const panel = switcher.querySelector<HTMLElement>('[data-language-panel]');
  if (panel) panel.hidden = false;
  switcher.querySelector('[data-language-option="en"]')?.setAttribute('aria-expanded', 'true');
}

function closePanel(switcher: HTMLElement) {
  const panel = switcher.querySelector<HTMLElement>('[data-language-panel]');
  if (panel) panel.hidden = true;
  switcher.querySelector('[data-language-option="en"]')?.setAttribute('aria-expanded', 'false');
}

function showBrowserInstructions(switcher: HTMLElement, message: string) {
  setStatus(message);
  showHelp(true);
  openPanel(switcher);
}

// Alguns navegadores expõem a API sem responder a availability(); sem resposta, tratamos como indisponível.
function checkAvailability(): Promise<Availability> {
  return Promise.race([
    translatorFactory!.availability(languagePair).catch((): Availability => 'unavailable'),
    new Promise<Availability>((resolve) => window.setTimeout(() => resolve('unavailable'), 5000)),
  ]);
}

async function getTranslator(onDownload: (loaded: number) => void) {
  if (translator) return translator;
  translator = await translatorFactory!.create({
    ...languagePair,
    monitor(monitor) {
      monitor.addEventListener('downloadprogress', (event) => {
        onDownload((event as ProgressEvent).loaded);
      });
    },
  });
  return translator;
}

async function translatePage() {
  const currentGeneration = ++generation;
  setState('translating');
  showHelp(false);
  await getTranslator((loaded) => {
    setStatus(`Downloading the translation model… ${Math.round(loaded * 100)}%`);
  });
  if (currentGeneration !== generation) return;

  document.documentElement.lang = targetLanguage;
  watchDynamicContent();
  translateString(originalDocumentTitle).then((title) => {
    if (currentGeneration === generation) document.title = title;
  });
  await runTasks(collectTasks(document.body, currentGeneration), (done, total) => {
    if (currentGeneration === generation) setStatus(formatProgress(done, total));
  });
  if (currentGeneration !== generation) return;

  setState('en');
  setStatus('Translated automatically on your device. The original text is in Brazilian Portuguese.');
}

async function chooseEnglish(switcher: HTMLElement) {
  if (state !== 'pt') {
    openPanel(switcher);
    return;
  }
  if (!translatorFactory) {
    showBrowserInstructions(switcher, 'This browser cannot translate the page from here.');
    return;
  }
  setStatus('Preparing the translation…');
  showHelp(false);
  openPanel(switcher);
  try {
    if (await checkAvailability() === 'unavailable') {
      showBrowserInstructions(switcher, 'Portuguese to English translation is not available in this browser.');
      return;
    }
    writePreference(targetLanguage);
    await translatePage();
  } catch {
    restoreOriginal();
    setState('pt');
    writePreference(null);
    showBrowserInstructions(switcher, 'The translation could not be completed.');
  }
}

function choosePortuguese() {
  restoreOriginal();
  setState('pt');
  writePreference(null);
  setStatus('');
  showHelp(false);
  switchers.forEach(closePanel);
}

for (const switcher of switchers) {
  switcher.querySelector('[data-language-option="en"]')?.addEventListener('click', () => {
    void chooseEnglish(switcher);
  });
  switcher.querySelector('[data-language-option="pt"]')?.addEventListener('click', choosePortuguese);
  switcher.querySelector('[data-language-close]')?.addEventListener('click', () => closePanel(switcher));
  switcher.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !switcher.querySelector<HTMLElement>('[data-language-panel]')?.hidden) {
      closePanel(switcher);
      switcher.querySelector<HTMLElement>('[data-language-option="en"]')?.focus();
      event.stopPropagation();
    }
  });
}

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Node)) return;
  for (const switcher of switchers) if (!switcher.contains(event.target)) closePanel(switcher);
});

// Mantém o inglês ao navegar, quando o modelo já está no aparelho e não exige novo download.
// Só vale para páginas sem versão em inglês publicada (seletor em modo de tradução).
if (switchers.length && translatorFactory && readPreference() === targetLanguage) {
  checkAvailability()
    .then((availability) => (availability === 'available' ? translatePage() : writePreference(null)))
    .catch(() => {
      restoreOriginal();
      setState('pt');
    });
}
