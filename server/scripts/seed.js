// Creates a demo user with sample readings: npm run db:seed
// Login: demo@sweety.app / Demo@1234
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { pool } = require('../src/db');
const { todayInTimezone, reportRanges } = require('../src/dates');
const { SLOT_KEYS } = require('../src/validation');

const DEMO = { name: 'Demo Patient', email: 'demo@sweety.app', password: 'Demo@1234' };

// Small deterministic random generator so the seed data is the same every run.
function makeRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Typical ranges per slot (mg/dl): fasting is lower than after meals.
const BASE = { morning: [85, 125], after_breakfast: [120, 185], after_lunch: [115, 175], after_dinner: [110, 180] };

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

async function seed() {
  const today = todayInTimezone(config.timezone);
  const start = reportRanges(today).monthly.from; // 1st of last month, so every report has data
  const random = makeRandom(2026);

  const hash = await bcrypt.hash(DEMO.password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (LOWER(email)) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [DEMO.name, DEMO.email, hash]
  );
  const userId = rows[0].id;

  await pool.query('DELETE FROM readings WHERE user_id = $1', [userId]);

  let count = 0;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    for (const slot of SLOT_KEYS) {
      if (random() < 0.15) continue; // skip ~15% so some days have fewer than 4 readings
      const [low, high] = BASE[slot];
      const value = Math.round(low + random() * (high - low));
      await pool.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
        [userId, day, slot, value]
      );
      count += 1;
    }
  }

  console.log(`Seeded ${count} readings for ${DEMO.email} (password: ${DEMO.password}).`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
