// UI wiring for Bank CSV Categorizer. The file is read in the browser and never uploaded.
import { $, h, money, num, pct, readForm, readFile, onInput, kpis, table, rowEditor, parseCSV, toCSV, download, ready } from './ui.js';
import { barChart } from './chart.js';
import { DEFAULT_RULES, detectColumns, readTransactions, summarize } from './calc.js';

const form = $('#inputs');
const rules = rowEditor($('#rules'), {
  columns: [
    { key: 'keyword', label: 'Keyword in description', type: 'text', placeholder: 'e.g. tim hortons' },
    { key: 'category', label: 'Category', type: 'text', placeholder: 'e.g. Dining' },
  ],
  rows: DEFAULT_RULES,
  blank: { keyword: '', category: '' },
  addLabel: '+ Add rule',
  onChange: () => render(),
});

/** Refill a column picker from the headers. Keeps the current choice if it still exists. */
function fill(sel, headers, auto, allowNone) {
  const prev = sel.value === '' ? NaN : Number(sel.value);
  const keep = prev === -1 ? allowNone : prev >= 0 && prev < headers.length;
  const opts = headers.map((x, i) => h('option', { value: String(i), text: String(x).trim() || `Column ${i + 1}` }));
  if (allowNone) opts.unshift(h('option', { value: '-1', text: 'None' }));
  sel.replaceChildren(...opts);
  sel.value = String(keep ? prev : auto);
}
const colIndex = (v) => (v === '' || !Number.isFinite(Number(v)) ? -1 : Number(v));

let current = null;

function render() {
  const rows = parseCSV(form.elements.csv.value);
  const headers = rows[0] || [];
  const auto = detectColumns(headers);
  fill($('[name=dateCol]'), headers, Math.max(0, auto.date), false);
  fill($('[name=descCol]'), headers, Math.max(0, auto.desc), false);
  fill($('[name=amountCol]'), headers, auto.amount, true);
  fill($('[name=debitCol]'), headers, auto.debit, true);
  fill($('[name=creditCol]'), headers, auto.credit, true);

  const f = readForm(form);
  const map = {
    date: colIndex(f.dateCol), desc: colIndex(f.descCol), amount: colIndex(f.amountCol),
    debit: colIndex(f.debitCol), credit: colIndex(f.creditCol),
  };
  const s = summarize(readTransactions(rows.slice(1), map), rules.get());
  current = s;
  const top = s.byCategory[0];

  kpis($('#kpis'), [
    { label: 'Money out in this file', value: money(s.total), tone: 'main' },
    { label: 'Transactions counted', value: num(s.rows.length) },
    { label: 'Biggest category', value: top ? `${top.name}, ${money(top.total)}` : '-' },
    { label: 'Uncategorized', value: money(s.uncategorizedTotal), tone: s.uncategorizedTotal > 0 ? 'warn' : 'good' },
  ]);

  $('#verdict').textContent = top
    ? `${top.name} is the biggest category at ${pct(top.total / s.total, 0)} of money out. ${money(s.uncategorizedTotal)} is still uncategorized.`
    : 'No money-out rows found. Check the column choices above.';

  table($('#table'), ['Category', 'Transactions', 'Total', 'Share'],
    s.byCategory.map((c) => [c.name, num(c.count), money(c.total), pct(c.total / s.total, 1)]),
    { num: [1, 2, 3] });

  const uncat = s.rows.filter((t) => t.category === 'Uncategorized').sort((a, b) => b.spend - a.spend);
  table($('#uncat'), ['Date', 'Description', 'Amount'], uncat.map((t) => [t.date, t.desc, money(t.spend)]), { num: [2] });

  barChart($('#chart'), {
    labels: s.months.map((m) => m.key),
    series: s.categories.map((name, i) => ({ name, data: s.months.map((m) => m.totals[i]) })),
    y: (v) => money(v, 0),
    stacked: true,
  });
}

$('#file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  form.elements.csv.value = await readFile(file);
  render();
});

$('#export').addEventListener('click', () => {
  if (!current) return;
  download('categorized.csv', toCSV([
    ['Date', 'Description', 'Amount', 'Category'],
    ...current.rows.map((t) => [t.date, t.desc, t.spend.toFixed(2), t.category]),
  ]));
});

onInput(form, render);
render();
ready();
