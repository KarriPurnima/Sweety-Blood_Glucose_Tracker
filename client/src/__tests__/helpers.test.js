import { describe, expect, it } from 'vitest';
import { formatDate, formatRange } from '../constants.js';
import { validateReadingForm } from '../validation.js';

describe('date formatting', () => {
  it('formats dates and ranges like the brief', () => {
    expect(formatDate('2026-10-15')).toBe('15 Oct 2026');
    expect(formatRange({ from: '2026-10-15', to: '2026-10-15' })).toBe('15 Oct 2026');
    expect(formatRange({ from: '2026-10-01', to: '2026-10-15' })).toBe('1 Oct – 15 Oct 2026');
    expect(formatRange({ from: '2026-09-01', to: '2026-09-30' })).toBe('1 Sep – 30 Sep 2026');
  });
});

describe('validateReadingForm', () => {
  const ok = { date: '2026-10-01', slot: 'morning', value: '100' };
  it('accepts valid input and the boundaries 40 and 600', () => {
    expect(validateReadingForm(ok, '2026-10-15')).toBeNull();
    expect(validateReadingForm({ ...ok, value: '40' }, '2026-10-15')).toBeNull();
    expect(validateReadingForm({ ...ok, value: '600' }, '2026-10-15')).toBeNull();
  });
  it('rejects bad input', () => {
    expect(validateReadingForm({ ...ok, value: '' }, '2026-10-15')).toMatch(/enter a glucose value/);
    expect(validateReadingForm({ ...ok, value: '601' }, '2026-10-15')).toMatch(/between 40 and 600/);
    expect(validateReadingForm({ ...ok, date: '2026-10-16' }, '2026-10-15')).toMatch(/future/);
  });
});
