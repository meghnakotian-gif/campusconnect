import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import db from './db.js';
import { authenticate, requireRole, signToken } from './auth.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CampusConnect API' });
});

app.post('/api/auth/register', (req, res) => {
  const name = (req.body?.name || '').trim();
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';
  const studentId = (req.body?.studentId || '').trim() || null;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  // Public registration always creates a 'student' account
  const result = db
    .prepare(
      'INSERT INTO users (name, email, password_hash, role, student_id) VALUES (?, ?, ?, ?, ?)'
    )
    .run(name, email, passwordHash, 'student', studentId);

  const user = db
    .prepare('SELECT id, name, email, role, student_id, created_at FROM users WHERE id = ?')
    .get(result.lastInsertRowid);

  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const record = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!record || !bcrypt.compareSync(password, record.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const user = {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    student_id: record.student_id,
    created_at: record.created_at,
  };

  const token = signToken(user);
  res.json({ token, user });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

// Admin-only endpoint demonstrating server-side role enforcement
app.get('/api/admin/users', authenticate, requireRole('admin'), (_req, res) => {
  const users = db
    .prepare('SELECT id, name, email, role, student_id, created_at FROM users ORDER BY id ASC')
    .all();
  res.json({ users });
});

app.listen(PORT, () => {
  console.log(`CampusConnect server running on http://localhost:${PORT}`);
});
