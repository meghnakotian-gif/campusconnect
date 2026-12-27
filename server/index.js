import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import db from './db.js';
import { authenticate, requireCollege, requireRole, signToken } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// College-isolated uploaded photos
app.get('/uploads/:filename', authenticate, requireCollege, (req, res) => {
  const filename = path.basename(req.params.filename);
  const photoUrl = `/uploads/${filename}`;
  const item = db
    .prepare('SELECT id FROM findit_items WHERE photo_url = ? AND college_id = ?')
    .get(photoUrl, req.user.college_id);
  if (!item) {
    return res.status(404).json({ error: 'File not found' });
  }
  const filePath = path.join(uploadsDir, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  res.sendFile(filePath);
});

app.get('/api/colleges', (_req, res) => {
  const colleges = db.prepare('SELECT id, name, code FROM colleges ORDER BY id ASC').all();
  res.json({ colleges });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CampusConnect API' });
});

app.post('/api/auth/register', (req, res) => {
  const name = (req.body?.name || '').trim();
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';
  const studentId = (req.body?.studentId || '').trim() || null;
  const collegeId = Number(req.body?.collegeId);

  if (!collegeId) {
    return res.status(400).json({ error: 'Please select a college' });
  }
  const college = db.prepare('SELECT id FROM colleges WHERE id = ?').get(collegeId);
  if (!college) {
    return res.status(400).json({ error: 'Invalid college selected' });
  }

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
      'INSERT INTO users (name, email, password_hash, role, student_id, college_id) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name, email, passwordHash, 'student', studentId, college.id);

  const user = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.student_id, u.college_id,
              c.name AS college_name, u.last_login, u.created_at
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       WHERE u.id = ?`
    )
    .get(result.lastInsertRowid);

  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';
  const collegeId = Number(req.body?.collegeId);
  const portal = (req.body?.portal || '').trim().toLowerCase();

  if (!collegeId) {
    return res.status(400).json({ error: 'Please select your college' });
  }
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const record = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!record || !bcrypt.compareSync(password, record.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  if (portal === 'student' && record.role !== 'student') {
    return res.status(403).json({ error: 'Please use the Admin Login page (/admin) for administrator accounts' });
  }
  if (portal === 'admin' && record.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied. Student accounts cannot sign in on the Admin portal' });
  }

  if (record.college_id !== null && Number(record.college_id) !== collegeId) {
    return res.status(403).json({ error: 'Selected college does not match this account' });
  }

  db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(record.id);

  const user = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.student_id, u.college_id,
              c.name AS college_name, u.last_login, u.created_at
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       WHERE u.id = ?`
    )
    .get(record.id);

  const token = signToken(user);
  res.json({ token, user });
});

app.post('/api/auth/select-college', authenticate, requireRole('student'), (req, res) => {
  if (req.user.college_id) {
    return res.status(403).json({ error: 'College cannot be changed once selected' });
  }
  const collegeId = Number(req.body?.collegeId);
  const college = db.prepare('SELECT id, name FROM colleges WHERE id = ?').get(collegeId);
  if (!college) {
    return res.status(400).json({ error: 'Invalid college selected' });
  }

  db.prepare('UPDATE users SET college_id = ? WHERE id = ?').run(college.id, req.user.id);
  const user = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.student_id, u.college_id,
              c.name AS college_name, u.last_login, u.created_at
       FROM users u
       LEFT JOIN colleges c ON c.id = u.college_id
       WHERE u.id = ?`
    )
    .get(req.user.id);

  res.json({ user });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

// Admin-only endpoints scoped to admin's college
app.get('/api/admin/users', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const users = db
    .prepare(
      'SELECT id, name, email, role, student_id, college_id, last_login, created_at FROM users WHERE college_id = ? ORDER BY id ASC'
    )
    .all(req.user.college_id);
  res.json({ users });
});

app.get('/api/admin/students', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const students = db
    .prepare(
      `SELECT id, name, email, student_id, last_login
       FROM users
       WHERE role = 'student' AND college_id = ? AND last_login IS NOT NULL
       ORDER BY last_login DESC`
    )
    .all(req.user.college_id);
  res.json({ students });
});

app.get('/api/admin/overview', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const cid = req.user.college_id;
  const studentsLoggedIn = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student' AND college_id = ? AND last_login IS NOT NULL")
    .get(cid).count;
  const openComplaints = db
    .prepare("SELECT COUNT(*) AS count FROM campusfix_issues WHERE college_id = ? AND status != 'Resolved'")
    .get(cid).count;
  const pendingRoomRequests = db
    .prepare("SELECT COUNT(*) AS count FROM room_requests WHERE college_id = ? AND status = 'Pending'")
    .get(cid).count;
  const eventsCount = db
    .prepare('SELECT COUNT(*) AS count FROM events WHERE college_id = ?')
    .get(cid).count;

  res.json({ studentsLoggedIn, openComplaints, pendingRoomRequests, eventsCount });
});

// Shared Rooms & Labs (used by both CampusFix and ClassScout)
function parseRoom(row) {
  const unresolved = db
    .prepare(
      "SELECT id, category, status FROM campusfix_issues WHERE room_id = ? AND status != 'Resolved'"
    )
    .all(row.id);
  return {
    ...row,
    facilities: JSON.parse(row.facilities || '[]'),
    unresolved_issues_count: unresolved.length,
    unresolved_issue_categories: [...new Set(unresolved.map((u) => u.category))],
  };
}

app.get('/api/rooms', authenticate, requireCollege, (req, res) => {
  const { search = '', minCapacity = '', facility = '', availability = '', floor = '' } = req.query;
  const rows = db
    .prepare('SELECT * FROM rooms WHERE college_id = ? ORDER BY floor ASC, name ASC')
    .all(req.user.college_id)
    .map(parseRoom);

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
    if (floor && room.floor !== floor) {
      return false;
    }
    return true;
  });

  res.json({ rooms: filtered });
});

app.patch('/api/rooms/:id/availability', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const { availability } = req.body || {};
  const allowed = ['Available', 'Occupied', 'Maintenance'];
  if (!allowed.includes(availability)) {
    return res.status(400).json({ error: 'Invalid availability status' });
  }

  const info = db
    .prepare('UPDATE rooms SET availability = ? WHERE id = ? AND college_id = ?')
    .run(availability, req.params.id, req.user.college_id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const updated = db
    .prepare('SELECT * FROM rooms WHERE id = ? AND college_id = ?')
    .get(req.params.id, req.user.college_id);
  res.json({ room: parseRoom(updated) });
});

// CampusFix: Issue reporting, "Me Too" deduplication & priority, status tracking
function computePriority(supporterCount) {
  if (supporterCount >= 3) return 'High';
  if (supporterCount === 2) return 'Medium';
  return 'Low';
}

function getIssueWithSupport(issueId, userId) {
  const row = db
    .prepare(
      `SELECT i.*, u.name AS reporter_name, u.email AS reporter_email,
              (SELECT COUNT(*) FROM campusfix_supporters s WHERE s.issue_id = i.id) AS supporter_count,
              EXISTS(SELECT 1 FROM campusfix_supporters s WHERE s.issue_id = i.id AND s.user_id = ?) AS has_supported
       FROM campusfix_issues i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(userId, issueId);
  if (!row) return null;
  return {
    ...row,
    has_supported: Boolean(row.has_supported),
    priority: computePriority(row.supporter_count),
  };
}

app.get('/api/issues', authenticate, requireCollege, (req, res) => {
  const rows = db
    .prepare(
      `SELECT i.*, u.name AS reporter_name, u.email AS reporter_email,
              (SELECT COUNT(*) FROM campusfix_supporters s WHERE s.issue_id = i.id) AS supporter_count,
              EXISTS(SELECT 1 FROM campusfix_supporters s WHERE s.issue_id = i.id AND s.user_id = ?) AS has_supported
       FROM campusfix_issues i
       JOIN users u ON u.id = i.user_id
       WHERE i.college_id = ?
       ORDER BY (i.status != 'Resolved') DESC, supporter_count DESC, i.id DESC`
    )
    .all(req.user.id, req.user.college_id);

  res.json({
    issues: rows.map((row) => ({
      ...row,
      has_supported: Boolean(row.has_supported),
      priority: computePriority(row.supporter_count),
    })),
  });
});

app.post('/api/issues', authenticate, requireCollege, requireRole('student', 'admin'), (req, res) => {
  const category = (req.body?.category || '').trim();
  const roomId = req.body?.roomId ? Number(req.body.roomId) : null;
  let location = (req.body?.location || '').trim();
  const description = (req.body?.description || '').trim();

  if (roomId) {
    const room = db
      .prepare('SELECT id, name FROM rooms WHERE id = ? AND college_id = ?')
      .get(roomId, req.user.college_id);
    if (!room) {
      return res.status(404).json({ error: 'Selected room does not exist in your college' });
    }
    location = room.name;

    const existing = db
      .prepare(
        "SELECT id FROM campusfix_issues WHERE room_id = ? AND category = ? AND college_id = ? AND status != 'Resolved' LIMIT 1"
      )
      .get(roomId, category, req.user.college_id);
    if (existing) {
      return res.status(409).json({
        duplicate: true,
        existingIssue: getIssueWithSupport(existing.id, req.user.id),
        error: 'An unresolved issue for this room and category already exists. Use "Me Too" instead.',
      });
    }
  }

  if (!category || !location || !description) {
    return res.status(400).json({ error: 'Category, location, and description are required' });
  }

  const result = db
    .prepare(
      `INSERT INTO campusfix_issues (user_id, college_id, category, room_id, location, description, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(req.user.id, req.user.college_id, category, roomId, location, description);

  db.prepare('INSERT OR IGNORE INTO campusfix_supporters (issue_id, user_id) VALUES (?, ?)').run(
    result.lastInsertRowid,
    req.user.id
  );

  res.status(201).json({ issue: getIssueWithSupport(result.lastInsertRowid, req.user.id) });
});

app.post('/api/issues/:id/support', authenticate, requireCollege, (req, res) => {
  const issue = db
    .prepare('SELECT id, status FROM campusfix_issues WHERE id = ? AND college_id = ?')
    .get(req.params.id, req.user.college_id);
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found' });
  }
  if (issue.status === 'Resolved') {
    return res.status(400).json({ error: 'Cannot support a resolved issue' });
  }

  const info = db
    .prepare('INSERT OR IGNORE INTO campusfix_supporters (issue_id, user_id) VALUES (?, ?)')
    .run(req.params.id, req.user.id);

  if (info.changes === 0) {
    return res.status(409).json({ error: 'You have already supported this issue' });
  }

  res.json({ issue: getIssueWithSupport(req.params.id, req.user.id) });
});

app.patch('/api/issues/:id/status', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Pending', 'In Progress', 'Resolved'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid issue status' });
  }

  const info = db
    .prepare('UPDATE campusfix_issues SET status = ? WHERE id = ? AND college_id = ?')
    .run(status, req.params.id, req.user.college_id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Issue not found' });
  }

  res.json({ issue: getIssueWithSupport(req.params.id, req.user.id) });
});

// ClassScout: Room booking requests
app.get('/api/room-requests', authenticate, requireCollege, (req, res) => {
  const baseQuery = `
    SELECT r.*, rm.name AS room_name, rm.building AS room_building,
           u.name AS student_name, u.email AS student_email
    FROM room_requests r
    JOIN rooms rm ON rm.id = r.room_id
    JOIN users u ON u.id = r.user_id
  `;
  const requests =
    req.user.role === 'admin'
      ? db.prepare(`${baseQuery} WHERE r.college_id = ? ORDER BY r.id DESC`).all(req.user.college_id)
      : db
          .prepare(`${baseQuery} WHERE r.user_id = ? AND r.college_id = ? ORDER BY r.id DESC`)
          .all(req.user.id, req.user.college_id);

  res.json({ requests });
});

app.post('/api/room-requests', authenticate, requireCollege, requireRole('student', 'admin'), (req, res) => {
  const roomId = Number(req.body?.roomId);
  const purpose = (req.body?.purpose || '').trim();
  const requestedDate = (req.body?.requestedDate || '').trim();
  const timeSlot = (req.body?.timeSlot || '').trim();

  if (!roomId || !purpose || !requestedDate || !timeSlot) {
    return res.status(400).json({ error: 'Room, purpose, date, and time slot are required' });
  }

  const room = db
    .prepare('SELECT id FROM rooms WHERE id = ? AND college_id = ?')
    .get(roomId, req.user.college_id);
  if (!room) {
    return res.status(404).json({ error: 'Room not found in your college' });
  }

  const result = db
    .prepare(
      `INSERT INTO room_requests (room_id, user_id, college_id, purpose, requested_date, time_slot, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(roomId, req.user.id, req.user.college_id, purpose, requestedDate, timeSlot);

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

app.patch('/api/room-requests/:id/status', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Approved', 'Rejected'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Status must be Approved or Rejected' });
  }

  const info = db
    .prepare('UPDATE room_requests SET status = ? WHERE id = ? AND college_id = ?')
    .run(status, req.params.id, req.user.college_id);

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

// FindIt: Lost & Found with optional photo upload and category matching
app.get('/api/findit', authenticate, requireCollege, (req, res) => {
  const { search = '', type = '', category = '', status = '' } = req.query;
  const rows = db
    .prepare(
      `SELECT f.*, u.name AS poster_name, u.email AS poster_email
       FROM findit_items f
       JOIN users u ON u.id = f.user_id
       WHERE f.college_id = ?
       ORDER BY f.id DESC`
    )
    .all(req.user.college_id);

  const q = String(search).trim().toLowerCase();
  const filtered = rows.filter((item) => {
    if (
      q &&
      !item.title.toLowerCase().includes(q) &&
      !item.description.toLowerCase().includes(q) &&
      !item.location.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (type && item.type !== type) return false;
    if (category && item.category !== category) return false;
    if (status && item.status !== status) return false;
    return true;
  });

  const withMatches = filtered.map((item) => {
    const oppositeType = item.type === 'lost' ? 'found' : 'lost';
    const matches = rows
      .filter(
        (other) =>
          other.id !== item.id &&
          other.type === oppositeType &&
          other.category === item.category &&
          other.status === 'Open'
      )
      .map((m) => ({
        id: m.id,
        title: m.title,
        type: m.type,
        location: m.location,
        poster_name: m.poster_name,
      }));
    return { ...item, possible_matches: matches };
  });

  res.json({ items: withMatches });
});

app.post(
  '/api/findit',
  authenticate,
  requireCollege,
  requireRole('student', 'admin'),
  upload.single('photo'),
  (req, res) => {
    const type = (req.body?.type || '').trim().toLowerCase();
    const category = (req.body?.category || '').trim();
    const title = (req.body?.title || '').trim();
    const description = (req.body?.description || '').trim();
    const location = (req.body?.location || '').trim();

    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({ error: 'Type must be lost or found' });
    }
    if (!category || !title || !description || !location) {
      return res
        .status(400)
        .json({ error: 'Category, title, description, and location are required' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const result = db
      .prepare(
        `INSERT INTO findit_items (user_id, college_id, type, category, title, description, location, photo_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open')`
      )
      .run(req.user.id, req.user.college_id, type, category, title, description, location, photoUrl);

    const item = db
      .prepare(
        `SELECT f.*, u.name AS poster_name, u.email AS poster_email
         FROM findit_items f
         JOIN users u ON u.id = f.user_id
         WHERE f.id = ?`
      )
      .get(result.lastInsertRowid);

    res.status(201).json({ item: { ...item, possible_matches: [] } });
  }
);

app.patch('/api/findit/:id/status', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  if (!['Open', 'Claimed', 'Closed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const info = db
    .prepare('UPDATE findit_items SET status = ? WHERE id = ? AND college_id = ?')
    .run(status, req.params.id, req.user.college_id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Item not found' });
  }
  const item = db
    .prepare(
      `SELECT f.*, u.name AS poster_name, u.email AS poster_email
       FROM findit_items f
       JOIN users u ON u.id = f.user_id
       WHERE f.id = ?`
    )
    .get(req.params.id);
  res.json({ item });
});

app.delete('/api/findit/:id', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const info = db
    .prepare('DELETE FROM findit_items WHERE id = ? AND college_id = ?')
    .run(req.params.id, req.user.college_id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Item not found' });
  }
  res.json({ deleted: true });
});

// EventSphere: Campus events & registrations
app.get('/api/events', authenticate, requireCollege, (req, res) => {
  const rows = db
    .prepare(
      `SELECT e.*,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count,
              EXISTS(SELECT 1 FROM event_registrations er WHERE er.event_id = e.id AND er.user_id = ?) AS is_registered
       FROM events e
       WHERE e.college_id = ?
       ORDER BY e.event_date ASC, e.id DESC`
    )
    .all(req.user.id, req.user.college_id);

  res.json({
    events: rows.map((e) => ({ ...e, is_registered: Boolean(e.is_registered) })),
  });
});

app.post('/api/events/:id/register', authenticate, requireCollege, (req, res) => {
  const event = db
    .prepare('SELECT id FROM events WHERE id = ? AND college_id = ?')
    .get(req.params.id, req.user.college_id);
  if (!event) {
    return res.status(404).json({ error: 'Event not found' });
  }
  db.prepare('INSERT OR IGNORE INTO event_registrations (event_id, user_id) VALUES (?, ?)').run(
    req.params.id,
    req.user.id
  );
  res.status(201).json({ registered: true });
});

app.delete('/api/events/:id/register', authenticate, requireCollege, (req, res) => {
  const event = db
    .prepare('SELECT id FROM events WHERE id = ? AND college_id = ?')
    .get(req.params.id, req.user.college_id);
  if (!event) {
    return res.status(404).json({ error: 'Event not found' });
  }
  db.prepare('DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?').run(
    req.params.id,
    req.user.id
  );
  res.json({ registered: false });
});

app.post('/api/events', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const title = (req.body?.title || '').trim();
  const description = (req.body?.description || '').trim();
  const eventDate = (req.body?.eventDate || '').trim();
  const startTime = (req.body?.startTime || '').trim() || '10:00';
  const endTime = (req.body?.endTime || '').trim() || '12:00';
  const venue = (req.body?.venue || '').trim();
  const category = (req.body?.category || '').trim() || 'Tech';
  const updateNote = (req.body?.updateNote || '').trim();

  if (!title || !description || !eventDate || !venue) {
    return res.status(400).json({ error: 'Title, description, date, and venue are required' });
  }

  const result = db
    .prepare(
      `INSERT INTO events (college_id, title, description, event_date, start_time, end_time, venue, category, update_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.user.college_id, title, description, eventDate, startTime, endTime, venue, category, updateNote);

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ event: { ...event, registration_count: 0, is_registered: false } });
});

app.put('/api/events/:id', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const title = (req.body?.title || '').trim();
  const description = (req.body?.description || '').trim();
  const eventDate = (req.body?.eventDate || '').trim();
  const startTime = (req.body?.startTime || '').trim() || '10:00';
  const endTime = (req.body?.endTime || '').trim() || '12:00';
  const venue = (req.body?.venue || '').trim();
  const category = (req.body?.category || '').trim() || 'Tech';
  const updateNote = (req.body?.updateNote || '').trim();

  if (!title || !description || !eventDate || !venue) {
    return res.status(400).json({ error: 'Title, description, date, and venue are required' });
  }

  const info = db
    .prepare(
      `UPDATE events
       SET title = ?, description = ?, event_date = ?, start_time = ?, end_time = ?, venue = ?, category = ?, update_note = ?
       WHERE id = ? AND college_id = ?`
    )
    .run(title, description, eventDate, startTime, endTime, venue, category, updateNote, req.params.id, req.user.college_id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Event not found' });
  }

  const event = db
    .prepare(
      `SELECT e.*,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e WHERE e.id = ?`
    )
    .get(req.params.id);

  res.json({ event });
});

app.delete('/api/events/:id', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const info = db
    .prepare('DELETE FROM events WHERE id = ? AND college_id = ?')
    .run(req.params.id, req.user.college_id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Event not found' });
  }
  res.json({ deleted: true });
});

// StudySync: Private per-user timetable & study items + public admin announcements
app.get('/api/studysync/timetable', authenticate, requireCollege, (req, res) => {
  const slots = db
    .prepare('SELECT * FROM studysync_timetable WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  res.json({ slots });
});

app.post('/api/studysync/timetable', authenticate, requireCollege, (req, res) => {
  const day = (req.body?.day || '').trim();
  const startTime = (req.body?.startTime || '').trim();
  const endTime = (req.body?.endTime || '').trim();
  const subject = (req.body?.subject || '').trim();
  const room = (req.body?.room || '').trim();

  if (!day || !startTime || !endTime || !subject) {
    return res.status(400).json({ error: 'Day, start time, end time, and subject are required' });
  }

  const result = db
    .prepare(
      `INSERT INTO studysync_timetable (user_id, day, start_time, end_time, subject, room)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(req.user.id, day, startTime, endTime, subject, room);

  const slot = db
    .prepare('SELECT * FROM studysync_timetable WHERE id = ?')
    .get(result.lastInsertRowid);
  res.status(201).json({ slot });
});

app.delete('/api/studysync/timetable/:id', authenticate, requireCollege, (req, res) => {
  const info = db
    .prepare('DELETE FROM studysync_timetable WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Timetable entry not found' });
  }
  res.json({ deleted: true });
});

app.get('/api/studysync/items', authenticate, requireCollege, (req, res) => {
  const items = db
    .prepare('SELECT * FROM studysync_items WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json({ items: items.map((i) => ({ ...i, completed: Boolean(i.completed) })) });
});

app.post('/api/studysync/items', authenticate, requireCollege, (req, res) => {
  const itemType = (req.body?.itemType || '').trim();
  const title = (req.body?.title || '').trim();
  const subject = (req.body?.subject || '').trim();
  const dueDate = (req.body?.dueDate || '').trim();

  if (!['assignment', 'exam', 'task'].includes(itemType)) {
    return res.status(400).json({ error: 'Item type must be assignment, exam, or task' });
  }
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }

  const result = db
    .prepare(
      `INSERT INTO studysync_items (user_id, item_type, title, subject, due_date, completed)
       VALUES (?, ?, ?, ?, ?, 0)`
    )
    .run(req.user.id, itemType, title, subject, dueDate);

  const item = db.prepare('SELECT * FROM studysync_items WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ item: { ...item, completed: Boolean(item.completed) } });
});

app.patch('/api/studysync/items/:id', authenticate, requireCollege, (req, res) => {
  const completed = req.body?.completed ? 1 : 0;
  const info = db
    .prepare('UPDATE studysync_items SET completed = ? WHERE id = ? AND user_id = ?')
    .run(completed, req.params.id, req.user.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Study item not found' });
  }
  const item = db.prepare('SELECT * FROM studysync_items WHERE id = ?').get(req.params.id);
  res.json({ item: { ...item, completed: Boolean(item.completed) } });
});

app.delete('/api/studysync/items/:id', authenticate, requireCollege, (req, res) => {
  const info = db
    .prepare('DELETE FROM studysync_items WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Study item not found' });
  }
  res.json({ deleted: true });
});

app.get('/api/announcements', authenticate, requireCollege, (req, res) => {
  const announcements = db
    .prepare(
      `SELECT a.*, u.name AS admin_name
       FROM academic_announcements a
       JOIN users u ON u.id = a.admin_id
       WHERE a.college_id = ?
       ORDER BY a.id DESC`
    )
    .all(req.user.college_id);
  res.json({ announcements });
});

app.post('/api/announcements', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const title = (req.body?.title || '').trim();
  const message = (req.body?.message || '').trim();
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required' });
  }

  const result = db
    .prepare('INSERT INTO academic_announcements (admin_id, college_id, title, message) VALUES (?, ?, ?, ?)')
    .run(req.user.id, req.user.college_id, title, message);

  const announcement = db
    .prepare(
      `SELECT a.*, u.name AS admin_name
       FROM academic_announcements a
       JOIN users u ON u.id = a.admin_id
       WHERE a.id = ?`
    )
    .get(result.lastInsertRowid);
  res.status(201).json({ announcement });
});

app.delete('/api/announcements/:id', authenticate, requireCollege, requireRole('admin'), (req, res) => {
  const info = db
    .prepare('DELETE FROM academic_announcements WHERE id = ? AND college_id = ?')
    .run(req.params.id, req.user.college_id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Announcement not found' });
  }
  res.json({ deleted: true });
});

// Free Period Assistant (rule-based gap detection + suggestions)
function toMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

app.get('/api/assistant/free-periods', authenticate, requireCollege, (req, res) => {
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const now = new Date();
  const day = (req.query.day || weekdays[now.getDay()]).trim();
  const date =
    (req.query.date || '').trim() ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const classes = db
    .prepare(
      'SELECT * FROM studysync_timetable WHERE user_id = ? AND day = ? ORDER BY start_time ASC'
    )
    .all(req.user.id, day);

  const gaps = [];
  for (let i = 0; i < classes.length - 1; i++) {
    const endMins = toMinutes(classes[i].end_time);
    const nextStartMins = toMinutes(classes[i + 1].start_time);
    if (nextStartMins - endMins >= 15) {
      gaps.push({
        start_time: classes[i].end_time,
        end_time: classes[i + 1].start_time,
        duration_minutes: nextStartMins - endMins,
        after_subject: classes[i].subject,
        before_subject: classes[i + 1].subject,
      });
    }
  }

  const availableRooms = db
    .prepare("SELECT * FROM rooms WHERE availability = 'Available' AND college_id = ? ORDER BY name ASC")
    .all(req.user.college_id)
    .map(parseRoom);

  const pendingAssignments = db
    .prepare(
      "SELECT * FROM studysync_items WHERE user_id = ? AND item_type = 'assignment' AND completed = 0 ORDER BY due_date ASC"
    )
    .all(req.user.id);

  const dayEvents = db
    .prepare('SELECT * FROM events WHERE event_date = ? AND college_id = ? ORDER BY start_time ASC')
    .all(date, req.user.college_id);

  const suggestions = gaps.map((gap) => {
    const gapStart = toMinutes(gap.start_time);
    const gapEnd = toMinutes(gap.end_time);
    const matchingEvents = dayEvents.filter((ev) => {
      const evStart = toMinutes(ev.start_time || '00:00');
      const evEnd = toMinutes(ev.end_time || '23:59');
      return evStart < gapEnd && evEnd > gapStart;
    });
    return {
      ...gap,
      available_rooms: availableRooms,
      pending_assignments: pendingAssignments,
      events: matchingEvents,
    };
  });

  res.json({ day, date, classes_count: classes.length, gaps: suggestions });
});

app.listen(PORT, () => {
  console.log(`CampusConnect server running on http://localhost:${PORT}`);
});
