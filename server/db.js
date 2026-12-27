import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'campusconnect.db');

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS colleges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'admin')) DEFAULT 'student',
    student_id TEXT,
    college_id INTEGER REFERENCES colleges(id),
    last_login DATETIME,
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

// Safe migrations for multi-college support on existing databases
function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('users', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('users', 'last_login', 'DATETIME');
ensureColumn('rooms', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('campusfix_issues', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('room_requests', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('findit_items', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('events', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('academic_announcements', 'college_id', 'INTEGER REFERENCES colleges(id)');
ensureColumn('rooms', 'floor', "TEXT DEFAULT 'First Floor'");

function seedCollegesAndUsers() {
  const insertCollege = db.prepare('INSERT OR IGNORE INTO colleges (name, code) VALUES (?, ?)');
  insertCollege.run('Srinivas Institute of Technology', 'srinivas');
  insertCollege.run('Sahyadri College of Engineering and Management', 'sahyadri');
  insertCollege.run('St Joseph Engineering College', 'stjoseph');

  const srinivas = db.prepare("SELECT id FROM colleges WHERE code = 'srinivas'").get();
  const sahyadri = db.prepare("SELECT id FROM colleges WHERE code = 'sahyadri'").get();
  const stjoseph = db.prepare("SELECT id FROM colleges WHERE code = 'stjoseph'").get();

  const insert = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, student_id, college_id)
    VALUES (@name, @email, @password_hash, @role, @student_id, @college_id)
  `);

  const demoUsers = [
    {
      name: 'Aarav Sharma',
      email: 'student@campus.edu',
      password_hash: bcrypt.hashSync('Student@123', 10),
      role: 'student',
      student_id: 'STU2026001',
      college_id: srinivas.id,
    },
    {
      name: 'Dr. Meera Nair',
      email: 'admin@campus.edu',
      password_hash: bcrypt.hashSync('Admin@123', 10),
      role: 'admin',
      student_id: 'ADM001',
      college_id: srinivas.id,
    },
    {
      name: 'Srinivas Admin',
      email: 'admin@srinivas.demo',
      password_hash: bcrypt.hashSync('Admin@123', 10),
      role: 'admin',
      student_id: 'ADM-SIT',
      college_id: srinivas.id,
    },
    {
      name: 'Sahyadri Admin',
      email: 'admin@sahyadri.demo',
      password_hash: bcrypt.hashSync('Admin@123', 10),
      role: 'admin',
      student_id: 'ADM-SCEM',
      college_id: sahyadri.id,
    },
    {
      name: 'St Joseph Admin',
      email: 'admin@stjoseph.demo',
      password_hash: bcrypt.hashSync('Admin@123', 10),
      role: 'admin',
      student_id: 'ADM-SJEC',
      college_id: stjoseph.id,
    },
  ];

  for (const user of demoUsers) {
    insert.run(user);
  }

  // Migrate existing demo accounts and legacy data to Srinivas Institute of Technology
  db.prepare("UPDATE users SET college_id = ? WHERE email IN ('student@campus.edu', 'admin@campus.edu') AND college_id IS NULL").run(
    srinivas.id
  );
  for (const table of ['rooms', 'campusfix_issues', 'room_requests', 'findit_items', 'events', 'academic_announcements']) {
    db.prepare(`UPDATE ${table} SET college_id = ? WHERE college_id IS NULL`).run(srinivas.id);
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

seedCollegesAndUsers();
seedSampleData();

// Ensure any newly seeded sample rows without college_id belong to Srinivas
const srinivasCollege = db.prepare("SELECT id FROM colleges WHERE code = 'srinivas'").get();
if (srinivasCollege) {
  for (const table of ['rooms', 'campusfix_issues', 'room_requests', 'findit_items', 'events', 'academic_announcements']) {
    db.prepare(`UPDATE ${table} SET college_id = ? WHERE college_id IS NULL`).run(srinivasCollege.id);
  }
}

// Seed sample rooms, events, and announcements for Sahyadri & St Joseph
function seedExtraColleges() {
  const colleges = [
    {
      code: 'sahyadri',
      adminEmail: 'admin@sahyadri.demo',
      rooms: [
        { name: 'Sahyadri Seminar Hall 1', building: 'Netravati Block', type: 'Seminar Hall', capacity: 110, facilities: ['Projector', 'AC', 'Audio System'], availability: 'Available' },
        { name: 'Sahyadri AI & ML Lab', building: 'Tech Center', type: 'Lab', capacity: 45, facilities: ['Computers', 'AC', 'Projector'], availability: 'Available' },
        { name: 'Sahyadri Room 301', building: 'Academic Wing', type: 'Classroom', capacity: 60, facilities: ['Whiteboard', 'Projector'], availability: 'Occupied' },
      ],
      events: [
        { title: 'Sahyadri Robotics Expo', description: 'Student robotics showcase and line-follower challenge.', event_date: '2027-01-22', start_time: '10:00', end_time: '13:00', venue: 'Sahyadri Seminar Hall 1', category: 'Tech', update_note: 'Open for all branches.' },
        { title: 'Cloud Architecture Talk', description: 'Industry session on scalable backend systems.', event_date: '2027-01-28', start_time: '14:00', end_time: '16:00', venue: 'Sahyadri AI & ML Lab', category: 'Workshop', update_note: '' },
      ],
      announcements: [
        { title: 'Sahyadri Internal Assessment Dates', message: 'First internal assessment starts January 12th.' },
      ],
    },
    {
      code: 'stjoseph',
      adminEmail: 'admin@stjoseph.demo',
      rooms: [
        { name: 'SJEC Bishop Aloysius Hall', building: 'Main Block', type: 'Seminar Hall', capacity: 140, facilities: ['Projector', 'AC', 'Audio System'], availability: 'Available' },
        { name: 'SJEC Systems Lab 2', building: 'CS Block', type: 'Lab', capacity: 36, facilities: ['Computers', 'AC', 'Whiteboard'], availability: 'Available' },
        { name: 'SJEC Room 104', building: 'Academic Block II', type: 'Classroom', capacity: 55, facilities: ['Projector', 'Whiteboard'], availability: 'Available' },
      ],
      events: [
        { title: 'SJEC CodeSprint 2027', description: 'Inter-department competitive programming contest.', event_date: '2027-01-24', start_time: '09:30', end_time: '12:30', venue: 'SJEC Systems Lab 2', category: 'Tech', update_note: 'Bring college ID.' },
        { title: 'SJEC Cultural Fest Auditions', description: 'Music and theatre club selections.', event_date: '2027-01-30', start_time: '15:00', end_time: '17:30', venue: 'SJEC Bishop Aloysius Hall', category: 'Cultural', update_note: '' },
      ],
      announcements: [
        { title: 'SJEC Library Extended Hours', message: 'Central library will remain open until 8 PM during exam prep.' },
      ],
    },
  ];

  const insertRoom = db.prepare(`
    INSERT OR IGNORE INTO rooms (name, building, type, capacity, facilities, availability, college_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertEvent = db.prepare(`
    INSERT INTO events (title, description, event_date, start_time, end_time, venue, category, update_note, college_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAnn = db.prepare(`
    INSERT INTO academic_announcements (admin_id, title, message, college_id)
    VALUES (?, ?, ?, ?)
  `);

  for (const col of colleges) {
    const college = db.prepare('SELECT id FROM colleges WHERE code = ?').get(col.code);
    const admin = db.prepare('SELECT id FROM users WHERE email = ?').get(col.adminEmail);
    if (!college || !admin) continue;

    const rCount = db.prepare('SELECT COUNT(*) AS count FROM rooms WHERE college_id = ?').get(college.id).count;
    if (rCount === 0) {
      for (const r of col.rooms) {
        insertRoom.run(r.name, r.building, r.type, r.capacity, JSON.stringify(r.facilities), r.availability, college.id);
      }
    }

    const eCount = db.prepare('SELECT COUNT(*) AS count FROM events WHERE college_id = ?').get(college.id).count;
    if (eCount === 0) {
      for (const ev of col.events) {
        insertEvent.run(ev.title, ev.description, ev.event_date, ev.start_time, ev.end_time, ev.venue, ev.category, ev.update_note, college.id);
      }
    }

    const aCount = db.prepare('SELECT COUNT(*) AS count FROM academic_announcements WHERE college_id = ?').get(college.id).count;
    if (aCount === 0) {
      for (const ann of col.announcements) {
        insertAnn.run(admin.id, ann.title, ann.message, college.id);
      }
    }
  }
}

seedExtraColleges();

// Ensure floor values and college-specific room names (SIT-101..303, SCEM-A101..A303, SJEC-B101..B303)
function seedCollegeFloorRooms() {
  // Set suitable floors on existing labs/rooms
  db.exec(`
    UPDATE rooms SET floor = 'First Floor' WHERE (floor IS NULL OR floor = '') AND (name LIKE '%101%' OR name LIKE '%108%' OR name LIKE '%Seminar%' OR name LIKE '%Hall%');
    UPDATE rooms SET floor = 'Second Floor' WHERE (name LIKE '%204%' OR name LIKE '%205%' OR name LIKE '%Lab 2%' OR name LIKE '%AI & ML Lab%');
    UPDATE rooms SET floor = 'Third Floor' WHERE (name LIKE '%301%' OR name LIKE '%302%');
  `);

  const colleges = [
    {
      code: 'srinivas',
      prefix: 'SIT-',
      building: 'Academic Block A',
      legacy: {
        '101': ['Room 101 - Lecture Hall', 'Room 101'],
        '102': ['Room 102'],
        '103': ['Room 103'],
        '201': ['Room 201'],
        '202': ['Room 202'],
        '203': ['Room 203'],
        '301': ['Room 301'],
        '302': ['Room 302'],
        '303': ['Room 303'],
      },
    },
    {
      code: 'sahyadri',
      prefix: 'SCEM-A',
      building: 'Academic Wing',
      legacy: {
        '101': ['Sahyadri Room 101'],
        '102': ['Sahyadri Room 102'],
        '103': ['Sahyadri Room 103'],
        '201': ['Sahyadri Room 201'],
        '202': ['Sahyadri Room 202'],
        '203': ['Sahyadri Room 203'],
        '301': ['Sahyadri Room 301'],
        '302': ['Sahyadri Room 302'],
        '303': ['Sahyadri Room 303'],
      },
    },
    {
      code: 'stjoseph',
      prefix: 'SJEC-B',
      building: 'Academic Block II',
      legacy: {
        '101': ['SJEC Room 101'],
        '102': ['SJEC Room 102'],
        '103': ['SJEC Room 103'],
        '201': ['SJEC Room 201'],
        '202': ['SJEC Room 202'],
        '203': ['SJEC Room 203'],
        '301': ['SJEC Room 301'],
        '302': ['SJEC Room 302'],
        '303': ['SJEC Room 303'],
      },
    },
  ];

  const floors = [
    { floor: 'First Floor', nums: ['101', '102', '103'], facilities: ['Projector', 'Whiteboard'] },
    { floor: 'Second Floor', nums: ['201', '202', '203'], facilities: ['Projector', 'AC', 'Whiteboard'] },
    { floor: 'Third Floor', nums: ['301', '302', '303'], facilities: ['Projector', 'AC', 'Whiteboard'] },
  ];

  const findByName = db.prepare('SELECT id FROM rooms WHERE college_id = ? AND name = ?');
  const renameRoom = db.prepare('UPDATE rooms SET name = ?, floor = ? WHERE id = ?');
  const syncIssueLoc = db.prepare('UPDATE campusfix_issues SET location = ? WHERE room_id = ?');
  const insertRoom = db.prepare(`
    INSERT OR IGNORE INTO rooms (name, building, type, capacity, facilities, availability, college_id, floor)
    VALUES (?, ?, 'Classroom', 60, ?, 'Available', ?, ?)
  `);

  for (const col of colleges) {
    const college = db.prepare('SELECT id FROM colleges WHERE code = ?').get(col.code);
    if (!college) continue;

    for (const fl of floors) {
      for (const num of fl.nums) {
        const targetName = `${col.prefix}${num}`;
        const alreadyTarget = findByName.get(college.id, targetName);
        if (alreadyTarget) continue;

        let renamed = false;
        for (const oldName of col.legacy[num] || []) {
          const oldRow = findByName.get(college.id, oldName);
          if (oldRow) {
            renameRoom.run(targetName, fl.floor, oldRow.id);
            syncIssueLoc.run(targetName, oldRow.id);
            renamed = true;
            break;
          }
        }
        if (!renamed) {
          insertRoom.run(
            targetName,
            col.building,
            JSON.stringify(fl.facilities),
            college.id,
            fl.floor
          );
        }
      }
    }
  }
}

seedCollegeFloorRooms();

export default db;
