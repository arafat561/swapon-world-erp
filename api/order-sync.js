// POST /api/order-sync — the order software calls this whenever the status or the items of an order change.
// Completed order → pieces leave warehouse stock; what is not in stock goes to the requisition. Cancelled order → the same pieces go back.
// Any status before completed (processing, pending, on hold) changes nothing.
// Sending the same order again is safe: nothing is deducted twice.
import { createHash, timingSafeEqual } from 'node:crypto';
import { BRANDS, CANCELLED, RETURNED, normCourier, isFinal, normBrand, brandOf, normCode, normInvoice, normSize, cleanSizes, sumSizes, findCode, findSizes, leadQty, guessCategory } from '../src/erp/stock.js';

const DB = 'https://ndaxzdzkotubloaehpqe.supabase.co/rest/v1/tasks';
const DB_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO'; // same public key the ERP page uses
// Only the fingerprints of the sync keys are kept here; each key is held by the system that sends orders.
const KEY_SHA256 = [
  'a70bc7e79f21df0d166a989428c826e26b2cd3e9890a083b59f20a7ac40cd37a', // shop website
  'c947eba1a75125e9ab5daecc470346d738f12f63e1ddc403a205bbf4cb738d97', // Akash order system (Vercel env ERP_SYNC_KEY of akash-admin)
];

const dbHeaders = { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}`, 'Content-Type': 'application/json' };
export const keyOk = (key) => { const got = createHash('sha256').update(String(key || '')).digest(); return KEY_SHA256.some((h) => timingSafeEqual(got, Buffer.from(h, 'hex'))); };
const dhakaDay = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);

// Same code on two lines becomes one line; order of sizes does not matter when comparing
function readItems(list) {
  const out = {};
  for (const it of Array.isArray(list) ? list : []) {
    const name = String(it.name ?? '').slice(0, 200);
    const inName = it.code || it.sku ? null : findCode(name, []); // "Bomber Jacket-26700J (S:XL)"
    const code = normCode(it.code || it.sku || inName?.code);
    const qty = Number(it.qty ?? it.quantity ?? (leadQty(name) || 1));
    if (!code || code.length > 40) return { error: 'every item needs a product code' };
    if (!Number.isInteger(qty) || qty < 1 || qty > 10000) return { error: `item ${code}: qty must be a whole number from 1` };
    const size = normSize(String(it.size || (inName ? Object.keys(findSizes(inName.rest.replace(/^\s*\d+\s*X\s/i, ' '), ['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'], 1))[0] : '') || '').slice(0, 20));
    out[code] = out[code] || { code, product: guessCategory(name), sizes: {} };
    out[code].sizes[size] = (out[code].sizes[size] || 0) + qty;
  }
  const items = Object.values(out);
  return items.length ? { items } : { error: 'items is empty' };
}
const sameItems = (a, b) => {
  const flat = (x) => (x || []).flatMap((i) => Object.entries(cleanSizes(i.sizes)).map(([s, v]) => `${normCode(i.code)}|${s}|${v}`)).sort().join(';');
  return flat(a) === flat(b);
};

// Is this invoice deducted right now, and with which items?
async function currentOrder(brand, invoice) {
  const q = new URLSearchParams({ select: 'id,role,title', role: 'in.("rec:wh_sale","rec:wh_cancel")', title: `like.*"invoice":"${invoice.replace(/_/g, '\\_')}"*`, order: 'id.asc' });
  const r = await fetch(`${DB}?${q}`, { headers: dbHeaders });
  if (!r.ok) throw new Error(`database read ${r.status}`);
  let active = null;
  for (const row of await r.json()) {
    let d; try { d = JSON.parse(row.title); } catch { continue; }
    if (brandOf(d) !== brand) continue;
    const o = (d.orders || []).find((x) => normInvoice(x.invoice) === invoice);
    if (!o) continue;
    if (row.role === 'rec:wh_cancel') active = null; else if (!active) active = o;
  }
  return active;
}
async function save(role, data) {
  const r = await fetch(DB, { method: 'POST', headers: { ...dbHeaders, Prefer: 'return=minimal' }, body: JSON.stringify([{ role: `rec:${role}`, title: JSON.stringify(data), time: new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka' }), status: 'rec' }]) });
  if (!r.ok) throw new Error(`database write ${r.status}`);
}

export async function syncOne(o) {
  const brand = normBrand(o?.brand);
  const invoice = normInvoice(o?.invoice ?? o?.order_id);
  const fail = (error) => ({ invoice, ok: false, error });
  if (!brand) return fail(`brand must be "${BRANDS[0]}" or "${BRANDS[1]}"`);
  if (!/^[A-Z0-9][A-Z0-9_/-]{0,39}$/.test(invoice)) return fail('invoice is missing or has unusual characters');
  const status = String(o.status ?? '');
  const base = { date: dhakaDay(), brand, source: 'Website', by: String(o.by || 'Auto sync').replace(/[^\w .'-]/g, '').slice(0, 40) || 'Auto sync' };
  const active = await currentOrder(brand, invoice);
  if (CANCELLED.test(status)) {
    if (!active) return { invoice, ok: true, result: 'nothing to put back' };
    await save('wh_cancel', { ...base, orders: [{ invoice }] });
    return { invoice, ok: true, result: 'put back to stock' };
  }
  // Returned goods are counted by hand when they reach the warehouse
  if (RETURNED.test(status)) return { invoice, ok: true, result: 'ignored: returns are entered in the warehouse' };
  if (!status.trim()) return fail('status is missing');
  if (!isFinal(status)) return { invoice, ok: true, result: 'not completed yet: stock not changed' };
  const { items, error } = readItems(o.items);
  if (error) return fail(error);
  if (active && sameItems(active.items, items)) return { invoice, ok: true, result: 'already deducted' };
  if (active) await save('wh_cancel', { ...base, orders: [{ invoice }], note: 'Order changed' });
  await save('wh_sale', { ...base, qty: items.reduce((a, i) => a + sumSizes(i.sizes), 0), orders: [{ invoice, ...(normCourier(o.courier) ? { courier: normCourier(o.courier) } : {}), ...(Number(o.amount) > 0 ? { amount: Number(o.amount) } : {}), items }] });
  return { invoice, ok: true, result: active ? 'updated' : 'deducted' };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'use POST' });
  if (!keyOk(req.headers['x-sync-key'])) return res.status(401).json({ ok: false, error: 'wrong or missing x-sync-key' });
  const list = Array.isArray(req.body?.orders) ? req.body.orders : [req.body];
  if (list.length > 200) return res.status(413).json({ ok: false, error: 'send at most 200 orders at a time' });
  const results = [];
  try {
    for (const o of list) results.push(await syncOne(o));
  } catch (e) {
    console.error(e);
    return res.status(502).json({ ok: false, error: 'database not reachable, please send again', results });
  }
  const ok = results.every((r) => r.ok);
  return res.status(ok ? 200 : 422).json({ ok, results });
}
