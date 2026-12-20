// Integration tests: they talk to a real PostgreSQL database.
// They use TEST_DATABASE_URL (default: .../sweety_test) and EMPTY its tables, so never point it at real data.
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/sweety_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { pool, query } = require('../src/db');

const PAST = '2020-10-15'; // a fixed past date, so tests never depend on today's date
const credentials = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

async function registerUser(overrides = {}) {
  const res = await request(app).post('/api/auth/register').send({ ...credentials, ...overrides });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.token;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const addReading = (token, body) => request(app).post('/api/readings').set(auth(token)).send(body);

test.before(async () => {
  try {
    await query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  } catch (err) {
    throw new Error(
      `Cannot reach the test database (${err.message}). Create it first, e.g. "createdb sweety_test", ` +
        'or set TEST_DATABASE_URL in .env. See the README.'
    );
  }
});

test.beforeEach(async () => {
  await query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
});

test.after(() => pool.end());

test('register stores a bcrypt hash, never the plain password', async () => {
  await registerUser();
  const { rows } = await query('SELECT password_hash FROM users');
  assert.notEqual(rows[0].password_hash, credentials.password);
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test('register rejects duplicate emails (case-insensitive) and weak input', async () => {
  await registerUser();
  const dup = await request(app).post('/api/auth/register').send({ ...credentials, email: 'ASHA@example.com' });
  assert.equal(dup.status, 409);

  const short = await request(app).post('/api/auth/register').send({ ...credentials, email: 'b@example.com', password: '123' });
  assert.equal(short.status, 400);
});

test('login works with the right password and fails with the wrong one', async () => {
  await registerUser();
  const ok = await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  const bad = await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'wrong-password' });
  assert.equal(bad.status, 401);
});

test('readings routes require a login', async () => {
  const res = await request(app).get('/api/readings');
  assert.equal(res.status, 401);
});

test('create, list, edit and delete a reading', async () => {
  const token = await registerUser();

  const created = await addReading(token, { date: PAST, slot: 'morning', value: 110 });
  assert.equal(created.status, 201);
  assert.equal(created.body.slotLabel, 'Morning (fasting)');
  assert.equal(created.body.date, PAST);

  const list = await request(app).get(`/api/readings?date=${PAST}`).set(auth(token));
  assert.equal(list.body.total, 1);

  const edited = await request(app)
    .put(`/api/readings/${created.body.id}`)
    .set(auth(token))
    .send({ date: PAST, slot: 'morning', value: 125 }); // same slot is fine when editing itself
  assert.equal(edited.status, 200);
  assert.equal(edited.body.value, 125);

  const del = await request(app).delete(`/api/readings/${created.body.id}`).set(auth(token));
  assert.equal(del.status, 204);
  const after = await request(app).get('/api/readings').set(auth(token));
  assert.equal(after.body.total, 0);
});

test('validation rules return the expected messages', async () => {
  const token = await registerUser();

  const missing = await addReading(token, { date: PAST, slot: 'morning' });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.error, 'Please enter a glucose value.');

  const range = await addReading(token, { date: PAST, slot: 'morning', value: 20 });
  assert.equal(range.body.error, 'Value must be between 40 and 600 mg/dl.');

  const future = await addReading(token, { date: '2999-01-01', slot: 'morning', value: 100 });
  assert.equal(future.body.error, 'Date cannot be in the future.');
});

test('only one reading per slot per day', async () => {
  const token = await registerUser();
  await addReading(token, { date: PAST, slot: 'after_lunch', value: 140 });
  const dup = await addReading(token, { date: PAST, slot: 'after_lunch', value: 150 });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'You already have an After lunch reading for this date.');
});

test('maximum 4 readings per day', async () => {
  const token = await registerUser();
  for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
    const res = await addReading(token, { date: PAST, slot, value: 120 });
    assert.equal(res.status, 201);
  }
  const fifth = await addReading(token, { date: PAST, slot: 'morning', value: 120 });
  assert.equal(fifth.status, 409);
  assert.equal(fifth.body.error, 'You can add only 4 readings per day.');
});

test('moving a reading onto a full day is refused', async () => {
  const token = await registerUser();
  for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
    await addReading(token, { date: PAST, slot, value: 120 });
  }
  const other = await addReading(token, { date: '2020-10-14', slot: 'morning', value: 100 });
  const move = await request(app)
    .put(`/api/readings/${other.body.id}`)
    .set(auth(token))
    .send({ date: PAST, slot: 'morning', value: 100 });
  assert.equal(move.status, 409);
});

test('simultaneous requests cannot break the rules', async () => {
  const token = await registerUser();
  const results = await Promise.all(
    Array.from({ length: 3 }, () => addReading(token, { date: PAST, slot: 'morning', value: 100 }))
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
});

test('a user can never see, edit or delete another user\'s readings', async () => {
  const tokenA = await registerUser();
  const tokenB = await registerUser({ name: 'Ravi', email: 'ravi@example.com' });
  const mine = await addReading(tokenA, { date: PAST, slot: 'morning', value: 110 });

  const list = await request(app).get('/api/readings').set(auth(tokenB));
  assert.equal(list.body.total, 0);

  const edit = await request(app).put(`/api/readings/${mine.body.id}`).set(auth(tokenB)).send({ date: PAST, slot: 'morning', value: 300 });
  assert.equal(edit.status, 404);
  const del = await request(app).delete(`/api/readings/${mine.body.id}`).set(auth(tokenB));
  assert.equal(del.status, 404);

  const report = await request(app).get(`/api/reports?date=${PAST}`).set(auth(tokenB));
  assert.equal(report.body.daily.stats.count, 0);
});

test('pagination: ?page and ?limit', async () => {
  const token = await registerUser();
  for (const day of ['2020-10-10', '2020-10-11', '2020-10-12']) {
    await addReading(token, { date: day, slot: 'morning', value: 100 });
  }
  const page2 = await request(app).get('/api/readings?page=2&limit=2').set(auth(token));
  assert.equal(page2.body.data.length, 1);
  assert.equal(page2.body.total, 3);
  assert.equal(page2.body.totalPages, 2);
});

test('reports: daily, month-to-date and previous month', async () => {
  const token = await registerUser();
  const rows = [
    ['2020-09-01', 'morning', 100],
    ['2020-09-30', 'after_dinner', 140],
    ['2020-10-01', 'morning', 90],
    ['2020-10-15', 'morning', 110],
    ['2020-10-15', 'after_lunch', 170],
    ['2020-10-20', 'morning', 400], // after the selected date: must be ignored
  ];
  for (const [date, slot, value] of rows) await addReading(token, { date, slot, value });

  const res = await request(app).get('/api/reports?date=2020-10-15').set(auth(token));
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.daily.stats, { count: 2, highest: 170, lowest: 110, average: 140 });
  assert.deepEqual(res.body.daily.readings.map((r) => r.slot), ['morning', 'after_lunch']);
  assert.deepEqual(res.body.monthToDate.stats, { count: 3, highest: 170, lowest: 90, average: 123.3 });
  assert.deepEqual(res.body.monthly.stats, { count: 2, highest: 140, lowest: 100, average: 120 });
  assert.deepEqual(res.body.monthly.range, { from: '2020-09-01', to: '2020-09-30' });
});

test('reports: friendly zero counts when there is no data, and date validation', async () => {
  const token = await registerUser();
  const empty = await request(app).get(`/api/reports?date=${PAST}`).set(auth(token));
  assert.equal(empty.body.daily.stats.count, 0);
  assert.equal(empty.body.monthly.stats.highest, null);

  const future = await request(app).get('/api/reports?date=2999-01-01').set(auth(token));
  assert.equal(future.status, 400);
  assert.equal(future.body.error, 'Date cannot be in the future.');
});
