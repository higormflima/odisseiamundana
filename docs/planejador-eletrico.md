[English](./planejador-eletrico.md) | [Português (Brasil)](./planejador-eletrico.pt-BR.md)

# Electrical Planner — architecture and maintenance

## Purpose

The Electrical Planner is a local pre-sizing tool for off-grid systems, with the page title **Electrical Planner for Motorhome and Van**, available at `/pt/planejador-eletrico/` (`/en/electrical-planner/` in English). The old `/pt/odisseia-solar/` address redirects to the new one, preserving parameters such as `utm_source`, and is not indexed. It totals equipment consumption and estimates the battery bank, inverter, and, optionally, solar panels and the minimum charge-controller current. It does not replace an executive design or validation by a qualified professional.

The previous name was Odisseia Solar. Internal code identifiers (the `solar/` folders, `.solar-*` classes, and the legacy `odisseia-solar-project` format) remain; only the public address changed. The public interface provides a PDF report and an Excel spreadsheet (`.xlsx`), without JSON import or export.

The steps are: **Vehicle → Loads → Battery → Solar (optional) → Installation (optional) → Report**. For loads, users can start with a ready-made profile, search the catalog, adjust power, hours and duty cycle, or add their own equipment. Help explains how to determine consumption from the label, Inmetro's ENCE label, a plug-in meter, or a battery monitor.

## Architecture

| Responsibility | File |
|---|---|
| Page, metadata, and JSON-LD | `src/views/ElectricalPlannerPage.astro`, used by the `src/pages/pt/planejador-eletrico.astro` route (redirect in `src/pages/pt/odisseia-solar.astro`) |
| Site layout and navigation integration | `src/layouts/SiteLayout.astro` |
| Page structure, progress, and PDF dialog | `src/components/SolarConfigurationWizard.astro` |
| Markup for each step and the side summary | `src/components/solar/*.astro` |
| Form state, events, report, and PDF/Excel actions | `src/scripts/solarWizard.ts` |
| Progress saved in the browser | `src/scripts/solarWizardStorage.ts` |
| Planner styles (`.solar-`-prefixed selectors) | `src/styles/solar-wizard.css` |
| Local insolation, load, profile, solar-factor, and component catalogs | `src/lib/solar/catalogs.ts` |
| Domain types and pure calculation functions | `src/lib/solar/calculations.ts` |
| Installation step fields and conversion of the answers to the electrical model | `src/lib/solar/installation-form.ts` |
| Electrical model, cables and protections for the diagram ([approved rules](./regras-diagrama-eletrico.md)) | `src/lib/solar/installation.ts` |
| Circuit list, conditional fields and diagram generation on the page | `src/scripts/solarInstallation.ts` |
| Drawing of the technical diagram sheets and SVG | `src/lib/solar/single-line-diagram.ts` |
| Simple drawing, explanation of each part and downloadable HTML file | `src/lib/solar/visual-diagram.ts` |
| Own illustrations and choice of picture for each appliance | `src/lib/solar/diagram-art.ts` |
| Report composition from calculation functions | `src/lib/solar/report.ts` |
| Text and values shared between the screen and PDF | `src/lib/solar/report-presentation.ts` |
| Local A4 PDF generation with embedded fonts | `src/lib/solar/report-pdf.ts` |
| Dependency-free Excel spreadsheet (`.xlsx`) | `src/lib/solar/report-xlsx.ts` |
| Local PDF preview without external tabs | `src/lib/solar/pdf-preview.ts` |
| Portuguese form-validation messages | `src/lib/solar/validation.ts` |
| Legacy JSON contract and validation, with no public-interface integration | `src/lib/solar/project-file.ts` |
| Engine, catalog, report, and JSON tests | `tests/solar-*.test.mjs` |

The flow is: browser form → local catalog data and editable values → calculation functions → shared presentation → on-screen report, PDF, and Excel spreadsheet. The PDF is generated locally with jsPDF and saved through native sharing or download, without printing. There is no backend, database, or calculation API. Progress is stored only in the browser's `localStorage` and can be deleted with **Restart**.

## Formulas and interpretation

In the formulas, `η` is efficiency expressed as a decimal fraction (for example, 95% = 0.95), and `DoD` is depth of discharge, also as a fraction.

### Load energy

| Supplied basis | Daily energy per unit |
|---|---|
| Power and time | `P × horas por dia` |
| Average continuous power | `P_média × 24` |
| Compressor cycle | `P_funcionamento × janela diária × ciclo de trabalho` |
| DC load through a 24→12 V converter | appliance energy ÷ η_conversor; the difference appears as converter loss |
| Published or supplied daily energy | `Wh/dia informado` — it is not multiplied by 24 again |
| Current and time | `I × V × horas por dia`; only for a DC load at battery-bank voltage |
| Monthly label consumption (kWh/month) | `kWh/month × 1,000 ÷ 30`; 30-day month convention, with no correction for vehicle conditions |
| Daily consumption in Ah | `Ah/day × V`; only for a DC load at battery-bank voltage |

The result for each basis is multiplied by quantity. AC loads are converted to energy required at the battery bus by dividing their daily energy by inverter efficiency. Standby consumption is `P_standby × no-load hours`.

```text
E_barramento/dia =
  E_cargas_DC/dia
  + E_cargas_AC/dia ÷ η_inversor
  + P_espera × horas_sem_carga
```

Daily energy calculation does not depend on simultaneity. Simultaneity is used when sizing inverter power.

### Battery bank

```text
E_utilizável = E_barramento/dia × dias_de_autonomia
E_nominal_LiFePO4 = E_utilizável ÷ (DoD × η_descarga)
E_nominal_capacidade_publicada = E_utilizável ÷ DoD
Capacidade_Ah = E_nominal ÷ tensão_nominal_real_da_bateria
```

The `published-discharge` basis, used for Freedom and Rolls AGM, represents published discharge capacity: it assumes neither 100% discharge efficiency nor losses/recharge time. Approximate usable energy per unit is voltage × published Ah × DoD. The previous `stored-energy` basis, with discharge efficiency, is retained for LiFePO₄ and existing calculations.

The actual nominal voltage (for example, 12.8 V or 25.6 V) is used to convert to Ah and calculate inverter current. Charging efficiency is not part of this capacity formula; the technical recharge and engine-generation functions still require it, but are not called by the guide.

For the reported configuration, the parallel quantity is rounded up from nominal capacity in Ah divided by the capacity of each unit. The corresponding LiFePO₄ profile is treated as one unit of a nominal 12 V or 24 V bank; for lead-acid/AGM, the series quantity derives from bank voltage divided by each battery's voltage. Known parallel-unit limits generate a warning when exceeded.

### PV array and MPPT

The engine contains `calculatePvSizing`, but the interface uses the simpler coverage estimate described below. The detailed function, available for future technical use, uses:

```text
P_requerida =
  E_barramento/dia
  ÷ (HSP × fator_de_desempenho × η_MPPT × η_carga_bateria)
```

Array performance factor excludes MPPT and battery efficiencies, which are applied separately. Module quantity is rounded up and adjusted to the supplied series configuration. Thermal corrections use the exact module model's coefficients relative to 25 °C, as a fraction per °C (`fator = 1 + coeficiente × (temperatura − 25 °C)`): Voc is checked at minimum temperature; Vmp and currents at maximum temperature. Missing coefficients leave the check pending instead of receiving assumed values.

Estimated MPPT output current is `potência instalada × η_MPPT ÷ tensão de carga da bateria`. The engine also checks PV-voltage limits, short-circuit current, operating current when published, and maximum charging current. Known failures are marked incompatible; missing data and possible power limiting require confirmation.

### Solar coverage and controller (optional step)

The solar step follows the critical-month method from the *Manual de Engenharia para Sistemas Fotovoltaicos* (CRESESB/CEPEL, 2014, section 6.2, Eq. 6.2 and 6.3, p. 309), implemented in `calculateSolarCoverage`:

```text
E_gerar = E_barramento/dia ÷ η_bat
P_ideal (Wp) = E_gerar ÷ (HSP × Red1 × Red2)
Geração (Wh/dia) = P_disponível × HSP × Red1 × Red2 × η_bat
Cobertura = Geração ÷ E_barramento/dia
Déficit = max(0, E_barramento/dia − Geração)
I_controlador_mínima = P_instalar ÷ tensão nominal do banco
P_instalar = min(P_ideal, P_disponível), ou P_ideal sem limite informado
```

- `Red1 = 0.75` (manual default): dirt, degradation, manufacturing tolerance, and temperature of crystalline-silicon modules.
- `Red2 = 0.9` (manual default): wiring, controller, diodes, and other losses.
- `η_bat` is overall battery efficiency: 86% for lead-acid and AGM (the manual's suggested value for lead-acid); for LiFePO₄, the product of charge and discharge efficiencies in the selected profile. All values are editable.
- Roof limit is supplied as maximum power in Wp. Without this limit, the tool shows only ideal power.
- Controller current is conservative: potência a instalar ÷ tensão nominal do banco, without losses. It uses the lower of ideal power and the power that fits the vehicle, because a roof larger than required does not force additional panels; in that case, the report shows the "recommended installation power". Maximum input voltage and thermal correction are not checked without a specific panel and controller.
- The controller suggestion (`suggestChargeControllers`) chooses the smallest common size among 10, 20, 30, and 40 A — the most common retail current ratings, defined by the owner as a planning reference. Above 40 A, it divides the array among equal controllers, each connected to a share of the panels, and notes that higher-current models also exist.
- National HSP is an annual average; the manual sizes for the month with the worst irradiation. Interface and report text instruct the user to supply a lower value for winter or low-sun regions.

The more detailed `calculatePvSizing` function, which depends on a specific module and MPPT, remains available in the engine but is not used by the interface.

### Inverter and chargers

For AC loads marked simultaneous:

```text
P_contínua mínima = soma(P_nominal × quantidade)
P_pico mínimo = soma(max(P_nominal, P_partida) × quantidade)
I_bateria = P ÷ (tensão_nominal_real_da_bateria × η_inversor)
```

The engine checks continuous and peak currents against the supplied battery/BMS limits. The guide compares minimum continuous power with the power selected in the form; peak power and its duration require checking the datasheet. The editable initial scenario is 220 V and 2,000 W, with efficiency and usage assumptions described in [solar-catalogs.md](./solar-catalogs.md).

The engine's DC-DC and AC-DC sizing functions, when given a complete recharge plan, calculate:

```text
I_saida = energia_a_armazenar ÷ (tempo × tensão_de_carga × η_carga_bateria)
P_saida = I_saida × tensão_de_carga
P_entrada = P_saida ÷ η_carregador
I_entrada_DC = P_entrada ÷ tensão_do_veículo
I_entrada_AC = P_entrada ÷ (tensão_AC × fator_de_potência)
```

Battery, alternator, or circuit limits can only be checked when their data are known. Cables and protection are calculated only in the Installation step, from the data entered by the user.

### Installation and diagram (optional step)

The step generates the preliminary electrical diagram on screen and at the end of the PDF. The calculation and drawing follow the [electrical diagram rules](./regras-diagrama-eletrico.md).

There are two drawings of the same calculation:

- **Simple drawing**, for the general user: pictures, colours and a short explanation of each part, by tapping it or in a list. It appears only on the page and can be downloaded as a single HTML file, without scripts, that opens offline.
- **Technical diagram**, for the professional: the sheets with symbols, schedule and open points, on the page and in the PDF.

Codes, cables and protection are always the same in both; `tests/solar-visual-diagram.test.mjs` checks this. The pictures are our own drawings: do not use manufacturer photos or logos.

- **Reused data:** loads, voltage, bank and inverter come from the previous steps. Panels are included only when the Solar step is enabled.
- **Required or optional:** only distances and data without which nothing can be calculated are required. Optional fields left blank appear as "to be defined"; no value is assumed, except 40 °C along the cable route, which can be changed.
- **Grouped circuits:** the user enters one number for the main cables, one for the direct-current circuits and one for the alternating-current circuits (which includes D3). The number applies to every run in the group, so users are told to count the worst section.
- **Appliance circuits:** each load starts with its own circuit and can be joined with an earlier load in the list that has the same supply.
- **Limits of this version:** one panel array with one controller. The diagram is not generated if the bank exceeds the parallel battery limit or if required data is missing; the report states the reason.
- **New fields:** they live in `installationGroups`, with text in both languages. The key (`data-field-key`) also identifies the value saved in the browser; do not rename it without need.

## Data updates

Catalogs are local copies and are not queried at runtime. Their values, types, and references are in `src/lib/solar/catalogs.ts`; source descriptions, conditions, and limitations are in [solar-catalogs.md](./solar-catalogs.md).

When updating a record:

1. Use a source appropriate to the data — preferably the official datasheet for the exact model or an identifiable methodological source. Do not transfer parameters between revisions or similar products.
2. Record the source name and URL, access date, unit, test conditions, and derivation when the value is calculated.
3. Keep unknown fields absent; do not fill gaps with estimates, generic values, or unjustified conversions.
4. For countries, keep the three-letter code, period, unit, aggregation methodology, and source attribution with the dataset.
5. Update `docs/solar-catalogs.md` and the affected catalog or calculation tests. Validate with `pnpm.cmd test` and `pnpm.cmd exec astro build`.
6. The legacy JSON contract in `project-file.ts` is not part of the public interface. Preserve compatibility and strict validation when changing it.

## Known limitations

- The registered HSP values are modeled national annual averages, not local measurements or the critical month used in the CRESESB method.
- The three options are LiFePO₄ (NPP profiles), lead-acid (Freedom DF4100, 220 Ah C20), and AGM (Rolls S12-230AGM-RE, 210 Ah C20). Initial Freedom/AGM DoD is 20%/50%, editable and with separately documented bases; there are no generic efficiencies or automatic adjustment by discharge rate.
- The guide does not size alternator or mains recharging or chargers. Cables, fuses, and circuit breakers appear only in the preliminary diagram of the Installation step. In the Solar step, panels and controller receive only the coverage estimate and minimum current; maximum input voltage, series/parallel arrangement, and thermal correction require datasheets for the selected panel and controller.
- There are generic power and daily-use examples in every category, alongside manufacturer references (Dometic, Resfri Ar); they do not represent universal specifications. Generic DC examples apply at 12 and 24 V; manufacturer references at another voltage remain visible but disabled and, on a 24 V bank, can be included through the 24→12 V converter, with converter loss included in consumption.
- Ready-made profiles (weekend, full-time travel, remote work) only select catalog items; they do not represent travelers' average consumption.
- The Victron SUN reference is for 230 V nominal output; the initial 220 V scenario is an editable planning assumption, not a product specification. Continuous-power comparison does not confirm starting peaks.
- There is no JSON import/export or synchronization between devices; saved progress applies only to the current browser. The PDF and spreadsheet are generated locally, but the browser and operating system control permissions and save destination.

See [solar-report.md](./solar-report.md) for PDF details and the legacy contract, and [solar-catalogs.md](./solar-catalogs.md) for the sources and conditions of current data.
