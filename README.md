# Bank CSV Categorizer

Drop in a bank CSV and get categorized spending in seconds. Nothing leaves your browser.

**Live demo: [essa-shakeel.github.io/bank-csv-categorizer/](https://essa-shakeel.github.io/bank-csv-categorizer/)**

[![Bank CSV Categorizer screenshot](assets/preview.png)](https://essa-shakeel.github.io/bank-csv-categorizer/)

[![tests](https://github.com/Essa-Shakeel/bank-csv-categorizer/actions/workflows/test.yml/badge.svg)](https://github.com/Essa-Shakeel/bank-csv-categorizer/actions/workflows/test.yml) ![license: MIT](https://img.shields.io/badge/license-MIT-blue) ![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)

Tool #6 of **[Finance 100](https://github.com/Essa-Shakeel/finance-100)**: 100 free, open-source money tools by [Essa Shakeel](https://www.essashakeel.com). Category: Budgeting & Cash Flow.

## Features

- Reads a bank CSV from a file upload or pasted text, with quoted commas handled
- Detects the date, description and amount columns, with manual override
- Works with a single signed amount column or separate debit and credit columns
- Editable keyword rules, case-insensitive, first match wins
- Totals by category, a stacked bar chart by month, and an uncategorized list
- Exports the categorized spending to CSV. Files stay in your browser

## How it works

Each row becomes a spend: `amount` when the file has negative spending, otherwise `debit - credit`. Only spends above zero are counted. Each spend takes the category of the first rule whose keyword is in its description, and is totalled by category and by `YYYY-MM`.

The full method, assumptions and limits are on the page under **How it works**.

## Run it locally

No build step and no dependencies. It is plain HTML, CSS and JavaScript modules.

```bash
git clone https://github.com/Essa-Shakeel/bank-csv-categorizer.git
cd bank-csv-categorizer
npx serve .            # or: python -m http.server 8000
```

Then open the URL it prints. Browsers block JavaScript modules on `file://`, so you need a local server rather than double-clicking `index.html`.

## Tests

```bash
node --test "test/*.test.mjs"
```

All the math lives in `js/calc.js` as pure functions with unit tests in `test/`. `js/app.js` connects them to the page, and GitHub Actions runs the tests on every push.

```
index.html        page and inputs
js/calc.js        the finance math (pure, tested)
js/app.js         UI wiring
js/fin.js         shared finance helpers (PMT, NPV, IRR, ...)
js/ui.js          formatting, forms, CSV, local storage
js/chart.js       tiny canvas charts, no libraries
test/             node:test unit tests
```

## Privacy

Everything runs in your browser. No accounts, no tracking, no server: nothing you type leaves your device.

## Disclaimer

This is an educational tool, not financial, tax, legal or investment advice. Check the results against official sources or a qualified professional before you make decisions.

## Contributing

Issues and pull requests are welcome. Keep the zero-dependency approach and add a test for any change to `js/calc.js`.

## License

[MIT](LICENSE) © 2026 [Essa Shakeel](https://www.essashakeel.com)
