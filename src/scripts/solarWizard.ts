import type { BatteryCapacityParameters, BatteryChemistry, ElectricalLoad } from '../lib/solar/calculations.ts';
import {
  agmBatteryReference,
  batteryCatalog,
  buildEquipmentLoad,
  equipmentCategories,
  equipmentCatalog,
  inverterCatalog,
  initialInverterScenario,
  loadProfiles,
  solarCoverageDefaults,
  solarResourceCountries,
} from '../lib/solar/catalogs.ts';
import {
  calculateBatteryCapacity,
  calculateDailyConsumption,
  calculateSolarCoverage,
} from '../lib/solar/calculations.ts';
import { buildSolarReport } from '../lib/solar/report.ts';
import type { SolarReportSolarInput } from '../lib/solar/report.ts';
import { describeBatteryBank, describeChargeControllers, presentSolarReport } from '../lib/solar/report-presentation.ts';
import type { SolarReportDocument } from '../lib/solar/report-presentation.ts';
import { createSolarPdfPreview } from '../lib/solar/pdf-preview.ts';
import { createSolarReportWorkbook } from '../lib/solar/report-xlsx.ts';
import { applyFields, clearStoredState, collectFields, readStoredState, writeStoredState } from './solarWizardStorage.ts';
import { visualToHtml } from '../lib/solar/visual-diagram.ts';
import { initSolarInstallation, renderDiagramSheets, renderVisualDiagram } from './solarInstallation.ts';
import type { DiagramResult } from './solarInstallation.ts';
import { pageLang } from '../i18n/config.ts';
import { intlLocale } from '../i18n/format.ts';
import { batteryProfileName, categoryLabel as localizeCategoryLabel, countryName, equipmentName, getSolarText, profileNames, solarTerm, validationMessage } from '../i18n/solar.ts';

type CustomLoadEntry = { name: string; categoryId: string; load: ElectricalLoad };

const solarApplicationVersion = '0.4.0';
export function initSolarWizard(root: HTMLElement): void {
  const lang = pageLang();
  const text = getSolarText(lang);
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const localizeValidation = (field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    field.setCustomValidity('');
    if (field.willValidate && !field.validity.valid) field.setCustomValidity(validationMessage(field, lang));
  };
  const get = <T extends HTMLElement>(selector: string): T => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
    return element;
  };
  const pdfPreview = createSolarPdfPreview(get<HTMLDialogElement>('[data-pdf-preview]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-step-panel]'));
  const progressItems = Array.from(root.querySelectorAll<HTMLElement>('[data-progress-item]'));
  const stepStatus = get<HTMLElement>('[data-step-status]');
  const form = get<HTMLFormElement>('[data-solar-form]');
  const customLoads: CustomLoadEntry[] = [];
  let activeStep = 0;
  let customLoadNumber = 0;
  let preparedPdfUrl: string | undefined;
  let preparedPdfFile: File | undefined;
  let pdfGeneration = 0;
  let lastReportDocument: SolarReportDocument | undefined;
  let diagram: DiagramResult | undefined;
  let restoring = false;
  let summaryBusEnergyWh: number | undefined;
  let summaryParallelCount = 1;
  let saveTimer: number | undefined;

  const installation = initSolarInstallation(root, lang, () => ({
    loads: getInstallationLoads(), solar: solarEnabled(), parallel: summaryParallelCount > 1,
  }));

  function scheduleSave() {
    if (restoring) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      writeStoredState<CustomLoadEntry>({ activeStep, fields: collectFields(form), customLoads });
    }, 300);
  }

  const format = (value: number, maximumFractionDigits = 1) =>
    new Intl.NumberFormat(intlLocale(lang), { maximumFractionDigits }).format(value);
  const numeric = (selector: string): number | undefined => {
    const raw = get<HTMLInputElement | HTMLSelectElement>(selector).value.trim();
    if (!raw) return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };
  const systemVoltage = (): 12 | 24 =>
    get<HTMLInputElement>('input[name="systemVoltageV"]:checked').value === '24' ? 24 : 12;
  const selectedChemistry = (): BatteryChemistry => {
    const value = get<HTMLInputElement>('input[name="batteryChemistry"]:checked').value;
    if (value !== 'lead-acid' && value !== 'lifepo4' && value !== 'agm') throw new TypeError(tr('Tecnologia de bateria não suportada.', 'Unsupported battery technology.'));
    return value;
  };

  function setPanel(panelIndex: number) {
    if (panelIndex !== panels.length - 1) clearPreparedPdf();
    activeStep = panelIndex;
    root.dataset.reportVisible = String(activeStep === panels.length - 1);
    panels.forEach((panel, index) => {
      panel.hidden = index !== activeStep;
    });
    progressItems.forEach((item, index) => {
      if (index === activeStep) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    get<HTMLElement>('[data-progress-count]').textContent = text.stepCount(activeStep + 1, panels.length);
    get<HTMLButtonElement>('[data-step-back]').disabled = activeStep === 0;
    get<HTMLButtonElement>('[data-step-next]').hidden = activeStep === panels.length - 1;
    get<HTMLButtonElement>('[data-step-next]').textContent =
      activeStep === panels.length - 2 ? text.generateReport : text.next;
    stepStatus.textContent = '';
    updateSummary();
    installation.refresh();
    scheduleSave();
    if (activeStep === panels.length - 1) renderReport();
    if (activeStep > 0) panels[activeStep].querySelector<HTMLElement>('legend')?.focus();
  }

  function validatePanel(): boolean {
    const panel = panels[activeStep];
    const fields = Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'));
    fields.forEach(localizeValidation);
    const invalid = fields.find((field) => !field.disabled && !field.checkValidity());
    if (invalid) {
      invalid.closest('details')?.setAttribute('open', '');
      invalid.reportValidity();
      return false;
    }
    if (panels[activeStep].hasAttribute('data-loads-step') && getCompatibleLoads().length === 0) {
      stepStatus.textContent = tr('Adicione ao menos uma carga compatível com a tensão escolhida para calcular o consumo.', 'Add at least one load compatible with the selected voltage to calculate consumption.');
      return false;
    }
    return true;
  }

  /** Como um item do catálogo entra no banco atual: direto, por conversor 24→12 V ou não entra. */
  function catalogItemMode(item: (typeof equipmentCatalog)[number]): 'native' | 'converter' | 'incompatible' {
    const voltage = systemVoltage();
    if (item.applicableSystemVoltagesV.includes(voltage)) return 'native';
    if (voltage === 24 && item.defaultLoad.supply === 'dc' && item.applicableSystemVoltagesV.includes(12)
      && get<HTMLInputElement>('[data-dc-converter]').checked) return 'converter';
    return 'incompatible';
  }

  function getCompatibleLoads(): ElectricalLoad[] {
    const catalogLoads = equipmentCatalog.flatMap((item) => {
      const card = root.querySelector<HTMLElement>(`[data-equipment-id="${item.id}"]`);
      const choice = card?.querySelector<HTMLInputElement>('[data-catalog-choice]');
      const quantity = card?.querySelector<HTMLInputElement>('[data-catalog-quantity]');
      const mode = catalogItemMode(item);
      if (!choice?.checked || mode === 'incompatible' || !quantity) return [];
      const kind = item.defaultLoad.basis.kind;
      const scope = `[data-equipment-id="${item.id}"]`;
      const usage = kind === 'power-time' || kind === 'compressor-cycle' ? {
        powerW: numeric(`${scope} [data-catalog-power]`) ?? Number.NaN,
        hoursPerDay: numeric(`${scope} [data-catalog-hours]`) ?? Number.NaN,
        ...(kind === 'compressor-cycle' ? { dutyCycle: (numeric(`${scope} [data-catalog-duty]`) ?? Number.NaN) / 100 } : {}),
      } : undefined;
      const load = buildEquipmentLoad(item, Number(quantity.value), usage);
      return [mode === 'converter'
        ? { ...load, dcConverterEfficiency: (numeric('[data-dc-converter-efficiency]') ?? Number.NaN) / 100 }
        : load];
    });
    return [...catalogLoads, ...customLoads.map(({ load }) => load)];
  }

  function getInstallationLoads() {
    return getCompatibleLoads().map((load) => {
      const catalogItem = equipmentCatalog.find((item) => item.id === load.id);
      return { load, name: catalogItem ? equipmentName(lang, catalogItem) : customLoads.find((entry) => entry.load.id === load.id)?.name ?? load.id };
    });
  }

  function renderSelectedLoads() {
    const list = get<HTMLUListElement>('[data-selected-loads]');
    list.replaceChildren();
    customLoads.forEach((entry, index) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = entry.name;
      const quantityLabel = document.createElement('label');
      quantityLabel.textContent = `${tr('Quantidade', 'Quantity')} `;
      const quantityInput = document.createElement('input');
      quantityInput.type = 'number';
      quantityInput.min = '1';
      quantityInput.step = '1';
      quantityInput.value = String(entry.load.quantity);
      quantityInput.setAttribute('aria-label', tr(`Quantidade de ${entry.name}`, `Quantity of ${entry.name}`));
      quantityInput.addEventListener('input', () => {
        entry.load.quantity = Number(quantityInput.value);
        updateSummary();
      });
      quantityLabel.append(quantityInput);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'solar-remove-load';
      remove.textContent = tr('Remover', 'Remove');
      remove.setAttribute('aria-label', tr(`Remover ${entry.name}`, `Remove ${entry.name}`));
      remove.addEventListener('click', () => {
        customLoads.splice(index, 1);
        renderSelectedLoads();
        updateInverterFields();
        updateSummary();
      });
      li.append(text, quantityLabel, remove);
      list.append(li);
    });
    scheduleSave();
  }

  function normalizeSearch(text: string): string {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function updateCatalogChoices() {
    const voltage = systemVoltage();
    const query = normalizeSearch(get<HTMLInputElement>('[data-catalog-search]').value);
    const terms = query.split(/\s+/).filter(Boolean);
    const converterPanel = get<HTMLElement>('[data-dc-converter-panel]');
    const converterOn = voltage === 24 && get<HTMLInputElement>('[data-dc-converter]').checked;
    converterPanel.hidden = voltage !== 24;
    get<HTMLInputElement>('[data-dc-converter]').disabled = voltage !== 24;
    get<HTMLElement>('[data-dc-converter-fields]').hidden = !converterOn;
    get<HTMLInputElement>('[data-dc-converter-efficiency]').disabled = !converterOn;
    const unchecked: string[] = [];
    let unavailable = 0;
    equipmentCatalog.forEach((item) => {
      const card = root.querySelector<HTMLElement>(`[data-equipment-id="${item.id}"]`);
      const choice = card?.querySelector<HTMLInputElement>('[data-catalog-choice]');
      const quantity = card?.querySelector<HTMLInputElement>('[data-catalog-quantity]');
      if (!card || !choice || !quantity) return;
      const mode = catalogItemMode(item);
      const compatible = mode !== 'incompatible';
      if (!compatible && choice.checked) {
        choice.checked = false;
        unchecked.push(equipmentName(lang, item));
      }
      if (!compatible) unavailable += 1;
      const matches = terms.every((term) => (card.dataset.searchText ?? '').includes(term));
      card.hidden = !matches;
      card.classList.toggle('is-unavailable', !compatible);
      choice.disabled = !compatible;
      const active = compatible && choice.checked;
      quantity.disabled = !active;
      const fields = card.querySelector<HTMLElement>('[data-catalog-fields]');
      if (fields) fields.hidden = !choice.checked;
      card.querySelectorAll<HTMLInputElement>('[data-catalog-power], [data-catalog-hours], [data-catalog-duty]').forEach((field) => {
        field.disabled = !active;
      });
      const voltageNote = card.querySelector<HTMLElement>('[data-card-voltage-note]');
      if (voltageNote) {
        const only = item.applicableSystemVoltagesV.join('/');
        voltageNote.hidden = mode === 'native';
        voltageNote.textContent = mode === 'converter'
          ? tr(`Aparelho de ${only} V ligado pelo conversor 24→12 V; as perdas do conversor entram no consumo.`, `${only} V appliance connected through the 24→12 V converter; converter losses are included in consumption.`)
          : voltage === 24 && item.applicableSystemVoltagesV.includes(12) && item.defaultLoad.supply === 'dc'
            ? tr(`Só ${only} V. No banco de 24 V, ative o conversor 24→12 V acima ou escolha um modelo de 24 V.`, `${only} V only. On a 24 V bank, enable the 24→12 V converter above or choose a 24 V model.`)
            : tr(`Só ${only} V: não é compatível com o banco de ${voltage} V.`, `${only} V only: it is incompatible with the ${voltage} V bank.`);
      }
    });
    let visibleTotal = 0;
    root.querySelectorAll<HTMLDetailsElement>('[data-catalog-category]').forEach((category) => {
      const cards = Array.from(category.querySelectorAll<HTMLElement>('[data-catalog-equipment]'));
      const visible = cards.filter((card) => !card.hidden).length;
      const selected = cards.filter((card) => card.querySelector<HTMLInputElement>('[data-catalog-choice]')?.checked).length;
      visibleTotal += visible;
      category.hidden = terms.length > 0 && visible === 0;
      if (terms.length > 0 && visible > 0) category.open = true;
      const empty = category.querySelector<HTMLElement>('[data-category-empty]');
      if (empty) empty.hidden = visible > 0;
      const count = category.querySelector<HTMLElement>('[data-category-count]');
      const itemsLabel = `${visible} ${visible === 1 ? 'item' : tr('itens', 'items')}`;
      if (count) count.textContent = selected ? `${selected} ${selected === 1 ? tr('selecionado', 'selected') : tr('selecionados', 'selected')} · ${itemsLabel}` : itemsLabel;
    });
    get<HTMLElement>('[data-catalog-no-results]').hidden = visibleTotal > 0;
    const voltageNote = get<HTMLElement>('[data-catalog-voltage-note]');
    if (unchecked.length) {
      voltageNote.textContent = tr(`Desmarcamos ${unchecked.join('; ')}: ${unchecked.length === 1 ? 'esse modelo não é compatível' : 'esses modelos não são compatíveis'} com o banco de ${voltage} V.${voltage === 24 ? ' Para usar aparelhos de 12 V, ative o conversor 24→12 V.' : ''}`, `We cleared ${unchecked.join('; ')}: ${unchecked.length === 1 ? 'this model is incompatible' : 'these models are incompatible'} with the ${voltage} V bank.${voltage === 24 ? ' To use 12 V appliances, enable the 24→12 V converter.' : ''}`);
      voltageNote.dataset.uncheckedNotice = 'true';
    } else if (voltageNote.dataset.uncheckedNotice !== 'true') {
      voltageNote.textContent = unavailable
        ? tr(`${unavailable} ${unavailable === 1 ? 'modelo de fabricante aparece desabilitado' : 'modelos de fabricante aparecem desabilitados'} porque ${unavailable === 1 ? 'só existe' : 'só existem'} em outra tensão.`, `${unavailable} manufacturer ${unavailable === 1 ? 'model is disabled because it exists' : 'models are disabled because they exist'} at another voltage.`)
        : '';
    }
    renderSelectedLoads();
  }

  function clearCatalogVoltageNote() {
    const voltageNote = get<HTMLElement>('[data-catalog-voltage-note]');
    voltageNote.textContent = '';
    delete voltageNote.dataset.uncheckedNotice;
  }

  function applyLoadProfile(profileId: string) {
    const profile = loadProfiles.find((item) => item.id === profileId);
    if (!profile) return;
    const choices = Array.from(root.querySelectorAll<HTMLInputElement>('[data-catalog-choice]'));
    const profileName = lang === 'en' ? profileNames[profile.id] ?? profile.namePt : profile.namePt;
    if (choices.some((choice) => choice.checked)
      && !window.confirm(tr(`Substituir a seleção atual do catálogo pelo perfil “${profileName}”? Os equipamentos adicionados manualmente serão mantidos.`, `Replace the current catalog selection with the “${profileName}” profile? Manually added appliances will be kept.`))) return;
    const voltage = systemVoltage();
    const quantities = new Map(profile.items.map((item) => {
      const original = equipmentCatalog.find((equipment) => equipment.id === item.equipmentId);
      const useSubstitute = voltage === 24 && item.substituteAt24V && !original?.applicableSystemVoltagesV.includes(24);
      return [useSubstitute ? item.substituteAt24V as string : item.equipmentId, item.quantity];
    }));
    equipmentCatalog.forEach((item) => {
      const card = root.querySelector<HTMLElement>(`[data-equipment-id="${item.id}"]`);
      if (!card) return;
      const choice = card.querySelector<HTMLInputElement>('[data-catalog-choice]');
      const quantity = card.querySelector<HTMLInputElement>('[data-catalog-quantity]');
      if (!choice || !quantity) return;
      choice.checked = quantities.has(item.id);
      quantity.value = String(quantities.get(item.id) ?? 1);
      const basis = item.defaultLoad.basis;
      const power = card.querySelector<HTMLInputElement>('[data-catalog-power]');
      const hours = card.querySelector<HTMLInputElement>('[data-catalog-hours]');
      const duty = card.querySelector<HTMLInputElement>('[data-catalog-duty]');
      if (basis.kind === 'power-time') {
        if (power) power.value = String(basis.powerW);
        if (hours) hours.value = String(basis.hoursPerDay);
      } else if (basis.kind === 'compressor-cycle') {
        if (power) power.value = String(basis.runningPowerW);
        if (hours) hours.value = String(basis.operatingWindowHoursPerDay);
        if (duty) duty.value = String(basis.dutyCycle * 100);
      }
    });
    root.querySelectorAll<HTMLDetailsElement>('[data-catalog-category]').forEach((category) => {
      category.open = Array.from(category.querySelectorAll<HTMLInputElement>('[data-catalog-choice]')).some((choice) => choice.checked);
    });
    updateCatalogChoices();
    updateInverterFields();
    updateSummary();
    scheduleSave();
    const unavailable = [...quantities.keys()].filter((equipmentId) => {
      const item = equipmentCatalog.find((equipment) => equipment.id === equipmentId);
      return !item || catalogItemMode(item) === 'incompatible';
    });
    get<HTMLElement>('[data-profile-status]').textContent = unavailable.length
      ? tr(`Perfil “${profileName}” aplicado. ${unavailable.length} ${unavailable.length === 1 ? 'item ficou de fora' : 'itens ficaram de fora'} por não ser compatível com o banco de ${systemVoltage()} V.`, `Profile “${profileName}” applied. ${unavailable.length} ${unavailable.length === 1 ? 'item was excluded' : 'items were excluded'} because ${unavailable.length === 1 ? 'it is' : 'they are'} incompatible with the ${systemVoltage()} V bank.`)
      : tr(`Perfil “${profileName}” aplicado. Ajuste os valores à sua rotina.`, `Profile “${profileName}” applied. Adjust the values for your routine.`);
  }

  function updateLoadTotal() {
    const node = get<HTMLElement>('[data-load-total]');
    const loads = getCompatibleLoads();
    if (!loads.length) {
      node.textContent = tr('Nenhum equipamento selecionado', 'No equipment selected');
      return;
    }
    try {
      const total = loads.reduce((sum, load) =>
        sum + calculateDailyConsumption([load], systemVoltage(), 1, 0, 0).loads[0].applianceEnergyWhPerDay, 0);
      node.textContent = tr(`${loads.length} ${loads.length === 1 ? 'equipamento' : 'equipamentos'} · ${format(total)} Wh/dia antes das perdas do inversor`, `${loads.length} ${loads.length === 1 ? 'appliance' : 'appliances'} · ${format(total)} Wh/day before inverter losses`);
    } catch {
      node.textContent = tr(`${loads.length} ${loads.length === 1 ? 'equipamento' : 'equipamentos'} · revise os valores informados`, `${loads.length} ${loads.length === 1 ? 'appliance' : 'appliances'} · review the entered values`);
    }
  }

  function updateHsp() {
    const country = get<HTMLSelectElement>('[data-country]').value;
    const hsp = get<HTMLInputElement>('[data-hsp]');
    const countryRecord = solarResourceCountries.find((item) => item.countryIso3 === country);
    if (country === 'manual') {
      hsp.value = '';
      get<HTMLElement>('[data-hsp-status]').textContent = tr('Informe a HSP de uma fonte ou local de referência. O aplicativo não estima esse valor.', 'Enter PSH from a reference source or location. The app does not estimate this value.');
    } else if (countryRecord) {
      hsp.value = String(countryRecord.peakSunHours);
      get<HTMLElement>('[data-hsp-status]').textContent = tr('Média nacional anual do catálogo. Para viajar no inverno ou em regiões de pouco sol, informe um valor menor.', 'Annual national catalog average. For winter travel or low-sun regions, enter a lower value.');
    }
    updateSummary();
  }

  function updateCustomBasis() {
    const basis = get<HTMLSelectElement>('[data-custom-basis]').value;
    root.querySelectorAll<HTMLElement>('[data-basis-fields]').forEach((group) => {
      const visible = group.dataset.basisFields === basis;
      group.hidden = !visible;
      group.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach((field) => {
        field.disabled = !visible;
      });
    });
    const supply = get<HTMLSelectElement>('[data-custom-supply]').value;
    const basisSelect = get<HTMLSelectElement>('[data-custom-basis]');
    const dcOnlyBases = ['current-time', 'amp-hours-per-day'];
    dcOnlyBases.forEach((kind) => {
      const option = basisSelect.querySelector<HTMLOptionElement>(`option[value="${kind}"]`);
      if (option) option.disabled = supply === 'ac';
    });
    if (supply === 'ac' && dcOnlyBases.includes(basis)) {
      basisSelect.value = 'power-time';
      updateCustomBasis();
      return;
    }
    const acFields = get<HTMLElement>('[data-custom-ac-fields]');
    acFields.hidden = supply !== 'ac';
    acFields.querySelectorAll<HTMLInputElement>('input').forEach((field) => {
      field.disabled = supply !== 'ac';
    });
  }

  function addCustomLoad() {
    const name = get<HTMLInputElement>('[data-custom-name]').value.trim();
    const supply = get<HTMLSelectElement>('[data-custom-supply]').value as 'dc' | 'ac';
    const basisKind = get<HTMLSelectElement>('[data-custom-basis]').value;
    const quantity = numeric('[data-custom-quantity]');
    const error = get<HTMLElement>('[data-custom-error]');
    let basis: ElectricalLoad['basis'] | undefined;
    const power = numeric('[data-custom-power]');
    const hours = numeric('[data-custom-hours]');
    const energy = numeric('[data-custom-daily-energy]');
    const averagePower = numeric('[data-custom-average-power]');
    const runningPower = numeric('[data-custom-running-power]');
    const operatingHours = numeric('[data-custom-operating-hours]');
    const dutyCycle = numeric('[data-custom-duty-cycle]');
    const current = numeric('[data-custom-current]');
    const currentHours = numeric('[data-custom-current-hours]');
    const currentVoltage = Number(get<HTMLSelectElement>('[data-custom-voltage]').value);
    const monthlyEnergy = numeric('[data-custom-monthly-energy]');
    const ampHours = numeric('[data-custom-amp-hours]');
    const ampHoursVoltage = Number(get<HTMLSelectElement>('[data-custom-amp-hours-voltage]').value);

    if (basisKind === 'power-time' && power !== undefined && hours !== undefined && power > 0 && hours >= 0 && hours <= 24) {
      basis = { kind: 'power-time', powerW: power, hoursPerDay: hours };
    } else if (basisKind === 'monthly-energy' && monthlyEnergy !== undefined && monthlyEnergy > 0) {
      basis = { kind: 'monthly-energy', energyKWhPerMonth: monthlyEnergy };
    } else if (basisKind === 'amp-hours-per-day' && supply === 'dc' && ampHours !== undefined && ampHours > 0) {
      basis = { kind: 'amp-hours-per-day', ampHoursPerDay: ampHours, voltageV: ampHoursVoltage };
    } else if (basisKind === 'daily-energy' && energy !== undefined && energy > 0) {
      basis = { kind: 'daily-energy', energyWhPerDay: energy };
    } else if (basisKind === 'average-power-24h' && averagePower !== undefined && averagePower > 0) {
      basis = { kind: 'average-power-24h', averagePowerW: averagePower };
    } else if (basisKind === 'compressor-cycle'
      && runningPower !== undefined && runningPower > 0
      && operatingHours !== undefined && operatingHours >= 0 && operatingHours <= 24
      && dutyCycle !== undefined && dutyCycle >= 0 && dutyCycle <= 100) {
      basis = { kind: 'compressor-cycle', runningPowerW: runningPower, operatingWindowHoursPerDay: operatingHours, dutyCycle: dutyCycle / 100 };
    } else if (basisKind === 'current-time'
      && supply === 'dc' && current !== undefined && current > 0
      && currentHours !== undefined && currentHours >= 0 && currentHours <= 24) {
      basis = { kind: 'current-time', currentA: current, voltageV: currentVoltage, hoursPerDay: currentHours };
    }

    const ratedPowerW = numeric('[data-custom-rated-power]');
    const startupPowerW = numeric('[data-custom-startup-power]');
    if (!name || quantity === undefined || !Number.isInteger(quantity) || quantity < 1 || !basis
      || (supply === 'ac' && (ratedPowerW === undefined || ratedPowerW <= 0))
      || (startupPowerW !== undefined && startupPowerW <= 0)) {
      error.textContent = tr('Preencha o nome, a quantidade e os valores necessários para a base de consumo escolhida.', 'Enter the name, quantity and values required for the selected consumption basis.');
      error.hidden = false;
      return;
    }

    const load: ElectricalLoad = {
      id: `custom-load-${++customLoadNumber}`,
      supply,
      quantity,
      simultaneous: get<HTMLInputElement>('[data-custom-simultaneous]').checked,
      basis,
      ...(supply === 'ac' && ratedPowerW !== undefined ? { ratedPowerW } : {}),
      ...(supply === 'ac' && startupPowerW !== undefined ? { startupPowerW } : {}),
    };
    try {
      calculateDailyConsumption([load], systemVoltage(), 1, 0, 0);
    } catch (calculationError) {
      if (!(calculationError instanceof TypeError || calculationError instanceof RangeError)) throw calculationError;
      error.textContent = lang === 'en' ? 'Review the values entered for this load.' : calculationError.message;
      error.hidden = false;
      return;
    }
    customLoads.push({
      name,
      categoryId: get<HTMLSelectElement>('[data-custom-category]').value,
      load,
    });
    error.hidden = true;
    get<HTMLInputElement>('[data-custom-name]').value = '';
    renderSelectedLoads();
    updateInverterFields();
    updateSummary();
  }

  function profileForCurrentVoltage() {
    return batteryCatalog.find((profile) => profile.systemVoltageV === systemVoltage()) ?? batteryCatalog[0];
  }

  function applyLifepo4Profile(profileId: string) {
    const profile = batteryCatalog.find((item) => item.id === profileId);
    if (!profile) throw new Error(tr(`Perfil de bateria não encontrado: ${profileId}`, `Battery profile not found: ${profileId}`));
    get<HTMLSelectElement>('[data-battery-profile]').value = profile.id;
    get<HTMLInputElement>('[data-lfp-nominal-voltage]').value = String(profile.parameters.nominalVoltageV);
    get<HTMLInputElement>('[data-lfp-capacity]').value = String(profile.nominalCapacityAh);
    get<HTMLInputElement>('[data-lfp-dod]').value = String(profile.parameters.depthOfDischarge * 100);
    get<HTMLInputElement>('[data-lfp-charge-efficiency]').value = String(profile.parameters.chargeEfficiency * 100);
    get<HTMLInputElement>('[data-lfp-discharge-efficiency]').value = String(profile.parameters.dischargeEfficiency * 100);
    get<HTMLInputElement>('[data-lfp-charge-voltage]').value = String(profile.parameters.chargeVoltageV);
    get<HTMLInputElement>('[data-lfp-cutoff-voltage]').value = String(profile.parameters.dischargeCutoffVoltageV);
    get<HTMLInputElement>('[data-lfp-max-charge]').value = String(profile.parameters.maxChargeCurrentA ?? '');
    get<HTMLInputElement>('[data-lfp-max-discharge]').value = String(profile.parameters.maxContinuousDischargeCurrentA ?? '');
    get<HTMLInputElement>('[data-lfp-max-peak]').value = String(profile.parameters.maxPeakDischargeCurrentA ?? '');
    get<HTMLElement>('[data-battery-profile-note]').textContent = lang === 'en'
      ? (profile.id === 'npp-lfp12-8-100'
        ? 'Editable model-specific reference, not a universal LiFePO₄ profile. The peak limit is published for less than 100 ms. Efficiencies apply only at the stated rates and temperature; the catalog does not extrapolate them to other conditions. 100% DoD is the published condition for the cycle-life test at 0.2C, not a guarantee of longevity for every use case.'
        : 'Editable model-specific reference, not a universal LiFePO₄ profile. The datasheet publishes maximum charge and continuous discharge current, but no peak discharge limit was recorded. Efficiencies apply only at the stated rates and temperature; the catalog does not extrapolate them to other conditions. 100% DoD is the published condition for the cycle-life test at 0.2C, not a guarantee of longevity for every use case.')
      : `${profile.notePt} ${profile.depthOfDischargeBasisPt}`;
    const source = get<HTMLAnchorElement>('[data-battery-source]');
    source.href = profile.sources[0].url;
    source.textContent = tr(`Abrir ficha técnica do perfil ${profile.namePt}`, `Open datasheet for the ${batteryProfileName(lang, profile.id, profile.namePt)} profile`);
  }

  function updateBatteryChoice() {
    const isLifepo4 = selectedChemistry() === 'lifepo4';
    const isLeadAcid = selectedChemistry() === 'lead-acid';
    const lifepo4Panel = get<HTMLElement>('[data-lifepo4-panel]');
    const leadAcidPanel = get<HTMLElement>('[data-lead-acid-panel]');
    const agmPanel = get<HTMLElement>('[data-agm-panel]');
    const profileSelect = get<HTMLSelectElement>('[data-battery-profile]');
    const compatibleProfile = profileForCurrentVoltage();
    Array.from(profileSelect.options).forEach((option) => {
      const profile = batteryCatalog.find((item) => item.id === option.value);
      option.disabled = Boolean(profile && profile.systemVoltageV !== systemVoltage());
    });
    if (isLifepo4 && profileSelect.value !== compatibleProfile.id) {
      applyLifepo4Profile(compatibleProfile.id);
    }
    lifepo4Panel.hidden = !isLifepo4;
    leadAcidPanel.hidden = !isLeadAcid;
    agmPanel.hidden = selectedChemistry() !== 'agm';
    lifepo4Panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach((field) => {
      field.disabled = !isLifepo4;
    });
    leadAcidPanel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach((field) => {
      field.disabled = !isLeadAcid;
    });
    agmPanel.querySelectorAll<HTMLInputElement>('input').forEach((field) => {
      field.disabled = Boolean(agmPanel.hidden);
      field.required = !agmPanel.hidden;
    });
    [
      '[data-lfp-nominal-voltage]', '[data-lfp-capacity]', '[data-lfp-dod]',
      '[data-lfp-charge-efficiency]', '[data-lfp-discharge-efficiency]',
      '[data-lfp-charge-voltage]', '[data-lfp-cutoff-voltage]',
    ].forEach((selector) => { get<HTMLInputElement>(selector).required = isLifepo4; });
    [
      '[data-lead-unit-voltage]', '[data-lead-capacity]', '[data-lead-dod]',
    ].forEach((selector) => {
      const field = get<HTMLInputElement | HTMLSelectElement>(selector);
      field.required = isLeadAcid;
    });
    const unitVoltage = get<HTMLSelectElement>('[data-lead-unit-voltage]');
    Array.from(unitVoltage.options).forEach((option) => {
      option.disabled = Number(option.value) > systemVoltage();
    });
    if (Number(unitVoltage.value) > systemVoltage()) unitVoltage.value = String(systemVoltage());
    updateSummary();
  }

  function updateInverterFields() {
    const hasAcLoads = getCompatibleLoads().some((load) => load.supply === 'ac');
    const settings = get<HTMLElement>('[data-inverter-settings]');
    settings.hidden = !hasAcLoads;
    const outputVoltage = get<HTMLSelectElement>('[data-ac-output]');
    const referenceWrap = get<HTMLElement>('[data-inverter-reference-wrap]');
    const referenceNote = get<HTMLElement>('[data-inverter-reference-note]');
    const useReference = get<HTMLInputElement>('[data-use-victron-reference]');
    const fields = [
      get<HTMLInputElement>('[data-inverter-rated-power]'),
      get<HTMLInputElement>('[data-inverter-efficiency]'),
      get<HTMLInputElement>('[data-inverter-standby]'),
      get<HTMLInputElement>('[data-inverter-standby-hours]'),
    ];
    outputVoltage.required = hasAcLoads;
    fields.forEach((field) => {
      field.required = hasAcLoads;
      field.disabled = !hasAcLoads;
    });
    referenceWrap.hidden = !hasAcLoads || outputVoltage.value !== '230';
    referenceWrap.querySelector('input')?.toggleAttribute('disabled', !hasAcLoads || outputVoltage.value !== '230');
    if ((!hasAcLoads || outputVoltage.value !== '230') && useReference.checked) {
      useReference.checked = false;
    }
    referenceNote.hidden = !hasAcLoads || !useReference.checked;
    get<HTMLElement>('[data-inverter-status]').textContent = useReference.checked
      ? tr('Perfil de referência: eficiência máxima e consumo sem carga do modelo Victron correspondente a 12/24 V; ajuste as horas em espera.', 'Reference profile: maximum efficiency and no-load consumption of the matching 12/24 V Victron model; adjust standby hours.')
      : tr(initialInverterScenario.notePt, 'Editable starting scenario: 2,000 W for planning common loads, 90% efficiency, 20 W at no load and 8 h/day without powering appliances. These are planning assumptions, not statistical averages or a model guarantee. Check your inverter values and actual use time.');
    updateSummary();
  }

  function applyInverterReference() {
    const inverter = inverterCatalog.find((item) => item.batteryVoltageV === systemVoltage() && item.outputVoltageV === 230);
    if (!inverter) throw new Error(tr(`Perfil de inversor 230 V não encontrado para ${systemVoltage()} V.`, `230 V inverter profile not found for ${systemVoltage()} V.`));
    get<HTMLInputElement>('[data-inverter-rated-power]').value = String(inverter.continuousOutputPowerW);
    get<HTMLInputElement>('[data-inverter-efficiency]').value = String(inverter.maximumEfficiency * 100);
    get<HTMLInputElement>('[data-inverter-standby]').value = String(inverter.zeroLoadPowerW);
    updateInverterFields();
  }

  function readBatteryConfig(): {
    battery: BatteryCapacityParameters & { nominalVoltageV: number };
    chargeVoltageV?: number;
    dischargeCutoffVoltageV?: number;
    unitCapacityAh: number;
    unitVoltageV: number;
    maxParallelBatteries?: number;
  } | undefined {
    const chemistry = selectedChemistry();
    if (chemistry === 'lifepo4') {
      const profile = batteryCatalog.find((item) => item.id === get<HTMLSelectElement>('[data-battery-profile]').value);
      const nominalVoltageV = numeric('[data-lfp-nominal-voltage]');
      const unitCapacityAh = numeric('[data-lfp-capacity]');
      const depthOfDischarge = numeric('[data-lfp-dod]');
      const chargeEfficiency = numeric('[data-lfp-charge-efficiency]');
      const dischargeEfficiency = numeric('[data-lfp-discharge-efficiency]');
      const chargeVoltageV = numeric('[data-lfp-charge-voltage]');
      const dischargeCutoffVoltageV = numeric('[data-lfp-cutoff-voltage]');
      if (!profile || profile.systemVoltageV !== systemVoltage()
        || nominalVoltageV === undefined || unitCapacityAh === undefined
        || depthOfDischarge === undefined || chargeEfficiency === undefined
        || dischargeEfficiency === undefined || chargeVoltageV === undefined
        || dischargeCutoffVoltageV === undefined
        || Math.abs(nominalVoltageV - systemVoltage()) > systemVoltage() * 0.1
        || chargeVoltageV <= systemVoltage() || dischargeCutoffVoltageV >= systemVoltage()) return undefined;
      const optionalCurrent = (selector: string) => numeric(selector);
      return {
        battery: {
          chemistry,
          nominalVoltageV,
          depthOfDischarge: depthOfDischarge / 100,
          chargeEfficiency: chargeEfficiency / 100,
          dischargeEfficiency: dischargeEfficiency / 100,
          maxChargeCurrentA: optionalCurrent('[data-lfp-max-charge]'),
          maxContinuousDischargeCurrentA: optionalCurrent('[data-lfp-max-discharge]'),
          maxPeakDischargeCurrentA: optionalCurrent('[data-lfp-max-peak]'),
        },
        chargeVoltageV,
        dischargeCutoffVoltageV,
        unitCapacityAh,
        unitVoltageV: nominalVoltageV,
        maxParallelBatteries: profile.maxParallelBatteries,
      };
    }

    if (chemistry === 'agm') {
      const unitCapacityAh = numeric('[data-agm-capacity]');
      const depthOfDischarge = numeric('[data-agm-dod]');
      if (unitCapacityAh === undefined || depthOfDischarge === undefined) return undefined;
      return {
        battery: {
          chemistry,
          capacityBasis: 'published-discharge',
          nominalVoltageV: systemVoltage(),
          depthOfDischarge: depthOfDischarge / 100,
        },
        unitCapacityAh,
        unitVoltageV: agmBatteryReference.nominalVoltageV,
      };
    }

    const unitCapacityAh = numeric('[data-lead-capacity]');
    const depthOfDischarge = numeric('[data-lead-dod]');
    const unitVoltageV = Number(get<HTMLSelectElement>('[data-lead-unit-voltage]').value);
    if (unitCapacityAh === undefined || depthOfDischarge === undefined) return undefined;
    return {
      battery: {
        capacityBasis: 'published-discharge',
        chemistry,
        nominalVoltageV: systemVoltage(),
        depthOfDischarge: depthOfDischarge / 100,
      },
      unitCapacityAh,
      unitVoltageV,
    };
  }

  function solarEnabled(): boolean {
    return get<HTMLInputElement>('[data-solar-enabled]').checked;
  }

  function batteryEfficiencyAutoValue(): { key: string; percent?: number } {
    const chemistry = selectedChemistry();
    if (chemistry !== 'lifepo4') {
      return { key: chemistry, percent: solarCoverageDefaults.leadAcidRoundTripEfficiency * 100 };
    }
    const charge = numeric('[data-lfp-charge-efficiency]');
    const discharge = numeric('[data-lfp-discharge-efficiency]');
    return {
      key: `lifepo4:${charge}:${discharge}`,
      percent: charge !== undefined && discharge !== undefined ? Math.round(charge * discharge) / 100 : undefined,
    };
  }

  /** Preenche a eficiência global conforme a química, preservando edições do usuário até a química mudar. */
  function syncSolarBatteryEfficiency() {
    const field = get<HTMLInputElement>('[data-solar-battery-efficiency]');
    const auto = batteryEfficiencyAutoValue();
    if (field.dataset.autoSource === auto.key) return;
    field.dataset.autoSource = auto.key;
    field.value = auto.percent === undefined ? '' : String(auto.percent);
  }

  function updateSolarFields() {
    const enabled = solarEnabled();
    const wrapper = get<HTMLElement>('[data-solar-fields]');
    wrapper.hidden = !enabled;
    wrapper.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach((field) => {
      field.disabled = !enabled;
    });
  }

  function readSolarConfig(): SolarReportSolarInput | undefined {
    const peakSunHours = numeric('[data-hsp]');
    const moduleDeratingFactor = numeric('[data-solar-red1]');
    const systemDeratingFactor = numeric('[data-solar-red2]');
    const batteryEfficiency = numeric('[data-solar-battery-efficiency]');
    const availableArrayPowerWp = numeric('[data-solar-max-wp]');
    if (peakSunHours === undefined || moduleDeratingFactor === undefined
      || systemDeratingFactor === undefined || batteryEfficiency === undefined) return undefined;
    const countryIso3 = get<HTMLSelectElement>('[data-country]').value;
    const country = solarResourceCountries.find((item) => item.countryIso3 === countryIso3);
    return {
      countryLabelPt: country ? countryName(lang, country) : tr('Informada pelo usuário', 'Entered by the user'),
      peakSunHours,
      moduleDeratingFactor,
      systemDeratingFactor,
      batteryRoundTripEfficiency: batteryEfficiency / 100,
      ...(availableArrayPowerWp === undefined ? {} : { availableArrayPowerWp }),
    };
  }

  function renderSolarResults(dailyEnergyWh: number | undefined) {
    const summaryNode = get<HTMLElement>('[data-summary-sun]');
    const results = get<HTMLDListElement>('[data-solar-results]');
    const status = get<HTMLElement>('[data-solar-status]');
    results.replaceChildren();
    status.textContent = '';
    if (!solarEnabled()) {
      summaryNode.textContent = tr('Opcional · etapa 4', 'Optional · step 4');
      return;
    }
    const config = readSolarConfig();
    if (dailyEnergyWh === undefined || !config) {
      summaryNode.textContent = tr('Aguardando dados', 'Awaiting data');
      status.textContent = dailyEnergyWh === undefined
        ? tr('Complete as cargas e o inversor para calcular a energia solar.', 'Complete the loads and inverter to calculate solar energy.')
        : tr('Informe a HSP e os fatores de perda para calcular a energia solar.', 'Enter PSH and loss factors to calculate solar energy.');
      return;
    }
    try {
      const coverage = calculateSolarCoverage({ ...config, dailyEnergyAtBatteryBusWh: dailyEnergyWh, systemVoltageV: systemVoltage() });
      const rows: Array<[string, string]> = [
        [tr('Potência ideal de painéis', 'Ideal panel power'), `${format(Math.ceil(coverage.idealArrayPowerWp), 0)} Wp`],
      ];
      if (coverage.coverageFraction !== undefined) {
        rows.push(
          [tr('Geração estimada', 'Estimated generation'), `${format(coverage.estimatedGenerationWhPerDay ?? 0)} ${tr('Wh/dia', 'Wh/day')}`],
          [tr('Cobertura do consumo', 'Consumption coverage'), coverage.coverageFraction >= 1 ? tr('100% ou mais', '100% or more') : `${format(coverage.coverageFraction * 100)}%`],
          [tr('Déficit diário', 'Daily deficit'), (coverage.deficitWhPerDay ?? 0) > 0 ? `${format(coverage.deficitWhPerDay ?? 0)} ${tr('Wh/dia', 'Wh/day')}` : tr('Sem déficit', 'No deficit')],
        );
      }
      const controllers = describeChargeControllers(coverage, lang);
      if (coverage.availableArrayPowerWp !== undefined && coverage.availableArrayPowerWp > coverage.idealArrayPowerWp) {
        rows.push([tr('Potência recomendada para instalar', 'Recommended installation power'), `${format(Math.ceil(coverage.idealArrayPowerWp), 0)} Wp`]);
      }
      rows.push(
        [tr('Controlador (MPPT): corrente mínima', 'Controller (MPPT): minimum current'), controllers.minimumPt],
        [tr('Controlador sugerido', 'Suggested controller'), controllers.suggestionPt],
      );
      rows.forEach(([label, value]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        row.append(term, description);
        results.append(row);
      });
      summaryNode.textContent = coverage.coverageFraction === undefined
        ? tr(`${format(Math.ceil(coverage.idealArrayPowerWp), 0)} Wp ideais`, `${format(Math.ceil(coverage.idealArrayPowerWp), 0)} Wp ideal`)
        : tr(`Cobertura de ${coverage.coverageFraction >= 1 ? '100% ou mais' : `${format(coverage.coverageFraction * 100, 0)}%`}`, `${coverage.coverageFraction >= 1 ? '100% or more' : `${format(coverage.coverageFraction * 100, 0)}%`} coverage`);
      status.textContent = coverage.coverageFraction === undefined
        ? tr('Informe a potência que cabe no veículo para ver a cobertura do consumo.', 'Enter the panel power that fits the vehicle to see consumption coverage.')
        : (coverage.deficitWhPerDay ?? 0) > 0
          ? tr('O déficit pode vir do alternador (carregador DC-DC), de tomada externa ou da redução do consumo.', 'The deficit can come from the alternator (DC-DC charger), shore power or reduced consumption.')
          : tr('Com a HSP informada, os painéis repõem o consumo diário. Em dias nublados a geração cai.', 'At the entered PSH, the panels replace daily consumption. Generation falls on cloudy days.');
    } catch (calculationError) {
      if (!(calculationError instanceof TypeError || calculationError instanceof RangeError)) throw calculationError;
      summaryNode.textContent = tr('Verifique os dados solares', 'Review solar data');
      status.textContent = lang === 'en' ? 'Review the solar values entered.' : calculationError.message;
    }
  }

  function readInverterConfig() {
    const hasAcLoads = getCompatibleLoads().some((load) => load.supply === 'ac');
    if (!hasAcLoads) return { efficiency: 1, standbyPowerW: 0, standbyHoursPerDay: 0 };
    const outputVoltage = get<HTMLSelectElement>('[data-ac-output]').value;
    const ratedPowerW = numeric('[data-inverter-rated-power]');
    const efficiencyPercent = numeric('[data-inverter-efficiency]');
    const standbyPowerW = numeric('[data-inverter-standby]');
    const standbyHoursPerDay = numeric('[data-inverter-standby-hours]');
    if (!outputVoltage || ratedPowerW === undefined || efficiencyPercent === undefined || standbyPowerW === undefined || standbyHoursPerDay === undefined) return undefined;
    return { ratedPowerW, efficiency: efficiencyPercent / 100, standbyPowerW, standbyHoursPerDay };
  }

  function setReportDefinitionList(selector: string, entries: Array<[string, string]>) {
    const list = get<HTMLDListElement>(selector);
    list.replaceChildren();
    entries.forEach(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      list.append(row);
    });
  }

  function setReportLoads(loads: SolarReportDocument['loads']) {
    const body = get<HTMLTableSectionElement>('[data-report-loads]');
    body.replaceChildren();
    loads.forEach((load) => {
      const row = document.createElement('tr');
      [load.name, load.quantity, load.basis, load.energy].forEach((value, index) => {
        const cell = document.createElement('td');
        cell.dataset.label = [tr('Equipamento', 'Appliance'), tr('Quantidade', 'Quantity'), tr('Uso por unidade', 'Use per unit'), tr('Energia por dia', 'Energy per day')][index];
        if (index === 0) {
          const name = document.createElement('strong');
          name.textContent = value;
          const detail = document.createElement('small');
          detail.textContent = load.detail;
          cell.append(name, detail);
        } else cell.textContent = value;
        row.append(cell);
      });
      body.append(row);
    });
  }

  function setReportList(selector: string, entries: string[]) {
    const list = get<HTMLUListElement>(selector);
    list.replaceChildren();
    entries.forEach((entry) => {
      const item = document.createElement('li');
      item.textContent = entry;
      list.append(item);
    });
  }

  function clearPreparedPdf() {
    pdfGeneration += 1;
    pdfPreview.reset();
    get<HTMLButtonElement>('[data-open-pdf]').hidden = true;
    const downloadLink = get<HTMLAnchorElement>('[data-save-pdf]');
    downloadLink.hidden = true;
    downloadLink.removeAttribute('href');
    downloadLink.removeAttribute('download');
    const shareButton = get<HTMLButtonElement>('[data-share-pdf]');
    shareButton.hidden = true;
    shareButton.disabled = false;
    shareButton.removeAttribute('aria-busy');
    if (preparedPdfUrl) URL.revokeObjectURL(preparedPdfUrl);
    preparedPdfUrl = undefined;
    preparedPdfFile = undefined;
    const button = get<HTMLButtonElement>('[data-download-pdf]');
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.textContent = tr('Gerar PDF', 'Generate PDF');
  }

  function renderReport(): SolarReportDocument | undefined {
    clearPreparedPdf();
    const status = get<HTMLElement>('[data-project-file-status]');
    const reportContent = get<HTMLElement>('[data-report-content]');
    const downloadButton = get<HTMLButtonElement>('[data-download-pdf]');
    reportContent.hidden = true;
    lastReportDocument = undefined;
    downloadButton.disabled = true;
    const loads = getCompatibleLoads();
    const inverter = readInverterConfig();
    const batteryConfig = readBatteryConfig();
    const autonomyDays = numeric('[data-autonomy]');
    const solar = solarEnabled() ? readSolarConfig() : undefined;
    if (!loads.length || !inverter || !batteryConfig || autonomyDays === undefined || (solarEnabled() && !solar)) {
      status.textContent = tr('Não foi possível gerar o relatório. Revise as cargas, a autonomia, os dados da bateria/inversor e, se ativada, a etapa solar.', 'The report could not be generated. Review loads, autonomy, battery/inverter data and, if enabled, the solar step.');
      return;
    }

    try {
      const vehicle = get<HTMLSelectElement>('[data-vehicle-type]');
      const selectedVehicle = vehicle.selectedOptions[0];
      const vehicleLabelPt = lang === 'en' ? selectedVehicle?.dataset.labelEn || 'Not provided' : selectedVehicle?.dataset.labelPt || 'Não informado';
      const categoryLabel = (categoryId: string) =>
        localizeCategoryLabel(lang, categoryId, equipmentCategories.find((category) => category.id === categoryId)?.labelPt ?? 'Outros');
      const reportLoads = loads.map((load) => {
        const catalogItem = equipmentCatalog.find((item) => item.id === load.id);
        if (catalogItem) {
          return {
            name: equipmentName(lang, catalogItem),
            categoryLabelPt: categoryLabel(catalogItem.categoryId),
            originLabelPt: `${catalogItem.referenceKind === 'usage-example'
              ? tr('Cenário genérico de uso; valores editáveis', 'Generic usage scenario; editable values')
              : load.quantity === 1 ? tr('Referência do catálogo (editável)', 'Catalog reference (editable)') : tr('Referência do catálogo; quantidade ajustada', 'Catalog reference; adjusted quantity')}${load.dcConverterEfficiency === undefined ? '' : tr(' · via conversor 24→12 V', ' · via 24→12 V converter')}`,
            load,
          };
        }
        const customItem = customLoads.find((item) => item.load.id === load.id);
        if (!customItem) throw new Error(`Carga selecionada sem identificação para o relatório: ${load.id}.`);
        return {
          name: customItem.name,
          categoryLabelPt: categoryLabel(customItem.categoryId),
          originLabelPt: tr('Dados informados pelo usuário', 'User-entered data'),
          load,
        };
      });
      const batteryProfile = batteryCatalog.find((item) => item.id === get<HTMLSelectElement>('[data-battery-profile]').value);
      const batteryProfileLabelPt = selectedChemistry() === 'lifepo4'
        ? batteryProfileName(lang, batteryProfile?.id ?? '', batteryProfile?.namePt ?? 'Referência LiFePO₄')
        : selectedChemistry() === 'agm'
          ? tr('AGM — capacidade de descarga informada; referência inicial Rolls S12-230AGM-RE', 'AGM — entered discharge capacity; initial reference Rolls S12-230AGM-RE')
          : tr('Chumbo-ácido — capacidade de descarga informada; referência inicial Freedom DF4100', 'Lead-acid — entered discharge capacity; initial reference Freedom DF4100');
      const generatedAt = new Date();
      const report = buildSolarReport({
        lang,
        diagram: installation.enabled(),
        projectName: get<HTMLInputElement>('[data-project-name]').value.trim(),
        generatedAt: generatedAt.toLocaleString(intlLocale(lang)),
        applicationVersion: solarApplicationVersion,
        vehicleLabelPt,
        systemVoltageV: systemVoltage(),
        loads: reportLoads,
        ...(solar ? { solar } : {}),
        inverter: {
          ...inverter,
          outputVoltageV: get<HTMLSelectElement>('[data-ac-output]').value
            ? Number(get<HTMLSelectElement>('[data-ac-output]').value)
            : null,
        },
        battery: {
          ...batteryConfig.battery,
          chargeVoltageV: batteryConfig.chargeVoltageV,
          dischargeCutoffVoltageV: batteryConfig.dischargeCutoffVoltageV,
        },
        autonomyDays,
        unitCapacityAh: batteryConfig.unitCapacityAh,
        unitVoltageV: batteryConfig.unitVoltageV,
        maxParallelBatteries: batteryConfig.maxParallelBatteries,
        batteryProfileLabelPt,
      });
      const excludedCatalogLoads = equipmentCatalog.flatMap((item) => {
        const card = root.querySelector<HTMLElement>(`[data-equipment-id="${item.id}"]`);
        const choice = card?.querySelector<HTMLInputElement>('[data-catalog-choice]');
        return choice?.checked && catalogItemMode(item) === 'incompatible'
          ? [equipmentName(lang, item)]
          : [];
      });
      const reportDocument = presentSolarReport(report, excludedCatalogLoads, get<HTMLInputElement>('[data-use-victron-reference]').checked);
      get<HTMLElement>('[data-report-title]').textContent = reportDocument.title;
      setReportDefinitionList('[data-report-identification]', reportDocument.identification);
      const summary = get<HTMLDListElement>('[data-report-summary]');
      summary.replaceChildren();
      reportDocument.summary.forEach((metric) => {
        const row = document.createElement('div');
        const label = document.createElement('dt');
        label.textContent = metric.label;
        const value = document.createElement('dd');
        const primary = document.createElement('strong');
        primary.textContent = metric.value;
        const detail = document.createElement('small');
        detail.textContent = metric.detail;
        value.append(primary, detail);
        row.append(label, value);
        summary.append(row);
      });
      setReportLoads(reportDocument.loads);
      setReportDefinitionList('[data-report-consumption]', reportDocument.consumption);
      get<HTMLElement>('[data-report-excluded-loads]').textContent = reportDocument.excludedLoadsNote;
      setReportDefinitionList('[data-report-battery]', reportDocument.battery);
      setReportDefinitionList('[data-report-components]', reportDocument.inverter);
      get<HTMLElement>('[data-report-inverter-note]').textContent = reportDocument.inverterNote;
      setReportDefinitionList('[data-report-solar]', reportDocument.solar);
      get<HTMLElement>('[data-report-solar-note]').textContent = reportDocument.solarNote;
      get<HTMLElement>('[data-report-solar-section]').hidden = reportDocument.solar.length === 0;
      get<HTMLElement>('[data-report-notes-number]').textContent = reportDocument.solar.length ? '06' : '05';
      setReportList('[data-report-calculation-notes]', reportDocument.notes);
      setReportList('[data-report-warnings]', reportDocument.warnings);
      get<HTMLElement>('[data-report-warning-box]').hidden = reportDocument.warnings.length === 0;
      get<HTMLElement>('[data-report-disclaimer]').textContent = reportDocument.disclaimer;
      const { seriesCount, parallelCount, unitCapacityAh, withinKnownLimit } = report.batteryConfiguration;
      const outputVoltageV = report.inverterOutputVoltageV;
      const noBank = tr('O diagrama não foi gerado: o banco calculado passa do limite de baterias em paralelo. Revise a etapa Bateria.', 'The diagram was not generated: the calculated bank exceeds the parallel battery limit. Review the Battery step.');
      diagram = !installation.enabled() ? undefined : !withinKnownLimit ? { message: noBank } : installation.build({
        systemVoltageV: systemVoltage(),
        loads: getInstallationLoads(),
        solar: solarEnabled(),
        battery: { series: seriesCount, parallel: parallelCount, unitCapacityAh },
        ...(report.inverter && report.inverterRatedPowerW !== undefined && outputVoltageV !== null
          ? { inverter: { ratedPowerW: report.inverterRatedPowerW, efficiency: report.inverterEfficiency, outputVoltageV } }
          : {}),
      }, reportDocument.title);
      get<HTMLElement>('[data-report-diagram-section]').hidden = !diagram;
      get<HTMLElement>('[data-report-diagram-number]').textContent = reportDocument.solar.length ? '07' : '06';
      get<HTMLElement>('[data-report-diagram-note]').textContent = diagram?.message
        ?? tr('Só para estudo: não use para montar nem energizar a instalação. O desenho simples ajuda a entender o sistema; o diagrama técnico, também incluído no PDF, é para levar ao profissional que vai conferir o projeto.', 'For study only: do not use it to assemble or energise the installation. The simple drawing helps you understand the system; the technical diagram, also included in the PDF, is for the professional who will check the design.');
      renderVisualDiagram(get<HTMLElement>('[data-report-visual]'), diagram?.visual, lang);
      renderDiagramSheets(get<HTMLElement>('[data-report-diagram]'), diagram?.sheets ?? []);
      reportContent.hidden = false;
      downloadButton.disabled = false;
      status.textContent = diagram?.message ?? (diagram
        ? tr('Guia atualizado, com o diagrama elétrico preliminar no fim.', 'Guide updated, with the preliminary electrical diagram at the end.')
        : tr('Guia atualizado com as estimativas de consumo, bateria e inversor.', 'Guide updated with consumption, battery and inverter estimates.'));
      lastReportDocument = reportDocument;
      return reportDocument;
    } catch (calculationError) {
      if (!(calculationError instanceof TypeError || calculationError instanceof RangeError)) throw calculationError;
      status.textContent = tr(`Não foi possível gerar o relatório: ${calculationError.message}`, 'The report could not be generated. Review the entered values.');
    }
  }

  function filenameBase(name: string): string {
    return name.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || tr('planejador-eletrico', 'electrical-planner');
  }


  function updateSummary() {
    summaryBusEnergyWh = undefined;
    summaryParallelCount = 1;
    syncSolarBatteryEfficiency();
    updateLoadTotal();
    updateSummaryCore();
    renderSolarResults(summaryBusEnergyWh);
  }

  function updateSummaryCore() {
    const vehicle = get<HTMLSelectElement>('[data-vehicle-type]');
    const selectedVehicle = vehicle.selectedOptions[0];
    get<HTMLElement>('[data-summary-vehicle]').textContent = lang === 'en'
      ? selectedVehicle?.dataset.labelEn || 'Awaiting selection'
      : selectedVehicle?.dataset.labelPt || 'Aguardando seleção';
    get<HTMLElement>('[data-summary-voltage]').textContent = `${systemVoltage()} V`;

    const loads = getCompatibleLoads();
    const energyNode = get<HTMLElement>('[data-summary-energy]');
    const capacityNode = get<HTMLElement>('[data-summary-capacity]');
    const countNode = get<HTMLElement>('[data-summary-battery-count]');
    const summaryStatus = get<HTMLElement>('[data-summary-status]');
    const summaryNote = get<HTMLElement>('[data-summary-note]');
    summaryNote.textContent = '';
    if (!loads.length) {
      energyNode.textContent = tr('Selecione as cargas', 'Select loads');
      capacityNode.textContent = tr('Aguardando consumo', 'Awaiting consumption');
      countNode.textContent = '—';
      summaryStatus.textContent = tr('Adicione uma carga compatível com a tensão selecionada.', 'Add a load compatible with the selected voltage.');
      return;
    }

    let applianceEnergy = 0;
    try {
      applianceEnergy = loads.reduce((sum, load) =>
        sum + calculateDailyConsumption([load], systemVoltage(), 1, 0, 0).loads[0].applianceEnergyWhPerDay, 0);
    } catch (calculationError) {
      if (!(calculationError instanceof TypeError || calculationError instanceof RangeError)) throw calculationError;
      energyNode.textContent = tr('Verifique quantidade e tensão', 'Review quantity and voltage');
      capacityNode.textContent = tr('Corrija os dados das cargas', 'Correct the load data');
      countNode.textContent = '—';
      summaryStatus.textContent = lang === 'en' ? 'Review the load values entered.' : calculationError.message;
      return;
    }
    const inverter = readInverterConfig();
    if (!inverter) {
      energyNode.textContent = tr('Pendente: dados do inversor', 'Pending: inverter data');
      capacityNode.textContent = tr('Pendente: perdas AC', 'Pending: AC losses');
      countNode.textContent = '—';
      summaryStatus.textContent = tr(`As cargas representam ${format(applianceEnergy)} Wh/dia antes das perdas do inversor.`, `Loads account for ${format(applianceEnergy)} Wh/day before inverter losses.`);
      summaryNote.textContent = tr('Informe eficiência, consumo sem carga e horas em espera do inversor para incluir as cargas AC no banco.', 'Enter inverter efficiency, no-load consumption and standby hours to include AC loads in the bank.');
      return;
    }

    try {
      const consumption = calculateDailyConsumption(
        loads,
        systemVoltage(),
        inverter.efficiency,
        inverter.standbyPowerW,
        inverter.standbyHoursPerDay,
      );
      energyNode.textContent = `${format(consumption.totalAtBatteryBusWhPerDay)} ${tr('Wh/dia', 'Wh/day')}`;
      summaryBusEnergyWh = consumption.totalAtBatteryBusWhPerDay;
      const autonomyDays = numeric('[data-autonomy]');
      const batteryConfig = readBatteryConfig();
      if (autonomyDays === undefined || !batteryConfig) {
        capacityNode.textContent = autonomyDays === undefined ? tr('Informe a autonomia', 'Enter autonomy') : tr('Complete os dados da bateria', 'Complete battery data');
        countNode.textContent = '—';
        summaryStatus.textContent = tr('Consumo calculado; capacidade depende da autonomia e dos parâmetros completos da bateria.', 'Consumption calculated; capacity depends on autonomy and complete battery parameters.');
        return;
      }
      const sizing = calculateBatteryCapacity(
        consumption.totalAtBatteryBusWhPerDay,
        autonomyDays,
        systemVoltage(),
        batteryConfig.battery,
      );
      capacityNode.textContent = `${format(sizing.nominalCapacityWh)} Wh · ${format(sizing.nominalCapacityAh)} Ah`;
      const seriesCount = selectedChemistry() === 'lifepo4'
        ? 1
        : systemVoltage() / batteryConfig.unitVoltageV;
      if (!Number.isInteger(seriesCount) || seriesCount < 1) {
        countNode.textContent = tr('Verifique a tensão por bateria', 'Check voltage per battery');
        summaryStatus.textContent = tr('A tensão da unidade não forma um banco compatível com o sistema selecionado.', 'Unit voltage does not form a bank compatible with the selected system.');
        return;
      }
      const parallelCount = Math.ceil(sizing.nominalCapacityAh / batteryConfig.unitCapacityAh);
      summaryParallelCount = parallelCount;
      if (batteryConfig.maxParallelBatteries !== undefined && parallelCount > batteryConfig.maxParallelBatteries) {
        countNode.textContent = tr(`Excede ${batteryConfig.maxParallelBatteries} em paralelo`, `Exceeds ${batteryConfig.maxParallelBatteries} in parallel`);
        summaryStatus.textContent = tr('A capacidade calculada supera a configuração em paralelo publicada para esse perfil. Não há recomendação de quantidade.', 'Calculated capacity exceeds the published parallel configuration for this profile. No quantity recommendation is available.');
        return;
      }
      const bankDescription = describeBatteryBank({
        chemistryLabel: { lifepo4: 'LiFePO4', agm: 'AGM', 'lead-acid': tr('Chumbo-ácido', 'Lead-acid') }[selectedChemistry()],
        unitVoltageV: batteryConfig.unitVoltageV,
        unitCapacityAh: batteryConfig.unitCapacityAh,
        seriesCount,
        parallelCount,
      }, lang);
      countNode.textContent = `${bankDescription.headline} (${bankDescription.unitPt}), ${bankDescription.connectionShortPt}`;
      summaryStatus.textContent = tr(`Estimativa para ${format(autonomyDays)} ${autonomyDays === 1 ? 'dia' : 'dias'} de autonomia; confira os limites da bateria e da instalação.`, `Estimate for ${format(autonomyDays)} ${autonomyDays === 1 ? 'day' : 'days'} of autonomy; check battery and installation limits.`);
      summaryNote.textContent = `${bankDescription.connectionPt} ${selectedChemistry() !== 'lifepo4'
        ? tr('Confirme no manual da bateria a montagem e os limites de corrente.', 'Confirm the arrangement and current limits in the battery manual.')
        : tr('Revise o perfil, as eficiências e a condição de uso antes de escolher a bateria.', 'Review the profile, efficiencies and operating condition before choosing the battery.')}`;
    } catch (calculationError) {
      if (!(calculationError instanceof TypeError || calculationError instanceof RangeError)) throw calculationError;
      energyNode.textContent = tr('Não foi possível calcular', 'Calculation unavailable');
      capacityNode.textContent = tr('Verifique os valores informados', 'Review the entered values');
      countNode.textContent = '—';
      summaryStatus.textContent = lang === 'en' ? 'Review the entered values.' : calculationError.message;
    }
  }

  get<HTMLSelectElement>('[data-country]').addEventListener('change', updateHsp);
  get<HTMLInputElement>('[data-solar-enabled]').addEventListener('change', () => {
    updateSolarFields();
    updateSummary();
  });
  get<HTMLInputElement>('[data-hsp]').addEventListener('input', () => {
    const status = get<HTMLElement>('[data-hsp-status]');
    if (get<HTMLSelectElement>('[data-country]').value !== 'manual') {
      status.textContent = tr('Valor editado pelo usuário; a média nacional do catálogo pode não representar a região ou estação.', 'User-edited value; the catalog’s national average may not represent the region or season.');
    }
    updateSummary();
  });
  get<HTMLSelectElement>('[data-custom-basis]').addEventListener('change', updateCustomBasis);
  get<HTMLSelectElement>('[data-custom-supply]').addEventListener('change', updateCustomBasis);
  get<HTMLButtonElement>('[data-add-custom-load]').addEventListener('click', addCustomLoad);
  get<HTMLSelectElement>('[data-battery-profile]').addEventListener('change', (event) => {
    applyLifepo4Profile((event.currentTarget as HTMLSelectElement).value);
    updateSummary();
  });
  get<HTMLInputElement>('[data-use-victron-reference]').addEventListener('change', (event) => {
    const checked = (event.currentTarget as HTMLInputElement).checked;
    if (checked) applyInverterReference();
    else {
      get<HTMLInputElement>('[data-inverter-rated-power]').value = String(initialInverterScenario.ratedPowerW);
      get<HTMLInputElement>('[data-inverter-efficiency]').value = String(initialInverterScenario.efficiencyPercent);
      get<HTMLInputElement>('[data-inverter-standby]').value = String(initialInverterScenario.standbyPowerW);
      updateInverterFields();
    }
  });
  get<HTMLSelectElement>('[data-ac-output]').addEventListener('change', updateInverterFields);
  root.querySelectorAll<HTMLInputElement>('input[name="batteryChemistry"]').forEach((radio) =>
    radio.addEventListener('change', updateBatteryChoice));
  root.querySelectorAll<HTMLInputElement>('input[name="systemVoltageV"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      clearCatalogVoltageNote();
      updateCatalogChoices();
      if (selectedChemistry() === 'lifepo4') applyLifepo4Profile(profileForCurrentVoltage().id);
      updateBatteryChoice();
      if (get<HTMLInputElement>('[data-use-victron-reference]').checked) applyInverterReference();
      updateInverterFields();
      updateSummary();
    });
  });
  root.querySelectorAll<HTMLInputElement>('[data-catalog-choice]').forEach((choice) => {
    choice.addEventListener('change', () => {
      clearCatalogVoltageNote();
      updateCatalogChoices();
      updateInverterFields();
      updateSummary();
    });
  });
  get<HTMLInputElement>('[data-dc-converter]').addEventListener('change', () => {
    clearCatalogVoltageNote();
    updateCatalogChoices();
    updateSummary();
  });
  get<HTMLInputElement>('[data-catalog-search]').addEventListener('input', updateCatalogChoices);
  root.querySelectorAll<HTMLButtonElement>('[data-load-profile]').forEach((button) => {
    button.addEventListener('click', () => applyLoadProfile(button.dataset.loadProfile ?? ''));
  });
  root.querySelectorAll<HTMLInputElement>('[data-catalog-quantity]').forEach((quantity) =>
    quantity.addEventListener('input', updateSummary));
  root.addEventListener('invalid', (event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
      localizeValidation(field);
    }
  }, true);
  root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach((field) => {
    const updateField = () => {
      localizeValidation(field);
      updateSummary();
    };
    field.addEventListener('input', updateField);
    field.addEventListener('change', updateField);
  });

  get<HTMLButtonElement>('[data-step-back]').addEventListener('click', () => {
    if (activeStep > 0) setPanel(activeStep - 1);
  });
  get<HTMLButtonElement>('[data-step-next]').addEventListener('click', () => {
    if (activeStep >= panels.length - 1) return;
    if (!validatePanel()) return;
    setPanel(activeStep + 1);
  });
  function downloadFile(file: Blob, name: string) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  get<HTMLButtonElement>('[data-download-visual]').addEventListener('click', () => {
    if (!diagram?.visual || !lastReportDocument) return;
    const suffix = tr('desenho-eletrico', 'electrical-drawing');
    downloadFile(new Blob([visualToHtml(diagram.visual, lang)], { type: 'text/html' }), `${filenameBase(lastReportDocument.title)}-${suffix}.html`);
  });

  get<HTMLButtonElement>('[data-download-xlsx]').addEventListener('click', () => {
    const reportDocument = lastReportDocument ?? renderReport();
    if (!reportDocument) return;
    const file = new Blob([createSolarReportWorkbook(reportDocument)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    downloadFile(file, `${filenameBase(reportDocument.title)}.xlsx`);
    get<HTMLElement>('[data-project-file-status]').textContent = tr('Planilha baixada. Ela abre no Excel, no Numbers e no Google Planilhas, com as abas Resumo e Consumo.', 'Spreadsheet downloaded. It opens in Excel, Numbers and Google Sheets with Summary and Consumption tabs.');
  });
  get<HTMLButtonElement>('[data-download-pdf]').addEventListener('click', async (event) => {
    const reportDocument = renderReport();
    if (!reportDocument) return;
    const button = event.currentTarget as HTMLButtonElement;
    const status = get<HTMLElement>('[data-project-file-status]');
    const generation = pdfGeneration;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = tr('Gerando PDF…', 'Generating PDF…');
    status.textContent = tr('Preparando seu PDF neste dispositivo…', 'Preparing your PDF on this device…');
    try {
      const toBase64 = async (response: Response) => {
        const bytes = new Uint8Array(await response.arrayBuffer());
        return btoa(bytes.reduce((text, byte) => text + String.fromCharCode(byte), ''));
      };
      const [{ createSolarReportPdf }, [regular, bold, display], logoPng] = await Promise.all([
        import('../lib/solar/report-pdf.ts'),
        Promise.all(['Manrope-Regular.ttf', 'Manrope-Bold.ttf', 'DMSerifDisplay-Regular.ttf'].map(async (filename) => {
          const response = await fetch(`${import.meta.env.BASE_URL}media/branding/fonts/${filename}`);
          if (!response.ok) throw new Error(tr('Não foi possível carregar as fontes do PDF.', 'PDF fonts could not be loaded.'));
          return toBase64(response);
        })),
        // O logo é opcional: sem ele, o PDF continua sendo gerado.
        fetch(`${import.meta.env.BASE_URL}media/branding/optimized/logo-pdf.png`)
          .then((response) => (response.ok ? toBase64(response) : undefined))
          .catch(() => undefined),
      ]);
      if (generation !== pdfGeneration) return;
      const pdf = createSolarReportPdf(reportDocument, { regular, bold, display, logoPng }, diagram?.sheets);
      preparedPdfFile = new File([pdf.output('blob')], `${filenameBase(reportDocument.title)}.pdf`, { type: 'application/pdf' });
      preparedPdfUrl = URL.createObjectURL(preparedPdfFile);
      get<HTMLButtonElement>('[data-open-pdf]').hidden = false;
      const downloadLink = get<HTMLAnchorElement>('[data-save-pdf]');
      downloadLink.href = preparedPdfUrl;
      downloadLink.download = preparedPdfFile.name;
      const canShareFile = typeof navigator.share === 'function'
        && typeof navigator.canShare === 'function'
        && navigator.canShare({ files: [preparedPdfFile] });
      get<HTMLButtonElement>('[data-share-pdf]').hidden = !canShareFile;
      downloadLink.hidden = canShareFile;
      status.textContent = canShareFile
        ? tr('PDF pronto. Toque em Salvar/Compartilhar PDF para abrir o menu do dispositivo. No iPhone, escolha Salvar em Arquivos.', 'PDF ready. Tap Save/Share PDF to open the device menu. On iPhone, choose Save to Files.')
        : tr('PDF pronto. Toque em Baixar PDF para salvar o arquivo. O compartilhamento de arquivos não está disponível neste navegador.', 'PDF ready. Tap Download PDF to save the file. File sharing is unavailable in this browser.');
    } catch (error) {
      console.error(tr('Falha ao gerar o relatório PDF.', 'Failed to generate the PDF report.'), error);
      if (generation === pdfGeneration) {
        status.textContent = tr('Não foi possível gerar o PDF. Confira sua conexão para carregar os arquivos da ferramenta e tente novamente. Seus dados continuam no formulário.', 'The PDF could not be generated. Check your connection to load the tool files and try again. Your form data is preserved.');
      }
    } finally {
      if (generation === pdfGeneration) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.textContent = preparedPdfFile ? tr('Gerar novamente', 'Generate again') : tr('Gerar PDF', 'Generate PDF');
      }
    }
  });
  get<HTMLButtonElement>('[data-share-pdf]').addEventListener('click', async (event) => {
    const status = get<HTMLElement>('[data-project-file-status]');
    if (!preparedPdfFile) {
      status.textContent = tr('Gere o PDF antes de salvar ou compartilhar.', 'Generate the PDF before saving or sharing.');
      return;
    }
    const button = event.currentTarget as HTMLButtonElement;
    const generation = pdfGeneration;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    status.textContent = tr('Escolha o destino no menu do dispositivo. No iPhone, use Salvar em Arquivos.', 'Choose the destination in the device menu. On iPhone, use Save to Files.');
    try {
      await navigator.share({ files: [preparedPdfFile] });
      if (generation === pdfGeneration) {
        status.textContent = tr('Confira no destino escolhido se o PDF foi salvo ou compartilhado.', 'Check the selected destination to confirm the PDF was saved or shared.');
      }
    } catch (error) {
      const canceled = error instanceof DOMException && error.name === 'AbortError';
      if (!canceled) console.error(tr('Falha ao compartilhar o relatório PDF.', 'Failed to share the PDF report.'), error);
      if (generation === pdfGeneration) {
        status.textContent = canceled
          ? tr('O menu do dispositivo foi fechado. Se você escolheu salvar, confira o PDF no destino. Para tentar novamente, use Salvar/Compartilhar PDF.', 'The device menu was closed. If you chose to save, check the PDF at the destination. To try again, use Save/Share PDF.')
          : tr('Não foi possível concluir o compartilhamento do dispositivo. Tente novamente usando Salvar/Compartilhar PDF.', 'Device sharing could not be completed. Try again using Save/Share PDF.');
      }
    } finally {
      if (generation === pdfGeneration) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }
  });
  get<HTMLButtonElement>('[data-open-pdf]').addEventListener('click', () => {
    if (!preparedPdfFile) {
      get<HTMLElement>('[data-project-file-status]').textContent = tr('Gere o PDF antes de visualizar.', 'Generate the PDF before viewing it.');
      return;
    }
    void pdfPreview.open(preparedPdfFile);
  });

  form.addEventListener('input', scheduleSave);
  form.addEventListener('change', scheduleSave);
  root.querySelector<HTMLButtonElement>('[data-reset-wizard]')?.addEventListener('click', () => {
    if (!window.confirm(tr('Apagar os dados salvos neste navegador e recomeçar o planejamento?', 'Delete the data saved in this browser and start planning again?'))) return;
    window.clearTimeout(saveTimer);
    clearStoredState();
    window.location.reload();
  });

  const stored = readStoredState<CustomLoadEntry>();
  if (stored) {
    restoring = true;
    applyFields(form, stored.fields);
    installation.restore(Object.fromEntries(Object.entries(stored.fields).map(([key, value]) => [key.replace(/^installation:/, ''), value])));
    stored.customLoads
      .filter((entry) => typeof entry?.name === 'string' && typeof entry.load?.id === 'string')
      .forEach((entry) => customLoads.push(entry));
    customLoadNumber = customLoads.reduce((max, entry) => Math.max(max, Number(entry.load.id.replace('custom-load-', '')) || 0), 0);
    const efficiencyField = get<HTMLInputElement>('[data-solar-battery-efficiency]');
    if (efficiencyField.value) efficiencyField.dataset.autoSource = batteryEfficiencyAutoValue().key;
  }

  updateSolarFields();
  updateCustomBasis();
  updateCatalogChoices();
  updateBatteryChoice();
  updateInverterFields();
  renderSelectedLoads();
  updateSummary();
  installation.refresh();
  if (stored) {
    restoring = false;
    const savedStep = Number.isInteger(stored.activeStep) ? Math.min(Math.max(stored.activeStep, 0), panels.length - 1) : 0;
    if (savedStep > 0) setPanel(savedStep);
    const restoreNote = root.querySelector<HTMLElement>('[data-storage-status]');
    if (restoreNote) restoreNote.textContent = tr('Retomamos o planejamento salvo neste navegador.', 'Your plan saved in this browser has been resumed.');
  }
}
