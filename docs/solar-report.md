[English](./solar-report.md) | [Português (Brasil)](./solar-report.pt-BR.md)

# PDF Report — Electrical Planner

For the tool's architecture, formulas, and general limitations, see [planejador-eletrico.md](./planejador-eletrico.md).

## Report

The basic guide is assembled locally in the browser from the current configuration, with five sections: summary, equipment consumption, estimated battery bank, inverter, and assumptions/limits. When the user enables the solar step, a sixth section, **Solar energy and controller**, is added before the assumptions. The inventory distinguishes manufacturer references, editable generic scenarios, and custom loads.

Freedom DF4100 and Rolls AGM use published discharge capacity and DoD to estimate energy and battery quantity without requiring unknown directional efficiencies. LiFePO₄ retains the method with the profile's discharge efficiency. No method promises actual capacity at any temperature or operating rate.

Missing parameters are not invented. Alternator or mains recharging and chargers remain outside the scope of this guide and are explicitly covered in a limitations note instead of several incomplete sections. Cables and protection appear only when the Installation step is enabled: the sheets of the preliminary electrical diagram are added at the end of the PDF, with their own numbering. Panels and controller appear only when the solar step is enabled, using the CRESESB method and loss factors described in [planejador-eletrico.md](./planejador-eletrico.md). Warnings about known incompatibilities, such as exceeding published parallel or discharge limits, remain visible.

The inverter calculation reports minimum continuous and peak power and checks battery/BMS currents. Selected continuous power is compared with the calculated minimum; insufficient power generates a warning. Peak power and starting duration still require checking the model's datasheet.

Without published starting power, the calculated peak does not confirm that appliances can start. With no AC loads, the guide states that an inverter is not required for the selected loads.

The report uses summary blocks, numbered headings, highlighted values, a load table adapted into mobile cards, and warnings only when applicable. The consumption breakdown separates DC loads, AC loads, inverter losses, and no-load operation.

The flow is explicit: **Generate PDF → Save/Share PDF** when the browser supports file sharing. The first button generates an A4 file directly on the device with jsPDF, loaded only during export. The second calls `navigator.share()` directly on the new tap, without loading or generating files before that call, and delivers a `File` named with the `.pdf` extension and `application/pdf` type to the native menu. On iPhone, this is the menu where users can choose **Save to Files**, without relying on PDF-viewer controls.

Detection uses `navigator.canShare({ files })` with the actual file. Only without that support does the tool offer **Download PDF**, a native link with a filename and the `download` attribute. The sharing result does not change that choice: completing, closing the menu, or receiving a refusal preserves the PDF and allows another attempt, without revealing another save button. API completion is not presented as confirmation that the user saved the file. `AbortError` receives a neutral message because the API result cannot confirm whether the file was saved to its destination.

**Preview PDF** opens a dialog within the page, with PDF.js and its worker served locally. It uses neither Blob URLs in external tabs nor the browser's native viewer. The library is loaded only for preview; the generated file is read directly in memory and is not sent to a service. The viewer renders one page at a time, offers **Previous**, **Next**, **Zoom in**, and **Fit to screen**, and preserves the HTML report for assistive-technology reading. Closing, leaving the report, or generating another PDF cancels pending rendering, terminates the worker, and releases the canvas. Loading or rendering failures are reported in Portuguese without preventing PDF saving.

The `pdfjs-dist` dependency is pinned to the `~5.4.624` line, compatible with the project's Node 22.12 minimum. Before updating to another line, check its Node requirement and validate the production-build worker.

There is no automatic download click after asynchronous operations, `window.open()`, `window.print()`, screenshot, or external generation service. Sharing occurs only through an explicit action to the destination selected by the user. The screen and PDF share the same data presentation in `report-presentation.ts`, preventing differences in values, omissions, and warnings.

The local URL used by the download remains valid while the report is open, without a one-second expiration. On generating again or leaving the report step, the previous link is removed and its URL revoked. A generation still in progress cannot expose an outdated file after those actions.

The PDF contains selectable text, embedded official fonts, headers, numbered footers, and automatic pagination, including continuation of the equipment table. Manrope regular/bold and DM Serif Display are served locally from `public/media/branding/fonts/`, with their OFL licenses. The first export must load the tool's files; it does not depend on Google Fonts at generation time. The browser still controls permissions and download destination.

During generation, the button is busy and unavailable to prevent duplicate clicks. Failures are reported in Portuguese without losing the form or silently falling back to printing. Form-validation warnings are also localized in Portuguese, regardless of the browser language.

## Excel spreadsheet

**Download spreadsheet (Excel)** generates a `.xlsx` file on the click itself, with two sheets:

- **Summary:** identification, system summary, battery bank (including how to connect it), inverter, solar energy when enabled, warnings, assumptions, and final notice.
- **Consumption:** one row per equipment item (name, category, supply, quantity, use per unit, and daily energy in Wh) and the daily-consumption breakdown. Quantities and energies are numeric cells that can be totaled and edited.

The file opens directly in Excel, Numbers, and Google Sheets without conversion. It is assembled in `src/lib/solar/report-xlsx.ts`, without dependencies: an uncompressed ZIP package with the minimum Office Open XML parts (`[Content_Types].xml`, relationships, `workbook.xml`, `styles.xml`, and one worksheet per sheet, with text in `inlineStr` cells). Generation reuses the same presentation as the screen and PDF and does not discard a PDF already generated. Compatibility was verified by opening the file in Excel and `openpyxl`.

## Progress saved in the browser

The form is automatically saved in the browser's `localStorage` (key `odisseia-mundana:planejador-eletrico`), including the current step and manually added equipment. Nothing is sent to a server. **Restart** deletes these data after confirmation. The logic is in `src/scripts/solarWizardStorage.ts`: each field is identified by the radio group or first `data-*` attribute, prefixed by the catalog equipment; unknown fields are ignored during restoration, and the format version (`version: 1`) invalidates incompatible data.

## Legacy JSON contract

The public interface provides PDF and Excel spreadsheet output, without buttons, a file selector, or a JSON import/export flow. Progress saved in the browser uses its own format, independent of this contract.

The versioned `.odisseia-solar.json` contract remains isolated in `src/lib/solar/project-file.ts`, with validation tests for versions 1 and 2 preserved. The legacy module is not loaded by the public wizard.
