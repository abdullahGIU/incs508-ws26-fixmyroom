import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, getUser, setAccess, openTicket, workspace } from '../store.mjs';

test('R17: authorized staff read the saved choice; edits and unassigned private lookups are denied', t => {
  const db = openStore(':memory:');
  t.after(() => db.close());
  const who = id => getUser(db, id);
  const input = { choice: 'Staff may enter if I am out', note: 'Cat inside', visitRevision: 0 };
  assert.equal(setAccess(db, who('mira'), 110, input).status, 200);
  for (const id of ['jonas', 'ines']) {
    const actor = who(id);
    assert.equal(openTicket(db, actor, 110).ticket.access_note, 'Cat inside');
    assert.equal(workspace(db, actor).tickets.find(row => row.id === 110).access_choice, input.choice);
    assert.equal(setAccess(db, actor, 110, input).status, 403);
  }
  db.prepare("UPDATE tickets SET assignee='Spree Plumbing GmbH' WHERE id=110").run();
  assert.equal(openTicket(db, who('jonas'), 110).status, 404);
  assert.ok(!workspace(db, who('jonas')).tickets.some(row => row.id === 110));
});
