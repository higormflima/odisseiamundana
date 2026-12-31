import { batteryLife, panelArray, suggestCable, voltageDrop, wattsToAmps } from '../lib/series/calculators.ts';

type Values = Record<string, number>;
interface Result { items: Array<[label: string, value: string]>; message?: string; alert?: boolean }

const format = (value: number, digits = 1) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const allPositive = (...values: number[]) => values.every((value) => Number.isFinite(value) && value > 0);

const calculators: Record<string, (values: Values) => Result | undefined> = {
  units({ watts, hours, voltage, efficiency }) {
    if (!allPositive(watts, hours, voltage, efficiency)) return undefined;
    const wattHours = (watts * hours) / efficiency;
    return {
      items: [
        ['Corrente na bateria', `${format(wattsToAmps(watts, voltage, efficiency))} A`],
        ['Energia por dia', `${format(wattHours, 0)} Wh`],
        ['Capacidade gasta por dia', `${format(wattHours / voltage)} Ah`],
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
        ['Potência', `${format(array.watts, 0)} W`],
        ['Tensão de trabalho', `${format(array.vmp)} V`],
        ['Corrente de trabalho', `${format(array.imp, 2)} A`],
        ['Voc no frio', `${format(array.vocCold)} V`],
        ['Corrente de curto', `${format(array.isc, 2)} A`],
      ],
      message: over
        ? `A tensão no frio alcança o limite de ${format(limit)} V e pode queimar o controlador. Reduza os painéis em série.`
        : `A tensão no frio fica ${format(limit - array.vocCold)} V abaixo do limite. Confira também a corrente e a potência máximas no manual.`,
      alert: over,
    };
  },
  cable({ current, length, voltage, ambient, maxDropPercent }) {
    if (!allPositive(current, length, voltage, maxDropPercent)) return undefined;
    const cable = suggestCable({ current, length, voltage, ambient, maxDropPercent });
    if (!cable) {
      return { items: [], message: 'Nenhuma bitola da tabela atende a este trecho. Encurte a distância ou aumente a tensão do sistema.', alert: true };
    }
    const thin = voltageDrop({ current, length, voltage, section: 1.5 });
    return {
      items: [
        ['Bitola mínima', `${format(cable.section)} mm²`],
        ['Queda de tensão', `${format(cable.volts, 2)} V (${format(cable.percent)}%)`],
        ['Corrente que o cabo suporta', `${format(cable.ampacity)} A`],
      ],
      message: cable.limitedBy === 'drop'
        ? `Quem define a bitola aqui é a distância. Com 1,5 mm², a queda seria de ${format(thin.percent)}%.`
        : 'Quem define a bitola aqui é a corrente. O fusível não pode passar da corrente que o cabo suporta.',
    };
  },
  battery({ capacity, voltage, depth, cycles, price }) {
    if (!allPositive(capacity, voltage, depth, cycles) || depth > 100) return undefined;
    const life = batteryLife({ capacity, voltage, depth, cycles, price });
    return {
      items: [
        ['Energia útil por ciclo', `${format(life.usableWattHours, 0)} Wh`],
        ['Energia na vida toda', `${format(life.lifetimeKilowattHours, 0)} kWh`],
        ['Duração com um ciclo por dia', `${format(life.years)} anos`],
        ...(life.costPerKilowattHour !== undefined && life.costPerCycle !== undefined ? [
          ['Custo por ciclo', money(life.costPerCycle)],
          ['Custo por kWh entregue', money(life.costPerKilowattHour)],
        ] as Array<[string, string]> : []),
      ],
      message: 'A idade também limita a bateria: ela pode acabar antes de completar os ciclos.',
    };
  },
};

function render(output: HTMLElement, result: Result | undefined) {
  output.replaceChildren();
  output.classList.toggle('is-alert', result?.alert ?? false);
  if (!result) {
    output.textContent = 'Preencha os campos com valores válidos para ver o resultado.';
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
