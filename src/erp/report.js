// Warehouse report: what went out, what came back and the money of any period.
// Nothing is stored. Everything is read from the same entries as the stock page, so an order, a return or a
// cancelled order entered there is in the report at once.

import { esc } from './labels.js';

const n = (v) => Number(v) || 0;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (ds) => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (ds, k) => { const d = at(ds); d.setDate(d.getDate() + k); return iso(d); };
export const daysIn = (from, to) => Math.round((at(to) - at(from)) / 864e5) + 1;

// First and last day of a period that ends on (or, for a month, contains) this day, and the same stretch before it
export function periodOf(kind, end, custom, today) {
  if (kind === 'month') {
    const d = at(end); const from = iso(new Date(d.getFullYear(), d.getMonth(), 1)); const last = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const to = today && from <= today && today < last ? today : last;
    const prevFrom = iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)); const prevLast = addDays(from, -1);
    const sameDay = addDays(prevFrom, daysIn(from, to) - 1);
    return { from, to, prevFrom, prevTo: to === last || sameDay > prevLast ? prevLast : sameDay };
  }
  const span = { day: 1, week: 7, half: 15 }[kind];
  const from = span ? addDays(end, 1 - span) : custom.from <= custom.to ? custom.from : custom.to;
  const to = span ? end : custom.from <= custom.to ? custom.to : custom.from;
  return { from, to, prevFrom: addDays(from, -daysIn(from, to)), prevTo: addDays(from, -1) };
}

const CHANNEL = { sale: 'online', shop: 'shop', office: 'office', officeBack: 'office', other: 'other', return: 'back', damaged: 'back', receive: 'in' };
const OUT = ['online', 'shop', 'office', 'other'];
const pile = () => ({ qty: 0, value: 0, sizes: {} });
const add = (p, m, sign) => { p.qty += sign * m.qty; p.value += sign * n(m.value); Object.entries(m.sizes).forEach(([s, v]) => { p.sizes[s] = n(p.sizes[s]) + sign * v; }); };

// ws: the warehouse of each brand to count, as useWarehouse().of(brand) gives it
export function buildReport(ws, from, to) {
  const rows = {}; const couriers = {}; const places = {}; const days = {};
  const total = Object.fromEntries([...OUT, 'out', 'back', 'in'].map((k) => [k, pile()]));
  const orders = new Set(); const cancelled = new Set(); const noPrice = new Set();
  let damaged = 0; let cancelledQty = 0;
  ws.forEach((w) => w.moves.forEach((m) => {
    if (!m.date || m.date < from || m.date > to) return;
    if (m.type === 'cancel') { cancelled.add(`${w.brand}|${m.invoice || m.id}`); cancelledQty += m.qty; return; }
    const ch = CHANNEL[m.type];
    if (!ch || m.void) return; // a cancelled order is no sale, also not on the day it was entered
    const sign = m.type === 'officeBack' ? -1 : 1;
    const key = `${w.brand}|${m.code}`;
    const r = rows[key] = rows[key] || { key, brand: w.brand, code: m.code, product: m.product, ...Object.fromEntries([...OUT, 'out', 'back', 'in'].map((k) => [k, pile()])) };
    const day = days[m.date] = days[m.date] || { date: m.date, orders: new Set(), ...Object.fromEntries([...OUT, 'out', 'back', 'in'].map((k) => [k, pile()])) };
    [r, total, day].forEach((x) => { add(x[ch], m, sign); if (OUT.includes(ch)) add(x.out, m, sign); });
    if (m.type === 'damaged') damaged += m.qty;
    if (ch === 'online') {
      const id = `${w.brand}|${m.id}|${m.orderNo}`;
      orders.add(id); day.orders.add(id);
      if (m.qty && !(m.value > 0)) noPrice.add(m.code);
      const c = couriers[m.courier || ''] = couriers[m.courier || ''] || { name: m.courier || '', orders: new Set(), back: 0, ...pile() };
      c.orders.add(id); add(c, m, 1);
    } else if (ch === 'shop' || ch === 'office' || ch === 'other') {
      const k = `${ch}|${m.place || ''}`;
      add(places[k] = places[k] || { channel: ch, name: m.place || '', ...pile() }, m, sign);
    }
    if (ch === 'back') { const c = couriers[m.courier || ''] = couriers[m.courier || ''] || { name: m.courier || '', orders: new Set(), back: 0, ...pile() }; c.back += m.qty; }
  }));
  const size = (x) => ({ ...x, orders: x.orders.size });
  return {
    from, to, total, damaged, cancelled: cancelled.size, cancelledQty, orders: orders.size, noPrice: [...noPrice],
    net: total.online.value - total.back.value,
    rows: Object.values(rows),
    couriers: Object.values(couriers).map(size).sort((a, b) => !a.name - !b.name || b.qty - a.qty),
    places: Object.values(places).filter((p) => p.qty).sort((a, b) => b.qty - a.qty),
    days: Object.values(days).map(size).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// A4 pages for the boss. p: { title, period, logo, made, summary: [[label, value]], tables: [{ title, head, rows, foot, group }] }
export function reportPage(p) {
  const cell = (v, i, tag, left) => `<${tag}${i < left ? '' : ' class="n"'}>${esc(v)}</${tag}>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.title)} ${esc(p.period)}</title><style>
    @page { size: A4; margin: 12mm 10mm; } * { box-sizing: border-box; margin: 0; } body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 9.5pt; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: .6mm solid #000; padding-bottom: 3mm; margin-bottom: 4mm; } header img { height: 17mm; display: block; } h1 { font-size: 17pt; } .meta { text-align: right; line-height: 1.5; } .meta b { font-size: 12pt; }
    .sum { display: grid; grid-template-columns: repeat(4, 1fr); border: .25mm solid #000; border-width: .25mm 0 0 .25mm; margin-bottom: 5mm; } .sum div { border: .25mm solid #000; border-width: 0 .25mm .25mm 0; padding: 2mm 2.6mm; } .sum b { display: block; font-size: 13pt; margin-top: .6mm; }
    h2 { font-size: 11.5pt; margin: 5mm 0 2mm; break-after: avoid; } table { width: 100%; border-collapse: collapse; } th, td { border: .2mm solid #555; padding: 1.3mm 1.8mm; text-align: left; } th { background: #eee; } thead { display: table-header-group; } tr { break-inside: avoid; } .n { text-align: right; white-space: nowrap; }
    .g td { background: #222; color: #fff; font-weight: 700; -webkit-print-color-adjust: exact; print-color-adjust: exact; break-after: avoid; } .s td { background: #f2f2f2; font-weight: 700; } .f td { background: #ddd; font-weight: 700; }
  </style></head><body><header><div>${p.logo ? `<img src="${esc(p.logo)}" alt="">` : ''}<h1>${esc(p.title)}</h1></div><div class="meta"><b>${esc(p.period)}</b><br>${esc(p.made)}</div></header>
  <div class="sum">${p.summary.map(([l, v]) => `<div>${esc(l)}<b>${esc(v)}</b></div>`).join('')}</div>
  ${p.tables.filter((t) => t.rows.length).map((t) => `<h2>${esc(t.title)}</h2><table><thead><tr>${t.head.map((h, i) => cell(h, i, 'th', t.left || 1)).join('')}</tr></thead><tbody>${t.rows.map((r) => (r.group ? `<tr class="g"><td colspan="${t.head.length}">${esc(r.group)}</td></tr>` : `<tr${r.sub ? ' class="s"' : ''}>${r.cells.map((v, i) => cell(v, i, 'td', t.left || 1)).join('')}</tr>`)).join('')}${t.foot ? `<tr class="f">${t.foot.map((v, i) => cell(v, i, 'td', t.left || 1)).join('')}</tr>` : ''}</tbody></table>`).join('')}
  </body></html>`;
}
export const sizesOfRows = (rows, ch) => rows.flatMap((r) => Object.keys(r[ch].sizes).filter((s) => r[ch].sizes[s]));

// Pieces and orders the warehouse handed to each courier, per day or per month (online orders only)
export function courierSplit(ws, from, to, by = 'day') {
  const names = {}; const rows = {};
  ws.forEach((w) => w.moves.forEach((m) => {
    if (m.type !== 'sale' || m.void || !m.date || m.date < from || m.date > to) return;
    const k = by === 'month' ? m.date.slice(0, 7) : m.date;
    const c = m.courier || '';
    const row = rows[k] = rows[k] || { key: k, qty: 0, orders: new Set(), by: {} };
    const x = row.by[c] = row.by[c] || { qty: 0, orders: new Set() };
    const id = `${w.brand}|${m.id}|${m.orderNo}`;
    row.qty += m.qty; row.orders.add(id); x.qty += m.qty; x.orders.add(id);
    const t = names[c] = names[c] || { name: c, qty: 0, orders: new Set() };
    t.qty += m.qty; t.orders.add(id);
  }));
  const count = (o) => ({ ...o, orders: o.orders.size });
  return {
    couriers: Object.values(names).map(count).sort((a, b) => !a.name - !b.name || b.qty - a.qty),
    rows: Object.values(rows).map((r) => ({ ...count(r), by: Object.fromEntries(Object.entries(r.by).map(([k, v]) => [k, count(v)])) })).sort((a, b) => b.key.localeCompare(a.key)),
  };
}
