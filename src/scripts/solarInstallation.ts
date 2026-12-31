import type { Lang } from '../i18n/config.ts';
import { solarTerm } from '../i18n/solar.ts';
import { buildElectricalSystem } from '../lib/solar/installation.ts';
import {
  activeConditions, buildInstallationInput, circuitFieldKey, needsRunningPower, planCircuits, shortLoadName,
} from '../lib/solar/installation-form.ts';
import type { FieldCondition, InstallationConditionContext, InstallationContext, InstallationLoad } from '../lib/solar/installation-form.ts';
import { buildDiagramSheets, sheetToSvg } from '../lib/solar/single-line-diagram.ts';
import type { DiagramSheet } from '../lib/solar/single-line-diagram.ts';
import { buildVisualDiagram, partHtml } from '../lib/solar/visual-diagram.ts';
import type { VisualDiagram } from '../lib/solar/visual-diagram.ts';

type Field = HTMLInputElement | HTMLSelectElement;
export type DiagramResult = { sheets: DiagramSheet[]; visual: VisualDiagram; message?: undefined } | { sheets?: undefined; visual?: undefined; message: string };

/** Etapa "Instalação": mostra os campos que se aplicam, monta a lista de circuitos e gera o diagrama. */
export function initSolarInstallation(root: HTMLElement, lang: Lang, readContext: () => InstallationConditionContext) {
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const step = root.querySelector<HTMLElement>('[data-installation-step]')!;
  const wrapper = step.querySelector<HTMLElement>('[data-installation-fields]')!;
  const list = step.querySelector<HTMLUListElement>('[data-installation-circuits]')!;
  const toggle = step.querySelector<HTMLInputElement>('[data-field-key="installation"]')!;
  /** Respostas da lista de circuitos, mantidas mesmo quando a carga sai da lista. */
  const circuitValues: Record<string, string> = {};

  const fieldsIn = (parent: HTMLElement) => Array.from(parent.querySelectorAll<Field>('[data-field-key]'));
  const readValues = () => ({
    ...circuitValues,
    ...Object.fromEntries(fieldsIn(step).filter((field) => !field.closest('[data-installation-circuits]'))
      .map((field) => [field.dataset.fieldKey!, field instanceof HTMLInputElement && field.type === 'checkbox' ? field.checked : field.value])),
  });

  function control(item: InstallationLoad, key: 'join' | 'length' | 'fuse' | 'use' | 'power', text: string, unit?: string, options?: Array<[string, string]>) {
    const label = document.createElement('label');
    label.className = 'solar-field';
    const caption = document.createElement('span');
    caption.textContent = text;
    const field = document.createElement(options ? 'select' : 'input');
    if (field instanceof HTMLSelectElement) field.append(...options!.map(([value, name]) => new Option(name, value)));
    else Object.assign(field, { type: 'number', min: '0.01', step: 'any', required: key === 'length' });
    field.dataset.fieldKey = circuitFieldKey(item.load.id, key);
    field.setAttribute('aria-label', `${item.name}: ${text}`);
    const saved = circuitValues[field.dataset.fieldKey];
    if (saved !== undefined && (!options || options.some(([value]) => value === saved))) field.value = saved;
    const wrap = document.createElement('span');
    wrap.className = 'solar-field-control';
    wrap.append(field);
    if (unit) {
      const suffix = document.createElement('span');
      suffix.textContent = unit;
      wrap.append(suffix);
    }
    label.append(caption, wrap);
    return label;
  }

  function renderCircuits(loads: readonly InstallationLoad[]) {
    const roots = new Set((['dc', 'ac'] as const).flatMap((supply) => planCircuits(loads, circuitValues, supply).map(({ root: item }) => item.load.id)));
    list.replaceChildren(...loads.map((item, index) => {
      const { load, name } = item;
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = `${name}${load.quantity > 1 ? ` × ${load.quantity}` : ''}`;
      const kind = document.createElement('small');
      kind.textContent = load.supply === 'dc' ? tr('Corrente contínua', 'Direct current') : tr('Corrente alternada', 'Alternating current');
      const grid = document.createElement('div');
      grid.className = 'solar-custom-grid';
      const earlier = loads.slice(0, index).filter((other) => other.load.supply === load.supply);
      if (earlier.length > 0) {
        grid.append(control(item, 'join', tr('Circuito', 'Circuit'), undefined, [
          ['', tr('Circuito próprio', 'Own circuit')],
          ...earlier.map((other): [string, string] => [other.load.id, tr(`Junto com ${shortLoadName(other.name)}`, `Together with ${shortLoadName(other.name)}`)]),
        ]));
      }
      if (roots.has(load.id)) {
        grid.append(control(item, 'length', tr('Distância até o quadro', 'Distance to the panel'), 'm'));
        grid.append(load.supply === 'dc'
          ? control(item, 'fuse', tr('Fusível indicado no manual (opcional)', 'Fuse given in the manual (optional)'), 'A')
          : control(item, 'use', tr('Uso do circuito', 'Circuit use'), undefined, [['', tr('Tomadas e aparelhos', 'Sockets and appliances')], ['lighting', tr('Só iluminação', 'Lighting only')]]));
      }
      if (needsRunningPower(load)) {
        grid.append(control(item, 'power', tr('Potência em funcionamento, por unidade (opcional)', 'Running power per unit (optional)'), 'W'));
      }
      row.append(title, kind, grid);
      return row;
    }));
  }

  /** Mostra só o que se aplica; campos escondidos ficam desativados e fora da validação. */
  function updateFields() {
    const context = readContext();
    const enabled = toggle.checked;
    const conditions = activeConditions(readValues(), context);
    wrapper.hidden = !enabled;
    wrapper.querySelectorAll<HTMLElement>('[data-installation-when]').forEach((element) => {
      element.hidden = !conditions.has(element.dataset.installationWhen as FieldCondition);
    });
    step.querySelector<HTMLElement>('[data-installation-solar-note]')!.hidden = context.solar;
    fieldsIn(wrapper).forEach((field) => { field.disabled = !enabled || field.closest('[hidden]:not([data-step-panel])') !== null; });
  }

  function refresh() {
    renderCircuits(readContext().loads);
    updateFields();
  }

  const onChange = (event: Event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return;
    const key = field.dataset.fieldKey;
    if (!key) return;
    if (key.startsWith('circuit:')) circuitValues[key] = field.value;
    if (key.endsWith(':join')) {
      refresh();
      fieldsIn(list).find((other) => other.dataset.fieldKey === key)?.focus();
    } else if (field instanceof HTMLInputElement && field.type === 'checkbox') updateFields();
  };
  step.addEventListener('input', onChange);
  step.addEventListener('change', onChange);

  return {
    refresh,
    enabled: () => toggle.checked,
    /** Recupera as respostas da lista, que ainda não existe quando o formulário salvo é aplicado. */
    restore(fields: Record<string, string | boolean>) {
      for (const [key, value] of Object.entries(fields)) {
        if (key.startsWith('circuit:') && typeof value === 'string') circuitValues[key] = value;
      }
    },
    build(context: InstallationContext, projectName: string): DiagramResult {
      const { input, missing } = buildInstallationInput(readValues(), context, lang);
      if (!input) {
        return { message: tr(`O diagrama ainda não foi gerado. Volte à etapa Instalação e revise: ${missing.join('; ')}.`, `The diagram has not been generated yet. Go back to the Installation step and review: ${missing.join('; ')}.`) };
      }
      const now = new Date();
      const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
      try {
        const system = buildElectricalSystem(input);
        return { sheets: buildDiagramSheets(system, { projectName, date }, lang), visual: buildVisualDiagram(system, { projectName }, lang) };
      } catch (error) {
        if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
        return { message: tr(`Não foi possível gerar o diagrama: ${error.message}`, 'The diagram could not be generated. Review the values in the Installation step.') };
      }
    },
  };
}

/** Mostra o diagrama simples; tocar em uma peça, ou usar o teclado, explica o que ela faz. */
export function renderVisualDiagram(root: HTMLElement, visual: VisualDiagram | undefined, lang: Lang) {
  root.hidden = !visual;
  if (!visual) return;
  const stage = root.querySelector<HTMLElement>('[data-visual-stage]')!;
  const detail = root.querySelector<HTMLElement>('[data-visual-detail]')!;
  const alerts = root.querySelector<HTMLElement>('[data-visual-alerts]')!;
  // Todo texto do usuário é escapado em buildVisualDiagram e partHtml.
  stage.innerHTML = visual.svg;
  stage.setAttribute('aria-label', visual.title);
  detail.textContent = solarTerm(lang, 'Toque em uma peça do desenho para saber o que ela faz.', 'Tap a part of the drawing to learn what it does.');
  alerts.hidden = visual.alerts.length === 0;
  alerts.querySelector('ul')!.replaceChildren(...visual.alerts.map((alert) => Object.assign(document.createElement('li'), { textContent: alert })));
  root.querySelector<HTMLElement>('[data-visual-parts]')!.replaceChildren(...visual.parts.map((part) => Object.assign(document.createElement('li'), { innerHTML: partHtml(part) })));

  stage.querySelector('svg')!.setAttribute('role', 'group');
  for (const part of visual.parts) {
    const group = stage.querySelector<SVGGElement>(`[data-part="${part.id}"]`)!;
    const select = () => {
      stage.querySelector('[data-part][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      group.setAttribute('aria-pressed', 'true');
      detail.innerHTML = partHtml(part);
    };
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', part.title);
    group.setAttribute('aria-pressed', 'false');
    group.addEventListener('click', select);
    group.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      select();
    });
  }
}

/** Mostra as folhas na página, cada uma com rolagem própria em telas pequenas. */
export function renderDiagramSheets(container: HTMLElement, sheets: DiagramSheet[]) {
  container.replaceChildren(...sheets.map((sheet) => {
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = sheet.title;
    const stage = document.createElement('div');
    stage.className = 'solar-diagram-stage';
    stage.tabIndex = 0;
    stage.setAttribute('role', 'region');
    stage.setAttribute('aria-label', sheet.title);
    // Todo texto do usuário é escapado em sheetToSvg.
    stage.innerHTML = sheetToSvg(sheet);
    figure.append(caption, stage);
    return figure;
  }));
}
