import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, ShoppingCart, Undo2, Ban, Store, Building2, Gift, PackageCheck, Printer, Download, ChevronLeft, ChevronRight, Truck, Search, AlertTriangle, Shirt, CalendarDays, MapPin } from 'lucide-react';
import { useERP, Card, SectionHead, fmtNum, downloadCsv } from './core.jsx';
import { useWarehouse, Count, en, pName, sizeLabel, codesText, pcs, tk } from './Stock.jsx';
import { BRANDS, normCode, sortSizes } from './stock.js';
import { buildReport, periodOf, addDays, daysIn, sizesOfRows, reportPage, courierSplit } from './report.js';
import { printPage } from './labels.js';

// SteadFast's own figures for the parcels booked in the period: delivered, partial, returned …
const OUTCOME = { delivered: ['Delivered', 'green'], partial: ['Partial delivery', 'amber'], partial_delivered: ['Partial delivery', 'amber'], cancelled: ['Returned', 'red'], pending: ['On the way', 'blue'], approval: ['Waiting approval', 'gray'], hold: ['On hold', 'gray'], in_review: ['In review', 'gray'], unknown: ['Unknown', 'gray'] };
const NOW = { in_review: 'In review', delivery_processing: 'Being delivered', cod_processing: 'Money on the way', return_requests: 'Return requests' };
const label = (k) => OUTCOME[k]?.[0] || NOW[k] || k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
function CourierResults({ brands, from, to }) {
  const [res, setRes] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setRes(r => ({ ...r, loading: true }));
    fetch(`/api/courier?from=${from}&to=${to}`).then(r => (r.ok ? r.json() : Promise.reject(new Error()))).then(j => { if (live) setRes({ data: j }); }).catch(() => { if (live) setRes({ failed: true }); });
    return () => { live = false; };
  }, [from, to]);
  return (
    <Card>
      <SectionHead icon={Truck} title="SteadFast results" sub="How the parcels booked in this period turned out, straight from SteadFast" />
      {res.failed ? <div className="x-empty">SteadFast could not be read right now. Try Refresh later.</div> : (
        <div className="wr-sf">{brands.map(b => {
          const x = res.data?.brands?.[b]?.steadfast;
          const out = Object.entries(x?.outcomes || {}).filter(([k, v]) => k !== 'total' && v.count);
          const all = x?.outcomes?.total?.count || out.reduce((a, [, v]) => a + v.count, 0);
          const cod = x?.outcomes?.total?.cod || 0;
          return (
            <div key={b} className="wr-sf-brand">
              <div className="wr-sf-head"><b>{b}{all > 0 && <small> {fmtNum(all)} parcels{cod ? `, ${money(cod)}` : ''}</small>}</b>{x?.successRate !== null && x?.successRate !== undefined && <span>Success rate <b>{x.successRate}%</b></span>}</div>
              {!x ? <div className="w-muted">{res.loading ? 'Loading…' : '—'}</div>
                : !x.connected ? <div className="wr-sf-off">Not connected yet</div>
                  : x.error ? <div className="wr-sf-off bad">{x.error}</div>
                    : <>
                      {out.length === 0 ? <div className="w-muted">No SteadFast parcel booked in this period</div> : <div className="wr-sf-grid">{out.map(([k, v]) => <div key={k} className={`wr-sf-o ${OUTCOME[k]?.[1] || 'gray'}`}><small>{label(k)}</small><b>{fmtNum(v.count)}</b><em>{all ? `${Math.round((v.count / all) * 100)}%` : ''}{v.cod ? ` • ${money(v.cod)}` : ''}</em></div>)}</div>}
                      {Object.keys(x.now || {}).length > 0 && <div className="wr-sf-now"><span>Right now:</span>{Object.entries(x.now).map(([k, v]) => <span key={k}>{label(k)} <b>{fmtNum(v.count)}</b></span>)}</div>}
                    </>}
            </div>
          );
        })}</div>
      )}
    </Card>
  );
}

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

// SteadFast, day by day: booked, delivered, partial, returned and the return ratio
function SteadfastDaily({ brands, from, to }) {
  const [res, setRes] = useState({ loading: true });
  const long = daysIn(from, to) > 31;
  useEffect(() => {
    if (long) return undefined;
    let live = true;
    setRes({ loading: true });
    fetch(`/api/courier?from=${from}&to=${to}&daily=1`).then(r => (r.ok ? r.json() : Promise.reject(new Error()))).then(j => { if (live) setRes({ data: j.daily }); }).catch(() => { if (live) setRes({ failed: true }); });
    return () => { live = false; };
  }, [from, to, long]);
  const n = (d, k) => d.outcomes[k]?.count || 0;
  return (
    <Card>
      <SectionHead icon={CalendarDays} title="SteadFast, day by day" sub="Parcels counted on the day they were booked. Return ratio = returned ÷ parcels that are finished (delivered, partial or returned)." />
      {long ? <div className="x-empty">Choose 31 days or fewer to see every day</div> : res.failed ? <div className="x-empty">SteadFast could not be read right now</div> : (
        <div className="wr-sf one">{brands.map(b => {
          const x = res.data?.[b];
          const days = x?.days || [];
          const sum = (k) => days.reduce((a, d) => a + n(d, k), 0);
          const row = (cells, key, cls) => <tr key={key} className={cls}>{cells.map((c, i) => <td key={i} className={i ? 'num' : ''} style={i ? undefined : { whiteSpace: 'nowrap' }}>{c}</td>)}</tr>;
          const cells = (label, get) => { const done = get('delivered') + get('partial') + get('cancelled'); const rr = ratio(get('cancelled'), done); return [label, fmtNum(get('total')), fmtNum(get('delivered')), fmtNum(get('partial')), fmtNum(get('cancelled')), fmtNum(get('pending') + get('approval')), <b key="r" className={rr === null ? '' : rr >= 20 ? 'wr-bad' : rr >= 12 ? 'wr-warn' : 'wr-good'}>{pctText(rr)}</b>]; };
          return (
            <div key={b} className="wr-sf-brand">
              <div className="wr-sf-head"><b>{b}</b></div>
              {!x ? <div className="w-muted">{res.loading ? 'Loading…' : '—'}</div> : !x.connected ? <div className="wr-sf-off">Not connected yet</div> : x.error ? <div className="wr-sf-off bad">{x.error}</div> : (
                <div className="table-wrap wr-days"><table className="erp-table"><thead><tr><th>Date</th><th className="num">Booked</th><th className="num">Delivered</th><th className="num">Partial</th><th className="num">Returned</th><th className="num">On the way</th><th className="num">Return ratio</th></tr></thead>
                  <tbody>{days.map(d => row(cells(<><b>{day(d.date)}</b> <span className="w-muted">{weekday(d.date)}</span></>, k => n(d, k)), d.date))}</tbody>
                  <tfoot>{row(cells('Total', sum), 'total')}</tfoot></table></div>
              )}
            </div>
          );
        })}</div>
      )}
    </Card>
  );
}

function PathaoPanel({ brands }) {
  return (
    <Card>
      <SectionHead icon={Truck} title="Pathao" sub="Delivered, partial and returned parcels from Pathao" />
      <div className="wr-sf">{brands.map(b => <div key={b} className="wr-sf-brand"><div className="wr-sf-head"><b>{b}</b></div><div className="wr-sf-off">Not connected yet — being set up</div></div>)}</div>
    </Card>
  );
}

// Which categories and codes sold most online in the period
function BestSellers({ r, ws, name, sortBy, setSortBy }) {
  const [cat, setCat] = useState('all');
  const [shown, setShown] = useState(50);
  const val = (x) => (sortBy === 'taka' ? x.online.value - x.back.value : x.online.qty - x.back.qty);
  const sold = r.rows.filter(x => x.online.qty);
  const cats = Object.values(sold.reduce((a, x) => { const k = name(x); const c = a[k] = a[k] || { name: k, qty: 0, back: 0, value: 0, codes: [] }; c.qty += x.online.qty; c.back += x.back.qty; c.value += x.online.value - x.back.value; c.codes.push(x); return a; }, {}))
    .map(c => ({ ...c, net: sortBy === 'taka' ? c.value : c.qty - c.back, top: [...c.codes].sort((a, b) => val(b) - val(a))[0] })).sort((a, b) => b.net - a.net);
  const totalNet = cats.reduce((a, c) => a + c.net, 0);
  const list = sold.filter(x => cat === 'all' || name(x) === cat).sort((a, b) => val(b) - val(a) || b.online.qty - a.online.qty);
  const size = (x) => { const e = Object.entries(x.online.sizes).sort((a, b) => b[1] - a[1])[0]; return e ? `${sizeLabel(e[0])} (${fmtNum(e[1])})` : '—'; };
  const show = (v) => (sortBy === 'taka' ? money(v) : `${fmtNum(v)} pcs`);
  return (
    <>
      <Card>
        <SectionHead icon={Shirt} title="Categories" sub={sortBy === 'taka' ? 'Online sale minus returns, in taka' : 'Pieces sold online, minus returns'} right={<div className="w-chips">{[['pcs', 'By pieces'], ['taka', 'By taka']].map(([k, l]) => <button key={k} type="button" aria-pressed={sortBy === k} className={`x-chip ${sortBy === k ? 'on' : ''}`} onClick={() => setSortBy(k)}>{l}</button>)}</div>} />
        {cats.length === 0 ? <div className="x-empty">No online sale in this period</div> : <div className="wr-rank">{cats.map((c, i) => (
          <button key={c.name} type="button" aria-pressed={cat === c.name} className={cat === c.name ? 'on' : ''} onClick={() => { setCat(cat === c.name ? 'all' : c.name); setShown(50); }}>
            <span className="wr-rank-no">{i + 1}</span>
            <span className="wr-rank-name"><b>{c.name}</b><small>Top code {c.top.code} • {codesText(c.codes.length)}{c.back ? ` • ${fmtNum(c.back)} returned` : ''}</small></span>
            <span className="wr-rank-bar"><i style={{ width: `${totalNet > 0 ? Math.max(2, (c.net / totalNet) * 100) : 0}%` }} /></span>
            <span className="wr-rank-val"><b>{show(c.net)}</b><small>{totalNet > 0 ? `${Math.round((c.net / totalNet) * 100)}%` : ''}</small></span>
          </button>
        ))}</div>}
      </Card>
      <Card>
        <SectionHead icon={Banknote} title={cat === 'all' ? 'Codes, best first' : `${cat}: codes, best first`} sub={cat === 'all' ? 'Click a category above to see only its codes' : 'Click the category again to see all codes'} />
        <div className="table-wrap w-full"><table className="erp-table w-stock wr-best"><thead><tr><th className="num">#</th><th>Code</th><th>Category</th><th className="num">Sold</th><th className="num">Returned</th><th className="num">Net pieces</th><th className="num">Net sale</th><th>Best size</th><th className="num">In stock now</th></tr></thead>
          <tbody>{list.length === 0 ? <tr><td colSpan={9} className="empty">No online sale in this period</td></tr> : list.slice(0, shown).map((x, i) => (
            <tr key={x.key}><td className="num"><span className={`wr-medal m${i + 1}`}>{i + 1}</span></td><td className="w-codecell">{x.code}</td><td>{name(x)}</td><td className="num">{fmtNum(x.online.qty)}</td><td className="num">{x.back.qty ? fmtNum(x.back.qty) : '·'}</td><td className="num w-total">{fmtNum(x.online.qty - x.back.qty)}</td><td className="num"><b>{money(x.online.value - x.back.value)}</b></td><td>{size(x)}</td><td className="num">{fmtNum(ws.find(w => w.brand === x.brand)?.byCode[x.code]?.stock || 0)}</td></tr>
          ))}</tbody></table></div>
        {list.length > shown && <button type="button" className="btn btn-ghost w-more" onClick={() => setShown(shown + 50)}>Show 50 more, {fmtNum(list.length - shown)} left</button>}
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
  const [kind, setKind] = useState(() => pick('swerp_rep_period', v => (PERIODS.some(p => p[0] === v && v !== 'custom') ? v : 'day')));
  const [end, setEnd] = useState(workDate);
  const [custom, setCustom] = useState({ from: addDays(workDate, -6), to: workDate });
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

      {view === 'courier' && <><div className="wr-anchor"><CourierResults brands={brand === 'all' ? BRANDS : [brand]} from={p.from} to={p.to} /></div><div className="wr-anchor"><SteadfastDaily brands={brand === 'all' ? BRANDS : [brand]} from={p.from} to={p.to} /></div><div className="wr-anchor"><PathaoPanel brands={brand === 'all' ? BRANDS : [brand]} /></div></>}
      {view === 'sales' && <div className="wr-stack"><BestSellers r={r} ws={ws} name={name} sortBy={sortBy} setSortBy={setSortBy} /></div>}
      {view === 'dispatch' && <div className="wr-stack"><CourierDispatch ws={ws} from={p.from} to={p.to} /></div>}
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
  .wr-stack > .card { margin-bottom: 18px; } .wr-good { color: #15803D; } .wr-warn { color: #9A5B05; } .wr-bad { color: #C0262D; }
  .wr-rank { display: grid; gap: 8px; } .wr-rank button { display: grid; grid-template-columns: 40px minmax(160px, 1.2fr) minmax(80px, 2fr) 130px; gap: 14px; align-items: center; padding: 12px 16px; border: 1px solid var(--border); border-radius: 16px; background: #fff; font: inherit; text-align: left; cursor: pointer; transition: border-color .2s, box-shadow .2s; } .wr-rank button:hover { border-color: #9BBBEA; } .wr-rank button.on { border-color: #2F6BD0; box-shadow: 0 0 0 3px rgba(47,107,208,.18); }
  .wr-rank-no { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: #E3EDFB; color: #1F4B8F; font-family: var(--font-num); font-weight: 800; } .wr-rank button:first-child .wr-rank-no { background: #F5C451; color: #5A3B00; } .wr-rank button:nth-child(2) .wr-rank-no { background: #D5DCE6; color: #334155; } .wr-rank button:nth-child(3) .wr-rank-no { background: #E9B98C; color: #5A2E06; }
  .wr-rank-name b { display: block; font-size: 15px; color: var(--text-strong); } .wr-rank-name small { font-size: 12.5px; color: var(--muted); } .wr-rank-bar { height: 10px; border-radius: 10px; background: #EEF2F7; overflow: hidden; } .wr-rank-bar i { display: block; height: 100%; border-radius: 10px; background: #2F6BD0; transition: width .6s var(--ease); } .wr-rank-val { text-align: right; } .wr-rank-val b { display: block; font-family: var(--font-num); font-size: 16px; color: var(--text-strong); } .wr-rank-val small { color: var(--muted); }
  .wr-medal { display: inline-grid; place-items: center; min-width: 28px; height: 28px; padding: 0 6px; border-radius: 14px; background: #EEF2F7; font-weight: 800; font-family: var(--font-num); } .wr-medal.m1 { background: #F5C451; } .wr-medal.m2 { background: #D5DCE6; } .wr-medal.m3 { background: #E9B98C; }
  .wr-disp { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 18px; } .wr-disp-card { display: grid; gap: 3px; padding: 18px 20px; border-radius: 22px; background: #fff; border: 1px solid var(--border); box-shadow: var(--shadow); } .wr-disp-card > span { display: grid; place-items: center; width: 42px; height: 42px; margin-bottom: 6px; border-radius: 50%; background: #DDEAFE; color: #1D4ED8; } .wr-disp-card.none > span { background: #E8EDF3; color: #64748B; } .wr-disp-card small { font-size: 14px; color: var(--muted); } .wr-disp-card b { font-family: var(--font-num); font-size: 26px; color: var(--text-strong); } .wr-disp-card b span { color: inherit !important; font-size: inherit !important; } .wr-disp-card em { font-style: normal; font-size: 13px; color: var(--muted); } .wr-disp-card i { height: 6px; margin-top: 8px; border-radius: 6px; background: #EEF2F7; overflow: hidden; } .wr-disp-card u { display: block; height: 100%; background: #2F6BD0; }
  .wr button:focus-visible { outline: 3px solid #9CC2FF; outline-offset: 2px; }
  @media (max-width: 1320px) { .wr-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 1100px) { .wr-two, .wr-two.wide { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 760px) { .wr-rank button { grid-template-columns: 34px 1fr auto; } .wr-rank-bar { grid-column: 1 / -1; order: 5; } .wr-views { margin-top: 0; } .wr-views button { padding: 0 13px; font-size: 14px; } .wr-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 6px; margin-bottom: 14px; border-radius: 18px; background: #DDE5F0; } .wr-switch button { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; border: 0; border-radius: 13px; background: transparent; color: #334155; font: inherit; font-weight: 700; cursor: pointer; } .wr-switch button.on { background: #fff; color: #1F4B8F; box-shadow: var(--shadow); }
    .wr-top { padding: 18px 14px; border-radius: 26px; } .wr-head h2 { font-size: 25px; } .wr-pills { width: 100%; } .wr-pills button { flex: 1 0 auto; padding: 0 11px; font-size: 13.5px; } .wr-step, .wr-acts, .wr-dates { width: 100%; } .wr-step b { flex: 1; } .wr-acts button { flex: 1; justify-content: center; } .wr-dates .input { flex: 1; width: auto; min-width: 0; } .wr-cards { gap: 10px; } .wr-cards > * { flex-direction: column; align-items: flex-start; gap: 9px; padding: 14px; border-radius: 18px; } .wr-cards b { font-size: 19px; } .wr-ic { width: 40px; height: 40px; } }
`;
