# OpenTender AI

**Community Edition** · Founded and maintained by [Ibrahim Alharthi](https://github.com/ibrahimd87) · [MIT license](LICENSE)

**مقارنة عروض المورّدين بـ60 لغة** · **Compare bids in 60 languages**

A local-first procurement toolkit for comparing one complete basket across suppliers. Compare quoted prices, identify unmet conditions and prepare a committee record with traceable findings. Runs as a single offline HTML file. No installation, account or API key is needed for the comparison.

[دليل العربية](README.ar.md) · [Languages and translation files](docs/LANGUAGES.md) · [Excel workflow](docs/EXCEL.md) · [Comparison method](docs/METHOD.md) · [CSV reference](docs/CSV.md) · [Optional AI](docs/AI.md) · [Contributing](CONTRIBUTING.md)

## Quick start

On GitHub, choose **Code → Download ZIP**. Extract the ZIP and open `index.html` in your browser. The sample uses fictional suppliers. Try changing Core Solutions’ delivery time from 42 to 28 days and check how the ranking changes.

## Protect supplier identities with a password

Choose this mode when the committee needs a numbered comparison and the owner needs to recover the original later.

1. Before sharing your screen, select **Supplier privacy → Password protection**. Enter and confirm a unique passphrase of at least 15 characters, then choose **Encrypt and lock**.
2. Select **Save encrypted file** before leaving. Keep `OpenTender-encrypted.json` private and store the passphrase separately. There is no password recovery.
3. While locked, export the numbered Excel report or print the committee record to PDF for reviewers. Check item descriptions, prices and terms for indirect identifiers.
4. To resume, use **Import file** on a fresh page and confirm the JSON preview. Stop screen sharing before selecting **Unlock names**. A successful unlock restores the original names, notes and editing controls.

The JSON contains an encrypted original alongside a readable numbered comparison. Imported comparisons and their reports carry a warning until the owner authenticates the data by unlocking. Apply protection again before sharing. Earlier downloads remain unchanged. If encryption is unavailable, use a current browser with Web Crypto over HTTPS. See [security notes](SECURITY.md).

## Share a numbered comparison

Use **Supplier privacy → Company numbers** before screen sharing or exporting. Each number identifies one bid in input order independently of price rank. In the original bid list, match a number to the name beside it. Save an original JSON backup in a private location first.

The numbered view is read-only. It omits the tender title, reference, supplier names and reviewer notes from the comparison, copied grid, printable report and Excel, CSV and JSON downloads. Review remaining item descriptions and commercial terms for indirect identifiers. Numbered app downloads start with `OpenTender-numbered-`. A numbered file has no lookup table for original identities. End screen sharing before choosing **Real names** and confirming. Anyone with access to the active original session can do this. See [privacy limitations](SECURITY.md).

## Work with a supplier spreadsheet

Open **Paste from Excel**. Download the template, upload a simple XLSX price matrix or paste a range. Paste delivery, warranty, fees and stated totals for multiple suppliers after checking their order. Confirm specifications per bid, open the review queue and export a report. See the [worked two-supplier example](docs/EXCEL.md).

## Try the example

Download or extract this project. Open `index.html` in a modern browser with JavaScript enabled. Open the globe menu in the top bar and choose **English** for this walkthrough. The menu includes 61 options across 60 languages, with separate Simplified and Traditional Chinese entries. The example is entirely synthetic.

1. The cheapest quote is SAR 124,800. Open **Core Solutions** to see why delivery in 42 days misses a 30-day limit.
2. **Horizon Tech** is the lowest of three eligible bids at SAR 129,300. This leaves SAR 20,700 of unused budget.
3. Open **Cloudworks**. The calculated sum is SAR 141,600, which exceeds the stated total by SAR 1,000. A unit price also differs materially from the median.
4. Change Core Solutions’ delivery time to 28 days and save. The lowest eligible price falls to SAR 124,800. The separate unit price warning remains visible. Open **Committee report** to verify the change, then choose **Undo last change**.

## Start a review

- Select **New tender** or import a copy of [the sample CSV](examples/sample.csv). The browser reads a simple XLSX price grid, UTF-8 CSV, TSV or a JSON project up to 8 MiB. Use **Paste from Excel** for a price matrix with a header and a column per supplier.
- Enter items and quantities once. Enter gross prices per unit, additional charges once per bid, lead time, warranty and a manual specification check. The supplier's stated total is optional.
- Use one currency per tender. Changing the currency label does not convert amounts. The four options are SAR, USD, AED and EUR.
- Inspect a bid by clicking the bar or row. The line-item view highlights minima from **all** suppliers. Only bids meeting every recorded check receive a rank. Equal totals share a rank.
- Use **Review queue** to inspect unresolved checks. Record a source reference under **Edit bid**. Export the four-sheet Excel report, download the results CSV or use **Committee report → Print / PDF** and your browser's PDF option. Choose the **JSON backup** to resume with review notes. The bid CSV preserves its original 15-column format. The Excel report and results CSV are snapshots.
- Download a JSON backup before closing or reloading. Only the selected built-in language is remembered when browser storage is available. Tender data stays in page memory until you export it or close the page. The browser app has no external dependencies or network requests for tender data. Its application-level content security policy disables network connections.

## What the software checks

| Check | Effect |
| --- | --- |
| Budget or delivery exceeded, warranty too short, specifications rejected | Ineligible for ranking |
| Missing/invalid required input, pending specifications, inconsistent stated total | Reviewer action required |
| At least 25% above or below the median unit price, at least three valid prices | Advisory only |

Monetary arithmetic uses integer hundredths. A blank budget or a zero budget removes the spending cap. A failed check takes precedence over a review finding. Read the [worked example and limits](docs/METHOD.md).

## Developers

Node.js 20 or later. The commands use only built-in modules. No package installation is needed.

```sh
npm test
npm run build
node cli/brief.js examples/sample.csv --lang en
node cli/brief.js examples/sample.json --preview-upload
```

Edit source files under `src/` and language packs under `locales/`. The build regenerates `index.html` and `examples/sample.csv` from the source and `examples/sample.json`. The browser and CLI use the same calculation engine.

```js
const { evaluate } = require('./src/engine.js');
const project = require('./examples/sample.json');
const { results, best } = evaluate(project);
console.log(best.map(i => [project.bids[i].name, results[i].total]));
```

The optional [CLI question generator](docs/AI.md) requires explicit network opt-in, an API key and a model supporting structured output. It sends only aggregate counts to OpenAI. The model drafts questions for the reviewer. It has no role in prices, eligibility or awards. The tests use mocked responses.

## Scope and data handling

This release supports up to 100 items and 100 bids, one complete award scenario and two-decimal monetary values. The reviewer verifies original documents and records compliance. PDF extraction, currency conversion, split awards, weighted scoring, tax calculation and multi-user approvals are outside this version's scope. Apply your own authorized rules and review every finding before making a decision.

Keep real commercial data, backups, secrets and internal reports out of Git. Use synthetic data in issues, examples and tests. See [security notes](SECURITY.md).

Released under the [MIT license](LICENSE).
