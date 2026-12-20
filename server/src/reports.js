const { reportRanges } = require('./dates');

const round1 = (n) => Math.round(n * 10) / 10;

/** Highest, lowest, average (1 decimal) and count for a list of numbers. */
function summarize(values) {
  if (values.length === 0) return { count: 0, highest: null, lowest: null, average: null };
  const total = values.reduce((sum, v) => sum + v, 0);
  return {
    count: values.length,
    highest: Math.max(...values),
    lowest: Math.min(...values),
    average: round1(total / values.length),
  };
}

const inRange = (row, range) => row.date >= range.from && row.date <= range.to;

/**
 * Builds the full report payload for a selected date.
 * `rows` are the user's readings: [{ id, date, slot, value }] (they may cover more than needed).
 */
function buildReport(selected, rows) {
  const ranges = reportRanges(selected);
  const pick = (range) => rows.filter((row) => inRange(row, range));

  const dailyRows = pick(ranges.daily);
  const monthToDateRows = pick(ranges.monthToDate);
  const monthlyRows = pick(ranges.monthly);

  return {
    date: selected,
    daily: {
      range: ranges.daily,
      stats: summarize(dailyRows.map((r) => r.value)),
      readings: dailyRows,
    },
    monthToDate: {
      range: ranges.monthToDate,
      stats: summarize(monthToDateRows.map((r) => r.value)),
      readings: monthToDateRows, // used by the chart in the UI
    },
    monthly: {
      range: ranges.monthly,
      stats: summarize(monthlyRows.map((r) => r.value)),
    },
  };
}

module.exports = { summarize, buildReport };
