import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createFixMyRoomServer } from '../server.mjs';

function tempDbPath(name) {
  const dir = mkdtempSync(join(tmpdir(), 'fixmyroom-f4-'));
  return { dir, dbPath: join(dir, name) };
}

async function startTestServer(dbPath) {
  const { server } = createFixMyRoomServer(dbPath);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  async function api(path, { method = 'GET', user, body } = {}) {
    const headers = {};
    if (user) headers['X-Demo-User'] = user;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(baseUrl + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    return { status: res.status, data };
  }
  return {
    api,
    close: () => new Promise((resolve, reject) => server.close(err => (err ? reject(err) : resolve())))
  };
}

function futureWindow(offsetDays = 1, startHour = 9, durationHours = 2) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + offsetDays);
  start.setUTCHours(startHour, 0, 0, 0);
  const end = new Date(start.getTime() + durationHours * 3600000);
  return { visitStart: start.toISOString(), visitEnd: end.toISOString() };
}

function totalCount(counts) {
  return counts.reduce((sum, row) => sum + row.total, 0);
}

test('F4 caretaker flow, rework loop, persistence across restart, and follower restriction', async () => {
  const { dir, dbPath } = tempDbPath('caretaker.sqlite');
  let app = await startTestServer(dbPath);
  try {
    // Demo users include Jonas Becker as Caretaker.
    const usersRes = await app.api('/api/users');
    assert.equal(usersRes.status, 200);
    const jonas = usersRes.data.find(u => u.id === 'jonas');
    assert.deepEqual(jonas, { id: 'jonas', name: 'Jonas Becker', role: 'Caretaker' });

    // Leon reports a shared fault; Mira follows it.
    const created = await app.api('/api/tickets', {
      method: 'POST',
      user: 'leon',
      body: {
        building: 'Linden House',
        shared: true,
        location: 'Shared kitchen · Floor 2',
        description: 'Oven light does not turn on',
        submission: '11111111-1111-4111-8111-111111111111'
      }
    });
    assert.equal(created.status, 201);
    const ticketId = created.data.id;

    const follow = await app.api(`/api/tickets/${ticketId}/follow`, { method: 'PUT', user: 'mira' });
    assert.equal(follow.status, 200);

    const beforeCounts = await app.api('/api/workspace', { user: 'kai' });
    assert.equal(beforeCounts.status, 200);
    assert.equal(beforeCounts.data.tickets, undefined);
    const initialTotal = totalCount(beforeCounts.data.counts);

    // Ines schedules with Jonas and starts work (F3).
    const sched = await app.api(`/api/tickets/${ticketId}/schedule`, {
      method: 'PUT',
      user: 'ines',
      body: { worker: 'jonas', ...futureWindow(1, 10, 2) }
    });
    assert.equal(sched.status, 200);

    // Jonas cannot schedule, prioritize, or start work (F2/F3 stay with Head caretaker).
    const jonasStart = await app.api(`/api/tickets/${ticketId}/start`, { method: 'PUT', user: 'jonas' });
    assert.equal(jonasStart.status, 403);
    const jonasPrio = await app.api(`/api/tickets/${ticketId}/priority`, {
      method: 'PUT',
      user: 'jonas',
      body: { priority: 'Urgent' }
    });
    assert.equal(jonasPrio.status, 403);

    const started = await app.api(`/api/tickets/${ticketId}/start`, { method: 'PUT', user: 'ines' });
    assert.equal(started.status, 200);
    const startedAt = started.data.startedAt;

    // Jonas's workspace is limited to his own assignment.
    const jonasWs = await app.api('/api/workspace', { user: 'jonas' });
    assert.equal(jonasWs.status, 200);
    assert.deepEqual(jonasWs.data.tickets.map(t => t.id), [ticketId]);
    assert.equal(jonasWs.data.queue, undefined);

    // Head caretaker cannot finish Jonas's caretaker-assigned ticket.
    const inesFinish = await app.api(`/api/tickets/${ticketId}/finish`, { method: 'PUT', user: 'ines' });
    assert.equal(inesFinish.status, 403);

    // Jonas marks repair finished -> Awaiting confirmation, F3 start fields preserved.
    const finished1 = await app.api(`/api/tickets/${ticketId}/finish`, { method: 'PUT', user: 'jonas' });
    assert.equal(finished1.status, 200);
    assert.equal(finished1.data.ticketStatus, 'Awaiting confirmation');
    assert.equal(finished1.data.ticket.started_at, startedAt);
    assert.equal(finished1.data.ticket.started_by, 'Ines Roth');
    assert.equal(finished1.data.ticket.closed_at, null);

    // Reporter and follower both see Awaiting confirmation; only reporter can decide.
    const leonView = await app.api(`/api/tickets/${ticketId}`, { user: 'leon' });
    const miraView = await app.api(`/api/tickets/${ticketId}`, { user: 'mira' });
    assert.equal(leonView.data.ticket.status, 'Awaiting confirmation');
    assert.equal(miraView.data.ticket.status, 'Awaiting confirmation');
    assert.equal(miraView.data.ticket.following, 1);

    const miraConfirm = await app.api(`/api/tickets/${ticketId}/confirm`, {
      method: 'PUT',
      user: 'mira',
      body: { outcome: 'Fixed' }
    });
    assert.equal(miraConfirm.status, 403);
    const jonasConfirm = await app.api(`/api/tickets/${ticketId}/confirm`, {
      method: 'PUT',
      user: 'jonas',
      body: { outcome: 'Fixed' }
    });
    assert.equal(jonasConfirm.status, 403);

    // Rework (R12): reporter chooses Still broken.
    const rework = await app.api(`/api/tickets/${ticketId}/confirm`, {
      method: 'PUT',
      user: 'leon',
      body: { outcome: 'Still broken', confirmationRound: leonView.data.ticket.confirmation_round }
    });
    assert.equal(rework.status, 200);
    assert.equal(rework.data.ticketStatus, 'In progress');
    assert.equal(rework.data.closedAt, null);
    assert.equal(rework.data.ticket.id, ticketId);
    assert.equal(rework.data.ticket.assignee, 'Jonas Becker');
    assert.equal(rework.data.ticket.reporter, 'leon');
    assert.equal(rework.data.ticket.started_at, startedAt);
    assert.equal(rework.data.ticket.started_by, 'Ines Roth');
    assert.equal(rework.data.ticket.submitted_at, leonView.data.ticket.submitted_at);

    // Same total ticket count and follower relationship preserved.
    const afterReworkCounts = await app.api('/api/workspace', { user: 'kai' });
    assert.equal(totalCount(afterReworkCounts.data.counts), initialTotal);
    const miraAfterRework = await app.api(`/api/tickets/${ticketId}`, { user: 'mira' });
    assert.equal(miraAfterRework.data.ticket.status, 'In progress');
    assert.equal(miraAfterRework.data.ticket.following, 1);

    // Second finish and reporter Fixed (R11).
    const finished2 = await app.api(`/api/tickets/${ticketId}/finish`, { method: 'PUT', user: 'jonas' });
    assert.equal(finished2.status, 200);
    assert.equal(finished2.data.ticketStatus, 'Awaiting confirmation');

    // A tab opened before rework must not answer for the new repair attempt.
    for (const body of [
      { outcome: 'Fixed', confirmationRound: leonView.data.ticket.confirmation_round },
      { outcome: 'Still broken', confirmationRound: leonView.data.ticket.confirmation_round },
      { outcome: 'Fixed' }
    ]) {
      const stale = await app.api(`/api/tickets/${ticketId}/confirm`, { method: 'PUT', user: 'leon', body });
      assert.equal(stale.status, 409);
    }
    await app.close();
    app = await startTestServer(dbPath);
    const latest = (await app.api(`/api/tickets/${ticketId}`, { user: 'leon' })).data.ticket;
    assert.equal(latest.status, 'Awaiting confirmation');
    assert.equal(latest.closed_at, null);
    assert.notEqual(latest.confirmation_round, leonView.data.ticket.confirmation_round);
    assert.equal(latest.confirmation_round, finished2.data.ticket.confirmation_round);
    const closed = await app.api(`/api/tickets/${ticketId}/confirm`, {
      method: 'PUT',
      user: 'leon',
      body: { outcome: 'Fixed', confirmationRound: latest.confirmation_round }
    });
    assert.equal(closed.status, 200);
    assert.equal(closed.data.ticketStatus, 'Closed');
    const savedClosedAt = closed.data.closedAt;
    assert.match(savedClosedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

    // Restart server using the same temporary database and verify exact closure time persists.
    await app.close();
    app = await startTestServer(dbPath);

    const afterRestart = await app.api(`/api/tickets/${ticketId}`, { user: 'leon' });
    assert.equal(afterRestart.status, 200);
    assert.equal(afterRestart.data.ticket.status, 'Closed');
    assert.equal(afterRestart.data.ticket.closed_at, savedClosedAt);
    assert.equal(afterRestart.data.ticket.started_at, startedAt);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('F4 contractor flow, premature/repeated/concurrent actions, privacy, and legacy DB migration', async () => {
  const { dir, dbPath } = tempDbPath('contractor.sqlite');
  let app = await startTestServer(dbPath);
  try {
    // Schedule FMR-0101 (reported by Leon) with external contractor Spree Plumbing GmbH.
    const sched = await app.api('/api/tickets/101/schedule', {
      method: 'PUT',
      user: 'ines',
      body: { worker: 'spree', ...futureWindow(2, 11, 2) }
    });
    assert.equal(sched.status, 200);

    // Scheduled ticket cannot jump straight to Awaiting confirmation or be confirmed.
    const prematureFinish = await app.api('/api/tickets/101/finish', { method: 'PUT', user: 'ines' });
    assert.equal(prematureFinish.status, 409);
    const prematureConfirm = await app.api('/api/tickets/101/confirm', {
      method: 'PUT',
      user: 'leon',
      body: { outcome: 'Fixed' }
    });
    assert.equal(prematureConfirm.status, 409);

    // Start work as head caretaker.
    const start = await app.api('/api/tickets/101/start', { method: 'PUT', user: 'ines' });
    assert.equal(start.status, 200);

    // Unrelated caretaker (Jonas) cannot see or finish the contractor ticket.
    const jonasOpen101 = await app.api('/api/tickets/101', { user: 'jonas' });
    assert.equal(jonasOpen101.status, 404);
    const jonasFinish101 = await app.api('/api/tickets/101/finish', { method: 'PUT', user: 'jonas' });
    assert.equal(jonasFinish101.status, 403);

    // Head caretaker records contractor repair finished; double finish is rejected (409).
    const [f1, f2] = await Promise.all([
      app.api('/api/tickets/101/finish', { method: 'PUT', user: 'ines' }),
      app.api('/api/tickets/101/finish', { method: 'PUT', user: 'ines' })
    ]);
    assert.deepEqual([f1.status, f2.status].sort(), [200, 409]);

    // Concurrent conflicting resident answers: only one succeeds, the other gets 409.
    const confirmationRound = (await app.api('/api/tickets/101', { user: 'leon' })).data.ticket.confirmation_round;
    const [c1, c2] = await Promise.all([
      app.api('/api/tickets/101/confirm', { method: 'PUT', user: 'leon', body: { outcome: 'Fixed', confirmationRound } }),
      app.api('/api/tickets/101/confirm', { method: 'PUT', user: 'leon', body: { outcome: 'Still broken', confirmationRound } })
    ]);
    assert.deepEqual([c1.status, c2.status].sort(), [200, 409]);
    const winner = c1.status === 200 ? c1 : c2;
    if (winner.data.ticketStatus === 'In progress') {
      // Finish again and close it so we can test second response on a Closed ticket.
      const next = await app.api('/api/tickets/101/finish', { method: 'PUT', user: 'ines' });
      const closeRes = await app.api('/api/tickets/101/confirm', {
        method: 'PUT',
        user: 'leon',
        body: { outcome: 'Fixed', confirmationRound: next.data.ticket.confirmation_round }
      });
      assert.equal(closeRes.status, 200);
    }

    const closedTicket = (await app.api('/api/tickets/101', { user: 'leon' })).data.ticket;
    assert.equal(closedTicket.status, 'Closed');
    const originalClosedAt = closedTicket.closed_at;
    assert.ok(originalClosedAt);

    // Second response on a closed ticket preserves original status and timestamp.
    const secondAnswer = await app.api('/api/tickets/101/confirm', {
      method: 'PUT',
      user: 'leon',
      body: { outcome: 'Still broken' }
    });
    assert.equal(secondAnswer.status, 409);
    const afterSecond = (await app.api('/api/tickets/101', { user: 'leon' })).data.ticket;
    assert.equal(afterSecond.status, 'Closed');
    assert.equal(afterSecond.closed_at, originalClosedAt);

    // Unrelated private ticket (FMR-0104, Leon's private room) stays inaccessible to Mira and Jonas.
    assert.equal((await app.api('/api/tickets/104', { user: 'mira' })).status, 404);
    assert.equal((await app.api('/api/tickets/104', { user: 'jonas' })).status, 404);
    assert.equal((await app.api('/api/tickets/104/finish', { method: 'PUT', user: 'jonas' })).status, 404);
    assert.equal((await app.api('/api/tickets/104/confirm', {
      method: 'PUT',
      user: 'mira',
      body: { outcome: 'Fixed' }
    })).status, 404);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('F4 upgrades a previously created F3 database with Jonas demo login', async () => {
  const { dir, dbPath } = tempDbPath('legacy-f3.sqlite');
  const legacy = new DatabaseSync(dbPath);
  legacy.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL);
    CREATE TABLE tickets (
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
      building TEXT NOT NULL, location TEXT NOT NULL, shared INTEGER NOT NULL,
      reporter TEXT NOT NULL, submitted_at TEXT NOT NULL,
      status TEXT NOT NULL, priority TEXT NOT NULL,
      assignee TEXT, visit_start TEXT, visit_end TEXT, closed_at TEXT,
      started_at TEXT, started_by TEXT
    );
    CREATE TABLE followers (ticket INTEGER, user TEXT, PRIMARY KEY(ticket, user));
    CREATE TABLE report_receipts (reporter TEXT, submission TEXT, ticket INTEGER, PRIMARY KEY(reporter, submission));
    CREATE TABLE workers (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, trade TEXT NOT NULL);
  `);
  legacy.prepare('INSERT INTO users VALUES (?, ?, ?)').run('mira', 'Mira Weber', 'Resident');
  legacy.prepare('INSERT INTO users VALUES (?, ?, ?)').run('ines', 'Ines Roth', 'Head caretaker');
  legacy.prepare('INSERT INTO workers VALUES (?, ?, ?, ?)').run('ines', 'Ines Roth', 'Caretaker', 'Head caretaker');
  legacy.prepare('INSERT INTO workers VALUES (?, ?, ?, ?)').run('jonas', 'Jonas Becker', 'Caretaker', 'General repairs');
  legacy.prepare(`INSERT INTO tickets
    (id,title,description,building,location,shared,reporter,submitted_at,status,priority,assignee,started_at,started_by)
    VALUES (201,'Radiator valve','Valve is stuck','Birch House','Hallway',1,'mira','2026-11-29T10:00:00.000Z','In progress','Standard','Jonas Becker','2026-11-29T11:00:00.000Z','Ines Roth')`).run();
  legacy.close();

  const app = await startTestServer(dbPath);
  try {
    const users = await app.api('/api/users');
    assert.ok(users.data.some(u => u.id === 'jonas' && u.role === 'Caretaker'));

    const jonasWs = await app.api('/api/workspace', { user: 'jonas' });
    assert.deepEqual(jonasWs.data.tickets.map(t => t.id), [201]);

    const finished = await app.api('/api/tickets/201/finish', { method: 'PUT', user: 'jonas' });
    assert.equal(finished.status, 200);
    assert.equal(finished.data.ticketStatus, 'Awaiting confirmation');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
