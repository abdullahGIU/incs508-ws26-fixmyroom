import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { openStore, maintenanceReport } from '../store.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const prototype = join(root, 'prototype');

function fixtureDatabase(filename) {
  const db = openStore(filename);
  db.prepare("DELETE FROM tickets WHERE status = 'Closed'").run();
  const insert = db.prepare(`INSERT OR REPLACE INTO tickets
    (id,title,description,building,location,shared,reporter,submitted_at,status,priority,closed_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  insert.run(901, 'Ticket A', 'Resident personal description A', 'Linden House', 'Room 901', 0, 'mira',
    '2026-11-09T22:00:00.000Z', 'Closed', 'Standard', '2026-11-10T00:00:00.000Z');
  insert.run(902, 'Ticket B', 'Resident personal description B', 'Birch House', 'Room 902', 0, 'leon',
    '2026-11-12T19:59:59.000Z', 'Closed', 'Standard', '2026-11-12T23:59:59.000Z');
  insert.run(903, 'Outside ticket', 'Outside description', 'Maple House', 'Room 903', 0, 'mira',
    '2026-11-12T12:00:00.000Z', 'Closed', 'Standard', '2026-11-13T00:00:00.000Z');
  insert.run(904, 'Open ticket', 'Open description', 'Maple House', 'Room 904', 0, 'mira',
    '2026-11-11T12:00:00.000Z', 'Received', 'Standard', null);
  db.close();
}

test('F5 aggregate uses closure-date UTC bounds and ignores reopened tickets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fixmyroom-f5-'));
  const filename = join(dir, 'fixtures.sqlite');
  fixtureDatabase(filename);
  const db = openStore(filename);
  const management = db.prepare('SELECT * FROM users WHERE role=?').get('Management');
  const resident = db.prepare('SELECT * FROM users WHERE role=?').get('Resident');

  assert.deepEqual(
    (({ status, ...body }) => body)(maintenanceReport(db, management, '2026-11-10', '2026-11-12')),
    { from: '2026-11-10', to: '2026-11-12', count: 2, averageHours: 3 }
  );
  assert.deepEqual(
    (({ status, ...body }) => body)(maintenanceReport(db, management, '2026-11-10', '2026-11-10')),
    { from: '2026-11-10', to: '2026-11-10', count: 1, averageHours: 2 }
  );
  assert.deepEqual(
    (({ status, ...body }) => body)(maintenanceReport(db, management, '2026-12-01', '2026-12-02')),
    { from: '2026-12-01', to: '2026-12-02', count: 0, averageHours: null }
  );
  assert.equal(maintenanceReport(db, management, '2026-11-12', '2026-11-10').status, 400);
  assert.equal(maintenanceReport(db, management, '2026-02-30', '2026-03-01').status, 400);
  assert.equal(maintenanceReport(db, resident, '2026-11-10', '2026-11-12').status, 403);

  db.prepare("UPDATE tickets SET status='Received', closed_at=NULL WHERE id=901").run();
  assert.equal(maintenanceReport(db, management, '2026-11-10', '2026-11-12').count, 1);
  db.close();
  rmSync(dir, { recursive: true });
});

test('F5 HTTP response and UI are summary-only and enforce roles and dates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fixmyroom-f5-http-'));
  const filename = join(dir, 'fixtures.sqlite');
  fixtureDatabase(filename);
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: prototype,
    env: { ...process.env, FIXMYROOM_DB: filename, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    const port = await new Promise((resolve, reject) => {
      let output = '';
      server.stdout.on('data', chunk => {
        output += chunk;
        const match = output.match(/127\.0\.0\.1:(\d+)/);
        if (match) resolve(Number(match[1]));
      });
      server.once('error', reject);
      server.once('exit', code => reject(new Error('Server exited with code ' + code)));
    });
    const base = 'http://127.0.0.1:' + port;
    const report = await fetch(base + '/api/reports/maintenance?from=2026-11-10&to=2026-11-12', {
      headers: { 'X-Demo-User': 'kai' }
    });
    assert.equal(report.status, 200);
    const body = await report.json();
    assert.deepEqual(body, { from: '2026-11-10', to: '2026-11-12', count: 2, averageHours: 3 });
    assert.deepEqual(Object.keys(body).sort(), ['averageHours', 'count', 'from', 'to']);

    for (const [query, status] of [
      ['from=2026-11-12&to=2026-11-10', 400],
      ['from=2026-02-30&to=2026-03-01', 400],
      ['from=2026-11-10', 400]
    ]) {
      const response = await fetch(base + '/api/reports/maintenance?' + query, { headers: { 'X-Demo-User': 'kai' } });
      assert.equal(response.status, status);
    }
    for (const user of ['mira', 'ines']) {
      const response = await fetch(base + '/api/reports/maintenance?from=2026-11-10&to=2026-11-12', {
        headers: { 'X-Demo-User': user }
      });
      assert.equal(response.status, 403);
    }

    const html = readFileSync(join(prototype, 'web', 'index.html'), 'utf8');
    const app = readFileSync(join(prototype, 'web', 'app.js'), 'utf8');
    assert.match(html, /id="report-from"/);
    assert.match(html, /id="report-to"/);
    assert.match(html, /Generate report/);
    assert.match(app, /No closed requests/);
  } finally {
    server.kill('SIGTERM');
    await new Promise(resolve => server.once('exit', resolve));
    rmSync(dir, { recursive: true });
  }
});
