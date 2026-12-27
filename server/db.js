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
  )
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

seedDemoUsers();

export default db;
