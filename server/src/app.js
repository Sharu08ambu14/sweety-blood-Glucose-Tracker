import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';
import { SLOT_LABELS, validateReading } from './validation.js';

export const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Please log in to continue.' });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Your session has expired. Please log in again.' }); }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const normalizedEmail = email.trim().toLowerCase();
  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email', [name.trim(), normalizedEmail, hash]);
    const user = rows[0];
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
    throw error;
  }
}));
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const { password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const { rows } = await pool.query('SELECT id,name,email,password_hash FROM users WHERE email=$1', [email]);
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  const user = { id: rows[0].id, name: rows[0].name, email: rows[0].email };
  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user });
}));

app.get('/api/readings', authenticate, asyncRoute(async (req, res) => {
  const { rows } = await pool.query('SELECT id, reading_date AS date, slot, value FROM readings WHERE user_id=$1 ORDER BY reading_date DESC, slot', [req.user.id]);
  res.json(rows);
}));
app.post('/api/readings', authenticate, asyncRoute(async (req, res) => {
  const message = validateReading(req.body);
  if (message) return res.status(400).json({ error: message });
  const { date, slot, value } = req.body;
  const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date=$2', [req.user.id, date]);
  if (count.rows[0].count >= 4) return res.status(400).json({ error: 'You can add only 4 readings per day.' });
  try {
    const { rows } = await pool.query('INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4) RETURNING id, reading_date AS date, slot, value', [req.user.id, date, slot, Number(value)]);
    res.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: `You already have a ${SLOT_LABELS[slot]} reading for this date.` });
    throw error;
  }
}));
app.put('/api/readings/:id', authenticate, asyncRoute(async (req, res) => {
  const message = validateReading(req.body);
  if (message) return res.status(400).json({ error: message });
  const { date, slot, value } = req.body;
  const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date=$2 AND id<>$3', [req.user.id, date, req.params.id]);
  if (count.rows[0].count >= 4) return res.status(400).json({ error: 'You can add only 4 readings per day.' });
  try {
    const { rows } = await pool.query('UPDATE readings SET reading_date=$1,slot=$2,value=$3 WHERE id=$4 AND user_id=$5 RETURNING id, reading_date AS date, slot, value', [date, slot, Number(value), req.params.id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Reading not found.' });
    res.json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: `You already have a ${SLOT_LABELS[slot]} reading for this date.` });
    throw error;
  }
}));
app.delete('/api/readings/:id', authenticate, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM readings WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  if (!result.rowCount) return res.status(404).json({ error: 'Reading not found.' });
  res.status(204).end();
}));

app.get('/api/reports', authenticate, asyncRoute(async (req, res) => {
  const selected = req.query.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selected) || Number.isNaN(Date.parse(`${selected}T00:00:00Z`)) || new Date(`${selected}T00:00:00Z`).toISOString().slice(0, 10) !== selected || selected > new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'Please choose a valid date that is not in the future.' });
  const [year, month] = selected.split('-').map(Number);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const previousLast = new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
  const previousFirst = `${previousLast.slice(0, 7)}-01`;
  const definitions = { daily: [selected, selected], monthToDate: [first, selected], monthly: [previousFirst, previousLast] };
  const reports = {};
  for (const [key, [from, to]] of Object.entries(definitions)) {
    const { rows } = await pool.query('SELECT id, reading_date AS date, slot, value FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, CASE slot WHEN \'morning\' THEN 1 WHEN \'after_breakfast\' THEN 2 WHEN \'after_lunch\' THEN 3 ELSE 4 END', [req.user.id, from, to]);
    const values = rows.map((reading) => reading.value);
    reports[key] = { from, to, count: values.length, highest: values.length ? Math.max(...values) : null, lowest: values.length ? Math.min(...values) : null, average: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null, readings: key === 'daily' ? rows : undefined };
  }
  res.json(reports);
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
