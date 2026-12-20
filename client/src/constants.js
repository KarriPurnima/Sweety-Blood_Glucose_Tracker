export const SLOTS = [
  { value: 'morning', label: 'Morning (fasting)' },
  { value: 'after_breakfast', label: 'After breakfast' },
  { value: 'after_lunch', label: 'After lunch' },
  { value: 'after_dinner', label: 'After dinner' },
];

export const MAX_READINGS_PER_DAY = 4;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

/** Today's date in the browser's timezone as YYYY-MM-DD. */
export function todayLocal() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** '2026-10-15' -> '15 Oct 2026' (plain string work, so no timezone surprises). */
export function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** { from: '2026-10-01', to: '2026-10-15' } -> '1 Oct – 15 Oct 2026'; a single day -> '15 Oct 2026'. */
export function formatRange({ from, to }) {
  if (from === to) return formatDate(from);
  const [y1, m1, d1] = from.split('-').map(Number);
  return `${d1} ${MONTHS[m1 - 1]} – ${formatDate(to)}`;
}
