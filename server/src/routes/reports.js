const express = require('express');
const config = require('../config');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');
const { isValidDateString, todayInTimezone, reportRanges } = require('../dates');
const { buildReport } = require('../reports');
const { SLOTS, SLOT_KEYS, MESSAGES } = require('../validation');

const router = express.Router();
router.use(requireAuth);

// GET /api/reports?date=YYYY-MM-DD  (date defaults to today)
// Returns the daily, month-to-date and previous-month reports in one response.
router.get('/', async (req, res, next) => {
  try {
    const today = todayInTimezone(config.timezone);
    const selected = req.query.date === undefined ? today : req.query.date;

    if (!isValidDateString(selected)) throw new HttpError(400, MESSAGES.dateInvalid, 'date');
    if (selected > today) throw new HttpError(400, MESSAGES.dateFuture, 'date');

    // One query covers all three reports: from the start of last month up to the selected date.
    const ranges = reportRanges(selected);
    const { rows } = await query(
      `SELECT id, reading_date AS date, slot, value
         FROM readings
        WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
        ORDER BY reading_date, array_position(ARRAY['${SLOT_KEYS.join("','")}'], slot)`,
      [req.userId, ranges.monthly.from, selected]
    );

    const withLabels = rows.map((row) => ({ ...row, slotLabel: SLOTS[row.slot] }));
    res.json(buildReport(selected, withLabels));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
