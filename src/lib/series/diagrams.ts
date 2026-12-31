// Diagramas unifilares do curso. Os mesmos dados geram o SVG das aulas e o desenho vetorial dos PDFs.

import type { Lang } from '../../i18n/config.ts';
import { DIAGRAM_TEXT_EN, PROTECTIONS_EN } from './diagrams.en.ts';

export type CircuitKind = 'pv' | 'dc' | 'ac';

interface DiagramNode {
  x: number;
  y: number;
  title: string;
  lines: string[];
  kind: CircuitKind;
  w?: number;
  h?: number;
}

interface DiagramWire {
  points: Array<[number, number]>;
  kind: CircuitKind;
}

interface DiagramProtection {
  x: number;
  y: number;
  code: ProtectionCode;
  kind: CircuitKind;
  /** Trecho vertical: o símbolo gira e o código vai para o lado. */
  vertical?: boolean;
}

export interface SystemDiagram {
  id: string;
  title: string;
  description: string;
  width: number;
  height: number;
  nodes: DiagramNode[];
  wires: DiagramWire[];
  protections: DiagramProtection[];
  bus?: { x: number; y: number; h: number; label: string };
}

/** O que cada código de proteção representa, em todos os diagramas. */
export const PROTECTIONS = {
  D1: 'Painéis → controlador: disjuntor próprio para corrente contínua, que também serve de chave.',
  F1: 'Controlador → bateria: fusível junto à bateria.',
  F2: 'Bateria do motor → DC-DC: fusível junto à bateria do motor.',
  F3: 'DC-DC → barramento: fusível junto ao barramento da casa.',
  F4: 'Bateria → barramento: fusível principal, o mais perto possível do polo positivo.',
  F5: 'Barramento → quadro de 12 V: fusível do alimentador.',
  F6: 'Cargas em 12 V: um fusível por circuito.',
  F7: 'Bateria ou barramento → inversor: fusível indicado no manual do inversor.',
  F8: 'Carregador → barramento: fusível junto ao barramento.',
  D2: 'Tomadas internas: disjuntor e DR de até 30 mA.',
  D3: 'Entrada externa: disjuntor geral e DR de até 30 mA.',
} as const;

export type ProtectionCode = keyof typeof PROTECTIONS;

const NODE_WIDTH = 160;
const NODE_HEIGHT = 84;

export const systemDiagrams: Record<'basic' | 'lithium' | 'complete', SystemDiagram> = {
  basic: {
    id: 'basic',
    title: 'Sistema básico',
    description: 'Painéis ligados ao controlador, que carrega a bateria e alimenta as cargas de 12 V. O inversor sai direto da bateria e alimenta as tomadas.',
    width: 1000,
    height: 430,
    nodes: [
      { x: 20, y: 60, title: 'Painéis solares', lines: ['corrente contínua'], kind: 'pv' },
      { x: 290, y: 60, title: 'Controlador', lines: ['MPPT'], kind: 'dc' },
      { x: 560, y: 60, title: 'Bateria', lines: ['12 V'], kind: 'dc' },
      { x: 290, y: 290, title: 'Cargas em 12 V', lines: ['luzes, bomba', 'e geladeira'], kind: 'dc' },
      { x: 560, y: 290, title: 'Inversor', lines: ['12 V para', '127 V ou 220 V'], kind: 'ac' },
      { x: 820, y: 290, title: 'Tomadas', lines: ['127 V ou 220 V'], kind: 'ac' },
    ],
    wires: [
      { points: [[180, 102], [290, 102]], kind: 'pv' },
      { points: [[450, 102], [560, 102]], kind: 'dc' },
      { points: [[370, 144], [370, 290]], kind: 'dc' },
      { points: [[640, 144], [640, 290]], kind: 'dc' },
      { points: [[720, 332], [820, 332]], kind: 'ac' },
    ],
    protections: [
      { x: 235, y: 102, code: 'D1', kind: 'pv' },
      { x: 520, y: 102, code: 'F1', kind: 'dc' },
      { x: 370, y: 217, code: 'F6', kind: 'dc', vertical: true },
      { x: 640, y: 190, code: 'F7', kind: 'dc', vertical: true },
      { x: 770, y: 332, code: 'D2', kind: 'ac' },
    ],
  },
  lithium: {
    id: 'lithium',
    title: 'Lítio com DC-DC',
    description: 'Painéis e alternador carregam a bateria de lítio por um barramento de 12 V. O DC-DC regula a carga que vem do motor. Do barramento saem o quadro de 12 V e o inversor.',
    width: 1100,
    height: 500,
    bus: { x: 560, y: 40, h: 420, label: 'Barramento 12 V' },
    nodes: [
      { x: 20, y: 50, title: 'Painéis solares', lines: ['corrente contínua'], kind: 'pv' },
      { x: 290, y: 50, title: 'Controlador', lines: ['MPPT'], kind: 'dc' },
      { x: 20, y: 200, title: 'Motor', lines: ['alternador e', 'bateria de partida'], kind: 'dc' },
      { x: 290, y: 200, title: 'DC-DC', lines: ['carga regulada'], kind: 'dc' },
      { x: 290, y: 350, title: 'Bateria LiFePO4', lines: ['com BMS; shunt', 'no negativo'], kind: 'dc' },
      { x: 690, y: 50, title: 'Quadro de 12 V', lines: ['fusíveis dos', 'circuitos'], kind: 'dc' },
      { x: 920, y: 50, title: 'Cargas em 12 V', lines: ['luzes, bomba', 'e geladeira'], kind: 'dc' },
      { x: 690, y: 275, title: 'Inversor', lines: ['12 V para', '127 V ou 220 V'], kind: 'ac' },
      { x: 920, y: 275, title: 'Tomadas', lines: ['127 V ou 220 V'], kind: 'ac' },
    ],
    wires: [
      { points: [[180, 92], [290, 92]], kind: 'pv' },
      { points: [[450, 92], [560, 92]], kind: 'dc' },
      { points: [[180, 242], [290, 242]], kind: 'dc' },
      { points: [[450, 242], [560, 242]], kind: 'dc' },
      { points: [[450, 392], [560, 392]], kind: 'dc' },
      { points: [[560, 92], [690, 92]], kind: 'dc' },
      { points: [[850, 92], [920, 92]], kind: 'dc' },
      { points: [[560, 317], [690, 317]], kind: 'dc' },
      { points: [[850, 317], [920, 317]], kind: 'ac' },
    ],
    protections: [
      { x: 235, y: 92, code: 'D1', kind: 'pv' },
      { x: 510, y: 92, code: 'F1', kind: 'dc' },
      { x: 220, y: 242, code: 'F2', kind: 'dc' },
      { x: 510, y: 242, code: 'F3', kind: 'dc' },
      { x: 488, y: 392, code: 'F4', kind: 'dc' },
      { x: 622, y: 92, code: 'F5', kind: 'dc' },
      { x: 885, y: 92, code: 'F6', kind: 'dc' },
      { x: 622, y: 317, code: 'F7', kind: 'dc' },
      { x: 885, y: 317, code: 'D2', kind: 'ac' },
    ],
  },
  complete: {
    id: 'complete',
    title: 'Sistema completo com tomada externa',
    description: 'Acrescenta a tomada externa ou o gerador ao sistema de lítio: a energia que vem de fora alimenta o carregador da bateria e a chave de transferência, que escolhe entre ela e o inversor para as tomadas internas.',
    width: 1100,
    height: 660,
    bus: { x: 560, y: 40, h: 520, label: 'Barramento 12 V' },
    nodes: [
      { x: 20, y: 50, title: 'Painéis solares', lines: ['corrente contínua'], kind: 'pv' },
      { x: 290, y: 50, title: 'Controlador', lines: ['MPPT'], kind: 'dc' },
      { x: 20, y: 190, title: 'Motor', lines: ['alternador e', 'bateria de partida'], kind: 'dc' },
      { x: 290, y: 190, title: 'DC-DC', lines: ['carga regulada'], kind: 'dc' },
      { x: 290, y: 330, title: 'Bateria LiFePO4', lines: ['com BMS; shunt', 'no negativo'], kind: 'dc' },
      { x: 20, y: 470, title: 'Tomada externa', lines: ['camping ou', 'gerador'], kind: 'ac' },
      { x: 290, y: 470, title: 'Carregador', lines: ['de tomada para', 'bateria'], kind: 'ac' },
      { x: 690, y: 50, title: 'Quadro de 12 V', lines: ['fusíveis dos', 'circuitos'], kind: 'dc' },
      { x: 920, y: 50, title: 'Cargas em 12 V', lines: ['luzes, bomba', 'e geladeira'], kind: 'dc' },
      { x: 690, y: 230, title: 'Inversor', lines: ['12 V para', '127 V ou 220 V'], kind: 'ac' },
      { x: 690, y: 410, title: 'Transferência', lines: ['externa ou', 'inversor'], kind: 'ac' },
      { x: 920, y: 410, title: 'Tomadas', lines: ['127 V ou 220 V'], kind: 'ac' },
    ],
    wires: [
      { points: [[180, 92], [290, 92]], kind: 'pv' },
      { points: [[450, 92], [560, 92]], kind: 'dc' },
      { points: [[180, 232], [290, 232]], kind: 'dc' },
      { points: [[450, 232], [560, 232]], kind: 'dc' },
      { points: [[450, 372], [560, 372]], kind: 'dc' },
      { points: [[180, 512], [290, 512]], kind: 'ac' },
      { points: [[450, 512], [560, 512]], kind: 'dc' },
      { points: [[560, 92], [690, 92]], kind: 'dc' },
      { points: [[850, 92], [920, 92]], kind: 'dc' },
      { points: [[560, 272], [690, 272]], kind: 'dc' },
      { points: [[770, 314], [770, 410]], kind: 'ac' },
      { points: [[262, 512], [262, 620], [770, 620], [770, 494]], kind: 'ac' },
      { points: [[850, 452], [920, 452]], kind: 'ac' },
    ],
    protections: [
      { x: 235, y: 92, code: 'D1', kind: 'pv' },
      { x: 510, y: 92, code: 'F1', kind: 'dc' },
      { x: 220, y: 232, code: 'F2', kind: 'dc' },
      { x: 510, y: 232, code: 'F3', kind: 'dc' },
      { x: 488, y: 372, code: 'F4', kind: 'dc' },
      { x: 220, y: 512, code: 'D3', kind: 'ac' },
      { x: 510, y: 512, code: 'F8', kind: 'dc' },
      { x: 622, y: 92, code: 'F5', kind: 'dc' },
      { x: 885, y: 92, code: 'F6', kind: 'dc' },
      { x: 622, y: 272, code: 'F7', kind: 'dc' },
      { x: 885, y: 452, code: 'D2', kind: 'ac' },
    ],
  },
};

export type SystemDiagramId = keyof typeof systemDiagrams;

/** Diagrama com os textos no idioma pedido; posições e ligações não mudam. */
export function localizedDiagram(id: SystemDiagramId, lang: Lang): SystemDiagram {
  const diagram = systemDiagrams[id];
  if (lang === 'pt') return diagram;
  const translate = (text: string) => {
    const translated = DIAGRAM_TEXT_EN[text];
    if (translated === undefined) throw new Error(`Diagrama ${id}: falta traduzir "${text}".`);
    return translated;
  };
  return {
    ...diagram,
    title: translate(diagram.title),
    description: translate(diagram.description),
    nodes: diagram.nodes.map((node) => ({ ...node, title: translate(node.title), lines: node.lines.map(translate) })),
    ...(diagram.bus ? { bus: { ...diagram.bus, label: translate(diagram.bus.label) } } : {}),
  };
}

export type Primitive =
  | { type: 'path'; points: Array<[number, number]>; role: CircuitKind }
  | { type: 'rect'; x: number; y: number; w: number; h: number; r: number; role: 'node' | 'protection' | 'bus'; kind: CircuitKind }
  | { type: 'text'; x: number; y: number; text: string; size: number; bold: boolean; role: 'title' | 'detail' | 'code'; align: 'center' | 'left'; kind: CircuitKind };

/** Converte o diagrama em formas simples, na ordem de desenho. */
export function diagramPrimitives(diagram: SystemDiagram): Primitive[] {
  const shapes: Primitive[] = diagram.wires.map(({ points, kind }) => ({ type: 'path', points, role: kind }));
  if (diagram.bus) {
    const { x, y, h, label } = diagram.bus;
    shapes.push({ type: 'rect', x: x - 6, y, w: 12, h, r: 6, role: 'bus', kind: 'dc' });
    shapes.push({ type: 'text', x, y: y - 12, text: label, size: 15, bold: true, role: 'code', align: 'center', kind: 'dc' });
  }
  for (const { x, y, w = NODE_WIDTH, h = NODE_HEIGHT, title, lines, kind } of diagram.nodes) {
    shapes.push({ type: 'rect', x, y, w, h, r: 12, role: 'node', kind });
    const top = y + h / 2 - (lines.length * 17) / 2 + 3;
    shapes.push({ type: 'text', x: x + w / 2, y: top, text: title, size: 17, bold: true, role: 'title', align: 'center', kind });
    lines.forEach((line, index) => shapes.push({
      type: 'text', x: x + w / 2, y: top + 19 + index * 17, text: line, size: 14, bold: false, role: 'detail', align: 'center', kind,
    }));
  }
  for (const { x, y, code, kind, vertical } of diagram.protections) {
    const [w, h] = vertical ? [16, 34] : [34, 16];
    shapes.push({ type: 'rect', x: x - w / 2, y: y - h / 2, w, h, r: 4, role: 'protection', kind });
    shapes.push({ type: 'path', points: vertical ? [[x, y - 11], [x, y + 11]] : [[x - 11, y], [x + 11, y]], role: kind });
    shapes.push(vertical
      ? { type: 'text', x: x + 16, y: y + 5, text: code, size: 15, bold: true, role: 'code', align: 'left', kind }
      : { type: 'text', x, y: y - 15, text: code, size: 15, bold: true, role: 'code', align: 'center', kind });
  }
  return shapes;
}

/** Códigos usados no diagrama, na ordem da lista `PROTECTIONS`. */
export function diagramProtections(diagram: SystemDiagram, lang: Lang = 'pt'): Array<{ code: ProtectionCode; text: string }> {
  const texts = lang === 'pt' ? PROTECTIONS : PROTECTIONS_EN;
  const used = new Set(diagram.protections.map(({ code }) => code));
  return (Object.keys(PROTECTIONS) as ProtectionCode[])
    .filter((code) => used.has(code))
    .map((code) => ({ code, text: texts[code] }));
}
