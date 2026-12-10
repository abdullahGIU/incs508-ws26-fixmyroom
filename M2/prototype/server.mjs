import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  openStore, getUser, workspace, followTicket, submitReport,
  setPriority, scheduleRepair, startWork, openTicket, finishWork, confirmRepair, setAccess, recordNoAccess
} from './store.mjs';

const defaultDatabase = process.env.FIXMYROOM_DB || fileURLToPath(new URL('./data/fixmyroom.sqlite', import.meta.url));
const assets = new Map([
  ['/', ['index.html', 'text/html']], ['/app.js', ['app.js', 'text/javascript']],
  ['access.js', 'access.js'], ['report.js', 'report.js'], ['schedule.js', 'schedule.js'],
  ['progress.js', 'progress.js'], ['closure.js', 'closure.js'],
  ['/style.css', ['style.css', 'text/css']]
].map(entry => {
  const [path, file, type] = Array.isArray(entry[1])
    ? [entry[0], entry[1][0], entry[1][1]]
    : ['/' + entry[0], entry[1], 'text/javascript'];
  return [path, { type, body: readFileSync(new URL('./web/' + file, import.meta.url)) }];
}));

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

// Reads a small JSON body; returns undefined after sending an error response.
async function readJson(req, res) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    json(res, 415, { error: 'Send the data as JSON.' });
    return;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) { json(res, 413, { error: 'Request is too large.' }); return; }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}; }
  catch { json(res, 400, { error: 'Invalid request data.' }); }
}

export function createFixMyRoomServer(database = defaultDatabase) {
  const db = openStore(database);

  async function receiveReport(req, res, user) {
    if (user.role !== 'Resident') return json(res, 403, { error: 'Only residents can report a fault.' });
    const fields = await readJson(req, res);
    if (fields === undefined) return;
    const { status, ...result } = submitReport(db, user, fields);
    return json(res, status, result);
  }

  async function staffAction(req, res, user, action, id) {
    if (user.role !== 'Head caretaker') return json(res, 403, { error: 'Only the head caretaker can do this.' });
    const fields = await readJson(req, res);
    if (fields === undefined) return;
    const { status, ...result } = action(db, user, id, fields);
    return json(res, status, result);
  }

  const server = createServer(async (req, res) => {
    try {
      const path = (req.url || '').split('?')[0];
      const asset = assets.get(path);
      if (asset && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(asset.body);
      }
      if (path === '/api/users' && req.method === 'GET') {
        return json(res, 200, db.prepare("SELECT id,name,role FROM users WHERE role IN ('Resident','Head caretaker','Caretaker') ORDER BY rowid").all());
      }
      const user = getUser(db, req.headers['x-demo-user']);
      if (!user) return json(res, 403, { error: 'Choose a demo user.' });
      if (path === '/api/workspace' && req.method === 'GET') return json(res, 200, workspace(db, user));
      const missed = path.match(/^\/api\/tickets\/(\d+)\/no-access$/);
      if (missed && req.method === 'PUT') {
        const input = await readJson(req, res);
        if (input === undefined) return;
        const { status, ...result } = recordNoAccess(db, user, Number(missed[1]), input);
        return json(res, status, result);
      }
      const access = path.match(/^\/api\/tickets\/(\d+)\/access$/);
      if (access && req.method === 'PUT') {
        const input = await readJson(req, res);
        if (input === undefined) return;
        const { status, ...result } = setAccess(db, user, Number(access[1]), input);
        return json(res, status, result);
      }
      if (path === '/api/tickets' && req.method === 'POST') return await receiveReport(req, res, user);
      // F3 — R09: open one ticket by reference, with the visibility check on the server.
      const one = path.match(/^\/api\/tickets\/(\d+)$/);
      if (one && req.method === 'GET') {
        const { status, ...result } = openTicket(db, user, Number(one[1]));
        return json(res, status, result);
      }
      // F3 — R07: record that work on a scheduled repair has started.
      const start = path.match(/^\/api\/tickets\/(\d+)\/start$/);
      if (start && req.method === 'PUT') {
        if (user.role !== 'Head caretaker') return json(res, 403, { error: 'Only the head caretaker can record that work has started.' });
        const { status, ...result } = startWork(db, user, Number(start[1]));
        return json(res, status, result);
      }
      // F4 — R10: assigned caretaker or head caretaker (for contractor) marks repair finished.
      const finish = path.match(/^\/api\/tickets\/(\d+)\/finish$/);
      if (finish && req.method === 'PUT') {
        const { status, ...result } = finishWork(db, user, Number(finish[1]));
        return json(res, status, result);
      }
      // F4 — R11 / R12: original reporting resident confirms Fixed or Still broken.
      const confirm = path.match(/^\/api\/tickets\/(\d+)\/confirm$/);
      if (confirm && req.method === 'PUT') {
        const fields = await readJson(req, res);
        if (fields === undefined) return;
        const { status, ...result } = confirmRepair(db, user, Number(confirm[1]), fields);
        return json(res, status, result);
      }
      const staff = path.match(/^\/api\/tickets\/(\d+)\/(priority|schedule)$/);
      if (staff && req.method === 'PUT') {
        return await staffAction(req, res, user, staff[2] === 'priority' ? setPriority : scheduleRepair, Number(staff[1]));
      }
      const match = path.match(/^\/api\/tickets\/(\d+)\/follow$/);
      if (match && ['PUT','DELETE'].includes(req.method)) {
        const status = followTicket(db,user,Number(match[1]),req.method === 'PUT');
        return json(res,status,status === 200 ? { ok: true } : { error: 'This ticket cannot be followed with this account.' });
      }
      json(res, 404, { error: 'Page or action not found.' });
    } catch (error) {
      console.error(error);
      json(res, 500, { error: 'Could not complete this action. Please try again.' });
    }
  });
  server.on('close', () => db.close());
  return { server, db };
}

const isMain = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (isMain) {
  const port = process.env.PORT !== undefined ? Number(process.env.PORT) : 4173;
  const { server, db } = createFixMyRoomServer(defaultDatabase);
  server.on('error', error => { console.error(error.message); process.exitCode = 1; db.close(); });
  server.listen(port, '127.0.0.1', () => console.log('FixMyRoom: http://127.0.0.1:' + server.address().port));
}
