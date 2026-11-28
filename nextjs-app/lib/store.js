// Server-side logic for the Next.js API routes. Data lives in memory and resets when the server restarts.
// To keep data permanently, replace `db` with a real database (MySQL, PostgreSQL, MongoDB).
export const SITES = [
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
const HRS = [9, 10, 11, 12, 13, 14, 15, 16];
const CURVE = [0.45, 0.7, 0.92, 0.85, 0.6, 0.5, 0.62, 0.35];

const g = globalThis;
if (!g.__heritageDb) {
  const db = { inside: {}, cap: {}, entries: {}, bookings: [], log: [] };
  SITES.forEach(s => { db.inside[s.id] = s.inside; db.cap[s.id] = s.cap; db.entries[s.id] = s.inside + 420; });
  g.__heritageDb = db;
  // Simulates visitors drifting in and out. Replace with real gate sensor data in production.
  const timer = setInterval(() => {
    SITES.forEach(s => { db.inside[s.id] = Math.max(50, Math.min(db.cap[s.id], db.inside[s.id] + Math.round((Math.random() - 0.5) * 40))); });
  }, 4000);
  if (timer.unref) timer.unref();
}
const db = g.__heritageDb;

const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const ok = body => ({ code: 200, body });
const err = (code, error) => ({ code, body: { error } });

function slots(id, date) {
  const max = Math.round(db.cap[id] / 6);
  return HRS.map((h, j) => {
    const base = Math.round(max * Math.min(0.97, CURVE[j] * (0.7 + (hash(id + date + h) % 40) / 100)));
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

export function handle(name, j = {}) {
  if (name === 'sites') return ok(SITES.map(({ inside, ...s }) => s));
  const S = SITES.find(s => s.id === j.site);
  if (!S) return err(400, 'Unknown site');
  const date = j.date || new Date().toISOString().slice(0, 10);

  if (name === 'state') return ok(state(S.id, date));

  if (name === 'book') {
    const ind = Math.max(0, +j.ind || 0), frn = Math.max(0, +j.frn || 0), n = ind + frn;
    const sl = slots(S.id, date).find(s => s.h === +j.h);
    if (!sl || n < 1 || n > 20) return err(400, 'Choose a slot and 1–20 tickets.');
    if (sl.max - sl.booked < n) return err(409, `Only ${sl.max - sl.booked} seats are left in this slot.`);
    const b = { id: 'HCM' + (100000 + Math.floor(Math.random() * 899999)), site: S.id, date, h: sl.h, ind, frn, n,
      amount: ind * S.ind + frn * S.frn, status: 'booked', at: Date.now() };
    db.bookings.push(b);
    return ok({ booking: b, state: state(S.id, date) });
  }

  if (name === 'scan') {
    let n, label;
    if (j.id) {
      const b = db.bookings.find(x => x.id === String(j.id).trim().toUpperCase() && x.site === S.id);
      if (!b) return err(404, 'No booking with this ID at this site.');
      if (b.status !== 'booked') return err(409, 'This ticket was already used.');
      if (db.inside[S.id] + b.n > db.cap[S.id]) return err(409, 'Site is at full capacity. Entry paused.');
      b.status = 'entered'; n = b.n; label = b.id;
    } else {
      n = 1 + Math.floor(Math.random() * 4); label = 'Walk-in';
      if (db.inside[S.id] + n > db.cap[S.id]) return err(409, 'Site is at full capacity. Entry paused.');
    }
    db.inside[S.id] += n; db.entries[S.id] += n;
    db.log.unshift({ site: S.id, id: label, n, t: Date.now() });
    db.log.length = Math.min(db.log.length, 200);
    return ok({ state: state(S.id, date) });
  }

  if (name === 'capacity') {
    const c = +j.cap;
    if (!(c >= 100 && c <= 100000)) return err(400, 'Enter a capacity between 100 and 100000.');
    db.cap[S.id] = c;
    return ok({ state: state(S.id, date) });
  }
  return err(404, 'Not found');
}
