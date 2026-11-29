import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openStore(filename) {
  mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
      building TEXT NOT NULL, location TEXT NOT NULL, shared INTEGER NOT NULL CHECK(shared IN (0,1)),
      reporter TEXT NOT NULL REFERENCES users(id), submitted_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Received', priority TEXT NOT NULL DEFAULT 'Standard',
      assignee TEXT, visit_start TEXT, visit_end TEXT, closed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS followers (
      ticket INTEGER REFERENCES tickets(id), user TEXT REFERENCES users(id), PRIMARY KEY(ticket, user)
    );
  `);
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) seed(db);
  return db;
}

function seed(db) {
  const users = [
    ['mira', 'Mira Weber', 'Resident'], ['leon', 'Leon Fischer', 'Resident'],
    ['ines', 'Ines Roth', 'Head caretaker'], ['kai', 'Kai Adler', 'Management']
  ];
  const tickets = [
    [101, 'Dripping kitchen tap', 'The cold tap keeps dripping even when fully closed.', 'Linden House', 'Shared kitchen · Floor 1', 1, 'leon', 4, 'Received', 'Standard'],
    [102, 'Loose wardrobe hinge', 'The upper hinge has come loose on the wardrobe door.', 'Linden House', 'Room 204', 0, 'mira', 22, 'Received', 'Standard'],
    [103, 'Stairwell light is out', 'The light above the second-floor landing is out.', 'Birch House', 'East stairwell', 1, 'mira', 29, 'In progress', 'Urgent'],
    [104, 'Desk drawer sticks', 'The desk drawer catches on the left runner.', 'Birch House', 'Room 108', 0, 'leon', 48, 'Received', 'Standard'],
    [105, 'Washer door latch', 'The door latch was replaced and the resident confirmed the repair.', 'Maple House', 'Laundry room', 1, 'mira', 75, 'Closed', 'Standard']
  ];
  db.exec('BEGIN');
  try {
    const addUser = db.prepare('INSERT INTO users VALUES (?, ?, ?)');
    for (const row of users) addUser.run(...row);
    const addTicket = db.prepare(`INSERT INTO tickets
      (id,title,description,building,location,shared,reporter,submitted_at,status,priority,assignee,closed_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const [id,title,description,building,location,shared,reporter,hours,status,priority] of tickets) {
      const submitted = new Date(Date.now() - hours * 3600000);
      addTicket.run(id,title,description,building,location,shared,reporter,submitted.toISOString(),status,priority,
        status === 'Received' ? null : 'Ines Roth',
        status === 'Closed' ? new Date(submitted.getTime() + 24 * 3600000).toISOString() : null);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function workspace(db, user) {
  if (user.role === 'Management') {
    const counts = db.prepare('SELECT status, COUNT(*) AS total FROM tickets GROUP BY status').all();
    return { user, counts };
  }
  const tickets = db.prepare(`SELECT t.*, u.name AS reporter_name,
    EXISTS(SELECT 1 FROM followers f WHERE f.ticket=t.id AND f.user=?) AS following
    FROM tickets t JOIN users u ON u.id=t.reporter
    WHERE ?='Head caretaker' OR t.shared=1 OR t.reporter=?
    ORDER BY t.submitted_at DESC`).all(user.id,user.role,user.id);
  return { user, tickets };
}

export function followTicket(db, user, id, following) {
  if (user.role !== 'Resident') return 403;
  const ticket = db.prepare('SELECT * FROM tickets WHERE id=? AND shared=1').get(id);
  if (!ticket) return 404;
  if (following && (ticket.status === 'Closed' || ticket.reporter === user.id)) return 409;
  if (following) db.prepare('INSERT OR IGNORE INTO followers(ticket,user) VALUES (?,?)').run(id,user.id);
  else db.prepare('DELETE FROM followers WHERE ticket=? AND user=?').run(id,user.id);
  return 200;
}
