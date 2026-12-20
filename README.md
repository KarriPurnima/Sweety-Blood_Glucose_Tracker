# 🩸 Sweety – Blood Glucose Tracker

A small web app where a diabetes patient records up to **4 blood glucose readings a day** (Morning fasting, After breakfast, After lunch, After dinner) and views **daily, month-to-date and previous-month reports**.

**Stack:** Node.js + Express API · PostgreSQL · React (Vite) · JWT auth with bcrypt-hashed passwords

**Bonus tasks included:** pagination on `GET /api/readings`, line chart (Recharts), Docker (`docker-compose.yml`), frontend tests (React Testing Library).

## Screenshots

> Add your screenshots / 2–3 minute screen recording here (see `docs/`).
>
> `![Readings](docs/readings.png)` `![Reports](docs/reports.png)` – Recording: _link_

## Project structure

```
sweety/
├── .env.example          # every environment variable (copy to .env)
├── docker-compose.yml
├── server/               # Express API
│   ├── db/schema.sql     # tables + constraints
│   ├── scripts/          # migrate.js, seed.js
│   ├── src/              # app, routes, validation.js, dates.js, reports.js
│   └── tests/            # unit tests + API integration tests
└── client/               # React app (Vite)
    └── src/              # components, api.js, validation.js, __tests__
```

## 1. Install

Requirements: **Node.js 18.11+** and **PostgreSQL 14+** (or Docker).

```bash
git clone <your-repo-url> sweety && cd sweety

cp .env.example .env        # then edit .env (at least set JWT_SECRET)

cd server && npm install && cd ..
cd client && npm install && cd ..
```

## 2. Set up the database

You need two empty databases: `sweety` (the app) and `sweety_test` (used only by the tests – the tests empty it).

**Option A – Docker (easiest):** starts PostgreSQL and creates both databases.

```bash
docker compose up -d db
```

**Option B – PostgreSQL you installed yourself:**

```bash
createdb sweety
createdb sweety_test
# then make sure DATABASE_URL / TEST_DATABASE_URL in .env match your username and password
```

Create the tables and (optionally) the demo data:

```bash
cd server
npm run db:migrate    # creates the tables (safe to run again)
npm run db:seed       # demo user + about two months of sample readings
```

Demo login: **demo@sweety.app** / **Demo@1234**

## 3. Run the server and the client

In two terminals:

```bash
# Terminal 1 – API on http://localhost:5000
cd server && npm run dev

# Terminal 2 – React app on http://localhost:5173
cd client && npm run dev
```

Open http://localhost:5173. The Vite dev server forwards `/api/*` to the API, so no extra setup is needed.

### Run everything in Docker instead

```bash
docker compose up --build
docker compose exec api npm run db:seed    # optional demo data
```

Open http://localhost:8080 (nginx serves the React build and forwards `/api` to the API).

## 4. Run the tests

```bash
cd server && npm test     # 28 tests: validation, date ranges, report maths, full API (needs sweety_test DB)
cd client && npm test     # 11 tests: reading form (React Testing Library), helpers
```

What the tests cover: every validation rule and its message, the one-per-slot and max-4 rules (including two simultaneous requests), users never seeing each other's data, password hashing, report ranges (incl. January → December and leap years), rounding, empty reports, pagination, and the reading form behaviour in the browser.

## API overview

All routes except register/login need the header `Authorization: Bearer <token>`. Errors look like `{ "error": "message", "field": "value" }`.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | `{ name, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | current user |
| GET | `/api/readings` | your readings. Optional `date`, `from`, `to`, `page` (default 1), `limit` (default 20, max 100) → `{ data, page, limit, total, totalPages }` |
| POST | `/api/readings` | `{ date, slot, value }` – slots: `morning`, `after_breakfast`, `after_lunch`, `after_dinner` |
| PUT | `/api/readings/:id` | edit a reading (same body) |
| DELETE | `/api/readings/:id` | delete a reading |
| GET | `/api/reports?date=YYYY-MM-DD` | daily + month-to-date + previous-month reports (date defaults to today) |

Status codes: `400` validation error, `401` not logged in / bad credentials, `404` reading not found (or not yours), `409` conflict (duplicate slot, 4 readings already, email taken).

## Validation rules

| Rule | Message |
| --- | --- |
| Value is required | Please enter a glucose value. |
| Whole number 40–600 | Value must be between 40 and 600 mg/dl. |
| One reading per slot per day | You already have an After lunch reading for this date. |
| Max 4 readings per day | You can add only 4 readings per day. |
| No future dates | Date cannot be in the future. |

The checks run in the browser for instant feedback **and again on the server**, which is the source of truth. The database also enforces them (`CHECK` constraints and a `UNIQUE (user_id, reading_date, slot)` constraint).

## Reports

For a selected date (example: 15 Oct 2026): **Daily** = 15 Oct 2026 · **Month-to-date** = 1 Oct – 15 Oct 2026 · **Monthly** = the whole previous month, 1 Sep – 30 Sep 2026. Each shows highest, lowest, average (1 decimal) and number of readings, with a friendly empty state when there is no data. The daily report also lists every reading with its slot, and the month-to-date report has a line chart.

## Notes

### Assumptions

- **Dates are plain `YYYY-MM-DD` strings** (a PostgreSQL `DATE`), never JavaScript `Date` objects, so timezones cannot shift a reading to a different day.
- **"Future" is judged in a configurable timezone** (`APP_TIMEZONE`, default `Asia/Kolkata`) on the server, and in the browser's local time in the UI. If the two differ, the server wins.
- **"Monthly" report = the whole calendar month before the selected date's month**, exactly as in the brief's example. A selected date in the future is rejected for reports too.
- **Max-4 vs. duplicate slot:** with 4 slots and 1 reading per slot, a 5th reading is always also a duplicate. In that case the "maximum 4 readings per day" message is shown, because it is the clearer explanation.
- **Editing** follows the same rules; moving a reading onto a day that already has 4 readings, or into a slot that is taken, is refused.
- **Passwords** must be 8–72 characters (bcrypt ignores everything after 72 bytes). I used `bcryptjs` (pure JavaScript implementation of bcrypt) so installation works on every OS without a C compiler.
- Login uses a JWT stored in `localStorage` (simple for this project; see improvements).
- Average is rounded to 1 decimal with `Math.round(x * 10) / 10`.
- Concurrency: creating/editing a reading locks the user's row in a transaction, so two simultaneous requests cannot break the 4-per-day or one-per-slot rules.

### What I would improve with more time

- Store the JWT in an `httpOnly` cookie (with CSRF protection) and add refresh tokens, password reset and email verification.
- Rate limiting on login/register, request logging and security headers (`helmet`).
- Database migrations with a proper tool (e.g. `node-pg-migrate`), and a CI pipeline that runs both test suites.
- Component tests for the reports page and the auth form, plus end-to-end tests (Playwright).
- Remaining bonus tasks: Redis report cache, a BullMQ daily reminder job, and a doctor role.
- Show a patient's glucose targets (e.g. highlight low/high values), CSV/PDF export, and a better mobile layout.
- Switch the report queries to SQL aggregates if users ever have years of data (currently ~2 months are loaded and summarised in code, which keeps the logic easy to test).
