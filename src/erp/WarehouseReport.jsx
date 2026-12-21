import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, ShoppingCart, Undo2, Ban, Store, Building2, Gift, PackageCheck, Printer, Download, ChevronLeft, ChevronRight, Truck, Search, AlertTriangle, Shirt, CalendarDays, MapPin, ClipboardList, RefreshCw, X, Trash2 } from 'lucide-react';
import { useERP, Card, SectionHead, fmtNum, downloadCsv } from './core.jsx';
import { useWarehouse, Count, en, pName, sizeLabel, codesText, pcs, tk } from './Stock.jsx';
import { BRANDS, normCode, sortSizes } from './stock.js';
import { buildReport, periodOf, addDays, daysIn, sizesOfRows, reportPage, courierSplit } from './report.js';
import { printPage } from './labels.js';

const PERIODS = [['day', 'Daily'], ['week', 'Weekly'], ['half', '15 days'], ['month', 'Monthly'], ['custom', 'Choose dates']];
const CHANNELS = [['out', 'All that went out'], ['online', 'Online sale'], ['shop', 'To shops'], ['office', 'Head office'], ['other', 'Others'], ['back', 'Returned'], ['in', 'Received']];
const WHERE = { shop: 'Shop', office: 'Head office', other: 'Others' };
const day = (d, year) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const weekday = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
const money = (v) => `${v < 0 ? '−' : ''}${tk(Math.abs(Math.round(v)))}`;
const plural = (k, one, many) => `${fmtNum(k)} ${k === 1 ? one : many}`;
const pick = (k, f) => { try { return f(localStorage.getItem(k)); } catch { return f(null); } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

// Sold and returned pieces, one pair of bars per day
function DayChart({ r, from, to }) {
  const [on, setOn] = useState(null);
  const byDate = Object.fromEntries(r.days.map(d => [d.date, d]));
  const days = Array.from({ length: daysIn(from, to) }, (_, i) => { const d = addDays(from, i); return { d, sold: byDate[d]?.online.qty || 0, back: byDate[d]?.back.qty || 0, value: (byDate[d]?.online.value || 0) - (byDate[d]?.back.value || 0) }; });
  const peak = Math.max(...days.map(x => Math.max(x.sold, x.back)));
  const unit = 10 ** Math.floor(Math.log10(Math.max(4, peak)));
  const top = [1, 2, 4, 6, 8, 10].map(k => k * unit).find(v => v >= peak && v % 2 === 0) || 4;
  const each = Math.ceil(days.length / 8);
  return (
    <div className="w-chart" onMouseLeave={() => setOn(null)}>
      <div className="w-axis" aria-hidden="true">{[top, top / 2, 0].map(v => <span key={v}>{fmtNum(v)}</span>)}</div>
      <div className="w-plot">{days.map((x, i) => (
        <button key={x.d} type="button" className="w-day" aria-label={`${day(x.d)}: ${x.sold} sold, ${x.back} returned`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
          <span><i className="in" style={{ height: `${(x.sold / top) * 100}%` }} /><i className="out" style={{ height: `${(x.back / top) * 100}%` }} /></span>
          <small>{(days.length - 1 - i) % each === 0 ? day(x.d) : ''}</small>
          {on === i && <em className={i > days.length * 0.6 ? 'left' : ''}><b>{day(x.d)}, {weekday(x.d)}</b><span><i className="in" />Sold <b>{fmtNum(x.sold)}</b></span><span><i className="out" />Returned <b>{fmtNum(x.back)}</b></span><span>Net sale <b>{money(x.value)}</b></span></em>}
        </button>
      ))}</div>
    </div>
  );
}

// The report has four pages; the menu on the left and the tabs at the top both switch between them
export const REPORT_VIEWS = [['overview', 'Overview', 'Warehouse report'], ['courier', 'Courier report', 'Courier report'], ['sales', 'Best sellers', 'Best sellers'], ['dispatch', 'Sent to couriers', 'Sent to couriers']];

const ratio = (back, done) => (done > 0 ? Math.round((back / done) * 100) : null);
const pctText = (v) => (v === null ? '—' : `${v}%`);
// Courier figures are kept in this browser, so the report opens at once with the last figures and updates behind them
const CX_MEM = new Map();
const CX_FLIGHT = new Map();
const CX_SEEN = new Set();
const CX_KEYS = 'swerp_cx_keys';
const cxRead = (q) => {
  if (CX_MEM.has(q)) return CX_MEM.get(q);
  try { const v = JSON.parse(localStorage.getItem(`swerp_cx:${q}`) || 'null'); if (v?.data) { CX_MEM.set(q, v); return v; } } catch { /* nothing kept */ }
  return null;
};
const cxWrite = (q, data) => {
  const v = { t: Date.now(), data };
  CX_MEM.set(q, v);
  try {
    const keys = [q, ...JSON.parse(localStorage.getItem(CX_KEYS) || '[]').filter(k => k !== q)];
    keys.slice(10).forEach(k => localStorage.removeItem(`swerp_cx:${k}`)); // keep only the last ten periods
    localStorage.setItem(CX_KEYS, JSON.stringify(keys.slice(0, 10)));
    localStorage.setItem(`swerp_cx:${q}`, JSON.stringify(v));
  } catch { /* full or private: the page still works */ }
};
// Fresh figures at most once a minute per period; the same question asked twice at once goes out once
export function cxFetch(q, force = false) {
  const c = cxRead(q);
  if (!force && c && Date.now() - c.t < 60e3) return Promise.resolve(c.data);
  if (CX_FLIGHT.has(q)) return CX_FLIGHT.get(q);
  const p = fetch(`/api/courier?${q}`).then(r => (r.ok ? r.json() : Promise.reject(new Error('courier')))).then(j => { cxWrite(q, j); return j; }).finally(() => CX_FLIGHT.delete(q));
  CX_FLIGHT.set(q, p);
  return p;
}
const cxRefresh = () => CX_SEEN.forEach(f => f());
function useCourier(query) {
  const [res, setRes] = useState(() => { const c = query && cxRead(query); return c ? { data: c.data, t: c.t, loading: true } : { loading: true }; });
  const [force, setForce] = useState(0);
  useEffect(() => { const f = () => setForce(k => k + 1); CX_SEEN.add(f); return () => { CX_SEEN.delete(f); }; }, []);
  useEffect(() => {
    if (!query) return undefined;
    let live = true;
    const c = cxRead(query);
    setRes(c ? { data: c.data, t: c.t, loading: true } : { loading: true });
    cxFetch(query, force > 0).then(j => { if (live) setRes({ data: j, t: cxRead(query)?.t || Date.now() }); })
      .catch(() => { if (live) setRes(r => (r.data ? { ...r, loading: false, stale: true } : { failed: true })); });
    return () => { live = false; };
  }, [query, force]);
  return res;
}

// SteadFast's "partial delivery" is in practice a return where the customer paid only the delivery charge,
// so for SteadFast it counts as returned. Pathao's partial delivery stays a delivery.
const figs = (o = {}, courier = 'steadfast') => {
  const c = (k) => o[k]?.count || 0;
  const m = (k) => o[k]?.cod || 0;
  const sf = courier === 'steadfast';
  const charged = sf ? c('partial') : 0;
  const delivered = c('delivered') + (sf ? 0 : c('partial'));
  const returned = c('cancelled') + charged;
  const done = delivered + returned;
  return {
    total: c('total'), delivered, returned, plain: c('cancelled'), charged, way: c('pending'), approval: c('approval'), done,
    rr: ratio(returned, done), success: done ? Math.round((delivered / done) * 100) : null,
    cod: { total: m('total'), delivered: m('delivered') + (sf ? 0 : m('partial')), charged: sf ? m('partial') : 0, way: m('pending'), approval: m('approval') },
  };
};
const addOutcomes = (list) => list.reduce((a, o) => { Object.entries(o || {}).forEach(([k, v]) => { const x = a[k] = a[k] || { count: 0, cod: 0 }; x.count += v.count || 0; x.cod += v.cod || 0; }); return a; }, {});
const NOW = { in_review: 'In review', delivery_processing: 'Being delivered', cod_processing: 'Money on the way', return_requests: 'Return requests' };
const BRAND_TONE = { "Swapon's World": 'sw', 'Stone Rose': 'sr' };
const toneOf = (rr) => (rr === null ? '' : rr >= 20 ? 'bad' : rr >= 12 ? 'warn' : 'good');
const CNAME = { steadfast: 'SteadFast', pathao: 'Pathao' };
const stamp = () => new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const BrandMark = ({ b }) => <span className="wr-kb-logo">{b === BRANDS[0] ? <img src="/brand/mark-dark.png" alt="" /> : 'SR'}</span>;

function CourierResults({ brands, from, to, courier = 'steadfast', onNow }) {
  const res = useCourier(`from=${from}&to=${to}`);
  const sf = courier === 'steadfast';
  return (
    <div className="wr-kpis">{brands.map(b => {
      const x = res.data?.brands?.[b]?.[courier];
      const f = figs(x?.outcomes, courier);
      const share = (v) => (v && f.total ? `${Math.round((v / f.total) * 100)}%` : '');
      const tiles = [
        ['Booked', f.total, f.cod.total ? money(f.cod.total) : '', 'navy'],
        ['Delivered', f.delivered, [share(f.delivered), f.cod.delivered ? money(f.cod.delivered) : ''].filter(Boolean).join(' • '), 'green'],
        ['Returned', f.returned, sf && f.charged ? `${fmtNum(f.plain)} returned + ${fmtNum(f.charged)} paid charge only` : share(f.returned), 'red'],
        ['On the way', f.way, [share(f.way), f.cod.way ? money(f.cod.way) : ''].filter(Boolean).join(' • '), 'blue'],
        ['Waiting approval', f.approval, [share(f.approval), f.cod.approval ? money(f.cod.approval) : ''].filter(Boolean).join(' • '), 'gray'],
      ];
      return (
        <section key={b} className={`wr-kb ${BRAND_TONE[b]}`}>
          <header><BrandMark b={b} /><div><b>{b}</b><small>{CNAME[courier]}{f.total ? ` • ${fmtNum(f.total)} parcels booked` : ''}</small></div>{f.success !== null && <span className="wr-kb-rate"><b>{f.success}%</b><small>delivered</small></span>}</header>
          {res.failed ? <div className="wr-sf-off bad">{CNAME[courier]} could not be read right now</div>
            : !x ? <div className="wr-kb-wait">{res.loading ? 'Loading…' : '—'}</div>
              : !x.connected ? <div className="wr-sf-off">Not connected yet</div>
                : courier === 'pathao' && !f.total ? <div className="wr-sf-off">No Pathao parcel recorded in this period yet. Pathao reports every parcel from the day its webhook was switched on.</div>
                  : x.error ? <div className="wr-sf-off bad">{x.error}</div>
                    : <>
                      <div className="wr-kb-grid">
                        {tiles.map(([l, v, sub, t]) => <div key={l} className={`wr-kt ${t} ${v ? '' : 'zero'}`}><small>{l}</small><b>{fmtNum(v)}</b><em>{v ? sub : 'none'}</em></div>)}
                        <div className={`wr-kt ratio ${toneOf(f.rr)}`}><small>Return ratio</small><b>{pctText(f.rr)}</b><em>{f.rr === null ? 'Nothing finished yet' : `${fmtNum(f.returned)} of ${fmtNum(f.done)} finished parcels`}</em></div>
                      </div>
                      {Object.keys(x.now || {}).length > 0 && <div className="wr-kb-now"><span>Right now</span>{Object.entries(x.now).map(([k, v]) => <button key={k} type="button" disabled={!onNow || !v.count} onClick={() => onNow?.(k)} title={onNow ? 'Show these orders' : undefined}>{NOW[k] || k} <b>{fmtNum(v.count)}</b>{onNow && v.count ? <ChevronRight size={14} /> : null}</button>)}</div>}
                    </>}
        </section>
      );
    })}</div>
  );
}

// Four panels — SteadFast and Pathao, each for Swapon's World and Stone Rose. The chosen one opens below.
function CourierBoard({ brands, from, to, ws }) {
  const res = useCourier(`from=${from}&to=${to}`);
  const panels = ['steadfast', 'pathao'].flatMap(c => brands.map(b => ({ c, b, key: `${c}|${b}` })));
  const [sel, setSel] = useState(() => pick('swerp_cx_panel', v => v || ''));
  const cur = panels.find(x => x.key === sel) || panels[0];
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(null); }, [cur.key, from, to]);
  useEffect(() => { const t = setInterval(cxRefresh, 120e3); return () => clearInterval(t); }, []);
  const detail = useRef(null);
  const listAt = useRef(null);
  const choose = (k, go = true) => { setSel(k); keep('swerp_cx_panel', k); if (go) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const openNow = (k) => { setNow(k); requestAnimationFrame(() => listAt.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const when = res.t ? new Date(res.t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
  return (
    <>
      <div className="wr-cx-bar"><span className={res.loading ? 'busy' : ''}>{res.loading ? (res.data ? `Showing ${when} figures, updating…` : 'Loading…') : res.stale ? `Could not update, showing ${when} figures` : when ? `Updated ${when} • updates by itself every 2 minutes` : ''}</span><button type="button" onClick={cxRefresh} disabled={res.loading}><RefreshCw size={15} /> Update now</button></div>
      {['steadfast', 'pathao'].map(c => (
        <div key={c} className="wr-cgroup">
          <h3 className="wr-h3"><span className={c === 'pathao' ? 'pa' : 'sf'}>{CNAME[c]}</span>{brands.length > 1 ? 'Swapon\'s World and Stone Rose' : brands[0]}</h3>
          <div className="wr-panels">{panels.filter(x => x.c === c).map(x => {
            const d = res.data?.brands?.[x.b]?.[c];
            const f = figs(d?.outcomes, c);
            return (
              <button key={x.key} type="button" aria-pressed={cur.key === x.key} className={`wr-panel ${c} ${cur.key === x.key ? 'on' : ''}`} onClick={() => choose(x.key)}>
                <span className="wr-panel-top"><BrandMark b={x.b} /><span><b>{x.b}</b><small>{CNAME[c]}</small></span><em className="wr-panel-hint">{cur.key === x.key ? 'Open below' : 'Click for details'}</em><ChevronRight size={20} className="wr-panel-go" /></span>
                {!d ? <span className="wr-panel-msg">{res.loading ? 'Loading…' : '—'}</span> : !d.connected ? <span className="wr-panel-msg">Not connected yet</span> : d.error ? <span className="wr-panel-msg bad">{d.error}</span> : (
                  <span className="wr-panel-nums">
                    <span><small>Booked</small><b>{fmtNum(f.total)}</b></span>
                    <span className="g"><small>Delivered</small><b>{fmtNum(f.delivered)}</b></span>
                    <span className="r"><small>Returned</small><b>{fmtNum(f.returned)}</b></span>
                    <span className="b"><small>On the way</small><b>{fmtNum(f.way + f.approval)}</b></span>
                    <span className={`rr ${toneOf(f.rr)}`}><small>Return ratio</small><b>{pctText(f.rr)}</b></span>
                  </span>
                )}
              </button>
            );
          })}</div>
        </div>
      ))}
      <div ref={detail} className="wr-anchor wr-detail">
        <div className="wr-dtabs" role="tablist" aria-label="Courier and brand">{panels.map(x => <button key={x.key} type="button" role="tab" aria-selected={cur.key === x.key} className={`${x.c} ${cur.key === x.key ? 'on' : ''}`} onClick={() => choose(x.key, false)}><i />{CNAME[x.c]} · {x.b}</button>)}</div>
        <CourierResults courier={cur.c} brands={[cur.b]} from={from} to={to} onNow={cur.c === 'steadfast' ? openNow : undefined} />
        <div ref={listAt} className="wr-anchor"><ParcelList key={cur.key} courier={cur.c} brands={[cur.b]} from={from} to={to} ws={ws} now={now} setNow={setNow} /></div>
        <CourierDaily courier={cur.c} brands={[cur.b]} from={from} to={to} />
      </div>
    </>
  );
}

// Every parcel with its order number; a click shows what was in the order
const PSTATUS = { delivered: ['Delivered', 'green'], partial: ['Partial', 'amber'], cancelled: ['Returned', 'red'], way: ['On the way', 'blue'], approval: ['Waiting approval', 'gray'], review: ['In review', 'gray'] };
const groupOf = (s, sf) => (/approval_pending$/.test(s) ? 'approval' : s === 'delivered' ? 'delivered' : s === 'partial_delivered' ? (sf ? 'cancelled' : 'partial') : s === 'cancelled' || s === 'pickup_cancelled' ? 'cancelled' : s === 'in_review' ? 'review' : 'way');
const invKey = (v) => normCode(v).replace(/^#/, '');
function ParcelList({ brands, from, to, ws, courier = null, now = null, setNow = () => {} }) {
  const long = daysIn(from, to) > 62;
  const res = useCourier(long ? null : `from=${from}&to=${to}&list=1`);
  const [st, setSt] = useState('all');
  const [pickC, setCour] = useState('all');
  const cour = courier ? CNAME[courier] : pickC;
  const sfOnly = cour === 'SteadFast';
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(50);
  useEffect(() => { setShown(50); setOpen(null); }, [st, cour, q, from, to, now]);
  useEffect(() => { if (now) setSt('all'); }, [now]);
  // Orders entered in the ERP, by brand and order number
  const orders = useMemo(() => {
    const m = {};
    ws.forEach(w => w.moves.forEach(x => {
      if (x.type !== 'sale' || !x.invoice) return;
      const k = `${w.brand}|${invKey(x.invoice)}`;
      const o = m[k] = m[k] || { date: x.date, cancelled: false, items: [] };
      if (x.void) o.cancelled = true;
      o.items.push({ code: x.code, product: x.product, sizes: x.sizes, qty: x.qty, value: x.value });
    }));
    return m;
  }, [ws]);
  const every = brands.flatMap(b => [...(res.data?.list?.[b]?.parcels || []), ...(res.data?.pathao?.[b]?.parcels || [])].map(p => { const c = p.courier || 'SteadFast'; return { ...p, courier: c, group: groupOf(p.status, c === 'SteadFast'), charged: c === 'SteadFast' && /^partial_delivered/.test(p.status), order: orders[`${b}|${invKey(p.invoice)}`] }; }));
  const all = every.filter(p => (cour === 'all' || p.courier === cour) && (!now || p.state === now));
  const counts = all.reduce((a, p) => { a[p.group] = (a[p.group] || 0) + 1; return a; }, {});
  const s = normCode(q);
  const list = all.filter(p => (st === 'all' || p.group === st) && (!s || invKey(p.invoice).includes(s) || p.cid.includes(s) || normCode(p.tracking).includes(s) || (p.order?.items || []).some(i => i.code.includes(s)) || normCode(p.items || '').includes(s)));
  const missing = brands.filter(b => res.data?.list?.[b] && !res.data.list[b].connected).map(b => `${b} (SteadFast)`).concat(brands.filter(b => res.data?.pathao?.[b] && !res.data.pathao[b].connected).map(b => `${b} (Pathao)`));
  const pcsOf = (p) => (p.order ? p.order.items.reduce((a, i) => a + i.qty, 0) : null);
  const label = (p) => (p.charged ? 'Returned, charge paid' : PSTATUS[p.group][0]);
  const chips = Object.entries(PSTATUS).filter(([k]) => !(sfOnly && k === 'partial'));
  const excel = () => downloadCsv(`${courier ? CNAME[courier] : 'couriers'}-${brands.length > 1 ? 'both' : brands[0]}-orders-${from}-to-${to}.csv`.replace(/[^\w.-]+/g, '-'), ['Order ID', 'Brand', 'Courier', 'Consignment', 'Tracking', 'Booked', 'Status', 'Right now', 'COD (Tk)', 'Pieces', 'Products'],
    list.map(p => [p.invoice, p.brand, p.courier, p.cid, p.tracking, p.booked, label(p), NOW[p.state] || '', p.cod, pcsOf(p) ?? '', p.order ? p.order.items.map(i => `${i.code} ${Object.entries(i.sizes).map(([z, v]) => `${sizeLabel(z)}×${v}`).join(' ')}`).join('; ') : '']));
  return (
    <Card>
      <SectionHead icon={ClipboardList} title={`Orders and parcels${courier ? ` — ${CNAME[courier]}, ${brands.join(' and ')}` : ''}`} sub={courier ? `Only ${CNAME[courier]} parcels of ${brands.join(' and ')}. Click a row to see what was in the order.` : 'Every SteadFast and Pathao parcel of this period with its order number. Click a row to see what was in the order.'} right={<div className="wr-list-acts"><div className="search-box"><Search size={15} /><input className="input" placeholder="Order ID, consignment or code…" value={q} onChange={e => setQ(e.target.value)} /></div><button type="button" className="btn btn-ghost btn-sm" disabled={!list.length} onClick={excel}><Download size={15} /> Excel</button></div>} />
      {long ? <div className="x-empty">Choose 62 days or fewer to list every parcel</div> : res.failed ? <div className="x-empty">The couriers could not be read right now</div> : res.loading && !res.data ? <div className="x-empty">Loading the parcels…</div> : (
        <>
          {now && <div className="wr-now-on"><span>Right now: <b>{NOW[now]}</b> — {fmtNum(all.length)} orders</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => setNow(null)}><X size={15} /> Show all orders</button></div>}
          {!courier && <div className="w-chips wr-chan">{[['all', 'All couriers'], ['SteadFast', 'SteadFast'], ['Pathao', 'Pathao']].map(([k, l]) => <button key={k} type="button" aria-pressed={cour === k} className={`x-chip wr-cchip ${k} ${cour === k ? 'on' : ''}`} onClick={() => setCour(k)}>{l} <b>{fmtNum(k === 'all' ? every.length : every.filter(p => p.courier === k).length)}</b></button>)}</div>}
          <div className="w-chips wr-chan">{[['all', 'All', null], ...chips.map(([k, [l, t]]) => [k, l, t])].map(([k, l, t]) => <button key={k} type="button" aria-pressed={st === k} className={`x-chip ${st === k ? 'on' : ''}`} onClick={() => setSt(k)}>{t && <i className={`wr-dot ${t}`} />}{l} <b>{fmtNum(k === 'all' ? all.length : counts[k] || 0)}</b></button>)}</div>
          {cour !== 'Pathao' && <p className="wr-fine">Parcels still on the way are always listed. A finished parcel (delivered or returned) is listed from 21 Dec 2026 on, when SteadFast started sending each change to the ERP.</p>}
          {missing.length > 0 && <div className="wr-note"><AlertTriangle size={17} /><span>Not connected yet: {missing.join(', ')}</span></div>}
          <div className="table-wrap w-full"><table className="erp-table wr-parcels"><thead><tr><th /><th>Order ID</th>{brands.length > 1 && <th>Brand</th>}{!courier && <th>Courier</th>}<th>Consignment</th><th>Booked</th><th>Status</th><th className="num">COD</th><th className="num">Pieces</th><th>Products</th></tr></thead>
            <tbody>{list.length === 0 ? <tr><td colSpan={10} className="empty">{all.length ? 'No parcel matches' : 'No parcel in this period yet'}</td></tr> : list.slice(0, shown).map(p => {
              const key = `${p.brand}|${p.cid}`;
              const on = open === key;
              const tone = PSTATUS[p.group][1];
              return (
                <React.Fragment key={key}>
                  <tr className={`w-row ${on ? 'open' : ''}`} tabIndex={0} aria-expanded={on} onClick={() => setOpen(on ? null : key)} onKeyDown={e => { if (e.key === 'Enter') setOpen(on ? null : key); }}>
                    <td className="wr-chev"><ChevronRight size={16} /></td>
                    <td className="w-codecell">{p.invoice || '—'}</td>
                    {brands.length > 1 && <td>{p.brand}</td>}
                    {!courier && <td><span className={`wr-cour-tag ${p.courier}`}>{p.courier}</span></td>}
                    <td className="w-muted">{p.cid}{p.tracking ? <small className="w-sub">{p.tracking}</small> : null}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.booked ? day(p.booked) : '—'}</td>
                    <td><span className={`wr-badge ${tone}`}>{label(p)}</span>{p.state === 'return_requests' && <span className="wr-badge red soft">Return requested</span>}{p.state === 'cod_processing' && <span className="wr-badge green soft">Money on the way</span>}</td>
                    <td className="num">{money(p.cod)}</td>
                    <td className="num"><b>{pcsOf(p) ?? '—'}</b></td>
                    <td className="wr-prod">{p.order ? p.order.items.map(i => i.code).join(', ') : p.items || <span className="w-muted">Not in the ERP</span>}</td>
                  </tr>
                  {on && <tr className="wr-open"><td colSpan={10}>
                    {p.order ? (
                      <div className="wr-items">{p.order.items.map((i, k) => <div key={k}><span className="wr-items-ic"><Shirt size={18} /></span><b>{i.code}</b><span>{pName(i.product)}</span><span className="wr-items-sz">{Object.entries(i.sizes).map(([z, v]) => <i key={z}>{sizeLabel(z)} <b>{v}</b></i>)}</span><strong>{pcs(i.qty)}</strong><em>{i.value ? money(i.value) : ''}</em></div>)}
                        <p>Entered in the ERP on {day(p.order.date, true)}{p.order.cancelled ? ' • this order was cancelled in the ERP' : ''} • COD at {p.courier} {money(p.cod)}</p></div>
                    ) : <div className="wr-items none"><p>{p.items ? <>SteadFast lists: <b>{p.items}</b>. </> : ''}Order {p.invoice || p.cid} is not in the ERP yet, so its products and sizes are not known. Orders come in through Orders → Many orders, or by themselves once the website sends them.</p></div>}
                  </td></tr>}
                </React.Fragment>
              );
            })}</tbody></table></div>
          {list.length > shown && <button type="button" className="btn btn-ghost w-more" onClick={() => setShown(shown + 50)}>Show 50 more, {fmtNum(list.length - shown)} left</button>}
        </>
      )}
    </Card>
  );
}

// One courier, day by day: booked, delivered, returned and the return ratio, with Excel and print
function CourierDaily({ brands, from, to, courier = 'steadfast' }) {
  const { currentUser } = useERP();
  const long = daysIn(from, to) > 31;
  const res = useCourier(long ? null : `from=${from}&to=${to}&daily=1`);
  const sf = courier === 'steadfast';
  const head = ['Date', 'Booked', 'Delivered', 'Returned', ...(sf ? ['Of them, paid delivery charge'] : []), 'On the way', 'Return ratio'];
  const line = (o) => { const f = figs(o, courier); return [f.total, f.delivered, f.returned, ...(sf ? [f.charged] : []), f.way + f.approval, f.rr]; };
  const of = (b) => {
    const x = (sf ? res.data?.daily : res.data?.pathao)?.[b];
    const days = [...(x?.days || [])].sort((a, c) => c.date.localeCompare(a.date));
    return { x, days: days.map(d => ({ date: d.date, v: line(d.outcomes) })), total: line(addOutcomes(days.map(d => d.outcomes))) };
  };
  const pct = (v) => (v === null ? '' : `${v}%`);
  const excel = (b) => { const { days, total } = of(b); downloadCsv(`${CNAME[courier]}-${b}-day-by-day-${from}-to-${to}.csv`.replace(/[^\w.-]+/g, '-'), head, [...days.map(d => [d.date, ...d.v.slice(0, -1), pct(d.v[d.v.length - 1])]), ['Total', ...total.slice(0, -1), pct(total[total.length - 1])]]); };
  const paper = (b) => {
    const { days, total } = of(b);
    const cells = (v) => [...v.slice(0, -1).map(fmtNum), pctText(v[v.length - 1])];
    printPage(reportPage({
      title: `${CNAME[courier]} — ${b}`, period: `${day(from, true)} – ${day(to, true)}`, logo: b === BRANDS[1] ? '' : `${window.location.origin}/brand/logo-dark.png`, made: `Printed ${stamp()} by ${currentUser.name}`,
      summary: [['Booked', fmtNum(total[0])], ['Delivered', fmtNum(total[1])], ['Returned', fmtNum(total[2])], ['Return ratio', pctText(total[total.length - 1])]],
      tables: [{ title: 'Day by day', head, rows: days.map(d => ({ cells: [`${day(d.date)} ${weekday(d.date)}`, ...cells(d.v)] })), foot: ['Total', ...cells(total)] }],
    }));
  };
  const z = (v) => (v ? fmtNum(v) : '·');
  return (
    <Card>
      <SectionHead icon={CalendarDays} title="Day by day" sub={`Parcels counted on the day they were booked. Return ratio = returned ÷ finished parcels (delivered + returned).${sf ? ' A parcel where the customer paid only the delivery charge counts as returned.' : ''}`} />
      {long ? <div className="x-empty">Choose 31 days or fewer to see every day</div> : res.failed ? <div className="x-empty">{CNAME[courier]} could not be read right now</div> : (
        <div className="wr-sf one">{brands.map(b => {
          const { x, days, total } = of(b);
          return (
            <div key={b} className="wr-sf-brand">
              <div className="wr-sf-head"><b>{b}</b>{x?.connected && !x.error && days.length > 0 && <span className="wr-mini-acts"><button type="button" onClick={() => paper(b)}><Printer size={15} /> Print / PDF</button><button type="button" onClick={() => excel(b)}><Download size={15} /> Excel</button></span>}</div>
              {!x ? <div className="w-muted">{res.loading ? 'Loading…' : '—'}</div> : !x.connected ? <div className="wr-sf-off">Not connected yet</div> : x.error ? <div className="wr-sf-off bad">{x.error}</div> : (
                <div className="table-wrap wr-days"><table className="erp-table"><thead><tr>{head.map((h, i) => <th key={h} className={i ? 'num' : ''}>{h}</th>)}</tr></thead>
                  <tbody>{days.map(d => { const rr = d.v[d.v.length - 1]; return <tr key={d.date} className={d.v[0] ? '' : 'wr-zero'}><td style={{ whiteSpace: 'nowrap' }}><b>{day(d.date)}</b> <span className="w-muted">{weekday(d.date)}</span>{d.v[0] ? '' : <span className="w-muted"> — nothing booked</span>}</td>{d.v.slice(0, -1).map((v, i) => <td key={i} className="num">{i ? z(v) : <b>{z(v)}</b>}</td>)}<td className="num"><b className={`wr-${toneOf(rr)}`}>{d.v[0] ? pctText(rr) : ''}</b></td></tr>; })}</tbody>
                  <tfoot><tr><td>Total</td>{total.slice(0, -1).map((v, i) => <td key={i} className="num">{fmtNum(v)}</td>)}<td className="num"><b className={`wr-${toneOf(total[total.length - 1])}`}>{pctText(total[total.length - 1])}</b></td></tr></tfoot></table></div>
              )}
            </div>
          );
        })}</div>
      )}
    </Card>
  );
}


// Which categories and codes sold most online in the period; a category opens its codes, a code opens its sizes
function BestSellers({ r, ws, name, sortBy, setSortBy }) {
  const [cat, setCat] = useState('all');
  const [shown, setShown] = useState(50);
  const [open, setOpen] = useState(null);
  const codesAt = useRef(null);
  useEffect(() => { setOpen(null); }, [cat]);
  const val = (x) => (sortBy === 'taka' ? x.online.value - x.back.value : x.online.qty - x.back.qty);
  const sold = r.rows.filter(x => x.online.qty);
  const cats = Object.values(sold.reduce((a, x) => { const k = name(x); const c = a[k] = a[k] || { name: k, qty: 0, back: 0, value: 0, codes: [] }; c.qty += x.online.qty; c.back += x.back.qty; c.value += x.online.value - x.back.value; c.codes.push(x); return a; }, {}))
    .map(c => ({ ...c, net: sortBy === 'taka' ? c.value : c.qty - c.back, top: [...c.codes].sort((a, b) => val(b) - val(a))[0] })).sort((a, b) => b.net - a.net);
  const totalNet = cats.reduce((a, c) => a + c.net, 0);
  const list = sold.filter(x => cat === 'all' || name(x) === cat).sort((a, b) => val(b) - val(a) || b.online.qty - a.online.qty);
  const base = ws[0].baseSizes;
  const size = (x) => { const e = Object.entries(x.online.sizes).sort((a, b) => b[1] - a[1])[0]; return e ? `${sizeLabel(e[0])} (${fmtNum(e[1])})` : '—'; };
  const show = (v) => (sortBy === 'taka' ? money(v) : `${fmtNum(v)} pcs`);
  const stockOf = (x) => ws.find(w => w.brand === x.brand)?.byCode[x.code];
  // Size by size for one code, or for every code of the chosen category together
  const sizesOf = (rows) => {
    const s = {};
    rows.forEach(x => {
      const st = stockOf(x)?.sizes || {};
      [...Object.keys(x.online.sizes), ...Object.keys(x.back.sizes), ...Object.keys(st)].forEach(z => { s[z] = s[z] || { sold: 0, back: 0, stock: 0 }; });
      Object.entries(x.online.sizes).forEach(([z, v]) => { s[z].sold += v; });
      Object.entries(x.back.sizes).forEach(([z, v]) => { s[z].back += v; });
      Object.entries(st).forEach(([z, v]) => { s[z].stock += Number(v?.stock) || 0; });
    });
    return sortSizes(Object.keys(s), base).map(z => ({ z, ...s[z] })).filter(v => v.sold || v.back || v.stock);
  };
  const SizeGrid = ({ rows }) => {
    const s = sizesOf(rows);
    const top = Math.max(1, ...s.map(v => v.sold));
    return s.length === 0 ? <p className="w-muted">No size entered</p> : (
      <div className="wr-szgrid">{s.map(v => (
        <div key={v.z} className={v.sold === top && v.sold ? 'best' : ''}>
          <b>{sizeLabel(v.z)}</b>
          <span className="wr-szbar"><i style={{ width: `${(v.sold / top) * 100}%` }} /></span>
          <span><small>Sold</small><strong>{fmtNum(v.sold)}</strong></span>
          <span><small>Returned</small><strong className={v.back ? 'r' : 'z'}>{v.back ? fmtNum(v.back) : '·'}</strong></span>
          <span><small>In stock</small><strong className={v.stock ? '' : 'r'}>{fmtNum(v.stock)}</strong></span>
        </div>
      ))}</div>
    );
  };
  const pickCat = (c) => { setCat(cat === c ? 'all' : c); setShown(50); if (cat !== c) requestAnimationFrame(() => codesAt.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const chosen = cats.find(c => c.name === cat);
  return (
    <>
      <Card>
        <SectionHead icon={Shirt} title="Categories" sub={`${sortBy === 'taka' ? 'Online sale minus returns, in taka' : 'Pieces sold online (website and courier orders), minus returns'}. Click a category to see its codes and sizes.`} right={<div className="w-chips">{[['pcs', 'By pieces'], ['taka', 'By taka']].map(([k, l]) => <button key={k} type="button" aria-pressed={sortBy === k} className={`x-chip ${sortBy === k ? 'on' : ''}`} onClick={() => setSortBy(k)}>{l}</button>)}</div>} />
        {cats.length === 0 ? <div className="x-empty">No online sale in this period</div> : <div className="wr-rank">{cats.map((c, i) => (
          <button key={c.name} type="button" aria-pressed={cat === c.name} className={cat === c.name ? 'on' : ''} onClick={() => pickCat(c.name)}>
            <span className="wr-rank-no">{i + 1}</span>
            <span className="wr-rank-name"><b>{c.name}</b><small>Top code {c.top.code} • {codesText(c.codes.length)}{c.back ? ` • ${fmtNum(c.back)} returned` : ''}</small></span>
            <span className="wr-rank-bar"><i style={{ width: `${totalNet > 0 ? Math.max(2, (c.net / totalNet) * 100) : 0}%` }} /></span>
            <span className="wr-rank-val"><b>{show(c.net)}</b><small>{totalNet > 0 ? `${Math.round((c.net / totalNet) * 100)}%` : ''}</small></span>
          </button>
        ))}</div>}
      </Card>
      <div ref={codesAt} className="wr-anchor">
        {chosen && <Card>
          <SectionHead icon={Shirt} title={`${cat}: sizes`} sub={`Every code of ${cat} together • ${fmtNum(chosen.qty)} sold • ${fmtNum(chosen.back)} returned`} right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setCat('all')}><X size={15} /> All categories</button>} />
          <SizeGrid rows={chosen.codes} />
        </Card>}
        <Card>
          <SectionHead icon={Banknote} title={cat === 'all' ? 'Codes, best first' : `${cat}: codes, best first`} sub="Click a code to see it size by size" />
          <div className="table-wrap w-full"><table className="erp-table w-stock wr-best"><thead><tr><th /><th className="num">#</th><th>Code</th><th>Category</th><th className="num">Sold</th><th className="num">Returned</th><th className="num">Net pieces</th><th className="num">Net sale</th><th>Best size</th><th className="num">In stock now</th></tr></thead>
            <tbody>{list.length === 0 ? <tr><td colSpan={10} className="empty">No online sale in this period</td></tr> : list.slice(0, shown).map((x, i) => {
              const on = open === x.key;
              return (
                <React.Fragment key={x.key}>
                  <tr className={`w-row ${on ? 'open' : ''}`} tabIndex={0} aria-expanded={on} onClick={() => setOpen(on ? null : x.key)} onKeyDown={e => { if (e.key === 'Enter') setOpen(on ? null : x.key); }}>
                    <td className="wr-chev"><ChevronRight size={16} /></td><td className="num"><span className={`wr-medal m${i + 1}`}>{i + 1}</span></td><td className="w-codecell">{x.code}</td><td>{name(x)}</td><td className="num">{fmtNum(x.online.qty)}</td><td className="num">{x.back.qty ? fmtNum(x.back.qty) : '·'}</td><td className="num w-total">{fmtNum(x.online.qty - x.back.qty)}</td><td className="num"><b>{money(x.online.value - x.back.value)}</b></td><td>{size(x)}</td><td className="num">{fmtNum(stockOf(x)?.stock || 0)}</td>
                  </tr>
                  {on && <tr className="wr-open"><td colSpan={10}><SizeGrid rows={[x]} /></td></tr>}
                </React.Fragment>
              );
            })}</tbody></table></div>
          {list.length > shown && <button type="button" className="btn btn-ghost w-more" onClick={() => setShown(shown + 50)}>Show 50 more, {fmtNum(list.length - shown)} left</button>}
        </Card>
      </div>
    </>
  );
}

// The warehouse's count and the courier's count of the same day, side by side, so a missing parcel shows at once
const CHECK_COURIERS = ['SteadFast', 'Pathao'];
function CourierCheck({ ws, from, to }) {
  const { getRecords, addRecord, updateRecord, deleteRecord, workDate, todayStr, currentUser, notify } = useERP();
  const brands = ws.map(w => w.brand);
  const got = getRecords('wh_cour_rcv');
  const [f, setF] = useState({ date: workDate, brand: brands[0], courier: CHECK_COURIERS[0], qty: '', note: '' });
  const [busy, setBusy] = useState(false);
  const formAt = useRef(null);
  useEffect(() => { setF(x => ({ ...x, brand: brands.includes(x.brand) ? x.brand : brands[0] })); }, [brands.join('|')]); // eslint-disable-line
  const sent = {};
  ws.forEach(w => courierSplit([w], from, to, 'day').rows.forEach(r => Object.entries(r.by).forEach(([c, v]) => { if (c) sent[`${r.key}|${w.brand}|${c}`] = v; })));
  const rcv = {};
  got.forEach(g => { if (g.date >= from && g.date <= to && brands.includes(g.brand)) rcv[`${g.date}|${g.brand}|${g.courier}`] = g; });
  const rows = [...new Set([...Object.keys(sent), ...Object.keys(rcv)])].sort((a, b) => b.localeCompare(a)).map(k => {
    const [date, brand, courier] = k.split('|');
    const s = sent[k]; const r = rcv[k];
    const gap = r ? Number(r.qty) - (s?.qty || 0) : null;
    const state = !r ? ['Courier count not entered', 'gray'] : gap === 0 ? ['Matches ✓', 'green'] : gap < 0 ? [`${fmtNum(-gap)} pcs missing at the courier`, 'red'] : [`${fmtNum(gap)} pcs more at the courier`, 'amber'];
    return { k, date, brand, courier, s, r, gap, state };
  });
  const tally = rows.reduce((a, x) => { a[x.state[1]] = (a[x.state[1]] || 0) + 1; return a; }, {});
  const ex = got.find(g => g.date === f.date && g.brand === f.brand && g.courier === f.courier);
  const whSent = sent[`${f.date}|${f.brand}|${f.courier}`]?.qty || 0;
  const save = async (e) => {
    e.preventDefault();
    const qty = Number(f.qty);
    if (f.qty === '' || !Number.isInteger(qty) || qty < 0) { notify('Write how many pieces the courier received'); return; }
    setBusy(true);
    const rec = { date: f.date, brand: f.brand, courier: f.courier, qty, note: f.note.trim(), by: currentUser.name, at: new Date().toISOString() };
    const ok = ex ? await updateRecord(ex._id, rec) : await addRecord('wh_cour_rcv', rec);
    setBusy(false);
    if (ok) { notify(ex ? 'Updated ✓' : 'Saved ✓', 'ok'); setF({ ...f, qty: '', note: '' }); }
  };
  const excel = () => downloadCsv(`courier-check-${from}-to-${to}.csv`, ['Date', 'Brand', 'Courier', 'Warehouse sent (pcs)', 'Orders', 'Courier received (pcs)', 'Gap', 'Status', 'Entered by', 'Note'], rows.map(x => [x.date, x.brand, x.courier, x.s?.qty || 0, x.s?.orders || 0, x.r ? x.r.qty : '', x.gap ?? '', x.state[0], x.r?.by || '', x.r?.note || '']));
  return (
    <>
      <div className="wr-check">
        <Card>
          <SectionHead icon={PackageCheck} title="Warehouse" sub="Counted by itself from the online orders given out" />
          <p className="wr-check-big"><b>{fmtNum(rows.reduce((a, x) => a + (x.s?.qty || 0), 0))}</b> pcs given to couriers in this period</p>
          <p className="w-muted">Every order entered on the Stock page with its courier is counted here on its day.</p>
        </Card>
        <Card>
          <SectionHead icon={Truck} title="Courier" sub="Enter what the courier says it received" />
          <form ref={formAt} className="wr-check-form" onSubmit={save}>
            <label><span>Date</span><input type="date" className="input" max={todayStr} value={f.date} onChange={e => e.target.value && setF({ ...f, date: e.target.value })} /></label>
            {brands.length > 1 && <label><span>Brand</span><select className="input" value={f.brand} onChange={e => setF({ ...f, brand: e.target.value })}>{brands.map(b => <option key={b}>{b}</option>)}</select></label>}
            <label><span>Courier</span><select className="input" value={f.courier} onChange={e => setF({ ...f, courier: e.target.value })}>{CHECK_COURIERS.map(c => <option key={c}>{c}</option>)}</select></label>
            <label><span>Pieces received</span><input type="number" min="0" step="1" inputMode="numeric" className="input" placeholder={ex ? String(ex.qty) : '0'} value={f.qty} onChange={e => setF({ ...f, qty: e.target.value })} /></label>
            <label className="wide"><span>Note</span><input className="input" placeholder="Optional" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
            <button type="submit" className="btn btn-primary" disabled={busy}>{ex ? 'Update' : 'Save'}</button>
          </form>
          <p className="wr-check-hint">Warehouse gave {f.courier} <b>{fmtNum(whSent)} pcs</b> for {f.brand} on {day(f.date, true)}.{ex ? ` Already entered: ${fmtNum(ex.qty)} pcs by ${ex.by}.` : ''}</p>
        </Card>
      </div>
      <Card>
        <SectionHead icon={CalendarDays} title="Warehouse and courier, day by day" sub={`${fmtNum(tally.green || 0)} match • ${fmtNum((tally.red || 0) + (tally.amber || 0))} with a gap • ${fmtNum(tally.gray || 0)} not entered yet`} right={<button type="button" className="btn btn-ghost btn-sm" disabled={!rows.length} onClick={excel}><Download size={15} /> Excel</button>} />
        {rows.length === 0 ? <div className="x-empty">Nothing given to a courier in this period</div> : (
          <div className="table-wrap wr-days"><table className="erp-table"><thead><tr><th>Date</th>{brands.length > 1 && <th>Brand</th>}<th>Courier</th><th className="num">Warehouse sent</th><th className="num">Courier received</th><th className="num">Gap</th><th>Status</th><th>Note</th>{currentUser.isBoss && <th />}</tr></thead>
            <tbody>{rows.map(x => <tr key={x.k} className={x.state[1] === 'red' ? 'wr-gap' : ''}><td style={{ whiteSpace: 'nowrap' }}><b>{day(x.date)}</b> <span className="w-muted">{weekday(x.date)}</span></td>{brands.length > 1 && <td>{x.brand}</td>}<td><span className={`wr-cour-tag ${x.courier}`}>{x.courier}</span></td><td className="num"><b>{fmtNum(x.s?.qty || 0)}</b> <small className="w-muted">({plural(x.s?.orders || 0, 'order', 'orders')})</small></td><td className="num">{x.r ? <b>{fmtNum(x.r.qty)}</b> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setF({ ...f, date: x.date, brand: x.brand, courier: CHECK_COURIERS.includes(x.courier) ? x.courier : f.courier }); formAt.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => formAt.current?.querySelector('input[type=number]')?.focus(), 400); }}>Enter</button>}</td><td className="num">{x.gap === null ? '·' : <b className={x.gap < 0 ? 'wr-bad' : x.gap > 0 ? 'wr-warn' : 'wr-good'}>{x.gap > 0 ? '+' : ''}{fmtNum(x.gap)}</b>}</td><td><span className={`wr-badge ${x.state[1]}`}>{x.state[0]}</span></td><td className="w-muted">{x.r ? `${x.r.note ? `${x.r.note} • ` : ''}${x.r.by}` : ''}</td>{currentUser.isBoss && <td>{x.r && <button type="button" className="x-icon-btn red" title="Delete the courier count (Boss only)" aria-label="Delete the courier count" onClick={() => deleteRecord(x.r._id)}><Trash2 size={14} /></button>}</td>}</tr>)}</tbody></table></div>
        )}
      </Card>
    </>
  );
}

// How many pieces and orders the warehouse gave to each courier: the period day by day, and the last 12 months
function CourierDispatch({ ws, from, to }) {
  const { todayStr } = useERP();
  const d = courierSplit(ws, from, to, 'day');
  const yStart = (() => { const [y, m] = todayStr.split('-').map(Number); const x = new Date(y, m - 12, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-01`; })();
  const mo = courierSplit(ws, yStart, todayStr, 'month');
  const all = d.couriers.reduce((a, c) => a + c.qty, 0);
  const cname = (c) => c || 'Not entered';
  const table = (split, label, first) => {
    const names = split.couriers.map(c => c.name);
    return split.rows.length === 0 ? <div className="x-empty">No online order in this period</div> : (
      <div className="table-wrap wr-days"><table className="erp-table"><thead><tr><th>{first}</th>{names.map(c => <th key={c} className="num">{cname(c)}</th>)}<th className="num">Total pieces</th><th className="num">Orders</th></tr></thead>
        <tbody>{split.rows.map(r => <tr key={r.key}><td style={{ whiteSpace: 'nowrap' }}>{label(r.key)}</td>{names.map(c => <td key={c} className="num">{r.by[c] ? <>{fmtNum(r.by[c].qty)} <small className="w-muted">({fmtNum(r.by[c].orders)})</small></> : '·'}</td>)}<td className="num"><b>{fmtNum(r.qty)}</b></td><td className="num">{fmtNum(r.orders)}</td></tr>)}</tbody>
        <tfoot><tr><td>Total</td>{split.couriers.map(c => <td key={c.name} className="num">{fmtNum(c.qty)} <small>({fmtNum(c.orders)})</small></td>)}<td className="num">{fmtNum(split.couriers.reduce((a, c) => a + c.qty, 0))}</td><td className="num">{fmtNum(split.rows.reduce((a, r) => a + r.orders, 0))}</td></tr></tfoot></table></div>
    );
  };
  return (
    <>
      <div className="wr-disp">{d.couriers.length === 0 ? <Card><div className="x-empty">No online order in this period</div></Card> : d.couriers.map(c => (
        <div key={c.name} className={`wr-disp-card ${c.name ? '' : 'none'}`}><span><Truck size={20} /></span><small>{cname(c.name)}</small><b><Count value={c.qty} /> pcs</b><em>{plural(c.orders, 'order', 'orders')} • {all ? Math.round((c.qty / all) * 100) : 0}%</em><i><u style={{ width: `${all ? (c.qty / all) * 100 : 0}%` }} /></i></div>
      ))}</div>
      <Card>
        <SectionHead icon={CalendarDays} title="Day by day" sub="Pieces given to each courier, orders in brackets" />
        {table(d, k => <><b>{day(k)}</b> <span className="w-muted">{weekday(k)}</span></>, 'Date')}
      </Card>
      <Card>
        <SectionHead icon={CalendarDays} title="Month by month" sub="The last 12 months, whatever period is chosen above" />
        {table(mo, k => <b>{new Date(`${k}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>, 'Month')}
      </Card>
    </>
  );
}

export function WarehouseReport({ view = 'overview', onView = () => {} }) {
  const { workDate, todayStr, currentUser } = useERP();
  const all = useWarehouse();
  const [brand, setBrand] = useState(() => pick('swerp_rep_brand', v => (BRANDS.includes(v) ? v : 'all')));
  const [kind, setKind] = useState(() => pick('swerp_rep_period', v => (PERIODS.some(p => p[0] === v) ? v : 'day')));
  const [end, setEnd] = useState(workDate);
  const [custom, setCustomRaw] = useState(() => pick('swerp_rep_custom', v => { try { const c = JSON.parse(v); return /^\d{4}-\d\d-\d\d$/.test(c?.from) && /^\d{4}-\d\d-\d\d$/.test(c?.to) ? c : null; } catch { return null; } }) || { from: addDays(workDate, -6), to: workDate });
  const setCustom = (c) => { setCustomRaw(c); keep('swerp_rep_custom', JSON.stringify(c)); };
  const [channel, setChannel] = useState('out');
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(150);
  const [sortBy, setSortBy] = useState('pcs');
  const table = useRef(null);
  useEffect(() => { setEnd(workDate); }, [workDate]);
  useEffect(() => { setShown(150); }, [channel, q, brand, kind, end]);

  const ws = (brand === 'all' ? BRANDS : [brand]).map(b => all.of(b));
  const p = periodOf(kind, end, custom, todayStr);
  const { r, before, week } = useMemo(() => ({ r: buildReport(ws, p.from, p.to), before: buildReport(ws, p.prevFrom, p.prevTo), week: kind === 'day' ? buildReport(ws, addDays(p.to, -6), p.to) : null }), [ws[0].moves, ws[ws.length - 1].moves, brand, p.from, p.to, kind]); // eslint-disable-line
  const t = r.total;
  const inStock = ws.reduce((a, w) => a + w.rows.reduce((b, x) => b + x.stock, 0), 0);
  const period = kind === 'month' ? new Date(`${p.from}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : p.from === p.to ? `${weekday(p.to)}, ${day(p.to, true)}` : `${day(p.from, p.from.slice(0, 4) !== p.to.slice(0, 4))} – ${day(p.to, true)}`;
  useEffect(() => {
    const t = setTimeout(() => {
      const q = `from=${p.from}&to=${p.to}`;
      cxFetch(q).catch(() => {});
      if (daysIn(p.from, p.to) <= 62) cxFetch(`${q}&list=1`).catch(() => {});
      if (daysIn(p.from, p.to) <= 31) cxFetch(`${q}&daily=1`).catch(() => {});
    }, view === 'courier' ? 0 : 800);
    return () => clearTimeout(t);
  }, [p.from, p.to]); // eslint-disable-line
  const step = (dir) => { if (kind === 'month') { const [y, m] = end.split('-').map(Number); const d = new Date(y, m - 1 + dir, 1); setEnd(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`); } else setEnd(addDays(end, dir * { day: 1, week: 7, half: 15 }[kind])); };
  const last = p.to >= todayStr;
  // Quick choices for the first and second half of the month
  const half = (() => { const [y, m] = end.split('-').map(Number); const lastDay = new Date(y, m, 0).getDate(); const mm = `${y}-${String(m).padStart(2, '0')}`; const short = new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' }); return [[`1–15 ${short}`, `${mm}-01`, `${mm}-15`], [`16–${lastDay} ${short}`, `${mm}-16`, `${mm}-${lastDay}`]].map(([l, f, t2]) => [l, f, t2 > todayStr ? todayStr : t2]).filter(([, f]) => f <= todayStr); })();
  const change = before.net > 0 ? Math.round(((r.net - before.net) / before.net) * 100) : null;
  const show = (ch) => { setChannel(ch); setQ(''); requestAnimationFrame(() => table.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };

  // Codes of the chosen channel: brand, then category, then code
  const order = (list) => [...list].sort((a, b) => BRANDS.indexOf(a.brand) - BRANDS.indexOf(b.brand) || ws[0].byCategory(a, b));
  const s = normCode(q);
  const inChannel = (ch) => order(r.rows.filter(x => (ch === 'out' ? x.out.qty || x.online.qty || x.back.qty : x[ch].qty)));
  const rows = inChannel(channel).filter(x => !s || x.code.includes(s) || normCode(pName(x.product)).includes(s));
  const cols = sortSizes([...ws[0].baseSizes, ...sizesOfRows(rows, channel)], ws[0].baseSizes);
  const name = (x) => `${brand === 'all' ? `${x.brand} • ` : ''}${pName(x.product)}`;
  const split = channel === 'out';
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const net = (x) => x.online.value - x.back.value;
  const tail = (list) => (split
    ? [sum(list, x => x.out.qty), sum(list, x => x.online.qty), sum(list, x => x.shop.qty), sum(list, x => x.office.qty), sum(list, x => x.other.qty), sum(list, x => x.back.qty)]
    : [sum(list, x => x[channel].qty)]);
  const tailHead = split ? ['Total out', 'Online', 'Shops', 'Head office', 'Others', 'Returned'] : ['Pieces'];
  const worth = (x) => (split ? net(x) : x[channel].value);
  const worthHead = split ? 'Net online sale' : channel === 'online' ? 'Sale' : 'Worth';
  const dash = (v) => (v ? fmtNum(v) : '·');

  const cards = [
    ['Net sale', money(r.net), change === null ? 'Online sale minus returns' : `${change >= 0 ? '+' : ''}${fmtNum(change)}% than ${{ day: 'the day before', week: 'last week', half: 'the 15 days before', month: 'last month' }[kind] || 'before'}`, Banknote, 'green', 'out'],
    ['Online sale', money(t.online.value), `${pcs(t.online.qty)} in ${plural(r.orders, 'order', 'orders')}`, ShoppingCart, 'blue', 'online'],
    ['Returned', money(t.back.value), `${pcs(t.back.qty)}${r.damaged ? `, ${fmtNum(r.damaged)} damaged` : ''}`, Undo2, 'red', 'back'],
    ['Cancelled orders', fmtNum(r.cancelled), `${pcs(r.cancelledQty)} back in stock`, Ban, 'gray', null],
    ['To shops', pcs(t.shop.qty), t.shop.value ? `worth ${money(t.shop.value)}` : 'From the warehouse', Store, 'amber', 'shop'],
    ['Head office', pcs(t.office.qty), 'Not yet come back', Building2, 'pink', 'office'],
    ['Others', pcs(t.other.qty), 'Guests, gifts, staff', Gift, 'gray', 'other'],
    ['Received', pcs(t.in.qty), `${fmtNum(inStock)} in stock now`, PackageCheck, 'green', 'in'],
  ];

  // The same tables for paper and Excel
  const codeRows = (list, ch, sizes, tails, value) => {
    const out = [];
    list.forEach((x, i) => {
      if (i === 0 || name(list[i - 1]) !== name(x)) out.push({ group: name(x) });
      out.push({ cells: [x.code, ...sizes.map(z => x[ch].sizes[z] || ''), ...tails(x), money(value(x))] });
      if (i === list.length - 1 || name(list[i + 1]) !== name(x)) { const g = list.filter(y => name(y) === name(x)); if (g.length > 1) out.push({ sub: true, cells: ['Total', ...sizes.map(z => sum(g, y => y[ch].sizes[z] || 0) || ''), ...tails(g), money(sum(g, value))] }); }
    });
    return out;
  };
  const paper = () => {
    const list = inChannel('out');
    const sizes = sortSizes(sizesOfRows(list, 'out'), ws[0].baseSizes);
    const tails = (x) => { const g = Array.isArray(x) ? x : [x]; return ['out', 'online', 'shop', 'office', 'other', 'back'].map(k => sum(g, y => y[k].qty) || ''); };
    printPage(reportPage({
      title: `Warehouse report${brand === 'all' ? '' : ` — ${brand}`}`, period: `${PERIODS.find(x => x[0] === kind)[1].replace('Choose dates', '')} ${period}`.trim(), logo: brand === BRANDS[1] ? '' : `${window.location.origin}/brand/logo-dark.png`,
      made: `Printed ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} by ${currentUser.name}`,
      summary: cards.map(c => [c[0], c[1]]),
      tables: [
        { title: 'Couriers (online sale)', head: ['Courier', 'Orders', 'Pieces', 'Returned', 'Sale'], rows: r.couriers.map(c => ({ cells: [c.name || 'Not entered', fmtNum(c.orders), fmtNum(c.qty), fmtNum(c.back), money(c.value)] })), foot: ['Total', fmtNum(r.orders), fmtNum(t.online.qty), fmtNum(sum(r.couriers, c => c.back)), money(t.online.value)] },
        { title: 'Shops, head office and others', left: 2, head: ['Where', 'Name', 'Pieces'], rows: r.places.map(x => ({ cells: [WHERE[x.channel], en(x.name) || '—', fmtNum(x.qty)] })) },
        { title: 'Products that went out, size by size', head: ['Code', ...sizes.map(sizeLabel), 'Total out', 'Online', 'Shops', 'H. office', 'Others', 'Returned', 'Net online sale'], rows: codeRows(list, 'out', sizes, tails, net), foot: [`Total, ${codesText(list.length)}`, ...sizes.map(z => fmtNum(sum(list, x => x.out.sizes[z] || 0))), ...tails(list).map(v => fmtNum(v || 0)), money(r.net)] },
        ...(p.from === p.to ? [] : [{ title: 'Day by day', head: ['Date', 'Orders', 'Online', 'Shops', 'H. office', 'Others', 'Returned', 'Net sale'], rows: r.days.map(d => ({ cells: [day(d.date), fmtNum(d.orders), fmtNum(d.online.qty), fmtNum(d.shop.qty), fmtNum(d.office.qty), fmtNum(d.other.qty), fmtNum(d.back.qty), money(net(d))] })), foot: ['Total', fmtNum(r.orders), fmtNum(t.online.qty), fmtNum(t.shop.qty), fmtNum(t.office.qty), fmtNum(t.other.qty), fmtNum(t.back.qty), money(r.net)] }]),
      ],
    }));
  };
  const best = () => r.rows.filter(x => x.online.qty).sort((a, b) => (sortBy === 'taka' ? (b.online.value - b.back.value) - (a.online.value - a.back.value) : (b.online.qty - b.back.qty) - (a.online.qty - a.back.qty)));
  const excelBest = () => downloadCsv(`best-sellers-${p.from}-to-${p.to}.csv`, ['Rank', 'Brand', 'Category', 'Code', 'Sold', 'Returned', 'Net pieces', 'Net sale (Tk)'], best().map((x, i) => [i + 1, x.brand, pName(x.product), x.code, x.online.qty, x.back.qty, x.online.qty - x.back.qty, Math.round(x.online.value - x.back.value)]));
  const paperBest = () => {
    const list = best();
    const cats = Object.values(list.reduce((a, x) => { const k = name(x); const c = a[k] = a[k] || { k, qty: 0, value: 0, n: 0 }; c.qty += x.online.qty - x.back.qty; c.value += x.online.value - x.back.value; c.n += 1; return a; }, {})).sort((a, b) => (sortBy === 'taka' ? b.value - a.value : b.qty - a.qty));
    printPage(reportPage({
      title: `Best sellers${brand === 'all' ? '' : ` — ${brand}`}`, period, logo: brand === BRANDS[1] ? '' : `${window.location.origin}/brand/logo-dark.png`,
      made: `Printed ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} by ${currentUser.name}`,
      summary: [['Online sale', money(t.online.value)], ['Pieces sold', fmtNum(t.online.qty)], ['Returned', fmtNum(t.back.qty)], ['Net sale', money(r.net)]],
      tables: [
        { title: 'Categories', head: ['#', 'Category', 'Codes', 'Net pieces', 'Net sale'], left: 2, rows: cats.map((c, i) => ({ cells: [i + 1, c.k, c.n, fmtNum(c.qty), money(c.value)] })) },
        { title: 'Codes, best first', head: ['#', 'Code', 'Category', 'Sold', 'Returned', 'Net pieces', 'Net sale'], left: 3, rows: list.map((x, i) => ({ cells: [i + 1, x.code, name(x), fmtNum(x.online.qty), fmtNum(x.back.qty), fmtNum(x.online.qty - x.back.qty), money(x.online.value - x.back.value)] })) },
      ],
    }));
  };
  const excel = () => downloadCsv(`warehouse-report-${p.from}-to-${p.to}.csv`, ['Brand', 'Category', 'Code', ...cols.map(sizeLabel), ...tailHead, `${worthHead} (Tk)`], rows.map(x => [x.brand, pName(x.product), x.code, ...cols.map(z => x[channel].sizes[z] || ''), ...tail([x]), Math.round(worth(x))]));

  return (
    <div className="wr">
      <section className="wr-top">
        <div className="wr-head">
          <div><h2>{REPORT_VIEWS.find(v => v[0] === view)[2]}</h2><p>{period}</p></div>
          <div className="wr-pills" role="group" aria-label="Brand">{[['all', 'Both brands'], ...BRANDS.map(b => [b, b])].map(([k, l]) => <button key={k} type="button" aria-pressed={brand === k} className={brand === k ? 'on' : ''} onClick={() => { setBrand(k); keep('swerp_rep_brand', k); }}>{l}</button>)}</div>
        </div>
        <nav className="wr-views" aria-label="Reports">{REPORT_VIEWS.map(([k, l]) => <button key={k} type="button" aria-current={view === k ? 'page' : undefined} className={view === k ? 'on' : ''} onClick={() => onView(k)}>{l}</button>)}</nav>
        <div className="wr-head">
          <div className="wr-pills" role="group" aria-label="Period">{PERIODS.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); keep('swerp_rep_period', k); }}>{l}</button>)}</div>
          {kind === 'custom'
            ? <div className="wr-dates"><input type="date" className="input" aria-label="From" max={todayStr} value={custom.from} onChange={e => e.target.value && setCustom({ ...custom, from: e.target.value })} /><span>to</span><input type="date" className="input" aria-label="To" max={todayStr} value={custom.to} onChange={e => e.target.value && setCustom({ ...custom, to: e.target.value })} />{half.map(([l, f, t2]) => <button key={l} type="button" className="wr-half" onClick={() => setCustom({ from: f, to: t2 })}>{l}</button>)}</div>
            : <div className="wr-step"><button type="button" aria-label="Earlier" onClick={() => step(-1)}><ChevronLeft size={18} /></button><b>{period}</b><button type="button" aria-label="Later" disabled={last} onClick={() => step(1)}><ChevronRight size={18} /></button></div>}
          {(view === 'overview' || view === 'sales') && <div className="wr-acts"><button type="button" onClick={view === 'sales' ? paperBest : paper}><Printer size={16} /> Print / PDF</button><button type="button" onClick={view === 'sales' ? excelBest : excel}><Download size={16} /> Excel</button></div>}
        </div>
        {view === 'overview' && <div className="wr-cards">{cards.map(([label, value, sub, Icon, tone, ch]) => {
          const body = <><span className={`wr-ic ${tone}`}><Icon size={23} /></span><span><small>{label}</small><b>{value}</b><em>{sub}</em></span></>;
          return ch ? <button key={label} type="button" onClick={() => show(ch)}>{body}</button> : <div key={label}>{body}</div>;
        })}</div>}
      </section>

      {view === 'courier' && <div className="wr-stack"><CourierBoard brands={brand === 'all' ? BRANDS : [brand]} from={p.from} to={p.to} ws={ws} /></div>}
      {view === 'sales' && <div className="wr-stack"><BestSellers r={r} ws={ws} name={name} sortBy={sortBy} setSortBy={setSortBy} /></div>}
      {view === 'dispatch' && <div className="wr-stack"><CourierCheck ws={ws} from={p.from} to={p.to} /><CourierDispatch ws={ws} from={p.from} to={p.to} /></div>}
      {view === 'overview' && <>
      {r.noPrice.length > 0 && <div className="wr-note"><AlertTriangle size={17} /><span>No price is set for <b>{r.noPrice.slice(0, 6).join(', ')}{r.noPrice.length > 6 ? ` and ${r.noPrice.length - 6} more` : ''}</b>, so their sale counts as ৳0. Set it with Edit on the Stock page and this report corrects itself.</span></div>}

      <div className="wr-two">
        <Card>
          <SectionHead title={kind === 'day' ? 'Online sale, last 7 days' : 'Online sale by day'} sub="Pieces" right={<div className="w-legend"><span><i className="in" />Sold</span><span><i className="out" />Returned</span></div>} />
          <DayChart r={week || r} from={week ? addDays(p.to, -6) : p.from} to={p.to} />
        </Card>
        <Card>
          <SectionHead icon={Truck} title="Couriers" sub="Which courier took how much of the online sale" />
          {r.couriers.length === 0 ? <div className="x-empty">No online sale in this period</div> : (
            <div className="table-wrap"><table className="erp-table wr-cour"><thead><tr><th>Courier</th><th className="num">Orders</th><th className="num">Pieces</th><th className="num">Returned</th><th className="num">Sale</th></tr></thead>
              <tbody>{r.couriers.map(c => <tr key={c.name}><td><b className={c.name ? '' : 'w-muted'}>{c.name || 'Not entered'}</b><i><span style={{ width: `${t.online.qty ? (c.qty / t.online.qty) * 100 : 0}%` }} /></i></td><td className="num">{fmtNum(c.orders)}</td><td className="num"><b>{fmtNum(c.qty)}</b></td><td className="num">{fmtNum(c.back)}</td><td className="num">{money(c.value)}</td></tr>)}</tbody>
              {r.couriers.length > 1 && <tfoot><tr><td>Total</td><td className="num">{fmtNum(r.orders)}</td><td className="num">{fmtNum(t.online.qty)}</td><td className="num">{fmtNum(sum(r.couriers, c => c.back))}</td><td className="num">{money(t.online.value)}</td></tr></tfoot>}</table></div>
          )}
        </Card>
      </div>

      <div ref={table} className="wr-anchor">
        <Card>
          <SectionHead icon={Shirt} title="Products, size by size" sub={split ? 'Every code that went out, and what came back' : `Codes: ${CHANNELS.find(c => c[0] === channel)[1].toLowerCase()}`} right={<div className="search-box"><Search size={15} /><input className="input" placeholder="Search a code…" value={q} onChange={e => setQ(e.target.value)} /></div>} />
          <div className="w-chips wr-chan">{CHANNELS.map(([k, l]) => <button key={k} type="button" aria-pressed={channel === k} className={`x-chip ${channel === k ? 'on' : ''}`} onClick={() => setChannel(k)}>{l} <b>{fmtNum(t[k].qty)}</b></button>)}</div>
          <div className="table-wrap w-full">
            <table className="erp-table w-stock">
              <thead><tr><th>Code</th>{cols.map(c => <th key={c} className="w-c">{sizeLabel(c)}</th>)}{tailHead.map(h => <th key={h} className="num">{h}</th>)}<th className="num">{worthHead}</th></tr></thead>
              <tbody>{rows.length === 0 ? <tr><td colSpan={cols.length + tailHead.length + 2} className="empty">{s ? 'No code found' : 'Nothing in this period'}</td></tr> : rows.slice(0, shown).map((x, i) => {
                const first = i === 0 || name(rows[i - 1]) !== name(x);
                const group = first ? rows.filter(y => name(y) === name(x)) : null;
                return (
                  <React.Fragment key={x.key}>
                    {first && <tr className="wr-cat"><td>{name(x)}</td>{cols.map(c => <td key={c} className="w-c">{dash(sum(group, y => y[channel].sizes[c] || 0))}</td>)}{tail(group).map((v, k) => <td key={k} className="num">{dash(v)}</td>)}<td className="num">{money(sum(group, worth))}</td></tr>}
                    <tr><td className="w-codecell">{x.code}</td>{cols.map(c => <td key={c} className="w-c">{x[channel].sizes[c] ? <span className="w-cell plain">{fmtNum(x[channel].sizes[c])}</span> : <span className="w-cell none">·</span>}</td>)}{tail([x]).map((v, k) => <td key={k} className={`num ${k === 0 ? 'w-total' : ''}`}>{dash(v)}</td>)}<td className="num">{money(worth(x))}</td></tr>
                  </React.Fragment>
                );
              })}</tbody>
              {rows.length > 0 && <tfoot><tr><td>Total, {codesText(rows.length)}</td>{cols.map(c => <td key={c} className="w-c">{fmtNum(sum(rows, x => x[channel].sizes[c] || 0))}</td>)}{tail(rows).map((v, k) => <td key={k} className={`num ${k === 0 ? 'w-total' : ''}`}>{fmtNum(v)}</td>)}<td className="num">{money(sum(rows, worth))}</td></tr></tfoot>}
            </table>
          </div>
          {rows.length > shown && <button type="button" className="btn btn-ghost w-more" onClick={() => setShown(shown + 150)}>Show 150 more, {fmtNum(rows.length - shown)} left</button>}
        </Card>
      </div>

      <div className={p.from === p.to ? '' : 'wr-two wide'}>
        {p.from !== p.to && <Card>
          <SectionHead icon={CalendarDays} title="Day by day" sub="Click a day to open its report" />
          {r.days.length === 0 ? <div className="x-empty">Nothing in this period</div> : <div className="table-wrap wr-days"><table className="erp-table"><thead><tr><th>Date</th><th className="num">Orders</th><th className="num">Online</th><th className="num">Shops</th><th className="num">Head office</th><th className="num">Others</th><th className="num">Returned</th><th className="num">Net sale</th></tr></thead>
            <tbody>{[...r.days].reverse().map(d => <tr key={d.date} className="w-row" tabIndex={0} onClick={() => { setKind('day'); setEnd(d.date); }} onKeyDown={e => { if (e.key === 'Enter') { setKind('day'); setEnd(d.date); } }}><td style={{ whiteSpace: 'nowrap' }}><b>{day(d.date)}</b> <span className="w-muted">{weekday(d.date)}</span></td><td className="num">{dash(d.orders)}</td><td className="num"><b>{dash(d.online.qty)}</b></td><td className="num">{dash(d.shop.qty)}</td><td className="num">{dash(d.office.qty)}</td><td className="num">{dash(d.other.qty)}</td><td className="num">{dash(d.back.qty)}</td><td className="num"><b>{money(net(d))}</b></td></tr>)}</tbody></table></div>}
        </Card>}
        <Card>
          <SectionHead icon={MapPin} title="Shops, head office and others" sub="Where the other pieces went" />
          {r.places.length === 0 ? <div className="x-empty">Nothing went there in this period</div> : <div className="wr-places">{r.places.map(x => <div key={`${x.channel}${x.name}`}><span>{WHERE[x.channel]}</span><b>{en(x.name) || '—'}</b><strong><Count value={x.qty} /> pcs</strong></div>)}</div>}
        </Card>
      </div>
      </>}
    </div>
  );
}

export const REPORT_CSS = `
  .wr-top { padding: 26px 28px 28px; margin-bottom: 18px; border-radius: 34px; color: #fff; background: linear-gradient(120deg, #2F5FA8 0%, #4272B9 100%); box-shadow: 0 24px 48px -28px rgba(10,24,48,.8); }
  .wr-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 16px; } .wr-head h2 { margin: 0; font-size: 30px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; color: #fff; } .wr-head p { margin: 3px 0 0; font-size: 15px; color: #E3EDFB; }
  .wr-pills { display: flex; gap: 4px; padding: 5px; border-radius: 16px; background: rgba(12,32,66,.28); flex-wrap: wrap; } .wr-pills button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 12px; background: transparent; color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; transition: background .2s; } .wr-pills button:hover { background: rgba(255,255,255,.14); } .wr-pills button.on { background: #fff; color: #1F4B8F; }
  .wr-step { display: flex; align-items: center; gap: 8px; } .wr-step b { min-width: 150px; text-align: center; font-size: 15px; } .wr-step button { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 12px; background: rgba(255,255,255,.16); color: #fff; cursor: pointer; } .wr-step button:hover { background: rgba(255,255,255,.28); } .wr-step button:disabled { opacity: .4; cursor: default; }
  .wr-dates { display: flex; align-items: center; gap: 8px; } .wr-dates .input { width: 150px; }
  .wr-acts { display: flex; gap: 8px; } .wr-acts button { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 18px; border: 0; border-radius: 14px; background: #fff; color: #1F4B8F; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; } .wr-acts button + button { background: rgba(255,255,255,.16); color: #fff; } .wr-acts button:hover { filter: brightness(.96); }
  .wr-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; } .wr-cards > * { display: flex; align-items: center; gap: 14px; min-width: 0; padding: 18px; border: 0; border-radius: 22px; background: #fff; color: var(--text-strong); font: inherit; text-align: left; } .wr-cards button { cursor: pointer; transition: transform .25s var(--ease), box-shadow .25s; } .wr-cards button:hover { transform: translateY(-3px); box-shadow: 0 16px 28px -16px rgba(8,24,54,.7); }
  .wr-cards small { display: block; font-size: 14px; color: #475569; } .wr-cards b { display: block; font-family: var(--font-num); font-size: 23px; line-height: 1.25; font-variant-numeric: tabular-nums; white-space: nowrap; } .wr-cards em { display: block; font-style: normal; font-size: 12.5px; color: #5B6B80; } .wr-cards > * > span:last-child { min-width: 0; }
  .wr-ic { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; } .wr-ic.green { background: #DFF5E6; color: #15803D; } .wr-ic.blue { background: #DDEAFE; color: #1D4ED8; } .wr-ic.red { background: #FDE3E3; color: #C0262D; } .wr-ic.gray { background: #E8EDF3; color: #475569; } .wr-ic.amber { background: #FCEBCB; color: #9A5B05; } .wr-ic.pink { background: #FBE1EC; color: #B01657; }
  .wr-note { display: flex; align-items: center; gap: 12px; padding: 13px 18px; margin-bottom: 18px; border: 1px solid #F2DA9A; border-radius: 18px; background: #FFF8E6; color: #6B4700; font-size: 14px; } .wr-note svg { flex: none; }
  .wr-two { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 16px; margin-bottom: 18px; } .wr-two > .card { margin: 0; } .wr-anchor { scroll-margin-top: 90px; margin-bottom: 18px; }
  .wr-two.wide { grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); } .wr-days thead th { position: sticky; top: 0; z-index: 1; background: #F8FAFC; } .wr .w-day em span { white-space: nowrap; }
  .wr-cour td:first-child { min-width: 120px; } .wr-cour i { display: block; height: 5px; margin-top: 6px; border-radius: 5px; background: #E7EDF6; overflow: hidden; } .wr-cour i span { display: block; height: 100%; border-radius: 5px; background: #2F6BD0; }
  .wr .erp-table th, .wr .erp-table td { padding-left: 10px; padding-right: 10px; } .wr-chan { margin-bottom: 14px; } .wr tfoot td { font-weight: 800; background: #E9EEF5; }
  .wr-cat td { background: #E3EDFB !important; color: #1E3A63; font-weight: 800; font-size: 14px; } .wr-days { max-height: 420px; overflow: auto; }
  .wr-places > div { display: grid; grid-template-columns: 100px 1fr auto; gap: 12px; align-items: center; padding: 13px 4px; border-bottom: 1px solid #EEF2F7; font-size: 14.5px; } .wr-places span:first-child { color: var(--muted); font-size: 13.5px; } .wr-places strong { font-family: var(--font-num); } .wr-places strong span { color: inherit !important; font-size: inherit !important; }
  .wr-sf { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; } .wr-sf.one { grid-template-columns: minmax(0, 1fr); } .wr-sf-brand { padding: 16px 18px; border: 1px solid var(--border); border-radius: 20px; background: #FAFBFD; }
  .wr-sf-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; font-size: 15.5px; } .wr-sf-head small { font-weight: 500; font-size: 13.5px; color: var(--muted); } .wr-sf-head span { font-size: 13.5px; color: var(--muted); } .wr-sf-head span b { color: #15803D; font-size: 15px; }
  .wr-sf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; } .wr-sf-o { padding: 12px 14px; border-radius: 16px; background: #fff; border: 1px solid var(--border); } .wr-sf-o small { display: block; font-size: 13px; color: var(--muted); } .wr-sf-o b { display: block; font-family: var(--font-num); font-size: 24px; line-height: 1.25; } .wr-sf-o em { font-style: normal; font-size: 12.5px; color: var(--muted); }
  .wr-sf-o.green b { color: #15803D; } .wr-sf-o.amber b { color: #9A5B05; } .wr-sf-o.red b { color: #C0262D; } .wr-sf-o.blue b { color: #1D4ED8; }
  .wr-sf-now { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 12px; font-size: 13.5px; color: var(--muted); } .wr-sf-now b { color: var(--text-strong); } .wr-sf-off { padding: 14px; border-radius: 14px; background: #F1F4F8; color: #475569; font-weight: 600; } .wr-sf-off.bad { background: #FDECEC; color: #A11919; }
  .wr-views { display: flex; gap: 6px; padding: 6px; margin: -4px 0 16px; border-radius: 18px; background: rgba(12,32,66,.28); overflow-x: auto; } .wr-views button { flex: 1 0 auto; min-height: 46px; padding: 0 18px; border: 0; border-radius: 13px; background: transparent; color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; white-space: nowrap; } .wr-views button:hover { background: rgba(255,255,255,.14); } .wr-views button.on { background: #fff; color: #1F4B8F; box-shadow: 0 10px 20px -12px rgba(0,0,0,.6); }
  .wr-half { min-height: 40px; padding: 0 12px; border: 0; border-radius: 12px; background: rgba(255,255,255,.16); color: #fff; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; } .wr-half:hover { background: rgba(255,255,255,.28); }
  .wr-stack > .card { margin-bottom: 18px; } .wr-good { color: #15803D; } .wr-warn { color: #9A5B05; } .wr-bad { color: #C0262D; } .wr-zero td { color: #94A3B8; background: #FAFBFC; }
  .wr-h3 { display: flex; align-items: center; gap: 12px; margin: 6px 0 14px; font-size: 19px; color: var(--text-strong); } .wr-h3 span { padding: 6px 14px; border-radius: 999px; font-size: 14px; font-weight: 800; color: #fff; } .wr-h3 .sf { background: #16A34A; } .wr-h3 .pa { background: #E11D48; }
  .wr-cgroup { margin-bottom: 8px; } .wr-panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 16px; margin-bottom: 20px; }
  .wr-panel { --c: #16A34A; display: grid; gap: 14px; padding: 18px 20px; border: 1.5px solid var(--border); border-radius: 26px; background: #fff; font: inherit; text-align: left; cursor: pointer; box-shadow: 0 16px 34px -26px rgba(15,37,71,.5); transition: transform .25s var(--ease), box-shadow .25s, border-color .2s; } .wr-panel.pathao { --c: #E11D48; }
  .wr-panel:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--c) 45%, #fff); } .wr-panel.on { border-color: var(--c); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 18%, transparent), 0 22px 40px -24px var(--c); background: linear-gradient(170deg, #fff 55%, color-mix(in srgb, var(--c) 7%, #fff)); }
  .wr-panel-top { display: flex; align-items: center; gap: 12px; } .wr-panel-top > span:nth-child(2) { flex: 1; } .wr-panel-top b { display: block; font-size: 17px; color: var(--text-strong); } .wr-panel-top small { font-size: 13px; font-weight: 700; color: var(--c); } .wr-panel-go { color: #94A3B8; transition: transform .2s; } .wr-panel.on .wr-panel-go { color: var(--c); transform: rotate(90deg); }
  .wr-panel-nums { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; } .wr-panel-nums > span { padding: 10px 10px; border-radius: 14px; background: #F6F8FB; } .wr-panel-nums small { display: block; font-size: 11.5px; color: #5B6B80; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .wr-panel-nums b { display: block; font-family: var(--font-num); font-size: 20px; color: var(--text-strong); }
  .wr-panel-nums .g b { color: #15803D; } .wr-panel-nums .r b { color: #C0262D; } .wr-panel-nums .b b { color: #1D4ED8; } .wr-panel-nums .rr { background: #fff; border: 1.5px dashed #CBD5E1; } .wr-panel-nums .rr.good b { color: #15803D; } .wr-panel-nums .rr.warn b { color: #9A5B05; } .wr-panel-nums .rr.bad b { color: #C0262D; }
  .wr-panel-msg { padding: 14px; border-radius: 14px; background: #F1F4F8; color: #475569; font-weight: 600; } .wr-panel-msg.bad { background: #FDECEC; color: #A11919; }
  .wr-detail { padding-top: 6px; border-top: 2px dashed #D5DEEA; }
  .wr-kb-now button { display: inline-flex; align-items: center; gap: 5px; min-height: 36px; padding: 0 14px; border: 1.5px solid #DCE3EC; border-radius: 999px; background: #fff; color: #334155; font: inherit; font-size: 13.5px; cursor: pointer; transition: border-color .2s, background .2s, transform .2s; } .wr-kb-now button b { color: var(--text-strong); } .wr-kb-now button:hover:not(:disabled) { border-color: #2F6BD0; background: #EEF4FD; transform: translateY(-1px); } .wr-kb-now button:disabled { cursor: default; background: #F1F5F9; border-color: transparent; }
  .wr-cx-bar { display: flex; justify-content: flex-end; align-items: center; gap: 12px; margin: -4px 0 12px; font-size: 13.5px; color: #475569; } .wr-cx-bar .busy::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 7px; border-radius: 50%; background: #2F6BD0; animation: wrPulse 1s ease-in-out infinite; } @keyframes wrPulse { 50% { opacity: .25; } }
  .wr-cx-bar button { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 14px; border: 1.5px solid #CBD5E1; border-radius: 12px; background: #fff; color: #1F4B8F; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; } .wr-cx-bar button:disabled { opacity: .55; cursor: default; }
  .wr-panel-hint { font-style: normal; font-size: 12.5px; font-weight: 700; color: #94A3B8; white-space: nowrap; } .wr-panel.on .wr-panel-hint { color: var(--c); }
  .wr-dtabs { position: sticky; top: 64px; z-index: 3; display: flex; flex-wrap: wrap; gap: 6px; padding: 6px; margin: 8px 0 16px; border-radius: 18px; background: rgba(241,245,249,.94); backdrop-filter: blur(6px); box-shadow: 0 10px 24px -20px rgba(15,37,71,.6); }
  .wr-dtabs button { --c: #16A34A; display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 13px; background: transparent; color: #334155; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; } .wr-dtabs button.pathao { --c: #E11D48; } .wr-dtabs button i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); } .wr-dtabs button:hover { background: #fff; } .wr-dtabs button.on { background: #fff; color: var(--text-strong); box-shadow: 0 0 0 2px var(--c), 0 8px 18px -12px var(--c); }
  .wr-list-acts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .wr-fine { margin: -4px 0 12px; font-size: 13px; color: #5B6B80; }
  .wr-now-on { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; margin-bottom: 12px; border-radius: 14px; background: #EEF4FD; border: 1.5px solid #BFD4F4; color: #1E3A63; font-size: 14.5px; }
  .wr-badge.green.soft { background: #fff; border: 1px solid #86EFAC; }
  .wr-mini-acts { display: flex; gap: 6px; } .wr-mini-acts button { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border: 1.5px solid #CBD5E1; border-radius: 11px; background: #fff; color: #1F4B8F; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; } .wr-mini-acts button:hover { background: #EEF4FD; border-color: #93B4E6; }
  .wr-szgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; padding: 4px 0; } .wr-szgrid > div { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px 8px; padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid #E2E8F0; box-shadow: 0 10px 22px -20px rgba(15,37,71,.6); } .wr-szgrid > div.best { border-color: #16A34A; }
  .wr-szgrid > div > b { grid-column: 1 / -1; font-size: 16px; color: var(--text-strong); } .wr-szbar { grid-column: 1 / -1; height: 6px; border-radius: 6px; background: #EEF2F6; overflow: hidden; } .wr-szbar i { display: block; height: 100%; border-radius: 6px; background: #16A34A; } .wr-szgrid small { display: block; font-size: 11px; color: #64748B; } .wr-szgrid strong { font-family: var(--font-num); font-size: 15px; color: var(--text-strong); } .wr-szgrid strong.r { color: #C0262D; } .wr-szgrid strong.z { color: #94A3B8; }
  .wr-check { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 16px; margin-bottom: 18px; } .wr-check > .card { margin: 0; } .wr-check-big { margin: 4px 0 8px; font-size: 15px; color: #334155; } .wr-check-big b { font-family: var(--font-num); font-size: 34px; color: var(--text-strong); margin-right: 4px; }
  .wr-check-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; } .wr-check-form label { display: grid; gap: 5px; min-width: 130px; flex: 1 1 130px; font-size: 13px; font-weight: 700; color: #475569; } .wr-check-form label.wide { flex: 2 1 200px; } .wr-check-form .btn { min-height: 44px; padding: 0 26px; } .wr-check-hint { margin: 12px 0 0; font-size: 13.5px; color: #475569; }
  .wr-gap td { background: #FFF5F5; } .wr-h3 .all { background: #2F5FA8; } .wr-cour-tag { display: inline-block; padding: 3px 9px; border-radius: 8px; font-size: 12px; font-weight: 800; background: #DCFCE7; color: #166534; } .wr-cour-tag.Pathao { background: #FFE4E6; color: #9F1239; } .wr-cchip.on.SteadFast { background: #16A34A; border-color: #16A34A; } .wr-cchip.on.Pathao { background: #E11D48; border-color: #E11D48; }
  .wr-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 18px; margin-bottom: 18px; }
  .wr-kb { padding: 20px 22px 18px; border-radius: 28px; background: #fff; border: 1px solid var(--border); box-shadow: 0 18px 40px -28px rgba(15,37,71,.45); } .wr-kb > header { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; } .wr-kb > header > div { flex: 1; min-width: 0; } .wr-kb > header b { display: block; font-size: 18px; color: var(--text-strong); } .wr-kb > header small { font-size: 13.5px; color: var(--muted); }
  .wr-kb-logo { flex: none; display: grid; place-items: center; width: 50px; height: 50px; border-radius: 50%; background: #FBE5E6; font-weight: 800; color: #3A4049; } .wr-kb.sr .wr-kb-logo { background: #E5E8EC; } .wr-kb-logo img { width: 70%; }
  .wr-kb-rate { display: grid; place-items: center; width: 70px; height: 70px; border-radius: 50%; background: conic-gradient(#16A34A calc(var(--r, 0) * 1%), #E7EDF4 0); } .wr-kb-rate { background: radial-gradient(circle, #fff 58%, transparent 59%), #DCFCE7; } .wr-kb-rate b { font-size: 18px !important; color: #15803D !important; line-height: 1; } .wr-kb-rate small { font-size: 11px !important; margin-top: -10px; }
  .wr-kb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; } .wr-kb-wait { padding: 30px; text-align: center; color: var(--muted); }
  .wr-kt { padding: 13px 14px; border-radius: 18px; background: #F8FAFC; border: 1px solid #E8EDF3; box-shadow: 0 6px 14px -12px rgba(15,37,71,.5); } .wr-kt small { display: block; font-size: 12.5px; color: #5B6B80; } .wr-kt b { display: block; font-family: var(--font-num); font-size: 25px; line-height: 1.25; color: var(--text-strong); } .wr-kt em { font-style: normal; font-size: 12px; color: #5B6B80; }
  .wr-kt.navy { background: #EEF3FB; border-color: #D5E1F3; } .wr-kt.green b { color: #15803D; } .wr-kt.green { background: #F0FAF3; border-color: #CDEBD6; } .wr-kt.amber b { color: #9A5B05; } .wr-kt.amber { background: #FFF8EB; border-color: #F4E0B5; } .wr-kt.red b { color: #C0262D; } .wr-kt.red { background: #FFF3F3; border-color: #F5D0D0; } .wr-kt.blue b { color: #1D4ED8; } .wr-kt.blue { background: #F1F6FF; border-color: #D3E2FB; }
  .wr-kt.zero { background: #FAFBFC; border-color: #EEF2F6; box-shadow: none; } .wr-kt.zero b { color: #B6C1CE; } .wr-kt.zero em { color: #A3AFBD; }
  .wr-kt.ratio { background: #fff; border: 1.5px dashed #CBD5E1; } .wr-kt.ratio.good b { color: #15803D; } .wr-kt.ratio.warn b { color: #9A5B05; } .wr-kt.ratio.bad b { color: #C0262D; }
  .wr-kb-now { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px dashed #E2E8F0; } .wr-kb-now span { font-size: 13px; font-weight: 700; color: var(--muted); margin-right: 4px; } .wr-kb-now i { font-style: normal; font-size: 13px; padding: 6px 12px; border-radius: 999px; background: #F1F5F9; color: #334155; } .wr-kb-now i b { color: var(--text-strong); }
  .wr-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 2px; } .wr-dot.green, .wr-badge.green { background: #DCFCE7; } .wr-dot.green { background: #16A34A; } .wr-dot.amber { background: #D97706; } .wr-dot.red { background: #DC2626; } .wr-dot.blue { background: #2563EB; } .wr-dot.gray { background: #94A3B8; }
  .wr-badge { display: inline-block; padding: 4px 10px; margin: 2px 4px 2px 0; border-radius: 999px; font-size: 12.5px; font-weight: 700; white-space: nowrap; } .wr-badge.green { color: #166534; } .wr-badge.amber { background: #FEF3C7; color: #92400E; } .wr-badge.red { background: #FEE2E2; color: #991B1B; } .wr-badge.red.soft { background: #fff; border: 1px solid #FCA5A5; } .wr-badge.blue { background: #DBEAFE; color: #1E40AF; } .wr-badge.gray { background: #EEF2F6; color: #334155; }
  .wr-parcels td { vertical-align: middle; } .wr-chev svg { transition: transform .2s; color: #94A3B8; } .wr-parcels tr.open .wr-chev svg { transform: rotate(90deg); color: #1D4ED8; } .wr-parcels tr.open td { background: #F1F6FF; } .wr-prod { max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wr-open > td { padding: 0 !important; background: #F8FAFD !important; } .wr-items { display: grid; gap: 8px; padding: 14px 18px 16px 46px; } .wr-items > div { display: grid; grid-template-columns: 36px 100px minmax(90px, 1fr) minmax(150px, 2fr) 80px 90px; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 14px; background: #fff; border: 1px solid #E6ECF4; box-shadow: 0 6px 14px -12px rgba(15,37,71,.5); }
  .wr-items-ic { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #E3EDFB; color: #1F4B8F; } .wr-items b { font-family: var(--font-num); } .wr-items-sz { display: flex; flex-wrap: wrap; gap: 6px; } .wr-items-sz i { font-style: normal; font-size: 12.5px; padding: 3px 9px; border-radius: 8px; background: #F1F5F9; } .wr-items strong { text-align: right; } .wr-items em { font-style: normal; text-align: right; color: var(--muted); } .wr-items p { margin: 2px 0 0; font-size: 13px; color: var(--muted); } .wr-items.none p { font-size: 14px; color: #475569; }
  .wr-rank { display: grid; gap: 8px; } .wr-rank button { display: grid; grid-template-columns: 40px minmax(160px, 1.2fr) minmax(80px, 2fr) 130px; gap: 14px; align-items: center; padding: 12px 16px; border: 1px solid var(--border); border-radius: 16px; background: #fff; font: inherit; text-align: left; cursor: pointer; transition: border-color .2s, box-shadow .2s; } .wr-rank button:hover { border-color: #9BBBEA; } .wr-rank button.on { border-color: #2F6BD0; box-shadow: 0 0 0 3px rgba(47,107,208,.18); }
  .wr-rank-no { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: #E3EDFB; color: #1F4B8F; font-family: var(--font-num); font-weight: 800; } .wr-rank button:first-child .wr-rank-no { background: #F5C451; color: #5A3B00; } .wr-rank button:nth-child(2) .wr-rank-no { background: #D5DCE6; color: #334155; } .wr-rank button:nth-child(3) .wr-rank-no { background: #E9B98C; color: #5A2E06; }
  .wr-rank-name b { display: block; font-size: 15px; color: var(--text-strong); } .wr-rank-name small { font-size: 12.5px; color: var(--muted); } .wr-rank-bar { height: 10px; border-radius: 10px; background: #EEF2F7; overflow: hidden; } .wr-rank-bar i { display: block; height: 100%; border-radius: 10px; background: #2F6BD0; transition: width .6s var(--ease); } .wr-rank-val { text-align: right; } .wr-rank-val b { display: block; font-family: var(--font-num); font-size: 16px; color: var(--text-strong); } .wr-rank-val small { color: var(--muted); }
  .wr-medal { display: inline-grid; place-items: center; min-width: 28px; height: 28px; padding: 0 6px; border-radius: 14px; background: #EEF2F7; font-weight: 800; font-family: var(--font-num); } .wr-medal.m1 { background: #F5C451; } .wr-medal.m2 { background: #D5DCE6; } .wr-medal.m3 { background: #E9B98C; }
  .wr-disp { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 18px; } .wr-disp-card { display: grid; gap: 3px; padding: 18px 20px; border-radius: 22px; background: #fff; border: 1px solid var(--border); box-shadow: var(--shadow); } .wr-disp-card > span { display: grid; place-items: center; width: 42px; height: 42px; margin-bottom: 6px; border-radius: 50%; background: #DDEAFE; color: #1D4ED8; } .wr-disp-card.none > span { background: #E8EDF3; color: #64748B; } .wr-disp-card small { font-size: 14px; color: var(--muted); } .wr-disp-card b { font-family: var(--font-num); font-size: 26px; color: var(--text-strong); } .wr-disp-card b span { color: inherit !important; font-size: inherit !important; } .wr-disp-card em { font-style: normal; font-size: 13px; color: var(--muted); } .wr-disp-card i { height: 6px; margin-top: 8px; border-radius: 6px; background: #EEF2F7; overflow: hidden; } .wr-disp-card u { display: block; height: 100%; background: #2F6BD0; }
  .wr button:focus-visible { outline: 3px solid #9CC2FF; outline-offset: 2px; }
  @media (max-width: 1320px) { .wr-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 1100px) { .wr-two, .wr-two.wide { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 760px) { .wr-check { grid-template-columns: minmax(0, 1fr); } .wr-dtabs { top: 56px; } .wr-dtabs button { flex: 1 1 45%; font-size: 13px; padding: 0 10px; } .wr-panel-hint { display: none; } .wr-panels { grid-template-columns: minmax(0, 1fr); } .wr-panel-nums { grid-template-columns: repeat(3, minmax(0, 1fr)); } .wr-kpis { grid-template-columns: minmax(0, 1fr); } .wr-kb { padding: 16px; border-radius: 22px; } .wr-kb-rate { width: 56px; height: 56px; } .wr-items { padding: 12px; } .wr-items > div { grid-template-columns: 32px 1fr auto; } .wr-items-sz { grid-column: 1 / -1; } .wr-items em { display: none; } .wr-rank button { grid-template-columns: 34px 1fr auto; } .wr-rank-bar { grid-column: 1 / -1; order: 5; } .wr-views { margin-top: 0; } .wr-views button { padding: 0 13px; font-size: 14px; } .wr-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 6px; margin-bottom: 14px; border-radius: 18px; background: #DDE5F0; } .wr-switch button { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; border: 0; border-radius: 13px; background: transparent; color: #334155; font: inherit; font-weight: 700; cursor: pointer; } .wr-switch button.on { background: #fff; color: #1F4B8F; box-shadow: var(--shadow); }
    .wr-top { padding: 18px 14px; border-radius: 26px; } .wr-head h2 { font-size: 25px; } .wr-pills { width: 100%; } .wr-pills button { flex: 1 0 auto; padding: 0 11px; font-size: 13.5px; } .wr-step, .wr-acts, .wr-dates { width: 100%; } .wr-step b { flex: 1; } .wr-acts button { flex: 1; justify-content: center; } .wr-dates .input { flex: 1; width: auto; min-width: 0; } .wr-cards { gap: 10px; } .wr-cards > * { flex-direction: column; align-items: flex-start; gap: 9px; padding: 14px; border-radius: 18px; } .wr-cards b { font-size: 19px; } .wr-ic { width: 40px; height: 40px; } }
`;
