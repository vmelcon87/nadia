// NadIA home server: serves the app and keeps the shared data.
// No dependencies. Data lives in DATA_DIR: nadia.json (events) and photos/ (JPEG files).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const DB_FILE = path.join(DATA_DIR, 'nadia.json');
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
const MAX_JSON = 20 * 1024 * 1024;
const MAX_PHOTO = 10 * 1024 * 1024;

fs.mkdirSync(PHOTO_DIR, { recursive: true });

// Shape: { name, nameU, events: [{ id, u, x?, ...event fields }] }
// u = last change time (ms), x = 1 marks a deleted event so the deletion reaches every phone.
let db = { name: '', nameU: 0, events: [] };
try {
  const o = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (o && Array.isArray(o.events)) db = { name: o.name || '', nameU: o.nameU || 0, events: o.events };
} catch (e) {
  if (e.code !== 'ENOENT') { console.error('Cannot read ' + DB_FILE + ':', e.message); process.exit(1); }
}

function save() {
  // Write to a temp file, keep the previous version as .bak, then swap: a crash never leaves a half-written file.
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, DB_FILE + '.bak');
  fs.renameSync(tmp, DB_FILE);
}

const validId = s => typeof s === 'string' && /^[a-z0-9]{1,40}$/i.test(s);

// Merge changes from a phone: for each event, the most recent change wins.
function merge(body) {
  let changed = false;
  const byId = new Map(db.events.map((e, i) => [e.id, i]));
  for (const e of Array.isArray(body.events) ? body.events : []) {
    if (!e || !validId(e.id) || typeof e.u !== 'number') continue;
    const i = byId.get(e.id);
    if (i === undefined) { byId.set(e.id, db.events.length); db.events.push(e); changed = true; }
    else if (e.u > db.events[i].u) { db.events[i] = e; changed = true; }
  }
  if (typeof body.name === 'string' && typeof body.nameU === 'number' && body.nameU > db.nameU) {
    db.name = body.name.slice(0, 40); db.nameU = body.nameU; changed = true;
  }
  if (changed) save();
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
};
const STATIC = new Set(['/index.html', '/sw.js', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png',
  '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png']);

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8' }, extra || {}));
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    let p = url.pathname;

    if (p === '/api/sync' && req.method === 'POST') {
      merge(JSON.parse((await readBody(req, MAX_JSON)).toString('utf8') || '{}'));
      return send(res, 200, JSON.stringify(db), 'application/json', { 'Cache-Control': 'no-store' });
    }

    let m = p.match(/^\/api\/photo\/([a-z0-9]{1,40})$/i);
    if (m && req.method === 'PUT') {
      const buf = await readBody(req, MAX_PHOTO);
      if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8) return send(res, 400, 'JPEG expected');
      fs.writeFileSync(path.join(PHOTO_DIR, m[1] + '.jpg'), buf);
      return send(res, 204, '');
    }

    m = p.match(/^\/photos\/([a-z0-9]{1,40})\.jpg$/i);
    if (m && req.method === 'GET') {
      const f = path.join(PHOTO_DIR, m[1] + '.jpg');
      if (!fs.existsSync(f)) return send(res, 404, 'Not found');
      return send(res, 200, fs.readFileSync(f), 'image/jpeg', { 'Cache-Control': 'max-age=31536000, immutable' });
    }

    if (req.method === 'GET') {
      if (p === '/') p = '/index.html';
      if (!STATIC.has(p)) return send(res, 404, 'Not found');
      return send(res, 200, fs.readFileSync(path.join(ROOT, p)), TYPES[path.extname(p)], { 'Cache-Control': 'no-cache' });
    }
    send(res, 405, 'Method not allowed');
  } catch (e) {
    send(res, e.message === 'too large' ? 413 : 400, 'Bad request');
  }
});

server.listen(PORT, () => console.log('NadIA listening on port ' + PORT + ', data in ' + DATA_DIR));
