import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, getUser, setAccess, startWork, finishWork, confirmRepair, openTicket, workspace } from '../store.mjs';

test('R20: retain on rework, erase on closure and serve no note across restart', t => {
  const dir = mkdtempSync(join(tmpdir(), 'fmr-erasure-'));
  const file = join(dir, 'tickets.sqlite');
  let db = openStore(file);
  t.after(() => { db.close(); rmSync(dir, {recursive:true, force:true}); });
  const who = id => getUser(db,id);
  const note = 'Cat inside';
  assert.equal(setAccess(db,who('mira'),110,{choice:'Only when I am present',note,visitRevision:0}).status,200);
  assert.equal(startWork(db,who('ines'),110).status,200);
  for (const outcome of ['Still broken','Fixed']) {
    const finished = finishWork(db,who('jonas'),110);
    assert.equal(finished.status,200);
    const result = confirmRepair(db,who('mira'),110,{outcome,confirmationRound:finished.ticket.confirmation_round});
    assert.equal(result.status,200);
    assert.equal(result.ticket.access_note,outcome === 'Fixed' ? null : note);
  }
  assert.equal(db.prepare('SELECT access_note FROM tickets WHERE id=110').get().access_note,null);
  // Simulate a private ticket closed before the retention rule was introduced.
  db.prepare("UPDATE tickets SET access_note='Legacy note' WHERE id=110").run();
  db.close();
  db = openStore(file);
  for (const id of ['mira','ines','jonas']) {
    assert.equal(openTicket(db,who(id),110).ticket.access_note,null);
    assert.equal(workspace(db,who(id)).tickets.find(t => t.id === 110).access_note,null);
  }
  assert.equal(setAccess(db,who('mira'),110,{choice:'Only when I am present',note,visitRevision:0}).status,409);
});
