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

  CREATE TABLE IF NOT EXISTS findit_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    photo_url TEXT,
    status TEXT NOT NULL CHECK (status IN ('Open', 'Claimed', 'Closed')) DEFAULT 'Open',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    event_date TEXT NOT NULL,
    start_time TEXT DEFAULT '10:00',
    end_time TEXT DEFAULT '12:00',
    venue TEXT NOT NULL,
    category TEXT NOT NULL,
    update_note TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(event_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS studysync_timetable (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    day TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    subject TEXT NOT NULL,
    room TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS studysync_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    item_type TEXT NOT NULL CHECK (item_type IN ('assignment', 'exam', 'task')),
    title TEXT NOT NULL,
    subject TEXT DEFAULT '',
    due_date TEXT DEFAULT '',
    completed INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS academic_announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS campusfix_supporters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    issue_id INTEGER NOT NULL REFERENCES campusfix_issues(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(issue_id, user_id)
  );
`);

// Safe migration for existing events table without start_time/end_time
const eventCols = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
if (!eventCols.includes('start_time')) {
  db.exec("ALTER TABLE events ADD COLUMN start_time TEXT DEFAULT '10:00'");
}
if (!eventCols.includes('end_time')) {
  db.exec("ALTER TABLE events ADD COLUMN end_time TEXT DEFAULT '12:00'");
}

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

  const admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@campus.edu');

  const findItCount = db.prepare('SELECT COUNT(*) AS count FROM findit_items').get().count;
  if (findItCount === 0) {
    const insertFindIt = db.prepare(`
      INSERT INTO findit_items (user_id, type, category, title, description, location, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertFindIt.run(
      student.id,
      'lost',
      'Electronics',
      'Silver Wireless Earbuds Case',
      'Lost a silver earbuds charging case with a small blue sticker.',
      'CS Lab 204',
      'Open'
    );
    insertFindIt.run(
      admin ? admin.id : student.id,
      'found',
      'Electronics',
      'Earbuds Charging Case',
      'Found near the front desk projector table after afternoon lab.',
      'CS Lab 204',
      'Open'
    );
    insertFindIt.run(
      student.id,
      'lost',
      'ID / Cards',
      'Student ID Card - Aarav',
      'Campus smart ID card in a black lanyard.',
      'Academic Block A Corridor',
      'Open'
    );
    insertFindIt.run(
      admin ? admin.id : student.id,
      'found',
      'ID / Cards',
      'College ID with Black Lanyard',
      'Turned in at the Block A security desk.',
      'Academic Block A',
      'Open'
    );
  }

  const eventCount = db.prepare('SELECT COUNT(*) AS count FROM events').get().count;
  if (eventCount === 0) {
    const insertEvent = db.prepare(`
      INSERT INTO events (title, description, event_date, start_time, end_time, venue, category, update_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const ev1 = insertEvent.run(
      'Winter Hackathon 2027',
      '24-hour campus coding sprint building smart campus tools.',
      '2027-01-15',
      '09:00',
      '17:00',
      'Seminar Hall A',
      'Tech',
      'Team size limit is 4 members. Bring your student ID.'
    );
    insertEvent.run(
      'AI & Cloud Workshop',
      'Hands-on session on deploying full-stack apps and ML APIs.',
      '2027-01-20',
      '11:00',
      '13:00',
      'CS Lab 204',
      'Workshop',
      ''
    );
    insertEvent.run(
      'Annual Cultural Night',
      'Music, dance, and drama performances by student clubs.',
      '2027-02-02',
      '17:00',
      '20:00',
      'Main Auditorium',
      'Cultural',
      ''
    );

    db.prepare('INSERT OR IGNORE INTO event_registrations (event_id, user_id) VALUES (?, ?)').run(
      ev1.lastInsertRowid,
      student.id
    );
  }

  // Ensure every existing CampusFix issue has its original reporter in campusfix_supporters
  db.exec(`
    INSERT OR IGNORE INTO campusfix_supporters (issue_id, user_id)
    SELECT id, user_id FROM campusfix_issues
  `);

  const dailySchedule = [
    { day: 'Sunday', s1: ['09:00', '10:30', 'Weekend Study Lab', 'CS Lab 204'], s2: ['12:00', '13:30', 'Project Prep', 'Room 205 - Tutorial'] },
    { day: 'Monday', s1: ['09:00', '10:30', 'Data Structures', 'Room 101 - Lecture Hall'], s2: ['12:00', '13:30', 'Database Systems', 'CS Lab 204'] },
    { day: 'Tuesday', s1: ['09:00', '10:30', 'Computer Networks', 'Room 101 - Lecture Hall'], s2: ['12:00', '13:30', 'Software Engineering', 'Room 205 - Tutorial'] },
    { day: 'Wednesday', s1: ['09:00', '10:30', 'Operating Systems Lab', 'CS Lab 204'], s2: ['12:00', '13:30', 'Discrete Mathematics', 'Room 101 - Lecture Hall'] },
    { day: 'Thursday', s1: ['09:00', '10:30', 'Web Technologies', 'CS Lab 204'], s2: ['12:00', '13:30', 'Probability & Stats', 'Room 205 - Tutorial'] },
    { day: 'Friday', s1: ['09:00', '10:30', 'Linear Algebra', 'Room 205 - Tutorial'], s2: ['12:00', '13:30', 'Compiler Design', 'Room 101 - Lecture Hall'] },
    { day: 'Saturday', s1: ['09:00', '10:30', 'Coding Practice', 'CS Lab 204'], s2: ['12:00', '13:30', 'Seminar Review', 'Seminar Hall A'] },
  ];

  const getDaySlots = db.prepare(
    'SELECT start_time, end_time FROM studysync_timetable WHERE user_id = ? AND day = ?'
  );
  const insertSlot = db.prepare(`
    INSERT INTO studysync_timetable (user_id, day, start_time, end_time, subject, room)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const item of dailySchedule) {
    const existingSlots = getDaySlots.all(student.id, item.day);
    if (existingSlots.length === 0) {
      insertSlot.run(student.id, item.day, item.s1[0], item.s1[1], item.s1[2], item.s1[3]);
      insertSlot.run(student.id, item.day, item.s2[0], item.s2[1], item.s2[2], item.s2[3]);
    } else if (existingSlots.length === 1) {
      const only = existingSlots[0];
      if (only.start_time >= '11:00') {
        insertSlot.run(student.id, item.day, '09:00', '10:30', item.s1[2], item.s1[3]);
      } else {
        insertSlot.run(student.id, item.day, '14:00', '15:30', item.s2[2], item.s2[3]);
      }
    }
  }

  const studyItemsCount = db.prepare('SELECT COUNT(*) AS count FROM studysync_items').get().count;
  if (studyItemsCount === 0) {
    const insertItem = db.prepare(`
      INSERT INTO studysync_items (user_id, item_type, title, subject, due_date, completed)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertItem.run(student.id, 'assignment', 'Graph Traversal Lab Report', 'Data Structures', '2027-01-05', 0);
    insertItem.run(student.id, 'exam', 'Mid-Semester Exam', 'Operating Systems', '2027-01-18', 0);
    insertItem.run(student.id, 'task', 'Revise Eigenvalues Chapter 4', 'Linear Algebra', '2026-12-30', 1);
  }

  const annCount = db.prepare('SELECT COUNT(*) AS count FROM academic_announcements').get().count;
  if (annCount === 0 && admin) {
    const insertAnn = db.prepare(`
      INSERT INTO academic_announcements (admin_id, title, message)
      VALUES (?, ?, ?)
    `);
    insertAnn.run(
      admin.id,
      'Spring Semester Registration Opens',
      'Course enrollment for Spring 2027 opens on January 4th via the academic office.'
    );
    insertAnn.run(
      admin.id,
      'Mid-Sem Exam Schedule Published',
      'Check your department notice board for room seating arrangements.'
    );
  }
}

seedDemoUsers();
seedSampleData();

export default db;
