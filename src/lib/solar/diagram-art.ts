// Ilustrações próprias do diagrama simples. Cada uma é centrada em (0, 0) e cabe em um quadrado de 80 unidades.

const INK = '#28405F';
const OCEAN = '#314B7B';
const PALE = '#EAF0F7';
const COPPER = '#D18E59';
const SKY = '#BFE6F7';

const rect = (x: number, y: number, w: number, h: number, fill = '#fff', rx = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill = '#fff') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line = (d: string, color = INK, width = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const shape = (d: string, fill = '#fff') => `<path d="${d}" fill="${fill}"/>`;

const batteryCase = (x: number, y: number) => [
  rect(x - 27, y - 28, 12, 8, '#9AA7B8', 1), rect(x + 15, y - 28, 12, 8, '#9AA7B8', 1), rect(x - 36, y - 21, 72, 46, OCEAN, 5), rect(x - 36, y - 21, 72, 11, INK, 4),
  line(`M${x - 26} ${y + 6}h12M${x - 20} ${y}v12M${x + 14} ${y + 6}h12`, '#fff', 3),
].join('');

const ART = {
  solar: rect(-38, -30, 76, 60, '#1F3D6D', 3) + line('M-38 -10H38M-38 10H38M-19 -30V30M0 -30V30M19 -30V30', '#7FA3CF', 1.5),
  controller: rect(-28, -38, 56, 76) + rect(-28, -38, 56, 14, OCEAN) + rect(-19, -17, 38, 20, SKY, 2) + line('M-13 -3l7 -7 6 4 11 -8') + circle(-10, 14, 4, PALE) + circle(10, 14, 4, PALE) + line('M-18 28v6M-6 28v6M6 28v6M18 28v6'),
  battery: batteryCase(0, 0),
  batteries: batteryCase(5, 9) + batteryCase(-4, -9),
  van: shape('M-38 20V-14a8 8 0 0 1 8 -8H10l16 18 12 6V20z', PALE) + shape('M8 -14h2l13 14H8z', SKY) + rect(-28, -14, 26, 13, SKY, 2) + circle(-19, 21, 9, '#5B6675') + circle(21, 21, 9, '#5B6675') + circle(-19, 21, 3) + circle(21, 21, 3),
  dcdc: rect(-38, -26, 76, 52, OCEAN, 6) + line('M-24 -9H22M14 -16l9 7 -9 7M24 12H-22M-14 5l-9 7 9 7', '#fff', 3),
  charger: rect(-38, -26, 76, 52, PALE, 6) + shape('M4 -19 -11 4H-1L-5 20 12 -5H2z', COPPER) + line('M-30 -14v28M30 -14v28'),
  inverter: rect(-38, -28, 76, 56, COPPER, 6) + rect(-30, -19, 60, 25, '#fff', 3) + line('M-22 -6c5 -14 12 -14 17 0s12 14 17 0 8 -12 11 -8', '#0077A8', 3) + line('M-28 15H28M-28 21H28', INK, 1.5),
  inlet: circle(0, 0, 33, '#2E7DB8') + circle(0, 0, 23, '#DCEFFA') + circle(-9, 5, 4, INK) + circle(9, 5, 4, INK) + circle(0, -10, 4, INK),
  transfer: rect(-34, -28, 68, 56, '#fff', 5) + circle(-16, -12, 4, INK) + circle(16, -12, 4, INK) + circle(0, 15, 4, INK) + line('M0 15 14 -9', COPPER, 5),
  fridge: rect(-22, -37, 44, 74, '#fff', 5) + line('M-22 -12H22M-14 -28v9M-14 -5v14'),
  lamp: shape('M-24 6a24 24 0 0 1 48 0z', '#FFE9A8') + rect(-29, 5, 58, 7, '#fff', 3) + line('M0 19v12M-18 18l-7 10M18 18l7 10', COPPER, 3) + line('M0 -18v-14'),
  pump: rect(-34, -12, 40, 28, COPPER, 5) + circle(15, 2, 18, PALE) + circle(15, 2, 6, INK) + line('M15 -16v-14M-26 16v10M-2 16v10', INK, 4),
  fan: rect(-32, -32, 64, 64, '#fff', 8) + circle(0, 0, 25, PALE) + shape('M0 0c-5 -11 0 -20 8 -21 5 7 1 16 -8 21zM0 0c12 1 17 9 14 17 -9 1 -15 -6 -14 -17zM0 0c-7 9 -17 10 -22 3 4 -8 13 -10 22 -3z', OCEAN) + circle(0, 0, 4),
  aircon: rect(-36, -24, 72, 32, '#fff', 7) + line('M-27 -3H27M-27 -14h12') + line('M-20 16c5 5 -5 9 0 14M0 16c5 5 -5 9 0 14M20 16c5 5 -5 9 0 14', '#2E9CCB', 3),
  heater: rect(-34, -28, 68, 56, '#fff', 6) + shape('M0 -20c14 13 16 20 13 28a14 14 0 0 1 -26 0c-2 -7 2 -11 6 -15 1 4 3 5 5 5 2 -7 0 -12 2 -18z', COPPER),
  outlet: rect(-24, -33, 48, 66, '#fff', 6) + circle(0, -13, 11, PALE) + circle(0, 14, 11, PALE) + line('M-4 -13v.01M4 -13v.01M-4 14v.01M4 14v.01', INK, 5),
  laptop: rect(-27, -25, 54, 38, INK, 4) + rect(-22, -20, 44, 28, SKY, 1) + shape('M-37 16H37l-5 9H-32z', PALE),
  screen: rect(-37, -27, 74, 46, INK, 4) + rect(-32, -22, 64, 36, SKY, 1) + line('M0 19v9M-15 29H15', INK, 4),
  microwave: rect(-37, -23, 74, 46, '#fff', 5) + rect(-30, -16, 42, 32, SKY, 3) + line('M22 -13h8M22 -5h8M22 3h8M26 12v.01', INK, 3),
  cooktop: rect(-36, -28, 72, 56, '#38424F', 6) + '<g fill="none" stroke="#F3B27F" stroke-width="3"><circle cx="-16" cy="-7" r="11"/><circle cx="17" cy="-7" r="8"/></g>' + line('M-14 18v.01M0 18v.01M14 18v.01', '#fff', 5),
  kettle: shape('M-18 -20H14l7 47H-25z', PALE) + line('M15 -14c22 -2 20 30 6 30M-4 -20v-8M-20 -6l-12 -7', INK, 4),
  antenna: rect(-34, -14, 68, 30, '#fff', 5) + line('M-22 1v.01M-11 1v.01', COPPER, 5) + line('M18 -14v-10M9 -27a13 13 0 0 1 18 0M3 -34a22 22 0 0 1 30 0', INK, 3),
  phone: rect(-17, -34, 34, 68, INK, 6) + rect(-12, -27, 24, 50, SKY, 2) + shape('M3 -18 -7 -1h7l-3 14L8 -5H1z', COPPER),
  shower: rect(-22, -34, 44, 60, '#fff', 9) + shape('M0 -20c9 12 12 17 12 23a12 12 0 0 1 -24 0c0 -6 3 -11 12 -23z', '#2E9CCB') + line('M-10 26v9M10 26v9', INK, 4),
  appliance: rect(-20, -14, 40, 32, PALE, 7) + line('M-9 -14v-15M9 -14v-15M0 18v16', INK, 5) + shape('M3 -9 -7 4h7l-3 10L8 0H1z', COPPER),
} as const;

export type ArtName = keyof typeof ART;

/** Palavras em português e inglês, sem acento; a primeira que combina com o nome define a figura. */
const LOAD_ART: Array<[RegExp, ArtName]> = [
  [/ar.condicionado|air.condition|climatizador|btu/, 'aircon'],
  [/aquecedor de agua|water heater|boiler|manta de aquecimento|tank heating|chuveiro|shower/, 'shower'],
  [/aquecedor|heater|calefa|furnace/, 'heater'],
  [/geladeira|frigobar|refrigerador|freezer|fridge|refrigerator|cfx/, 'fridge'],
  [/micro.?ondas|microwave|forno|oven|torradeira|toaster/, 'microwave'],
  [/cooktop|fogao|inducao|induction|stove/, 'cooktop'],
  [/chaleira|kettle|cafeteira|coffee|panela|fryer|cooker/, 'kettle'],
  [/bomba|pump/, 'pump'],
  [/exaustor|ventilador|claraboia|\bfan\b|blower/, 'fan'],
  [/luz|lamp|luminaria|\bspot|led light|ilumina|lighting|light\b/, 'lamp'],
  [/celular|phone|usb|tablet/, 'phone'],
  [/notebook|laptop|computador|computer/, 'laptop'],
  [/\btv\b|televis|monitor|videogame|console/, 'screen'],
  [/starlink|roteador|router|hotspot|internet|antena|antenna/, 'antenna'],
  [/tomada|outlet|socket/, 'outlet'],
];

export function loadArt(name: string): ArtName {
  // Em um circuito com vários aparelhos, vale o primeiro.
  const plain = name.split(' + ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return LOAD_ART.find(([pattern]) => pattern.test(plain))?.[1] ?? 'appliance';
}

export const drawArt = (name: ArtName, x: number, y: number, scale = 1) => (
  `<g transform="translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ART[name]}</g>`
);
