const { isValidDateString } = require('./dates');

const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

// slot key (stored in the database) -> label shown to people
const SLOTS = {
  morning: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
const SLOT_KEYS = Object.keys(SLOTS);

const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`,
  dateFuture: 'Date cannot be in the future.',
  dateInvalid: 'Please enter a valid date.',
  slotInvalid: 'Please choose a time slot.',
  maxPerDay: `You can add only ${MAX_READINGS_PER_DAY} readings per day.`,
  duplicateSlot: (slot) => `You already have an ${SLOTS[slot]} reading for this date.`,
};

function validateValue(raw) {
  const isEmpty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
  if (isEmpty) return { error: MESSAGES.valueRequired };

  let number = NaN;
  if (typeof raw === 'number') number = raw;
  else if (typeof raw === 'string' && /^-?\d+(\.\d+)?$/.test(raw.trim())) number = Number(raw.trim());

  // Must be a whole number (so 120.5 is rejected) inside the allowed range.
  if (!Number.isInteger(number) || number < MIN_VALUE || number > MAX_VALUE) {
    return { error: MESSAGES.valueRange };
  }
  return { value: number };
}

function validateDate(raw, today) {
  if (!isValidDateString(raw)) return { error: MESSAGES.dateInvalid };
  if (raw > today) return { error: MESSAGES.dateFuture }; // YYYY-MM-DD strings compare correctly
  return { date: raw };
}

function validateSlot(raw) {
  if (typeof raw !== 'string' || !SLOT_KEYS.includes(raw)) return { error: MESSAGES.slotInvalid };
  return { slot: raw };
}

/**
 * Checks the body of a create/update request.
 * Returns { ok: true, data: { date, slot, value } } or { ok: false, field, message }.
 */
function validateReadingInput(body, today) {
  const input = body || {};

  const value = validateValue(input.value);
  if (value.error) return { ok: false, field: 'value', message: value.error };

  const date = validateDate(input.date, today);
  if (date.error) return { ok: false, field: 'date', message: date.error };

  const slot = validateSlot(input.slot);
  if (slot.error) return { ok: false, field: 'slot', message: slot.error };

  return { ok: true, data: { date: date.date, slot: slot.slot, value: value.value } };
}

module.exports = {
  MIN_VALUE,
  MAX_VALUE,
  MAX_READINGS_PER_DAY,
  SLOTS,
  SLOT_KEYS,
  MESSAGES,
  validateValue,
  validateDate,
  validateSlot,
  validateReadingInput,
};
