const test = require('node:test');
const assert = require('node:assert/strict');
const { summarize, buildReport } = require('../src/reports');

test('summarize gives highest, lowest, average (1 decimal) and count', () => {
  assert.deepEqual(summarize([100, 150, 130]), { count: 3, highest: 150, lowest: 100, average: 126.7 });
});

test('summarize handles an empty list without crashing', () => {
  assert.deepEqual(summarize([]), { count: 0, highest: null, lowest: null, average: null });
});

test('buildReport splits readings into daily, month-to-date and previous-month reports', () => {
  const rows = [
    { id: 1, date: '2026-08-31', slot: 'morning', value: 500 }, // two months back: ignored
    { id: 2, date: '2026-09-01', slot: 'morning', value: 100 },
    { id: 3, date: '2026-09-30', slot: 'after_dinner', value: 140 },
    { id: 4, date: '2026-10-01', slot: 'morning', value: 90 },
    { id: 5, date: '2026-10-15', slot: 'morning', value: 110 },
    { id: 6, date: '2026-10-15', slot: 'after_lunch', value: 170 },
  ];
  const report = buildReport('2026-10-15', rows);

  assert.deepEqual(report.daily.stats, { count: 2, highest: 170, lowest: 110, average: 140 });
  assert.equal(report.daily.readings.length, 2);

  assert.deepEqual(report.monthToDate.stats, { count: 3, highest: 170, lowest: 90, average: 123.3 });
  assert.deepEqual(report.monthly.stats, { count: 2, highest: 140, lowest: 100, average: 120 });
  assert.deepEqual(report.monthly.range, { from: '2026-09-01', to: '2026-09-30' });
});

test('buildReport reports zero readings for empty periods', () => {
  const report = buildReport('2026-10-15', []);
  assert.equal(report.daily.stats.count, 0);
  assert.equal(report.monthly.stats.average, null);
});
