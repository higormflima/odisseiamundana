// Textos em inglês dos diagramas. O desenho (posições e ligações) é o mesmo de diagrams.ts.
import type { ProtectionCode } from './diagrams.ts';

export const PROTECTIONS_EN: Record<ProtectionCode, string> = {
  D1: 'Panels → controller: breaker rated for direct current, which also works as a switch.',
  F1: 'Controller → battery: fuse next to the battery.',
  F2: 'Engine battery → DC-DC: fuse next to the engine battery.',
  F3: 'DC-DC → busbar: fuse next to the house busbar.',
  F4: 'Battery → busbar: main fuse, as close as possible to the positive terminal.',
  F5: 'Busbar → 12 V fuse panel: feeder fuse.',
  F6: '12 V loads: one fuse per circuit.',
  F7: 'Battery or busbar → inverter: fuse specified in the inverter manual.',
  F8: 'Charger → busbar: fuse next to the busbar.',
  D2: 'Interior outlets: breaker and RCD of 30 mA or less (GFCI in North America).',
  D3: 'Shore power inlet: main breaker and RCD of 30 mA or less.',
};

/** Tradução de cada texto dos diagramas, pela versão em português. */
export const DIAGRAM_TEXT_EN: Readonly<Record<string, string>> = {
  'Sistema básico': 'Basic system',
  'Painéis ligados ao controlador, que carrega a bateria e alimenta as cargas de 12 V. O inversor sai direto da bateria e alimenta as tomadas.':
    'Panels connected to the controller, which charges the battery and feeds the 12 V loads. The inverter connects straight to the battery and feeds the outlets.',
  'Lítio com DC-DC': 'Lithium with DC-DC',
  'Painéis e alternador carregam a bateria de lítio por um barramento de 12 V. O DC-DC regula a carga que vem do motor. Do barramento saem o quadro de 12 V e o inversor.':
    'Panels and alternator charge the lithium battery through a 12 V busbar. The DC-DC regulates the charge coming from the engine. The 12 V fuse panel and the inverter are fed from the busbar.',
  'Sistema completo com tomada externa': 'Complete system with shore power',
  'Acrescenta a tomada externa ou o gerador ao sistema de lítio: a energia que vem de fora alimenta o carregador da bateria e a chave de transferência, que escolhe entre ela e o inversor para as tomadas internas.':
    'Adds shore power or a generator to the lithium system: outside power feeds the battery charger and the transfer switch, which chooses between it and the inverter for the interior outlets.',
  'Barramento 12 V': '12 V busbar',
  'Painéis solares': 'Solar panels',
  'corrente contínua': 'direct current',
  Controlador: 'Controller',
  MPPT: 'MPPT',
  Bateria: 'Battery',
  '12 V': '12 V',
  'Cargas em 12 V': '12 V loads',
  'luzes, bomba': 'lights, pump',
  'e geladeira': 'and fridge',
  Inversor: 'Inverter',
  '12 V para': '12 V to',
  '127 V ou 220 V': '120 V or 230 V',
  Tomadas: 'Outlets',
  Motor: 'Engine',
  'alternador e': 'alternator and',
  'bateria de partida': 'starter battery',
  'DC-DC': 'DC-DC',
  'carga regulada': 'regulated charge',
  'Bateria LiFePO4': 'LiFePO4 battery',
  'com BMS; shunt': 'with BMS; shunt',
  'no negativo': 'on the negative',
  'Quadro de 12 V': '12 V fuse panel',
  'fusíveis dos': 'one fuse',
  circuitos: 'per circuit',
  'Tomada externa': 'Shore power',
  'camping ou': 'campsite or',
  gerador: 'generator',
  Carregador: 'Charger',
  'de tomada para': 'from mains to',
  bateria: 'battery',
  'Transferência': 'Transfer switch',
  'externa ou': 'shore power or',
  inversor: 'inverter',
};
