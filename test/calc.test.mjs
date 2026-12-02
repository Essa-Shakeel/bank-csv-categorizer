import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV } from '../js/ui.js';
import { DEFAULT_RULES, detectColumns, parseAmount, readTransactions, categorize, summarize } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

test('a quoted comma stays inside one field', () => {
  const rows = parseCSV('Date,Description,Amount\n2026-11-05,"ROGERS WIRELESS, MISSISSAUGA",-96.45', ',');
  assert.equal(rows[1][1], 'ROGERS WIRELESS, MISSISSAUGA');
  assert.equal(rows[1][2], '-96.45');
});

test('rule tim hortons matches TIM HORTONS #123 and UBER EATS goes to Dining before Transport', () => {
  assert.equal(categorize('TIM HORTONS #123', DEFAULT_RULES), 'Dining');
  assert.equal(categorize('UBER EATS 800', DEFAULT_RULES), 'Dining');
  assert.equal(categorize('UBER TRIP 4471', DEFAULT_RULES), 'Transport');
  assert.equal(categorize('MYSTERY SHOP', DEFAULT_RULES), null);
});

test('amounts: $ and commas, and brackets mean negative', () => {
  near(parseAmount('$1,234.50'), 1234.5);
  near(parseAmount('(45.00)'), -45);
  near(parseAmount('-12.00'), -12);
  assert.ok(Number.isNaN(parseAmount('')));
});

test('header names find the date, description and amount columns', () => {
  assert.deepEqual(detectColumns(['Date', 'Description', 'Debit', 'Credit']), { date: 0, desc: 1, amount: -1, debit: 2, credit: 3 });
  assert.deepEqual(detectColumns(['Transaction Date', 'Payee', 'Amount ($)']), { date: 0, desc: 1, amount: 2, debit: -1, credit: -1 });
});

test('with negative spending, refunds drop out and spend is read as positive', () => {
  const txns = readTransactions([['2026-11-03', 'PAYMENT THANK YOU', '500'], ['2026-11-04', 'LOBLAWS', '-84.12']],
    { date: 0, desc: 1, amount: 2, debit: -1, credit: -1 });
  near(txns[0].spend, -500);
  near(txns[1].spend, 84.12);
  near(summarize(txns, DEFAULT_RULES).total, 84.12);
});

test('debit and credit columns: spend is debit minus credit', () => {
  const txns = readTransactions([['2026-11-02', 'SHELL 1142', '55.10', ''], ['2026-11-03', 'REFUND', '', '20.00']],
    { date: 0, desc: 1, amount: -1, debit: 2, credit: 3 });
  near(txns[0].spend, 55.10);
  near(txns[1].spend, -20);
});

test('Shell 60.00, Tim Hortons 4.50, Tim Hortons 3.25 and an unknown 9.99 total 77.74', () => {
  const txns = [
    { date: '2026-10-03', month: '2026-10', desc: 'SHELL C STORE 1142', spend: 60 },
    { date: '2026-10-04', month: '2026-10', desc: 'TIM HORTONS #2187', spend: 4.5 },
    { date: '2026-11-06', month: '2026-11', desc: 'TIM HORTONS #123', spend: 3.25 },
    { date: '2026-11-08', month: '2026-11', desc: 'MYSTERY SHOP', spend: 9.99 },
  ];
  const s = summarize(txns, DEFAULT_RULES);
  near(s.total, 77.74);
  near(s.uncategorizedTotal, 9.99);
  assert.deepEqual(s.byCategory.map((c) => [c.name, c.count]), [['Gas', 1], ['Uncategorized', 1], ['Dining', 2]]);
  assert.deepEqual(s.months[0].totals, [60, 0, 4.5]);
  assert.deepEqual(s.months[1].totals, [0, 9.99, 3.25]);
});

test('empty file gives zero totals, never NaN', () => {
  const s = summarize([], DEFAULT_RULES);
  assert.equal(s.total, 0);
  assert.deepEqual(s.byCategory, []);
  assert.deepEqual(s.months, []);
});
