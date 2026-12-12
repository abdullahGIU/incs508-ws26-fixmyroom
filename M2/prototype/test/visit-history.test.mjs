import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { getUser, openStore, openTicket, workspace } from '../store.mjs';

test('R19: only reporter and head see persisted attempts, newest first in both views', t => {
  const dir = mkdtempSync(join(tmpdir(), 'fmr-history-'));
  const file = join(dir, 'tickets.sqlite');
  let db = openStore(file);
  t.after(() => { db.close(); rmSync(dir, {recursive:true, force:true}); });
  const row = day => ({ visit_start: day + 'T09:00:00.000Z', visit_end: day + 'T10:00:00.000Z',
    recorded_at: day + 'T09:30:00.000Z' });
  const older = row('2026-11-23'), newer = row('2026-11-25');
  // Reverse insertion order so the test catches sorting by row ID instead of recorded time.
  for (const a of [newer, older]) {
    db.prepare(`INSERT INTO visit_attempts(ticket,assignee,visit_start,visit_end,outcome,recorded_at,recorded_by)
      VALUES(110,'Jonas Becker',?,?,'No access',?,'jonas')`).run(a.visit_start,a.visit_end,a.recorded_at);
  }
  db.close();
  db = openStore(file);
  for (const id of ['mira','ines']) {
    const user = getUser(db,id);
    for (const ticket of [openTicket(db,user,110).ticket, workspace(db,user).tickets.find(t => t.id === 110)]) {
      assert.deepEqual(ticket.visit_attempts.map(a => ({...a})), [newer, older]);
    }
  }
  assert.equal(openTicket(db,getUser(db,'jonas'),110).ticket.visit_attempts,undefined);
  assert.equal(openTicket(db,getUser(db,'leon'),110).status,404);
});
