const express = require('express');
const config = require('../config');
const { query, withUserLock } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');
const { isValidDateString, todayInTimezone } = require('../dates');
const {
  SLOTS,
  SLOT_KEYS,
  MESSAGES,
  MAX_READINGS_PER_DAY,
  validateReadingInput,
} = require('../validation');

const router = express.Router();
router.use(requireAuth);

const today = () => todayInTimezone(config.timezone);

// Same columns everywhere, so the API always returns the same shape.
const COLUMNS = 'id, reading_date AS date, slot, value';
const SLOT_ORDER = `array_position(ARRAY['${SLOT_KEYS.join("','")}'], slot)`;

const toApi = (row) => ({ ...row, slotLabel: SLOTS[row.slot] });

function parseId(raw) {
  if (!/^\d+$/.test(raw) || Number(raw) > 2147483647) throw new HttpError(404, 'Reading not found.');
  return Number(raw);
}

/**
 * Business rules that need the database:
 *  - at most 4 readings per day
 *  - only one reading per slot per day
 * `excludeId` lets an edit ignore the reading being edited.
 */
async function assertCanSave(client, userId, { date, slot }, excludeId = null) {
  const { rows } = await client.query(
    `SELECT slot FROM readings
      WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3)`,
    [userId, date, excludeId]
  );
  if (rows.length >= MAX_READINGS_PER_DAY) throw new HttpError(409, MESSAGES.maxPerDay, 'date');
  if (rows.some((row) => row.slot === slot)) {
    throw new HttpError(409, MESSAGES.duplicateSlot(slot), 'slot');
  }
}

// GET /api/readings?date=YYYY-MM-DD | ?from=&to=   &page=1&limit=20
router.get('/', async (req, res, next) => {
  try {
    const { date, from, to } = req.query;
    for (const [name, value] of Object.entries({ date, from, to })) {
      if (value !== undefined && !isValidDateString(value)) {
        throw new HttpError(400, `"${name}" must be a valid date in YYYY-MM-DD format.`);
      }
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const where = ['user_id = $1']; // users only ever see their own readings
    const params = [req.userId];
    if (date) {
      params.push(date);
      where.push(`reading_date = $${params.length}`);
    }
    if (from) {
      params.push(from);
      where.push(`reading_date >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      where.push(`reading_date <= $${params.length}`);
    }
    const whereSql = where.join(' AND ');

    const totalResult = await query(`SELECT COUNT(*)::int AS total FROM readings WHERE ${whereSql}`, params);
    const total = totalResult.rows[0].total;

    const { rows } = await query(
      `SELECT ${COLUMNS} FROM readings
        WHERE ${whereSql}
        ORDER BY reading_date DESC, ${SLOT_ORDER}
        LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params
    );

    res.json({
      data: rows.map(toApi),
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const result = validateReadingInput(req.body, today());
    if (!result.ok) throw new HttpError(400, result.message, result.field);
    const { date, slot, value } = result.data;

    const created = await withUserLock(req.userId, async (client) => {
      await assertCanSave(client, req.userId, { date, slot });
      const { rows } = await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [req.userId, date, slot, value]
      );
      return rows[0];
    });

    res.status(201).json(toApi(created));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const result = validateReadingInput(req.body, today());
    if (!result.ok) throw new HttpError(400, result.message, result.field);
    const { date, slot, value } = result.data;

    const updated = await withUserLock(req.userId, async (client) => {
      const existing = await client.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [
        id,
        req.userId,
      ]);
      if (existing.rowCount === 0) throw new HttpError(404, 'Reading not found.');

      await assertCanSave(client, req.userId, { date, slot }, id);
      const { rows } = await client.query(
        `UPDATE readings
            SET reading_date = $1, slot = $2, value = $3, updated_at = now()
          WHERE id = $4 AND user_id = $5
          RETURNING ${COLUMNS}`,
        [date, slot, value, id, req.userId]
      );
      return rows[0];
    });

    res.json(toApi(updated));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const result = await query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (result.rowCount === 0) throw new HttpError(404, 'Reading not found.');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
