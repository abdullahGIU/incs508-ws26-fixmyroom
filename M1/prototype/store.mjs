import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const buildings = ['Linden House', 'Birch House', 'Maple House'];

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
    CREATE TABLE IF NOT EXISTS report_receipts (
      reporter TEXT NOT NULL REFERENCES users(id), submission TEXT NOT NULL,
      ticket INTEGER NOT NULL REFERENCES tickets(id), PRIMARY KEY(reporter, submission)
    );
    CREATE TABLE IF NOT EXISTS workers (
      id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL CHECK(kind IN ('Caretaker','Contractor')), trade TEXT NOT NULL
    );
  `);
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) seed(db);
  if (!db.prepare('SELECT 1 FROM workers LIMIT 1').get()) seedWorkers(db);
  addProgressColumns(db);
  addClosureSupport(db);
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
    [106, 'Water leaking under sink', 'Water is pooling under the bathroom sink and spreading across the floor.', 'Maple House', 'Shared bathroom · Floor 2', 1, 'leon', 10, 'Received', 'Standard'],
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

// F2 — people the head caretaker can schedule. Contractors are external firms.
function seedWorkers(db) {
  const add = db.prepare('INSERT INTO workers (id,name,kind,trade) VALUES (?,?,?,?)');
  for (const row of [
    ['ines', 'Ines Roth', 'Caretaker', 'Head caretaker'],
    ['jonas', 'Jonas Becker', 'Caretaker', 'General repairs'],
    ['spree', 'Spree Plumbing GmbH', 'Contractor', 'Plumbing'],
    ['volt', 'Volt Elektro Berlin', 'Contractor', 'Electrical']
  ]) add.run(...row);
}

export const priorities = ['Urgent', 'Standard'];
// Statuses the head caretaker may still prioritize or (re)schedule.
const schedulable = ['Received', 'Scheduled'];

export function workspace(db, user) {
  if (user.role === 'Management') {
    const counts = db.prepare('SELECT status, COUNT(*) AS total FROM tickets GROUP BY status').all();
    return { user, counts };
  }
  const tickets = db.prepare(`SELECT t.*, u.name AS reporter_name,
    EXISTS(SELECT 1 FROM followers f WHERE f.ticket=t.id AND f.user=?) AS following
    FROM tickets t JOIN users u ON u.id=t.reporter
    ORDER BY t.submitted_at DESC`).all(user.id).filter(t => canView(user, t));
  if (user.role !== 'Head caretaker') return { user, tickets, buildings };
  const queue = db.prepare(`SELECT id FROM tickets WHERE assignee IS NULL AND status <> 'Closed'
    ORDER BY CASE priority WHEN 'Urgent' THEN 0 ELSE 1 END, submitted_at ASC, id ASC`).all().map(row => row.id);
  const workers = db.prepare('SELECT id,name,kind,trade FROM workers ORDER BY kind, name').all();
  return { user, tickets, buildings, queue, workers };
}

export function submitReport(db, user, input) {
  if (user.role !== 'Resident') return { status: 403, error: 'Only residents can report a fault.' };
  const { building, shared, submission } = input ?? {};
  const location = typeof input?.location === 'string' ? input.location.trim() : '';
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  if (!buildings.includes(building) || typeof shared !== 'boolean' ||
      !location || location.length > 100 || !description || description.length > 1500 ||
      typeof submission !== 'string' || !/^[0-9a-f-]{36}$/i.test(submission)) {
    return { status: 400, error: 'Choose a building and location type, then enter a location and fault description.' };
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const receipt = db.prepare(`SELECT t.* FROM report_receipts r JOIN tickets t ON r.ticket=t.id
      WHERE r.reporter=? AND r.submission=?`).get(user.id, submission);
    if (receipt) {
      db.exec('COMMIT');
      if (receipt.building !== building || receipt.location !== location ||
          receipt.shared !== Number(shared) || receipt.description !== description) {
        return { status: 409, error: 'This submission was already used for a different report.' };
      }
      return { status: 200, id: receipt.id, ticketStatus: receipt.status };
    }
    const firstLine = description.split(/\r?\n/, 1)[0];
    const title = firstLine.length > 72 ? firstLine.slice(0, 69) + '…' : firstLine;
    const inserted = db.prepare(`INSERT INTO tickets
      (title, description, building, location, shared, reporter, submitted_at)
      VALUES (?,?,?,?,?,?,?)`).run(title, description, building, location, Number(shared), user.id, new Date().toISOString());
    const id = Number(inserted.lastInsertRowid);
    db.prepare('INSERT INTO report_receipts (reporter, submission, ticket) VALUES (?,?,?)').run(user.id, submission, id);
    db.exec('COMMIT');
    return { status: 201, id, ticketStatus: 'Received' };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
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

export function setPriority(db, user, id, input) {
  if (user.role !== 'Head caretaker') return { status: 403, error: 'Only the head caretaker can set priority.' };
  const priority = input?.priority;
  if (!priorities.includes(priority)) return { status: 400, error: 'Choose Urgent or Standard.' };
  const ticket = db.prepare('SELECT status FROM tickets WHERE id=?').get(id);
  if (!ticket) return { status: 404, error: 'Request not found.' };
  if (!schedulable.includes(ticket.status)) {
    return { status: 409, error: 'Priority can only change before work has started.' };
  }
  db.prepare('UPDATE tickets SET priority=? WHERE id=?').run(priority, id);
  return { status: 200, priority };
}

export function scheduleRepair(db, user, id, input) {
  if (user.role !== 'Head caretaker') return { status: 403, error: 'Only the head caretaker can schedule repairs.' };
  const worker = db.prepare('SELECT * FROM workers WHERE id=?').get(typeof input?.worker === 'string' ? input.worker : '');
  if (!worker) return { status: 400, error: 'Choose a caretaker or contractor.' };
  const start = new Date(input?.visitStart), end = new Date(input?.visitEnd);
  if (typeof input?.visitStart !== 'string' || typeof input?.visitEnd !== 'string' ||
      isNaN(start) || isNaN(end)) return { status: 400, error: 'Choose a visit date, start time and end time.' };
  if (end <= start) return { status: 400, error: 'The visit window must end after it starts.' };
  if (end - start > 8 * 3600000) return { status: 400, error: 'A visit window can be at most 8 hours.' };
  if (start < Date.now() - 5 * 60000) return { status: 400, error: 'The visit window cannot start in the past.' };
  db.exec('BEGIN IMMEDIATE');
  try {
    const ticket = db.prepare('SELECT status FROM tickets WHERE id=?').get(id);
    if (!ticket) { db.exec('ROLLBACK'); return { status: 404, error: 'Request not found.' }; }
    if (!schedulable.includes(ticket.status)) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'Only received or scheduled requests can be scheduled.' };
    }
    const clash = db.prepare(`SELECT id FROM tickets WHERE id<>? AND assignee=? AND status='Scheduled'
      AND visit_start < ? AND visit_end > ?`).get(id, worker.name, end.toISOString(), start.toISOString());
    if (clash) {
      db.exec('ROLLBACK');
      return { status: 409, error: worker.name + ' already has a visit in that window (FMR-' + String(clash.id).padStart(4, '0') + ').' };
    }
    db.prepare(`UPDATE tickets SET assignee=?, visit_start=?, visit_end=?, status='Scheduled' WHERE id=?`)
      .run(worker.name, start.toISOString(), end.toISOString(), id);
    db.exec('COMMIT');
    return { status: 200, ticketStatus: 'Scheduled', assignee: worker.name };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// F3 — repair progress tracking (R07–R09).
// Adds the start-of-work fields to databases created by earlier branches.
function addProgressColumns(db) {
  const columns = db.prepare('PRAGMA table_info(tickets)').all().map(c => c.name);
  if (!columns.includes('started_at')) db.exec('ALTER TABLE tickets ADD COLUMN started_at TEXT');
  if (!columns.includes('started_by')) db.exec('ALTER TABLE tickets ADD COLUMN started_by TEXT');
  // Seeded tickets that were already in progress get a start time so residents see one.
  db.prepare(`UPDATE tickets SET started_at = submitted_at, started_by = COALESCE(assignee, 'Ines Roth')
    WHERE status = 'In progress' AND started_at IS NULL`).run();
}

// BR-F3-2: a private-room ticket is visible only to its reporter and to staff.
// Every resident may see shared-area tickets; a caretaker sees only their own assignments.
export function canView(user, ticket) {
  if (user.role === 'Head caretaker') return true;
  if (user.role === 'Caretaker') {
    const workerName = user.worker_name || user.name;
    return Boolean(workerName && ticket.assignee === workerName);
  }
  return ticket.shared === 1 || ticket.reporter === user.id;
}

export function getUser(db, id) {
  return db.prepare(`SELECT u.*, w.name AS worker_name, w.kind AS worker_kind
    FROM users u LEFT JOIN workers w ON w.id = u.worker_id
    WHERE u.id = ?`).get(id || '');
}

function fetchTicket(db, userId, id) {
  return db.prepare(`SELECT t.*, u.name AS reporter_name,
    EXISTS(SELECT 1 FROM followers f WHERE f.ticket=t.id AND f.user=?) AS following
    FROM tickets t JOIN users u ON u.id=t.reporter WHERE t.id=?`).get(userId, id);
}

// R09: opening a ticket by reference. A ticket the user may not see gets the same
// answer as a reference that does not exist, so its existence is not revealed.
export function openTicket(db, user, id) {
  if (user.role === 'Management') return { status: 403, error: 'Management sees aggregate counts only.' };
  const ticket = fetchTicket(db, user.id, id);
  if (!ticket || !canView(user, ticket)) return { status: 404, error: 'Ticket not found.' };
  return { status: 200, ticket };
}

// R07 / BR-F3-1: only a Scheduled ticket can be started, and the start time and
// the staff member who recorded it are saved with the ticket.
export function startWork(db, user, id) {
  if (user.role !== 'Head caretaker') return { status: 403, error: 'Only the head caretaker can record that work has started.' };
  const startedAt = new Date().toISOString();
  const result = db.prepare(`UPDATE tickets SET status='In progress', started_at=?, started_by=?
    WHERE id=? AND status='Scheduled'`).run(startedAt, user.name, id);
  if (result.changes === 1) return { status: 200, ticketStatus: 'In progress', startedAt, startedBy: user.name };
  const ticket = db.prepare('SELECT status FROM tickets WHERE id=?').get(id);
  if (!ticket) return { status: 404, error: 'Request not found.' };
  return { status: 409, error: 'Only a scheduled repair can be started. This request is ' + ticket.status + '.' };
}

// F4 — repair confirmation and closure (R10–R12).
// Links caretaker demo logins to workers on both fresh and previously created databases.
function addClosureSupport(db) {
  const ticketColumns = db.prepare('PRAGMA table_info(tickets)').all();
  if (!ticketColumns.some(column => column.name === 'confirmation_round')) {
    db.exec('ALTER TABLE tickets ADD COLUMN confirmation_round INTEGER NOT NULL DEFAULT 0');
  }
  const columns = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  if (!columns.includes('worker_id')) {
    db.exec('ALTER TABLE users ADD COLUMN worker_id TEXT REFERENCES workers(id)');
  }
  db.prepare(`INSERT OR IGNORE INTO workers (id, name, kind, trade)
    VALUES ('jonas', 'Jonas Becker', 'Caretaker', 'General repairs')`).run();
  db.prepare(`UPDATE users SET worker_id = 'ines'
    WHERE id = 'ines' AND worker_id IS NULL
      AND EXISTS (SELECT 1 FROM workers WHERE id = 'ines')`).run();
  db.prepare(`INSERT OR IGNORE INTO users (id, name, role, worker_id)
    VALUES ('jonas', 'Jonas Becker', 'Caretaker', 'jonas')`).run();
  db.prepare(`UPDATE users SET worker_id = 'jonas'
    WHERE id = 'jonas' AND worker_id IS NULL
      AND EXISTS (SELECT 1 FROM workers WHERE id = 'jonas')`).run();
}

// R10: the assigned caretaker, or the head caretaker for an assigned contractor,
// moves an In progress repair to Awaiting confirmation while preserving F3 fields.
export function finishWork(db, user, id) {
  if (user.role !== 'Caretaker' && user.role !== 'Head caretaker') {
    return { status: 403, error: 'Only the assigned caretaker, or the head caretaker for a contractor, can mark a repair finished.' };
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const ticket = db.prepare('SELECT id, status, assignee, shared, reporter FROM tickets WHERE id = ?').get(id);
    if (!ticket || (user.role === 'Caretaker' && ticket.shared === 0 && !canView(user, ticket))) {
      db.exec('ROLLBACK');
      return { status: 404, error: 'Ticket not found.' };
    }
    const assignedWorker = ticket.assignee
      ? db.prepare('SELECT id, name, kind FROM workers WHERE name = ?').get(ticket.assignee)
      : null;
    const actorWorkerId = user.worker_id || user.id;
    const actorName = user.worker_name || user.name;
    const isAssignedCaretaker = assignedWorker?.kind === 'Caretaker' &&
      (actorWorkerId === assignedWorker.id || actorName === assignedWorker.name);
    const isHeadForContractor = user.role === 'Head caretaker' && assignedWorker?.kind === 'Contractor';
    if (!isAssignedCaretaker && !isHeadForContractor) {
      db.exec('ROLLBACK');
      return { status: 403, error: 'Only the assigned caretaker, or the head caretaker for a contractor, can mark this repair finished.' };
    }
    const result = db.prepare(`UPDATE tickets SET status = 'Awaiting confirmation', confirmation_round = confirmation_round + 1
      WHERE id = ? AND status = 'In progress'`).run(id);
    if (result.changes !== 1) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'Only an in-progress repair can be marked finished. This request is ' + ticket.status + '.' };
    }
    const saved = fetchTicket(db, user.id, id);
    db.exec('COMMIT');
    return { status: 200, ticketStatus: saved.status, ticket: saved };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// R11 / R12: only the original reporter may confirm Fixed (sets Closed and UTC closed_at)
// or Still broken (returns the same ticket to In progress with closed_at cleared).
export function confirmRepair(db, user, id, input) {
  if (user.role !== 'Resident') {
    return { status: 403, error: 'Only the original reporting resident can confirm whether the repair is fixed.' };
  }
  const outcome = input?.outcome;
  if (outcome !== 'Fixed' && outcome !== 'Still broken') {
    return { status: 400, error: 'Choose Fixed or Still broken.' };
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const ticket = db.prepare('SELECT status, shared, reporter, confirmation_round FROM tickets WHERE id = ?').get(id);
    if (!ticket || !canView(user, ticket)) {
      db.exec('ROLLBACK');
      return { status: 404, error: 'Ticket not found.' };
    }
    if (ticket.reporter !== user.id) {
      db.exec('ROLLBACK');
      return { status: 403, error: 'Only the original reporting resident can confirm whether the repair is fixed.' };
    }
    if (ticket.status !== 'Awaiting confirmation') {
      db.exec('ROLLBACK');
      return {
        status: 409,
        error: 'Only a request awaiting confirmation can be confirmed. This request is ' + ticket.status + '.'
      };
    }
    if (input.confirmationRound !== ticket.confirmation_round) {
      db.exec('ROLLBACK');
      return { status: 409, error: 'Refresh the page and review the current repair attempt before answering.' };
    }
    const fixed = outcome === 'Fixed';
    db.prepare('UPDATE tickets SET status = ?, closed_at = ? WHERE id = ?')
      .run(fixed ? 'Closed' : 'In progress', fixed ? new Date().toISOString() : null, id);
    const saved = fetchTicket(db, user.id, id);
    db.exec('COMMIT');
    return { status: 200, ticketStatus: saved.status, closedAt: saved.closed_at, ticket: saved };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// F5 — R13–R15: aggregate report, with UTC calendar-date boundaries.
export function maintenanceReport(db, user, from, to) {
  if (user.role !== 'Management') return { status: 403, error: 'Only management can view maintenance reports.' };

  const dateParts = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { year, month, day };
  };
  const startParts = dateParts(from);
  const endParts = dateParts(to);
  if (!startParts || !endParts) return { status: 400, error: 'Enter valid start and end dates.' };

  const start = new Date(Date.UTC(startParts.year, startParts.month - 1, startParts.day));
  const end = new Date(Date.UTC(endParts.year, endParts.month - 1, endParts.day));
  if (end < start) return { status: 400, error: 'The end date cannot be earlier than the start date.' };

  end.setUTCDate(end.getUTCDate() + 1);
  const row = db.prepare(`
    SELECT COUNT(DISTINCT id) AS count,
      AVG((unixepoch(closed_at, 'subsec') - unixepoch(submitted_at, 'subsec')) / 3600.0) AS averageHours
    FROM tickets
    WHERE status = 'Closed'
      AND closed_at >= ?
      AND closed_at < ?
  `).get(start.toISOString(), end.toISOString());

  return {
    status: 200,
    from,
    to,
    count: Number(row.count),
    averageHours: row.count === 0 ? null : Number(row.averageHours)
  };
}
