import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openStore, workspace, followTicket } from './store.mjs';

const port = Number(process.env.PORT || 4173);
const database = process.env.FIXMYROOM_DB || fileURLToPath(new URL('./data/fixmyroom.sqlite', import.meta.url));
const db = openStore(database);
const assets = new Map([
  ['/', ['index.html', 'text/html']], ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']]
].map(([path, [file, type]]) => [path, { type, body: readFileSync(new URL('./web/' + file, import.meta.url)) }]));

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

const server = createServer((req, res) => {
  try {
    const path = (req.url || '').split('?')[0];
    const asset = assets.get(path);
    if (asset && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(asset.body);
    }
    if (path === '/api/users' && req.method === 'GET') {
      return json(res, 200, db.prepare('SELECT id,name,role FROM users ORDER BY rowid').all());
    }
    const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.headers['x-demo-user'] || '');
    if (!user) return json(res, 403, { error: 'Choose a demo user.' });
    if (path === '/api/workspace' && req.method === 'GET') return json(res, 200, workspace(db, user));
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
server.on('error', error => { console.error(error.message); process.exitCode = 1; db.close(); });
server.listen(port, '127.0.0.1', () => console.log('FixMyRoom: http://127.0.0.1:' + server.address().port));
