'use client';
import { useEffect, useState, useCallback } from 'react';

const fmt = h => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
const lvl = p => (p < 40 ? ['low', 'Low'] : p < 75 ? ['med', 'Medium'] : ['high', 'High']);
const col = p => `var(--${lvl(p)[0]})`;
const rs = n => '₹' + Number(n).toLocaleString('en-IN');

async function api(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

function QR({ seed }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const cells = [];
  const fin = (x, y) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    let on;
    if (fin(x, y)) { const a = x > 13 ? x - 14 : x, b = y > 13 ? y - 14 : y; on = a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5); }
    else { h = (h * 1103515245 + 12345) >>> 0; on = (h >>> 16) & 1; }
    if (on) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />);
  }
  return <svg viewBox="0 0 21 21" role="img" aria-label="QR code" fill="#000">{cells}</svg>;
}

export default function HeritageApp() {
  const [sites, setSites] = useState([]);
  const [siteId, setSiteId] = useState(null);
  const [date, setDate] = useState('');
  const [today, setToday] = useState('');
  const [X, setX] = useState(null);
  const [view, setView] = useState('visitor');
  const [slot, setSlot] = useState(null);
  const [qty, setQty] = useState({ ind: 0, frn: 0 });
  const [ticket, setTicket] = useState(null);
  const [toast, setToast] = useState(null);
  const [scanId, setScanId] = useState('');
  const [capIn, setCapIn] = useState('');
  const S = sites.find(s => s.id === siteId);

  function showToast(msg, err) {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3200);
  }

  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    setDate(t); setToday(t);
    api('/api/sites').then(r => { setSites(r); setSiteId(r[0].id); }).catch(e => showToast(e.message, true));
  }, []);

  useEffect(() => { if (S) document.documentElement.style.setProperty('--accent', S.accent); }, [S]);

  const load = useCallback(async () => {
    if (!siteId || !date) return;
    try { setX(await api(`/api/state?site=${siteId}&date=${date}`)); }
    catch (e) { showToast(e.message, true); }
  }, [siteId, date]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => { if (X) setCapIn(String(X.cap)); }, [siteId, X && X.cap]);

  function changeSite(id) { setSiteId(id); setSlot(null); setQty({ ind: 0, frn: 0 }); setTicket(null); }
  function step(k, d) { setQty(q => ({ ...q, [k]: Math.max(0, Math.min(10, q[k] + d)) })); }

  async function book() {
    try {
      const r = await api('/api/book', { site: siteId, date, h: X.slots[slot].h, ind: qty.ind, frn: qty.frn });
      setTicket(r.booking); setX(r.state); setSlot(null); setQty({ ind: 0, frn: 0 });
      showToast('Booked. Your ID is ' + r.booking.id);
    } catch (e) { showToast(e.message, true); load(); }
  }
  async function scan() {
    try {
      const r = await api('/api/scan', { site: siteId, date, id: scanId.trim() || undefined });
      setX(r.state); setScanId(''); showToast('Entry recorded');
    } catch (e) { showToast(e.message, true); }
  }
  async function saveCap() {
    try { const r = await api('/api/capacity', { site: siteId, date, cap: +capIn }); setX(r.state); showToast('Capacity saved'); }
    catch (e) { showToast(e.message, true); }
  }

  if (!S || !X) return <div className="wrap" style={{ padding: 40 }}>Loading…</div>;

  const p = Math.round((X.inside / X.cap) * 100);
  const [c, t] = lvl(p);
  const best = X.slots.find(s => s.booked < s.max * 0.4);
  const n = qty.ind + qty.frn;
  const tot = qty.ind * S.ind + qty.frn * S.frn;
  const pc = s => Math.round((s.booked / s.max) * 100);

  return (
    <>
      <header className="top"><div className="wrap bar">
        <div className="brand"><span className="logo">🏛️</span><div><h1>Heritage Site Crowd Management</h1><p>Plan your visit. Skip the rush.</p></div></div>
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={view === 'visitor'} onClick={() => setView('visitor')}>Visitor</button>
          <button role="tab" aria-selected={view === 'admin'} onClick={() => setView('admin')}>Site authority</button>
        </nav>
      </div></header>

      <div className="wrap">
        <section className="card pick">
          <div className="pills">
            {sites.map(s => (
              <button key={s.id} style={{ '--c': s.accent }} aria-pressed={s.id === siteId} onClick={() => changeSite(s.id)}>{s.name.split(',')[0]}</button>
            ))}
          </div>
          <label className="date">Visit date <input type="date" value={date} min={today} onChange={e => { setDate(e.target.value); setSlot(null); }} /></label>
        </section>

        {view === 'visitor' ? (
          <main>
            <div className="hero">
              <div className="card site">
                <h2>{S.name}</h2><p>{S.desc}</p>
                <ul className="facts">
                  <li><b>Open</b> {S.hours}</li><li><b>Built</b> {S.built}</li><li><b>Rules</b> {S.rules}</li>
                </ul>
              </div>
              <div className="card live">
                <div className="between"><b>Right now</b><span className={'chip ' + c}>{t}</span></div>
                <div className="big">{X.inside.toLocaleString('en-IN')}</div>
                <div className="mute">visitors inside, of {X.cap.toLocaleString('en-IN')} allowed</div>
                <div className="meter"><i style={{ width: Math.min(p, 100) + '%', background: col(p) }} /></div>
                <div className="best">{best ? `Quietest time to visit: ${fmt(best.h)} to ${fmt(best.h + 1)}` : 'No quiet slots left on this date. Try another day.'}</div>
              </div>
            </div>
            <div className="grid">
              <div className="card">
                <h3>Pick a time slot</h3>
                <div className="slots">
                  {X.slots.map((s, i) => {
                    const left = s.max - s.booked;
                    return (
                      <button key={s.h} className="slot" aria-pressed={slot === i} disabled={left <= 0} onClick={() => setSlot(i)}>
                        <b>{fmt(s.h)} – {fmt(s.h + 1)}</b>
                        <div className="bar2"><i style={{ width: pc(s) + '%', background: col(pc(s)) }} /></div>
                        <small>{left <= 0 ? 'Full' : left + ' seats left'} · {lvl(pc(s))[1]}</small>
                      </button>
                    );
                  })}
                </div>
                <h3 className="gap">Expected crowd today</h3>
                <div className="forecast">
                  {X.slots.map(s => (
                    <div key={s.h}><i title={pc(s) + '%'} style={{ height: Math.max(pc(s), 6) * 1.2, background: col(pc(s)) }} />{fmt(s.h).replace(' ', '')}</div>
                  ))}
                </div>
              </div>
              <div className="card">
                <h3>Tickets</h3>
                {[['ind', 'Indian visitor, 15 and over', S.ind], ['frn', 'Foreign visitor', S.frn]].map(([k, l, pr]) => (
                  <div className="tk" key={k}>
                    <div>{l}<br /><small className="mute">{rs(pr)} each</small></div>
                    <div className="step">
                      <button aria-label="Remove one" onClick={() => step(k, -1)}>−</button>
                      <b>{qty[k]}</b>
                      <button aria-label="Add one" onClick={() => step(k, 1)}>+</button>
                    </div>
                  </div>
                ))}
                <div className="tk"><div>Child under 15<br /><small className="mute">Free, no ticket needed</small></div></div>
                <div className="tk nob"><b>Total</b><b>{rs(tot)}</b></div>
                <button className="cta" disabled={slot === null || n === 0} onClick={book}>
                  {slot === null ? 'Select a slot to book' : n === 0 ? 'Add at least one ticket' : `Pay ${rs(tot)} and book`}
                </button>
                {ticket && (
                  <div className="ticket">
                    <QR seed={ticket.id} />
                    <div><b>Booking confirmed</b><br />{S.name}<br />{ticket.date}, {fmt(ticket.h)} – {fmt(ticket.h + 1)}<br />{ticket.n} ticket{ticket.n > 1 ? 's' : ''} · {rs(ticket.amount)}<br /><small className="mute">ID <b>{ticket.id}</b>. Show this at the gate.</small></div>
                  </div>
                )}
              </div>
            </div>
          </main>
        ) : (
          <main>
            {p >= 100 ? <div className="alert bad">Site is at full capacity. Pause walk-in entry until visitors leave.</div>
              : p >= 80 ? <div className="alert warn">Occupancy is above 80%. Open the extra exit gate and slow walk-in entry.</div>
              : <div className="alert ok">Crowd is within safe limits.</div>}
            <div className="stats">
              <div className="st s1"><b>{X.inside.toLocaleString('en-IN')}</b><span>Inside now</span></div>
              <div className="st s2"><b>{p}%</b><span>Of capacity</span></div>
              <div className="st s3"><b>{X.entries.toLocaleString('en-IN')}</b><span>Entries today</span></div>
              <div className="st s4"><b>{X.bookings}</b><span>Online bookings</span></div>
              <div className="st s5"><b>{rs(X.revenue)}</b><span>Ticket revenue</span></div>
            </div>
            <div className="grid">
              <div className="card">
                <h3>Slot occupancy</h3>
                <table>
                  <thead><tr><th>Slot</th><th>Booked</th><th>Capacity</th><th>Status</th></tr></thead>
                  <tbody>
                    {X.slots.map(s => (
                      <tr key={s.h}><td>{fmt(s.h)}</td><td>{s.booked}</td><td>{s.max}</td><td><span className={'chip ' + lvl(pc(s))[0]}>{lvl(pc(s))[1]}</span></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card">
                <h3>Gate scanner</h3>
                <div className="row">
                  <input id="scanId" placeholder="Booking ID, e.g. HCM123456" aria-label="Booking ID" value={scanId} onChange={e => setScanId(e.target.value)} />
                  <button className="ghost" onClick={scan}>Scan ticket</button>
                </div>
                <small className="mute">Leave the ID empty to log a walk-in group.</small>
                <div className="log">
                  {X.log.length ? X.log.map((l, i) => (
                    <div key={i}><span>{l.id} · {l.n} visitor{l.n > 1 ? 's' : ''}</span><span>{new Date(l.t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>
                  )) : <div><span>No gate activity yet. Book a ticket, then scan its ID here.</span></div>}
                </div>
                <h3 className="gap">Site settings</h3>
                <div className="tk">
                  <label htmlFor="capIn">Maximum visitors inside</label>
                  <span className="row"><input id="capIn" type="number" min="100" step="100" value={capIn} onChange={e => setCapIn(e.target.value)} /><button className="ghost" onClick={saveCap}>Save</button></span>
                </div>
              </div>
            </div>
          </main>
        )}
      </div>
      {toast && <div className={'toast show' + (toast.err ? ' err' : '')} role="status">{toast.msg}</div>}
    </>
  );
}
