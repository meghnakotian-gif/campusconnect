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

// Shared Rooms & Labs (used by both CampusFix and ClassScout)
function parseRoom(row) {
  return { ...row, facilities: JSON.parse(row.facilities || '[]') };
}

app.get('/api/rooms', authenticate, (req, res) => {
  const { search = '', minCapacity = '', facility = '', availability = '' } = req.query;
  const rows = db.prepare('SELECT * FROM rooms ORDER BY name ASC').all().map(parseRoom);

  const q = String(search).trim().toLowerCase();
  const minCap = Number(minCapacity) || 0;

  const filtered = rows.filter((room) => {
    if (q && !room.name.toLowerCase().includes(q) && !room.building.toLowerCase().includes(q)) {
      return false;
    }
    if (minCap > 0 && room.capacity < minCap) {
      return false;
    }
    if (facility && !room.facilities.includes(facility)) {
      return false;
    }
    if (availability && room.availability !== availability) {
      return false;
    }
    return true;
  });

  res.json({ rooms: filtered });
});

app.patch('/api/rooms/:id/availability', authenticate, requireRole('admin'), (req, res) => {
  const { availability } = req.body || {};
  const allowed = ['Available', 'Occupied', 'Maintenance'];
  if (!allowed.includes(availability)) {
    return res.status(400).json({ error: 'Invalid availability status' });
  }

  const info = db
    .prepare('UPDATE rooms SET availability = ? WHERE id = ?')
    .run(availability, req.params.id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const updated = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
  res.json({ room: parseRoom(updated) });
});

// CampusFix: Issue reporting & status tracking
app.get('/api/issues', authenticate, (req, res) => {
  const baseQuery = `
    SELECT i.*, u.name AS reporter_name, u.email AS reporter_email
    FROM campusfix_issues i
    JOIN users u ON u.id = i.user_id
  `;
  const issues =
    req.user.role === 'admin'
      ? db.prepare(`${baseQuery} ORDER BY i.id DESC`).all()
      : db.prepare(`${baseQuery} WHERE i.user_id = ? ORDER BY i.id DESC`).all(req.user.id);

  res.json({ issues });
});

app.post('/api/issues', authenticate, requireRole('student', 'admin'), (req, res) => {
  const category = (req.body?.category || '').trim();
  const roomId = req.body?.roomId ? Number(req.body.roomId) : null;
  let location = (req.body?.location || '').trim();
  const description = (req.body?.description || '').trim();

  if (roomId) {
    const room = db.prepare('SELECT id, name FROM rooms WHERE id = ?').get(roomId);
    if (!room) {
      return res.status(400).json({ error: 'Selected room does not exist' });
    }
    location = room.name;
  }

  if (!category || !location || !description) {
    return res.status(400).json({ error: 'Category, location, and description are required' });
  }

  const result = db
    .prepare(
      `INSERT INTO campusfix_issues (user_id, category, room_id, location, description, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`
    )
    .run(req.user.id, category, roomId, location, description);

  const issue = db
    .prepare(
      `SELECT i.*, u.name AS reporter_name, u.email AS reporter_email
       FROM campusfix_issues i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ issue });
});

app.patch('/api/issues/:id/status', authenticate, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Pending', 'In Progress', 'Resolved'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid issue status' });
  }

  const info = db
    .prepare('UPDATE campusfix_issues SET status = ? WHERE id = ?')
    .run(status, req.params.id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Issue not found' });
  }

  const issue = db
    .prepare(
      `SELECT i.*, u.name AS reporter_name, u.email AS reporter_email
       FROM campusfix_issues i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(req.params.id);

  res.json({ issue });
});

// ClassScout: Room booking requests
app.get('/api/room-requests', authenticate, (req, res) => {
  const baseQuery = `
    SELECT r.*, rm.name AS room_name, rm.building AS room_building,
           u.name AS student_name, u.email AS student_email
    FROM room_requests r
    JOIN rooms rm ON rm.id = r.room_id
    JOIN users u ON u.id = r.user_id
  `;
  const requests =
    req.user.role === 'admin'
      ? db.prepare(`${baseQuery} ORDER BY r.id DESC`).all()
      : db.prepare(`${baseQuery} WHERE r.user_id = ? ORDER BY r.id DESC`).all(req.user.id);

  res.json({ requests });
});

app.post('/api/room-requests', authenticate, requireRole('student', 'admin'), (req, res) => {
  const roomId = Number(req.body?.roomId);
  const purpose = (req.body?.purpose || '').trim();
  const requestedDate = (req.body?.requestedDate || '').trim();
  const timeSlot = (req.body?.timeSlot || '').trim();

  if (!roomId || !purpose || !requestedDate || !timeSlot) {
    return res.status(400).json({ error: 'Room, purpose, date, and time slot are required' });
  }

  const room = db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const result = db
    .prepare(
      `INSERT INTO room_requests (room_id, user_id, purpose, requested_date, time_slot, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`
    )
    .run(roomId, req.user.id, purpose, requestedDate, timeSlot);

  const request = db
    .prepare(
      `SELECT r.*, rm.name AS room_name, rm.building AS room_building,
              u.name AS student_name, u.email AS student_email
       FROM room_requests r
       JOIN rooms rm ON rm.id = r.room_id
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ request });
});

app.patch('/api/room-requests/:id/status', authenticate, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Approved', 'Rejected'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Status must be Approved or Rejected' });
  }

  const info = db
    .prepare('UPDATE room_requests SET status = ? WHERE id = ?')
    .run(status, req.params.id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Room request not found' });
  }

  const request = db
    .prepare(
      `SELECT r.*, rm.name AS room_name, rm.building AS room_building,
              u.name AS student_name, u.email AS student_email
       FROM room_requests r
       JOIN rooms rm ON rm.id = r.room_id
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`
    )
    .get(req.params.id);

  res.json({ request });
});

app.listen(PORT, () => {
  console.log(`CampusConnect server running on http://localhost:${PORT}`);
});
