import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFixMyRoomServer } from '../server.mjs';

const present = 'Only when I am present';
const away = 'Staff may enter if I am out';

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'fixmyroom-access-'));
  const database = join(dir, 'tickets.sqlite');
  let server, db, base;
  async function start() {
    ({ server, db } = createFixMyRoomServer(database));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = 'http://127.0.0.1:' + server.address().port;
  }
  const stop = () => new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  await start();
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  async function api(user, path, body) {
    const response = await fetch(base + '/api/' + path, {
      method: body === undefined ? 'GET' : 'PUT',
      headers: { 'X-Demo-User': user, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
  }
  return { api, get db() { return db; }, restart: async () => { await stop(); await start(); } };
}

test('R16 saves a visit-specific preference across restart, validates notes and protects private tickets', async t => {
  const { api, restart } = await fixture(t);
  const path = 'tickets/110';
  const read = async () => (await api('mira', path)).data.ticket;
  const ticket = await read();
  assert.equal(ticket.access_choice, present);
  const input = { choice: away, note: 'a'.repeat(200), visitRevision: ticket.visit_revision };
  assert.equal((await api('mira', path + '/access', input)).status, 200);
  await restart();
  assert.equal((await read()).access_choice, away);
  assert.equal((await read()).access_note, input.note);
  assert.equal((await api('mira', path + '/access', { ...input, note: 'a'.repeat(201) })).status, 400);
  assert.equal((await api('ines', path + '/access', input)).status, 403);
  assert.equal((await api('jonas', path + '/access', input)).status, 403);
  const hidden = await api('leon', path + '/access', input);
  assert.equal(hidden.status, 404);
  assert.deepEqual(hidden, await api('leon', 'tickets/9999/access', input));
  assert.equal((await api('leon', 'tickets/101/access', input)).status, 409);
  assert.equal((await api('mira', 'tickets/102/access', input)).status, 409);
  assert.equal((await api('mira', 'tickets/102/access', { ...input, choice: present })).status, 200);
  assert.equal((await read()).access_note, input.note);
});

test('R16 invalidates consent for a changed worker or visit and rejects stale tabs even if the same booking returns', async t => {
  const app = await fixture(t);
  const { api } = app;
  const read = async () => (await api('mira', 'tickets/102')).data.ticket;
  const start = Date.now() + 86400000;
  const booking = { worker: 'jonas', visitStart: new Date(start).toISOString(),
    visitEnd: new Date(start + 3600000).toISOString() };
  const schedule = async fields => assert.equal((await api('ines', 'tickets/102/schedule', fields)).status, 200);
  const save = revision => api('mira', 'tickets/102/access', { choice: away, note: 'Cat inside', visitRevision: revision });
  await schedule(booking);
  const first = (await read()).visit_revision;
  assert.equal((await save(first)).status, 200);
  await schedule(booking);
  assert.equal((await read()).access_choice, away);
  for (const change of [{ ...booking, worker: 'spree' }, booking,
    { ...booking, visitEnd: new Date(start + 7200000).toISOString() }]) {
    await schedule(change);
    const ticket = await read();
    assert.equal(ticket.access_choice, present);
    assert.equal((await save(first)).status, 409);
    assert.equal((await save(ticket.visit_revision)).status, 200);
  }
  // The future R18 handler clears these three booking fields on a missed visit.
  app.db.prepare("UPDATE tickets SET assignee=NULL, visit_start=NULL, visit_end=NULL, status='Received' WHERE id=102").run();
  assert.equal((await read()).access_choice, present);
  assert.equal((await read()).access_note, 'Cat inside');
});

test('F5 retirement removes the report endpoint and disables legacy management identities', async t => {
  const app = await fixture(t);
  app.db.prepare("INSERT INTO users (id,name,role) VALUES ('kai','Kai Adler','Management')").run();
  await app.restart();
  assert.equal((await app.api('ines', 'reports/maintenance?from=2026-11-01&to=2026-11-30')).status, 404);
  assert.equal((await app.api('kai', 'workspace')).status, 403);
  assert.ok(!(await app.api('mira', 'users')).data.some(u => u.role === 'Management'));
});
