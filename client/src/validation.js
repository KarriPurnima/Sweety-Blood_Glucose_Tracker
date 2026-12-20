import { todayLocal } from './constants.js';

// These checks mirror the server rules so people get instant feedback.
// The server still validates everything again - it is the source of truth.
export function validateReadingForm({ date, slot, value }, today = todayLocal()) {
  if (value === '' || value === null || value === undefined || String(value).trim() === '') {
    return 'Please enter a glucose value.';
  }
  const number = Number(value);
  if (!Number.isInteger(number) || number < 40 || number > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  if (!date) return 'Please choose a date.';
  if (date > today) return 'Date cannot be in the future.';
  if (!slot) return 'Please choose a time slot.';
  return null;
}
