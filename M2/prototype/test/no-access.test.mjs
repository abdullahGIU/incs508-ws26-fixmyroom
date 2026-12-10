import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, getUser, openTicket, workspace, recordNoAccess } from '../store.mjs';

test('R18: record once, reset booking and preference, and preserve queue identity and age', t => {
  const db = openStore(':memory:');
  t.after(() => db.close());
  const who = id => getUser(db, id);
  const ticket = openTicket(db, who('jonas'), 110).ticket;
  const save = (id, rev) => recordNoAccess(db, who(id), 110, { visitRevision: rev }).status;
  assert.equal(save('mira', 0), 403);
  assert.equal(save('ines', 0), 403);
  assert.equal(save('jonas', 5), 409);
  assert.equal(save('jonas', ticket.visit_revision), 200);
  assert.equal(save('jonas', ticket.visit_revision), 404);
  const now = openTicket(db, who('ines'), 110).ticket;
  assert.deepEqual([now.status, now.assignee, now.visit_start, now.visit_end],
    ['Received', null, null, null]);
  assert.equal(now.submitted_at, ticket.submitted_at);
  assert.equal(now.priority, ticket.priority);
  assert.ok(workspace(db, who('ines')).queue.includes(110));
  const rows = db.prepare('SELECT * FROM visit_attempts WHERE ticket=110').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].recorded_by, 'jonas');
  assert.equal(rows[0].visit_start, ticket.visit_start);
  db.prepare("UPDATE tickets SET status='Scheduled', assignee='Spree Plumbing GmbH', visit_start=?, visit_end=? WHERE id=110")
    .run(new Date(Date.now()+3600000).toISOString(), new Date(Date.now()+7200000).toISOString());
  let rev = openTicket(db, who('ines'), 110).ticket.visit_revision;
  assert.equal(save('ines', rev), 409);
  db.prepare('UPDATE tickets SET visit_start=? WHERE id=110').run(ticket.visit_start);
  rev = openTicket(db, who('ines'), 110).ticket.visit_revision;
  assert.equal(save('ines', rev), 200);
});
