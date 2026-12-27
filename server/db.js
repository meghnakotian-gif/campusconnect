import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'campusconnect.db');

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'admin')) DEFAULT 'student',
    student_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    building TEXT NOT NULL,
    type TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    facilities TEXT NOT NULL,
    availability TEXT NOT NULL CHECK (availability IN ('Available', 'Occupied', 'Maintenance')) DEFAULT 'Available'
  );

  CREATE TABLE IF NOT EXISTS campusfix_issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    category TEXT NOT NULL,
    room_id INTEGER REFERENCES rooms(id),
    location TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Pending', 'In Progress', 'Resolved')) DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS room_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL REFERENCES rooms(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    purpose TEXT NOT NULL,
    requested_date TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Rejected')) DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

function seedDemoUsers() {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, student_id)
    VALUES (@name, @email, @password_hash, @role, @student_id)
  `);

  const demoUsers = [
    {
      name: 'Aarav Sharma',
      email: 'student@campus.edu',
      password_hash: bcrypt.hashSync('Student@123', 10),
      role: 'student',
      student_id: 'STU2026001',
    },
    {
      name: 'Dr. Meera Nair',
      email: 'admin@campus.edu',
      password_hash: bcrypt.hashSync('Admin@123', 10),
      role: 'admin',
      student_id: 'ADM001',
    },
  ];

  for (const user of demoUsers) {
    insert.run(user);
  }
}

function seedSampleData() {
  const roomCount = db.prepare('SELECT COUNT(*) AS count FROM rooms').get().count;
  if (roomCount === 0) {
    const insertRoom = db.prepare(`
      INSERT INTO rooms (name, building, type, capacity, facilities, availability)
      VALUES (@name, @building, @type, @capacity, @facilities, @availability)
    `);
    const sampleRooms = [
      {
        name: 'Room 101 - Lecture Hall',
        building: 'Academic Block A',
        type: 'Classroom',
        capacity: 80,
        facilities: JSON.stringify(['Projector', 'AC', 'Whiteboard', 'Audio System']),
        availability: 'Available',
      },
      {
        name: 'CS Lab 204',
        building: 'Tech Wing',
        type: 'Lab',
        capacity: 40,
        facilities: JSON.stringify(['Computers', 'Projector', 'AC', 'Whiteboard']),
        availability: 'Available',
      },
      {
        name: 'Physics Lab 108',
        building: 'Science Block',
        type: 'Lab',
        capacity: 30,
        facilities: JSON.stringify(['Lab Benches', 'Whiteboard']),
        availability: 'Occupied',
      },
      {
        name: 'Seminar Hall A',
        building: 'Academic Block A',
        type: 'Seminar Hall',
        capacity: 120,
        facilities: JSON.stringify(['Projector', 'AC', 'Audio System']),
        availability: 'Available',
      },
      {
        name: 'Electronics Lab 302',
        building: 'Tech Wing',
        type: 'Lab',
        capacity: 32,
        facilities: JSON.stringify(['Lab Benches', 'Computers', 'AC']),
        availability: 'Maintenance',
      },
      {
        name: 'Room 205 - Tutorial',
        building: 'Academic Block B',
        type: 'Classroom',
        capacity: 25,
        facilities: JSON.stringify(['Whiteboard', 'Projector']),
        availability: 'Available',
      },
    ];
    for (const room of sampleRooms) {
      insertRoom.run(room);
    }
  }

  const student = db.prepare('SELECT id FROM users WHERE email = ?').get('student@campus.edu');
  if (!student) return;

  const issueCount = db.prepare('SELECT COUNT(*) AS count FROM campusfix_issues').get().count;
  if (issueCount === 0) {
    const csLab = db.prepare('SELECT id, name FROM rooms WHERE name = ?').get('CS Lab 204');
    const elecLab = db.prepare('SELECT id, name FROM rooms WHERE name = ?').get('Electronics Lab 302');
    const room101 = db.prepare('SELECT id, name FROM rooms WHERE name = ?').get('Room 101 - Lecture Hall');

    const insertIssue = db.prepare(`
      INSERT INTO campusfix_issues (user_id, category, room_id, location, description, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertIssue.run(
      student.id,
      'Wi-Fi / IT',
      csLab?.id ?? null,
      csLab?.name ?? 'CS Lab 204',
      'Projector HDMI cable is loose and flickers during presentations.',
      'Pending'
    );
    insertIssue.run(
      student.id,
      'Electrical',
      elecLab?.id ?? null,
      elecLab?.name ?? 'Electronics Lab 302',
      'Two power sockets on bench row 3 are not supplying power.',
      'In Progress'
    );
    insertIssue.run(
      student.id,
      'Furniture',
      room101?.id ?? null,
      room101?.name ?? 'Room 101 - Lecture Hall',
      'Broken chair armrest in the back row near the window.',
      'Resolved'
    );
  }

  const reqCount = db.prepare('SELECT COUNT(*) AS count FROM room_requests').get().count;
  if (reqCount === 0) {
    const seminar = db.prepare('SELECT id FROM rooms WHERE name = ?').get('Seminar Hall A');
    const csLab = db.prepare('SELECT id FROM rooms WHERE name = ?').get('CS Lab 204');
    const insertReq = db.prepare(`
      INSERT INTO room_requests (room_id, user_id, purpose, requested_date, time_slot, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    if (seminar) {
      insertReq.run(
        seminar.id,
        student.id,
        'Coding Club Hackathon Orientation',
        '2026-12-29',
        '14:00 - 16:00',
        'Pending'
      );
    }
    if (csLab) {
      insertReq.run(
        csLab.id,
        student.id,
        'AI Study Group Practice Session',
        '2026-12-30',
        '10:00 - 12:00',
        'Approved'
      );
    }
  }
}

seedDemoUsers();
seedSampleData();

export default db;
