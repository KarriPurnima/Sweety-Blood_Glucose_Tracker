const test = require('node:test');
const assert = require('node:assert/strict');
const { validateValue, validateDate, validateReadingInput, MESSAGES } = require('../src/validation');

test('value is required', () => {
  for (const empty of [undefined, null, '', '   ']) {
    assert.equal(validateValue(empty).error, 'Please enter a glucose value.');
  }
});

test('value must be a whole number between 40 and 600', () => {
  const rangeMessage = 'Value must be between 40 and 600 mg/dl.';
  for (const bad of [39, 601, 0, -5, 120.5, '120.5', 'abc', NaN]) {
    assert.equal(validateValue(bad).error, rangeMessage, `expected ${bad} to be rejected`);
  }
  for (const good of [40, 600, 120, '120', ' 95 ']) {
    assert.ok(validateValue(good).value, `expected ${good} to be accepted`);
  }
  assert.equal(validateValue('120').value, 120); // numeric strings are converted to numbers
});

test('date cannot be in the future', () => {
  assert.equal(validateDate('2026-10-16', '2026-10-15').error, 'Date cannot be in the future.');
  assert.equal(validateDate('2026-10-15', '2026-10-15').date, '2026-10-15'); // today is fine
  assert.equal(validateDate('2026-10-14', '2026-10-15').date, '2026-10-14');
  assert.equal(validateDate('not-a-date', '2026-10-15').error, MESSAGES.dateInvalid);
});

test('validateReadingInput returns the first problem, or clean data', () => {
  const today = '2026-10-15';
  const bad = validateReadingInput({ date: '2026-10-01', slot: 'morning', value: '' }, today);
  assert.deepEqual(bad, { ok: false, field: 'value', message: 'Please enter a glucose value.' });

  const badSlot = validateReadingInput({ date: '2026-10-01', slot: 'brunch', value: 100 }, today);
  assert.equal(badSlot.ok, false);
  assert.equal(badSlot.field, 'slot');

  const good = validateReadingInput({ date: '2026-10-01', slot: 'after_lunch', value: '150' }, today);
  assert.deepEqual(good, { ok: true, data: { date: '2026-10-01', slot: 'after_lunch', value: 150 } });
});

test('duplicate-slot message uses the friendly slot label', () => {
  assert.equal(MESSAGES.duplicateSlot('after_lunch'), 'You already have an After lunch reading for this date.');
});
