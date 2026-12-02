// Bank CSV math: find the columns, read each row as a spend, then sort spends with keyword rules.
// No DOM access: unit-tested in Node.
import { round2, sum } from './fin.js';

/** Starting keyword rules. Order matters: the first keyword found in the description wins. */
export const DEFAULT_RULES = [
  { keyword: 'loblaws', category: 'Groceries' },
  { keyword: 'metro', category: 'Groceries' },
  { keyword: 'farm boy', category: 'Groceries' },
  { keyword: 'walmart', category: 'Groceries' },
  { keyword: 'shell', category: 'Gas' },
  { keyword: 'petro-canada', category: 'Gas' },
  { keyword: 'esso', category: 'Gas' },
  { keyword: 'tim hortons', category: 'Dining' },
  { keyword: 'starbucks', category: 'Dining' },
  { keyword: 'uber eats', category: 'Dining' },
  { keyword: 'skip the dishes', category: 'Dining' },
  { keyword: 'presto', category: 'Transport' },
  { keyword: 'uber', category: 'Transport' },
  { keyword: 'netflix', category: 'Subscriptions' },
  { keyword: 'spotify', category: 'Subscriptions' },
  { keyword: 'apple.com/bill', category: 'Subscriptions' },
  { keyword: 'enbridge', category: 'Utilities' },
  { keyword: 'hydro one', category: 'Utilities' },
  { keyword: 'rogers', category: 'Utilities' },
  { keyword: 'bell canada', category: 'Utilities' },
];

/** Guess the column indexes from header names. -1 means not found. */
export function detectColumns(headers) {
  const at = (re) => (headers || []).findIndex((x) => re.test(String(x || '').trim().toLowerCase()));
  return {
    date: at(/date/),
    desc: at(/desc|payee|merchant|details|narration|name/),
    amount: at(/^(transaction\s+)?(amount|amt)\b/),
    debit: at(/debit|withdraw/),
    credit: at(/credit|deposit/),
  };
}

/** "$1,234.50" -> 1234.5, "(45.00)" or "-45" -> -45. Blank or junk -> NaN. */
export function parseAmount(s) {
  const t = String(s ?? '').trim();
  const v = parseFloat(t.replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(v)) return NaN;
  return /^\(.*\)$/.test(t) || t.includes('-') ? -v : v;
}

/** "2026-11-03" or "11/03/2026" (month first) -> "2026-11". Other formats return null. */
export function monthKey(s) {
  const t = String(s ?? '').trim();
  const iso = t.match(/^(\d{4})-(\d{1,2})-\d{1,2}/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}`;
  const us = t.match(/^(\d{1,2})\/\d{1,2}\/(\d{4})$/);
  return us ? `${us[2]}-${us[1].padStart(2, '0')}` : null;
}

/**
 * rows: data rows with the header removed. map: column indexes {date, desc, amount, debit, credit}, -1 = none.
 * spend > 0 is money out. If any amount is negative, negatives are money out and positives (refunds,
 * payments) come out below zero, so summarize() drops them. Debit minus credit works the same way.
 */
export function readTransactions(rows, map) {
  const cell = (r, i) => (i >= 0 ? (r[i] ?? '') : '');
  const amounts = rows.map((r) => (map.amount >= 0 ? parseAmount(cell(r, map.amount)) : NaN));
  const flipped = amounts.some((v) => v < 0);
  return rows.map((r, k) => {
    const spend = map.amount >= 0
      ? (flipped ? -amounts[k] : amounts[k])
      : (parseAmount(cell(r, map.debit)) || 0) - (parseAmount(cell(r, map.credit)) || 0);
    const date = cell(r, map.date).trim();
    return { date, month: monthKey(date), desc: cell(r, map.desc).replace(/\s+/g, ' ').trim() || 'Untitled', spend };
  }).filter((t) => Number.isFinite(t.spend));
}

/** Category for a description, or null. Case-insensitive; blank keywords are skipped. */
export function categorize(desc, rules) {
  const d = String(desc || '').toLowerCase();
  const hit = (rules || []).find((r) => {
    const k = String(r.keyword || '').trim().toLowerCase();
    return k && d.includes(k);
  });
  return hit ? (String(hit.category || '').trim() || 'Uncategorized') : null;
}

/**
 * Spending only (spend > 0), sorted into categories and months.
 * Returns numbers only: totals, counts and per-month amounts in the same category order.
 */
export function summarize(txns, rules) {
  const rows = (txns || []).filter((t) => t.spend > 0)
    .map((t) => ({ ...t, category: categorize(t.desc, rules) || 'Uncategorized' }));
  const cats = new Map();
  const months = new Map();
  for (const t of rows) {
    const c = cats.get(t.category) || { name: t.category, total: 0, count: 0 };
    c.total += t.spend;
    c.count += 1;
    cats.set(t.category, c);
    if (!t.month) continue;
    const m = months.get(t.month) || new Map();
    m.set(t.category, (m.get(t.category) || 0) + t.spend);
    months.set(t.month, m);
  }
  const byCategory = [...cats.values()]
    .map((c) => ({ ...c, total: round2(c.total) }))
    .sort((a, b) => b.total - a.total);
  const categories = byCategory.map((c) => c.name);
  return {
    rows,
    byCategory,
    categories,
    months: [...months.keys()].sort().map((key) => ({
      key,
      totals: categories.map((n) => round2(months.get(key).get(n) || 0)),
    })),
    total: round2(sum(rows.map((t) => t.spend))),
    uncategorizedTotal: round2(cats.get('Uncategorized')?.total || 0),
  };
}
