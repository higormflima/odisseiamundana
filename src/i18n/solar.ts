import type { Lang } from './config.ts';
import type { EquipmentCatalogItem, SolarResourceRecord } from '../lib/solar/catalogs.ts';

export const solarI18n = {
  pt: {
    eyebrow: 'Planejador Elétrico · sistemas off-grid',
    title: 'Planejador Elétrico para Motorhome e Van',
    intro: 'Some o consumo dos seus equipamentos e descubra o banco de baterias, o inversor e os painéis solares de que você precisa. Tudo é calculado neste dispositivo.',
    storage: 'Seu progresso fica salvo apenas neste navegador.',
    reset: 'Recomeçar',
    stepsAria: 'Etapas da configuração',
    stepNames: ['Veículo', 'Cargas', 'Bateria', 'Solar', 'Instalação', 'Relatório'],
    stepCount: (current: number, total: number) => `Etapa ${current} de ${total}`,
    navigation: 'Navegação da configuração',
    back: 'Voltar',
    next: 'Continuar',
    generateReport: 'Gerar relatório',
    disclaimerStrong: 'Importante:',
    disclaimer: 'os resultados são estimativas de pré-dimensionamento baseadas nos dados informados e nos parâmetros de referência. A instalação deve ser verificada por profissional qualificado e atender às normas aplicáveis no local de utilização.',
    pdfPreviewTitle: 'Visualizar PDF',
    close: 'Fechar',
    pdfPreviewHelp: 'Este é o arquivo PDF gerado. Para leitura com tecnologia assistiva, o relatório também está disponível na página, fora desta janela.',
    pdfControls: 'Páginas e ampliação do PDF',
    previous: 'Anterior',
    nextPdf: 'Próxima',
    zoom: 'Ampliar',
    fit: 'Ajustar à tela',
    pdfStage: 'Página do PDF; role para ler quando ampliada',
    noscript: 'Ative o JavaScript do navegador para usar o assistente. Os cálculos são feitos localmente e os dados não são enviados a um servidor.',
    supportTitle: 'Gostou da ferramenta? Apoie o projeto',
    supportIntro: 'O Planejador Elétrico é gratuito, sem anúncios e sem cadastro. Se ele ajudou no seu projeto, você pode contribuir com qualquer valor para mantermos a ferramenta e o catálogo atualizados.',
    pixAlt: 'QR Code Pix para contribuir com o Planejador Elétrico',
    pixHelp: 'Aponte a câmera do app do banco para o QR Code ou, no celular, copie o código e use a opção Pix Copia e Cola. Você escolhe o valor.',
    copyPixCode: 'Copiar código Pix',
    copyPixKey: 'Copiar chave Pix',
    paymentPage: 'Abrir página de pagamento',
    randomKey: 'Chave aleatória:',
    recipient: 'Recebedor:',
    sponsorHelp: 'Contribuição única ou mensal com cartão, para quem tem conta no GitHub.',
    supportGithub: 'Apoiar no GitHub',
    pixCopied: 'Copiado. No app do seu banco, escolha Pix Copia e Cola (ou Pix com chave) e cole.',
    copyPixPrompt: 'Copie o código Pix:',
  },
  en: {
    eyebrow: 'Electrical Planner · off-grid systems',
    title: 'Electrical Planner for Motorhomes and Vans',
    intro: 'Add up your equipment consumption and find the battery bank, inverter and solar panels you need. Everything is calculated on this device.',
    storage: 'Your progress is saved only in this browser.',
    reset: 'Start over',
    stepsAria: 'Configuration steps',
    stepNames: ['Vehicle', 'Loads', 'Battery', 'Solar', 'Installation', 'Report'],
    stepCount: (current: number, total: number) => `Step ${current} of ${total}`,
    navigation: 'Configuration navigation',
    back: 'Back',
    next: 'Continue',
    generateReport: 'Generate report',
    disclaimerStrong: 'Important:',
    disclaimer: 'the results are preliminary sizing estimates based on the information provided and the reference parameters. The installation must be checked by a qualified professional and comply with the regulations applicable where it will be used.',
    pdfPreviewTitle: 'View PDF',
    close: 'Close',
    pdfPreviewHelp: 'This is the generated PDF file. For assistive technology, the report is also available on the page outside this window.',
    pdfControls: 'PDF pages and zoom',
    previous: 'Previous',
    nextPdf: 'Next',
    zoom: 'Enlarge',
    fit: 'Fit to screen',
    pdfStage: 'PDF page; scroll to read when enlarged',
    noscript: 'Enable JavaScript in your browser to use the wizard. Calculations are performed locally and data is not sent to a server.',
    supportTitle: 'Like the tool? Support the project',
    supportIntro: 'The Electrical Planner is free, with no ads and no sign-up. If it helped with your project, you can contribute any amount to help us keep the tool and catalog up to date.',
    pixAlt: 'Pix QR code to support the Electrical Planner',
    pixHelp: 'Point your banking app camera at the QR code or, on mobile, copy the code and use Pix Copy and Paste. You choose the amount.',
    copyPixCode: 'Copy Pix code',
    copyPixKey: 'Copy Pix key',
    paymentPage: 'Open payment page',
    randomKey: 'Random key:',
    recipient: 'Recipient:',
    sponsorHelp: 'One-time or monthly card contribution for GitHub account holders.',
    supportGithub: 'Support on GitHub',
    pixCopied: 'Copied. In your banking app, choose Pix Copy and Paste (or Pix with key) and paste it.',
    copyPixPrompt: 'Copy the Pix code:',
  },
} as const;

export function getSolarText(lang: Lang) {
  return solarI18n[lang];
}

export function solarTerm(lang: Lang, pt: string, en: string): string {
  return lang === 'en' ? en : pt;
}

const categoryLabels: Record<string, [string, string]> = {
  refrigeration: ['Refrigeração', 'Refrigeration'],
  lighting: ['Iluminação', 'Lighting'],
  cooking: ['Cozinha', 'Cooking'],
  electronics: ['Eletrônicos e Internet', 'Electronics and Internet'],
  water: ['Água e Higiene', 'Water and Sanitation'],
  climate: ['Climatização e Aquecimento', 'Climate Control and Heating'],
  other: ['Saúde e Outros', 'Health and Other'],
};

export function categoryLabel(lang: Lang, id: string, fallback = 'Outros'): string {
  const pair = categoryLabels[id];
  return pair ? pair[lang === 'en' ? 1 : 0] : (lang === 'en' ? 'Other' : fallback);
}

const equipmentNames: Record<string, string> = {
  'dometic-cfx5-45': 'Dometic CFX5 45 — portable 45 L compressor refrigerator',
  'dometic-cfx3-45': 'Dometic CFX3 45 — portable 45 L compressor refrigerator',
  'resfriar-geladeira-67l-12v': 'Resfri Ar 67 L (12 V) — refrigerator with compressor and freezer',
  'resfriar-geladeira-67l-24v': 'Resfri Ar 67 L (24 V) — refrigerator with compressor and freezer',
  'resfriar-geladeira-75l-12v': 'Resfri Ar 75 L (12 V) — external refrigerator with compressor and freezer',
  'resfriar-geladeira-75l-24v': 'Resfri Ar 75 L (24 V) — external refrigerator with compressor and freezer',
  'resfriar-geladeira-110l-12v': 'Resfri Ar 110 L (12 V) — side-by-side refrigerator with freezer',
  'resfriar-geladeira-110l-24v': 'Resfri Ar 110 L (24 V) — side-by-side refrigerator with freezer',
  'resfriar-rt8000-12v': 'Resfri Ar RT8000 (12 V) — rooftop air conditioner',
  'resfriar-rt8000-24v': 'Resfri Ar RT8000 (24 V) — rooftop air conditioner',
  'example-led-light': 'DC LED light — example',
  'example-coffee-maker': 'AC electric coffee maker — example',
  'example-laptop': 'Laptop with AC charger — example',
  'example-water-pump': 'DC water pump — example',
  'example-roof-fan': 'DC roof exhaust fan — example',
  'example-background-loads': 'DC detectors and standby controls — example',
  'example-absorption-fridge-gas': 'Gas absorption refrigerator (DC controls) — example',
  'example-compressor-fridge-12v': 'DC compressor refrigerator — example',
  'example-residential-fridge': 'AC household refrigerator — example',
  'example-absorption-fridge-ac': 'Absorption refrigerator connected to an AC outlet — example',
  'example-furnace-blower': 'DC gas-heater blower — example',
  'example-air-conditioner-13500': '13,500 BTU AC air conditioner — example',
  'example-air-conditioner-15000': '15,000 BTU AC air conditioner — example',
  'example-space-heater': 'AC electric space heater — example',
  'example-electric-blanket': 'AC electric blanket — example',
  'example-tank-heating-pad': 'DC tank heating pad — example',
  'example-electric-water-heater': 'AC electric water heater — example',
  'example-phone-charging': 'Mobile phone charging (USB/DC) — example',
  'example-tv-32': '32-inch AC LED TV — example',
  'example-starlink-standard': 'Starlink Standard (Gen 3) — example',
  'example-starlink-mini': 'Starlink Mini — example',
  'example-router-hotspot': 'DC 4G/5G router or hotspot — example',
  'example-game-console': 'AC game console — example',
  'example-cpap': 'DC CPAP — example',
  'example-microwave': 'AC microwave oven — example',
  'example-electric-kettle': 'AC electric kettle — example',
  'example-toaster': 'AC toaster — example',
  'example-induction-cooktop': 'AC induction cooktop — example',
  'example-pressure-cooker-air-fryer': 'Electric pressure cooker or air fryer — example',
  'example-hair-dryer': 'AC hair dryer — example',
};

const equipmentUsageEn: Record<string, string> = {
  'example-led-light': '4 h/day per light',
  'example-coffee-maker': '15 min/day',
  'example-laptop': '4 h/day',
  'example-water-pump': '20 min/day of effective operation',
  'example-roof-fan': '6 h/day',
  'example-background-loads': '24 h/day for the group of small loads',
  'example-absorption-fridge-gas': '24 h/day',
  'example-compressor-fridge-12v': '24 h/day, compressor running 50% of the time',
  'example-residential-fridge': '24 h/day, compressor running 40% of the time',
  'example-absorption-fridge-ac': '24 h/day, heater running 60% of the time',
  'example-furnace-blower': '4.3 h/day',
  'example-air-conditioner-13500': '8 h/day, compressor running 60% of the time',
  'example-air-conditioner-15000': '8 h/day, compressor running 60% of the time',
  'example-space-heater': '4 h/day, operating 70% of the time',
  'example-electric-blanket': '8 h/day, operating 50% of the time',
  'example-tank-heating-pad': '24 h/day, operating 40% of the time',
  'example-electric-water-heater': '1.5 h/day',
  'example-phone-charging': '3 h/day',
  'example-tv-32': '3 h/day',
  'example-starlink-standard': '8 h/day',
  'example-starlink-mini': '8 h/day',
  'example-router-hotspot': '24 h/day',
  'example-game-console': '2 h/day',
  'example-cpap': '8 h/day',
  'example-microwave': '10 min/day',
  'example-electric-kettle': '6 min/day',
  'example-toaster': '5 min/day',
  'example-induction-cooktop': '30 min/day, heating 70% of the time',
  'example-pressure-cooker-air-fryer': '30 min/day, heating 60% of the time',
  'example-hair-dryer': '6 min/day',
};

export function equipmentName(lang: Lang, item: EquipmentCatalogItem): string {
  return lang === 'en' ? equipmentNames[item.id] ?? item.namePt : item.namePt;
}

export function equipmentKeywords(lang: Lang, item: EquipmentCatalogItem): string {
  if (lang !== 'en') return item.keywordsPt ?? '';
  return `${equipmentNames[item.id] ?? ''} ${item.keywordsPt ?? ''}`;
}

function format(lang: Lang, value: number, digits = 4): string {
  return value.toLocaleString(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits: digits });
}

export function equipmentConditions(lang: Lang, item: EquipmentCatalogItem): string {
  if (lang !== 'en') return item.sourceMeasurement.conditions;
  if (item.id.startsWith('dometic-')) return 'Ambient temperature 32 °C and internal temperature 4 °C';
  if (item.id.startsWith('resfriar-geladeira-')) {
    return `Published current ${format(lang, item.sourceMeasurement.value)} ± 0.5 A at ${item.sourceMeasurement.voltageV} V, outside Turbo mode`;
  }
  if (item.id.startsWith('resfriar-rt8000-')) {
    const basis = item.defaultLoad.basis;
    const btu = item.id.endsWith('12v') ? 6500 : 7500;
    return `Published maximum consumption ${format(lang, item.sourceMeasurement.value)} W (${format(lang, basis.kind === 'compressor-cycle' ? basis.runningPowerW / item.sourceMeasurement.voltageV : 0)} A) at ${item.sourceMeasurement.voltageV} V, ${format(lang, btu, 0)} BTU/h`;
  }
  const usage = equipmentUsageEn[item.id] ?? 'editable usage scenario';
  return `Generic usage scenario, not a manufacturer measurement: ${format(lang, item.sourceMeasurement.value)} W for ${usage}. Source circuit: ${item.sourceMeasurement.voltageV} V ${item.defaultLoad.supply.toUpperCase()}.`;
}

export function equipmentDerivation(lang: Lang, item: EquipmentCatalogItem): string {
  if (lang !== 'en') return item.derivationPt;
  const basis = item.defaultLoad.basis;
  if (item.id.startsWith('dometic-cfx5')) return '0.76 Ah/h × 24 h/day × 12 V = 218.88 Wh/day.';
  if (item.id.startsWith('dometic-cfx3')) return '1.03 Ah/h × 24 h/day × 12 V = 296.64 Wh/day.';
  if (item.id.startsWith('resfriar-geladeira-') && basis.kind === 'compressor-cycle') {
    const current = item.sourceMeasurement.value;
    return `${format(lang, current)} A × ${item.sourceMeasurement.voltageV} V = ${format(lang, basis.runningPowerW, 2)} W while running; × 24 h/day × 50% = ${format(lang, basis.runningPowerW * 12, 2)} Wh/day.`;
  }
  if (item.id.startsWith('resfriar-rt8000-') && basis.kind === 'compressor-cycle') {
    return `${format(lang, basis.runningPowerW)} W × 8 h/day × 60% = ${format(lang, basis.runningPowerW * 8 * 0.6, 2)} Wh/day. Uses maximum consumption; inverter mode tends to consume less.`;
  }
  if (basis.kind === 'power-time') {
    return `${format(lang, basis.powerW)} W × ${format(lang, basis.hoursPerDay)} h/day = ${format(lang, basis.powerW * basis.hoursPerDay, 2)} Wh/day per unit, before inverter losses.${item.id === 'example-water-pump' ? ' The time is 20/60 h, without rounding in the calculation.' : ''}`;
  }
  if (basis.kind === 'compressor-cycle') {
    return `${format(lang, basis.runningPowerW)} W × ${format(lang, basis.operatingWindowHoursPerDay)} h/day × ${format(lang, basis.dutyCycle * 100)}% = ${format(lang, basis.runningPowerW * basis.operatingWindowHoursPerDay * basis.dutyCycle, 2)} Wh/day per unit, before inverter losses.`;
  }
  return item.derivationPt;
}

export function equipmentUsageNote(lang: Lang, item: EquipmentCatalogItem): string {
  if (lang !== 'en') return item.usageNotePt ?? '';
  if (item.id.startsWith('resfriar-geladeira-')) {
    return 'The manufacturer publishes current but not compressor running time. The initial cycle is RVing Toolbox’s generic scenario for the same appliance type; adjust it for your use.';
  }
  if (item.id.startsWith('resfriar-rt8000-')) {
    return 'The manufacturer publishes maximum consumption, not daily use. The 8 h/day at 60% runtime are the RVing Toolbox generic air-conditioner scenario; adjust them for your use.';
  }
  if (item.usageNotePt?.startsWith('Na fonte')) {
    return 'In the source, this appliance appears as typical use with external power (shore power); on a battery-only system, consumption is usually high.';
  }
  if (item.referenceKind === 'usage-example' && item.defaultLoad.supply === 'dc') {
    return 'Power scenario valid for a 12 V or 24 V version of the appliance: choose a model at your bank voltage. The source measures the 12 V circuit.';
  }
  return item.usageNotePt ?? '';
}

export function sourceLabel(lang: Lang, sourceName: string): string {
  if (lang !== 'en') return sourceName;
  return sourceName
    .replace('exemplos de consumo diário em motorhomes', 'daily motorhome consumption examples')
    .replace('especificações do fabricante', 'manufacturer specifications')
    .replace('especificações técnicas', 'technical specifications')
    .replace('ficha técnica', 'datasheet')
    .replace('página do produto', 'product page')
    .replace('referência de porte', 'reference model')
    .replace('saída', 'output')
    .replace('revisão 5 de agosto de 2022', 'revision 5, August 2022')
    .replace('dimensionamento de sistemas off-grid', 'off-grid system sizing')
    .replace('anúncio da Freedom', 'Freedom listing')
    .replace('catálogo técnico Freedom by Heliar fornecido pelo proprietário', 'Freedom by Heliar technical catalog provided by the owner')
    .replace('Geladeira', 'Refrigerator')
    .replace('litros', 'liters')
    .replace('Ar-condicionado', 'Air conditioner')
    .replace('Controlador', 'Controller');
}

export const profileNames: Record<string, string> = {
  weekend: 'Weekend',
  'full-time': 'Full-time travel',
  'remote-work': 'Remote work',
};
export const profileDescriptions: Record<string, string> = {
  weekend: 'Refrigerator, lighting, water pump, ventilation and phones.',
  'full-time': 'The weekend profile, plus coffee maker, laptop, TV, router and small continuous loads.',
  'remote-work': 'Full-time profile with two laptops and satellite internet (Starlink Mini).',
};

const continentLabels: Record<string, string> = {
  'América do Sul': 'South America',
  'América do Norte, Central e Caribe': 'North and Central America and the Caribbean',
  Europa: 'Europe',
  África: 'Africa',
  Ásia: 'Asia',
  Oceania: 'Oceania',
  'Ilhas oceânicas': 'Oceanic islands',
};
const iso3ToIso2: Record<string, string> = {"ABW":"AW","AFG":"AF","AGO":"AO","AIA":"AI","ALA":"AX","ALB":"AL","AND":"AD","ARE":"AE","ARG":"AR","ARM":"AM","ASM":"AS","ATF":"TF","ATG":"AG","AUS":"AU","AUT":"AT","AZE":"AZ","BDI":"BI","BEL":"BE","BEN":"BJ","BES":"BQ","BFA":"BF","BGD":"BD","BGR":"BG","BHR":"BH","BHS":"BS","BIH":"BA","BLM":"BL","BLR":"BY","BLZ":"BZ","BMU":"BM","BOL":"BO","BRA":"BR","BRB":"BB","BRN":"BN","BTN":"BT","BWA":"BW","CAF":"CF","CAN":"CA","CCK":"CC","CHE":"CH","CHL":"CL","CHN":"CN","CIV":"CI","CMR":"CM","COD":"CD","COG":"CG","COK":"CK","COL":"CO","COM":"KM","CPV":"CV","CRI":"CR","CUB":"CU","CUW":"CW","CXR":"CX","CYM":"KY","CYP":"CY","CZE":"CZ","DEU":"DE","DJI":"DJ","DMA":"DM","DNK":"DK","DOM":"DO","DZA":"DZ","ECU":"EC","EGY":"EG","ERI":"ER","ESH":"EH","ESP":"ES","EST":"EE","ETH":"ET","FIN":"FI","FJI":"FJ","FLK":"FK","FRA":"FR","FRO":"FO","FSM":"FM","GAB":"GA","GBR":"GB","GEO":"GE","GGY":"GG","GHA":"GH","GIB":"GI","GIN":"GN","GLP":"GP","GMB":"GM","GNB":"GW","GNQ":"GQ","GRC":"GR","GRD":"GD","GRL":"GL","GTM":"GT","GUF":"GF","GUM":"GU","GUY":"GY","HKG":"HK","HMD":"HM","HND":"HN","HRV":"HR","HTI":"HT","HUN":"HU","IDN":"ID","IMN":"IM","IND":"IN","IOT":"IO","IRL":"IE","IRN":"IR","IRQ":"IQ","ISL":"IS","ISR":"IL","ITA":"IT","JAM":"JM","JEY":"JE","JOR":"JO","JPN":"JP","KAZ":"KZ","KEN":"KE","KGZ":"KG","KHM":"KH","KIR":"KI","KNA":"KN","KOR":"KR","KWT":"KW","LAO":"LA","LBN":"LB","LBR":"LR","LBY":"LY","LCA":"LC","LIE":"LI","LKA":"LK","LSO":"LS","LTU":"LT","LUX":"LU","LVA":"LV","MAC":"MO","MAF":"MF","MAR":"MA","MCO":"MC","MDA":"MD","MDG":"MG","MDV":"MV","MEX":"MX","MHL":"MH","MKD":"MK","MLI":"ML","MLT":"MT","MMR":"MM","MNE":"ME","MNG":"MN","MNP":"MP","MOZ":"MZ","MRT":"MR","MSR":"MS","MTQ":"MQ","MUS":"MU","MWI":"MW","MYS":"MY","MYT":"YT","NAM":"NA","NCL":"NC","NER":"NE","NFK":"NF","NGA":"NG","NIC":"NI","NIU":"NU","NLD":"NL","NOR":"NO","NPL":"NP","NRU":"NR","NZL":"NZ","OMN":"OM","PAK":"PK","PAN":"PA","PCN":"PN","PER":"PE","PHL":"PH","PLW":"PW","PNG":"PG","POL":"PL","PRI":"PR","PRK":"KP","PRT":"PT","PRY":"PY","PSE":"PS","PYF":"PF","QAT":"QA","REU":"RE","ROU":"RO","RUS":"RU","RWA":"RW","SAU":"SA","SDN":"SD","SEN":"SN","SGP":"SG","SGS":"GS","SHN":"SH","SJM":"SJ","SLB":"SB","SLE":"SL","SLV":"SV","SMR":"SM","SOM":"SO","SPM":"PM","SRB":"RS","SSD":"SS","STP":"ST","SUR":"SR","SVK":"SK","SVN":"SI","SWE":"SE","SWZ":"SZ","SXM":"SX","SYC":"SC","SYR":"SY","TCA":"TC","TCD":"TD","TGO":"TG","THA":"TH","TJK":"TJ","TKL":"TK","TKM":"TM","TLS":"TL","TON":"TO","TTO":"TT","TUN":"TN","TUR":"TR","TUV":"TV","TWN":"TW","TZA":"TZ","UGA":"UG","UKR":"UA","UMI":"UM","URY":"UY","USA":"US","UZB":"UZ","VAT":"VA","VCT":"VC","VEN":"VE","VGB":"VG","VIR":"VI","VNM":"VN","VUT":"VU","WLF":"WF","WSM":"WS","XKS":"XK","XKX":"XK","YEM":"YE","ZAF":"ZA","ZMB":"ZM","ZWE":"ZW"};

export function countryName(lang: Lang, country: SolarResourceRecord): string {
  if (lang !== 'en') return country.countryNamePt;
  const code = iso3ToIso2[country.countryIso3];
  if (!code) return country.countryNamePt;
  return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? country.countryNamePt;
}

export function continentName(lang: Lang, labelPt: string): string {
  return lang === 'en' ? continentLabels[labelPt] ?? labelPt : labelPt;
}

export function vehicleLabel(lang: Lang, value: string, fallback: string): string {
  if (lang !== 'en') return fallback;
  const labels: Record<string, string> = {
    'van-compact': 'Compact van',
    'van-large': 'Large van',
    'motorhome-medium': 'Medium motorhome',
    'motorhome-large': 'Large motorhome',
    'truck-bus': 'Converted truck or bus',
    other: 'Other',
  };
  return labels[value] ?? fallback;
}

export function batteryProfileName(lang: Lang, id: string, fallback: string): string {
  if (lang !== 'en') return fallback;
  if (id === 'npp-lfp12-8-100') return 'LiFePO₄ 12.8 V / 100 Ah reference profile — NPP LFP12.8-100';
  if (id === 'npp-lfp25-6-100') return 'LiFePO₄ 25.6 V / 100 Ah reference profile — NPP LFP25.6-100';
  return fallback;
}

export function batteryReferenceText(lang: Lang, pt: string, kind: 'name' | 'note' | 'basis' | 'conditions'): string {
  if (lang !== 'en') return pt;
  if (kind === 'name') {
    return pt.replace('Capacidades', 'Capacities');
  }
  const replacements: Array<[RegExp, string]> = [
    [/Capacidades a 25 °C; referência de dimensionamento em C20\./g, 'Capacities at 25 °C; sizing reference at C20.'],
    [/C20 a 25 °C; os 230 Ah do nome correspondem a C100\./g, 'C20 at 25 °C; the 230 Ah in the name corresponds to C100.'],
    [/20% DoD a 25 °C é a condição publicada para vida útil projetada superior a quatro anos, não um limite máximo de descarga nem garantia em qualquer uso\./g, '20% DoD at 25 °C is the published condition for a projected service life longer than four years; it is not a maximum discharge limit or a guarantee for every use case.'],
    [/DoD inicial de 50% segue a orientação geral da Rolls para equilibrar capacidade e vida cíclica em sistemas off-grid; é editável, não um limite máximo específico deste modelo nem garantia de vida útil\./g, 'An initial 50% DoD follows Rolls’ general guidance for balancing capacity and cycle life in off-grid systems. It is editable, is not a model-specific maximum limit, and does not guarantee service life.'],
    [/100% DoD é a condição publicada para o ensaio de vida cíclica a 0,2C, não uma garantia de longevidade em qualquer uso\./g, '100% DoD is the published condition for the cycle-life test at 0.2C, not a guarantee of longevity for every use case.'],
    [/Referência editável de modelo específico, não perfil universal de LiFePO₄\./g, 'Editable model-specific reference, not a universal LiFePO₄ profile.'],
  ];
  let translated = pt;
  for (const [pattern, replacement] of replacements) translated = translated.replace(pattern, replacement);
  return translated;
}

export function plannerLinks(lang: Lang, source: 'relatorio-pdf' | 'relatorio-excel'): { url: string; display: string } {
  const path = lang === 'en' ? '/en/electrical-planner/' : '/pt/planejador-eletrico/';
  const url = new URL(path, 'https://odisseiamundana.com');
  url.searchParams.set('utm_source', source);
  url.searchParams.set('utm_medium', source === 'relatorio-pdf' ? 'pdf' : 'planilha');
  url.searchParams.set('utm_campaign', 'planejador-eletrico');
  return {
    url: url.href,
    display: `odisseiamundana.com${path.replace(/\/$/, '')}`,
  };
}

export function validationMessage(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, lang: Lang): string {
  const validity = field.validity;
  const input = field instanceof HTMLInputElement ? field : undefined;
  const textField = field instanceof HTMLSelectElement ? undefined : field;
  const locale = lang === 'en' ? 'en-US' : 'pt-BR';
  const limit = (value: string) => new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(Number(value));
  if (validity.badInput) return solarTerm(lang, 'Informe um número válido.', 'Enter a valid number.');
  if (validity.valueMissing) {
    if (field instanceof HTMLSelectElement) return solarTerm(lang, 'Selecione uma opção na lista.', 'Select an option from the list.');
    if (input?.type === 'checkbox' || input?.type === 'radio') return solarTerm(lang, 'Selecione uma opção para continuar.', 'Select an option to continue.');
    return solarTerm(lang, 'Preencha este campo.', 'Fill in this field.');
  }
  if (validity.rangeUnderflow && input) return lang === 'en' ? `Enter a value greater than or equal to ${limit(input.min)}.` : `Informe um valor maior ou igual a ${limit(input.min)}.`;
  if (validity.rangeOverflow && input) return lang === 'en' ? `Enter a value less than or equal to ${limit(input.max)}.` : `Informe um valor menor ou igual a ${limit(input.max)}.`;
  if (validity.stepMismatch && input) return lang === 'en' ? `Enter a valid value in increments of ${limit(input.step || '1')}.` : `Informe um valor válido, em incrementos de ${limit(input.step || '1')}.`;
  if (validity.typeMismatch) return input?.type === 'email' ? solarTerm(lang, 'Informe um endereço de e-mail válido.', 'Enter a valid email address.') : solarTerm(lang, 'Informe um endereço válido.', 'Enter a valid address.');
  if (validity.tooLong && textField) return lang === 'en' ? `Use no more than ${textField.maxLength} characters.` : `Use no máximo ${textField.maxLength} caracteres.`;
  if (validity.tooShort && textField) return lang === 'en' ? `Use at least ${textField.minLength} characters.` : `Use pelo menos ${textField.minLength} caracteres.`;
  if (validity.patternMismatch) return solarTerm(lang, 'Use o formato solicitado para este campo.', 'Use the requested format for this field.');
  return solarTerm(lang, 'Verifique o valor informado.', 'Check the value entered.');
}
