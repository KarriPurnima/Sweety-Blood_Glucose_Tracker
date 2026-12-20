// Pure date helpers. Dates are always plain 'YYYY-MM-DD' strings, so there are no timezone surprises.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');

/** True only for real calendar dates in YYYY-MM-DD format (rejects 2026-02-30 etc.). */
function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Today's date as YYYY-MM-DD in the given IANA timezone (e.g. 'Asia/Kolkata'). */
function todayInTimezone(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * The three report ranges for a selected date (all inclusive).
 *   daily        -> the selected date
 *   monthToDate  -> 1st of the selected date's month up to the selected date
 *   monthly      -> the whole month before the selected date's month
 */
function reportRanges(selected) {
  const [year, month] = selected.split('-').map(Number);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  // Day 0 of "month" (1-based) = last day of the previous month.
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  return {
    daily: { from: selected, to: selected },
    monthToDate: { from: `${year}-${pad(month)}-01`, to: selected },
    monthly: {
      from: `${prevYear}-${pad(prevMonth)}-01`,
      to: `${prevYear}-${pad(prevMonth)}-${pad(prevLastDay)}`,
    },
  };
}

module.exports = { isValidDateString, todayInTimezone, reportRanges };
