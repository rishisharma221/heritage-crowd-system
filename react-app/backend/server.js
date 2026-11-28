// Heritage Site Crowd Management System - zero-dependency Node.js server (Node 16+)
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const DB = path.join(__dirname, 'data.json'), PUB = path.join(__dirname, 'public');

const SITES = [
  { id: 'rf', name: 'Red Fort, Delhi', cap: 3000, hours: '9:30 AM – 4:30 PM', built: '1648', ind: 35, frn: 550, accent: '#d6336c', inside: 1840,
    rules: 'No drones or tripods. Closed on Mondays.',
    desc: 'The Mughal capital’s palace-fort, built by Shah Jahan in red sandstone. Walk through Lahori Gate, Diwan-i-Khas and the museums inside.' },
  { id: 'qm', name: 'Qutub Minar, Delhi', cap: 2000, hours: '7:00 AM – 5:00 PM', built: '1199', ind: 30, frn: 600, accent: '#f08c00', inside: 640,
    rules: 'The tower interior is closed. Keep to marked paths.',
    desc: 'A 73 m victory tower of red sandstone, with the Iron Pillar and the Quwwat-ul-Islam mosque in the same complex.' },
  { id: 'ht', name: 'Humayun’s Tomb, Delhi', cap: 1500, hours: '6:00 AM – 6:00 PM', built: '1570', ind: 35, frn: 550, accent: '#0ca678', inside: 1230,
    rules: 'No food in the garden. Do not climb the platform walls.',
    desc: 'India’s first garden tomb, set in a four-part charbagh and the model for the Taj Mahal that followed.' }
];
const HRS = [9, 10, 11, 12, 13, 14, 15, 16], CURVE = [.45, .7, .92, .85, .6, .5, .62, .35];

let db = { inside: {}, cap: {}, entries: {}, bookings: [], log: [] };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DB)) }; } catch (e) {}
SITES.forEach(s => { db.inside[s.id] ??= s.inside; db.cap[s.id] ??= s.cap; db.entries[s.id] ??= s.inside + 420; });
const save = () => fs.writeFile(DB, JSON.stringify(db), () => {});
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function slots(id, date) {
  const max = Math.round(db.cap[id] / 6);
  return HRS.map((h, j) => {
    const base = Math.round(max * Math.min(.97, CURVE[j] * (.7 + (hash(id + date + h) % 40) / 100)));
    const extra = db.bookings.filter(b => b.site === id && b.date === date && b.h === h).reduce((a, b) => a + b.n, 0);
    return { h, max, booked: Math.min(max, base + extra) };
  });
}
function state(id, date) {
  const bk = db.bookings.filter(b => b.site === id);
  return { inside: db.inside[id], cap: db.cap[id], entries: db.entries[id], slots: slots(id, date),
    bookings: bk.length, revenue: bk.reduce((a, b) => a + b.amount, 0),
    pending: bk.filter(b => b.status === 'booked').length, log: db.log.filter(l => l.site === id).slice(0, 30) };
}
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

function route(u, m, j, res) {
  const p = u.pathname, site = j.site || u.searchParams.get('site'), S = SITES.find(s => s.id === site);
  if (p === '/api/sites' && m === 'GET') return send(res, 200, SITES.map(({ inside, ...s }) => s));
  if (!S) return send(res, 400, { error: 'Unknown site' });
  const date = j.date || u.searchParams.get('date') || new Date().toISOString().slice(0, 10);

  if (p === '/api/state' && m === 'GET') return send(res, 200, state(S.id, date));

  if (p === '/api/book' && m === 'POST') {
    const ind = Math.max(0, +j.ind || 0), frn = Math.max(0, +j.frn || 0), n = ind + frn;
    const sl = slots(S.id, date).find(s => s.h === +j.h);
    if (!sl || n < 1 || n > 20) return send(res, 400, { error: 'Choose a slot and 1–20 tickets.' });
    if (sl.max - sl.booked < n) return send(res, 409, { error: `Only ${sl.max - sl.booked} seats are left in this slot.` });
    const b = { id: 'HCM' + (100000 + Math.floor(Math.random() * 899999)), site: S.id, date, h: sl.h, ind, frn, n,
      amount: ind * S.ind + frn * S.frn, status: 'booked', at: Date.now() };
    db.bookings.push(b); save();
    return send(res, 200, { booking: b, state: state(S.id, date) });
  }

  if (p === '/api/scan' && m === 'POST') {
    let n, label;
    if (j.id) {
      const b = db.bookings.find(x => x.id === String(j.id).trim().toUpperCase() && x.site === S.id);
      if (!b) return send(res, 404, { error: 'No booking with this ID at this site.' });
      if (b.status !== 'booked') return send(res, 409, { error: 'This ticket was already used.' });
      if (db.inside[S.id] + b.n > db.cap[S.id]) return send(res, 409, { error: 'Site is at full capacity. Entry paused.' });
      b.status = 'entered'; n = b.n; label = b.id;
    } else {
      n = 1 + Math.floor(Math.random() * 4); label = 'Walk-in';
      if (db.inside[S.id] + n > db.cap[S.id]) return send(res, 409, { error: 'Site is at full capacity. Entry paused.' });
    }
    db.inside[S.id] += n; db.entries[S.id] += n;
    db.log.unshift({ site: S.id, id: label, n, t: Date.now() }); db.log.length = Math.min(db.log.length, 200);
    save(); return send(res, 200, { state: state(S.id, date) });
  }

  if (p === '/api/capacity' && m === 'POST') {
    const c = +j.cap;
    if (!(c >= 100 && c <= 100000)) return send(res, 400, { error: 'Enter a capacity between 100 and 100000.' });
    db.cap[S.id] = c; save(); return send(res, 200, { state: state(S.id, date) });
  }
  send(res, 404, { error: 'Not found' });
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname.startsWith('/api/')) {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      let j = {}; try { j = body ? JSON.parse(body) : {}; } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
      try { route(u, req.method, j, res); } catch (e) { send(res, 500, { error: e.message }); }
    });
    return;
  }
  const f = path.join(PUB, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log(`Heritage Crowd System running at http://localhost:${PORT}`));

// Simulates visitors drifting in and out. Replace with real gate sensor data in production.
setInterval(() => {
  SITES.forEach(s => { db.inside[s.id] = Math.max(50, Math.min(db.cap[s.id], db.inside[s.id] + Math.round((Math.random() - .5) * 40))); });
  save();
}, 4000);
