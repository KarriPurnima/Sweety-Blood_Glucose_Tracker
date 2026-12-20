const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidDateString, reportRanges, todayInTimezone } = require('../src/dates');

test('isValidDateString accepts real dates and rejects impossible ones', () => {
  assert.equal(isValidDateString('2026-10-15'), true);
  assert.equal(isValidDateString('2024-02-29'), true); // leap year
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('15-10-2026'), false);
  assert.equal(isValidDateString(undefined), false);
});

test('reportRanges matches the example in the brief (15 Oct 2026)', () => {
  assert.deepEqual(reportRanges('2026-10-15'), {
    daily: { from: '2026-10-15', to: '2026-10-15' },
    monthToDate: { from: '2026-10-01', to: '2026-10-15' },
    monthly: { from: '2026-09-01', to: '2026-09-30' },
  });
});

test('reportRanges: previous month of January is December of the previous year', () => {
  assert.deepEqual(reportRanges('2026-01-10').monthly, { from: '2025-12-01', to: '2025-12-31' });
});

test('reportRanges: previous month length (leap February, 28-day February)', () => {
  assert.equal(reportRanges('2024-03-05').monthly.to, '2024-02-29');
  assert.equal(reportRanges('2026-03-05').monthly.to, '2026-02-28');
});

test('todayInTimezone returns YYYY-MM-DD for the requested timezone', () => {
  const moment = new Date('2026-10-15T20:00:00Z'); // already 16 Oct in India (UTC+5:30)
  assert.equal(todayInTimezone('Asia/Kolkata', moment), '2026-10-16');
  assert.equal(todayInTimezone('UTC', moment), '2026-10-15');
});
