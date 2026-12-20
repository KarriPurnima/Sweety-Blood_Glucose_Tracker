const { Pool, types } = require('pg');
const config = require('./config');

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Date objects.
// This avoids timezone shifts (a Date at midnight can become "yesterday" after conversion).
types.setTypeParser(1082, (value) => value);

const pool = new Pool({ connectionString: config.databaseUrl });

const query = (text, params) => pool.query(text, params);

/**
 * Runs `work(client)` inside a transaction while holding a lock on the user's row.
 * Two requests from the same user are therefore processed one at a time, which makes the
 * "max 4 readings per day" check safe even if two requests arrive at the same moment.
 */
async function withUserLock(userId, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withUserLock };
