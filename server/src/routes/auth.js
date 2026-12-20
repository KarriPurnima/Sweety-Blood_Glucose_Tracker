const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;

const publicUser = (row) => ({ id: row.id, name: row.name, email: row.email });
const signToken = (userId) =>
  jwt.sign({}, config.jwtSecret, { subject: String(userId), expiresIn: config.jwtExpiresIn });

router.post('/register', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name) throw new HttpError(400, 'Please enter your name.', 'name');
    if (name.length > 100) throw new HttpError(400, 'Name is too long.', 'name');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.', 'email');
    if (password.length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters.', 'password');
    }
    if (password.length > 72) {
      // bcrypt only uses the first 72 bytes, so we refuse longer passwords instead of silently cutting them.
      throw new HttpError(400, 'Password must be at most 72 characters.', 'password');
    }

    const existing = await query('SELECT 1 FROM users WHERE LOWER(email) = $1', [email]);
    if (existing.rowCount > 0) {
      throw new HttpError(409, 'An account with this email already exists.', 'email');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash]
    );
    res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) throw new HttpError(400, 'Please enter your email and password.');

    const { rows } = await query(
      'SELECT id, name, email, password_hash FROM users WHERE LOWER(email) = $1',
      [email]
    );
    // Same message for "no such user" and "wrong password" so we don't reveal which emails exist.
    const matches = rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
    if (!matches) throw new HttpError(401, 'Invalid email or password.');

    res.json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query('SELECT id, name, email FROM users WHERE id = $1', [req.userId]);
    if (rows.length === 0) throw new HttpError(401, 'Please log in to continue.');
    res.json({ user: publicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
