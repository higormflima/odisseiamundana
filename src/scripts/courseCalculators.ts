import { localeSettings, pageLang } from '../i18n/config.ts';
import { getCourseText } from '../i18n/course.ts';
import { awgFor, batteryLife, panelArray, suggestCable, voltageDrop, wattsToAmps } from '../lib/series/calculators.ts';

type Values = Record<string, number>;
interface Result { items: Array<[label: string, value: string]>; message?: string; alert?: boolean }

const lang = pageLang();
const t = getCourseText(lang).calculator;
const format = (value: number, digits = 1) => value.toLocaleString(localeSettings[lang].intl, { maximumFractionDigits: digits });
const allPositive = (...values: number[]) => values.every((value) => Number.isFinite(value) && value > 0);

const calculators: Record<string, (values: Values) => Result | undefined> = {
  units({ watts, hours, voltage, efficiency }) {
    if (!allPositive(watts, hours, voltage, efficiency)) return undefined;
    const wattHours = (watts * hours) / efficiency;
    return {
      items: [
        [t.units.results.current, `${format(wattsToAmps(watts, voltage, efficiency))} A`],
        [t.units.results.energy, `${format(wattHours, 0)} Wh`],
        [t.units.results.capacity, `${format(wattHours / voltage)} Ah`],
      ],
    };
  },
  panels(values) {
    const { series, parallel, vmp, imp, voc, isc, vocCoefficient, minTemperature, limit } = values;
    if (!allPositive(series, parallel, vmp, imp, voc, isc, limit)) return undefined;
    if (!Number.isInteger(series) || !Number.isInteger(parallel)) return undefined;
    if (!Number.isFinite(vocCoefficient) || !Number.isFinite(minTemperature)) return undefined;
    const array = panelArray({ series, parallel, vmp, imp, voc, isc, vocCoefficient, minTemperature });
    const over = array.vocCold >= limit;
    return {
      items: [
        [t.panels.results.power, `${format(array.watts, 0)} W`],
        [t.panels.results.voltage, `${format(array.vmp)} V`],
        [t.panels.results.current, `${format(array.imp, 2)} A`],
        [t.panels.results.cold, `${format(array.vocCold)} V`],
        [t.panels.results.short, `${format(array.isc, 2)} A`],
      ],
      message: over
        ? t.panels.over(format(limit))
        : t.panels.under(format(limit - array.vocCold)),
      alert: over,
    };
  },
  cable({ current, length, voltage, ambient, maxDropPercent }) {
    if (!allPositive(current, length, voltage, maxDropPercent)) return undefined;
    const cable = suggestCable({ current, length, voltage, ambient, maxDropPercent });
    if (!cable) {
      return { items: [], message: t.cable.none, alert: true };
    }
    const thin = voltageDrop({ current, length, voltage, section: 1.5 });
    return {
      items: [
        [t.cable.results.section, t.cable.size(format(cable.section), awgFor(cable.section))],
        [t.cable.results.drop, `${format(cable.volts, 2)} V (${format(cable.percent)}%)`],
        [t.cable.results.ampacity, `${format(cable.ampacity)} A`],
      ],
      message: cable.limitedBy === 'drop'
        ? t.cable.byDrop(format(thin.percent))
        : t.cable.byCurrent,
    };
  },
  battery({ capacity, voltage, depth, cycles, price }) {
    if (!allPositive(capacity, voltage, depth, cycles) || depth > 100) return undefined;
    const life = batteryLife({ capacity, voltage, depth, cycles, price });
    return {
      items: [
        [t.battery.results.usable, `${format(life.usableWattHours, 0)} Wh`],
        [t.battery.results.lifetime, `${format(life.lifetimeKilowattHours, 0)} kWh`],
        [t.battery.results.years, t.battery.yearsValue(format(life.years))],
        ...(life.costPerKilowattHour !== undefined && life.costPerCycle !== undefined ? [
          [t.battery.results.perCycle, t.battery.money(life.costPerCycle)],
          [t.battery.results.perKilowattHour, t.battery.money(life.costPerKilowattHour)],
        ] as Array<[string, string]> : []),
      ],
      message: t.battery.message,
    };
  },
};

function render(output: HTMLElement, result: Result | undefined) {
  output.replaceChildren();
  output.classList.toggle('is-alert', result?.alert ?? false);
  if (!result) {
    output.textContent = t.invalid;
    return;
  }
  if (result.items.length > 0) {
    const list = document.createElement('dl');
    for (const [label, value] of result.items) {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      row.append(term, detail);
      list.append(row);
    }
    output.append(list);
  }
  if (result.message) {
    const message = document.createElement('p');
    message.textContent = result.message;
    output.append(message);
  }
}

export function initCourseCalculators(root: ParentNode = document) {
  for (const element of root.querySelectorAll<HTMLElement>('[data-course-calculator]')) {
    const calculate = calculators[element.dataset.courseCalculator ?? ''];
    const form = element.querySelector('form');
    const output = element.querySelector<HTMLElement>('[data-calculator-result]');
    if (!calculate || !form || !output || element.dataset.ready) continue;
    element.dataset.ready = 'true';
    const update = () => {
      const values: Values = {};
      // Campo vazio vira NaN, para não ser confundido com zero.
      for (const [name, value] of new FormData(form)) values[name] = value === '' ? Number.NaN : Number(value);
      render(output, calculate(values));
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (event) => event.preventDefault());
    update();
  }
}
