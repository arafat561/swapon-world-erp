// POST /api/spider-hook?brand=SW&key=<sync key>&from=2026-12-21 — Spider Gravity calls this when an order is made or changes.
// Spider Gravity has no box for a header, so the same sync key as /api/order-sync rides in the address.
// Its order is read into the same shape /api/order-sync takes, so the stock rules are the same:
// completed → out of stock, cancelled → back, anything earlier → nothing. With &when=created a new order counts at once.
// Orders made before `from` are skipped, so a sync of old orders can never touch today's stock.
// The last events are kept without the customer's name, phone or address, to see what Spider Gravity sends.
import { syncOne, keyOk } from './order-sync.js';
import { CANCELLED, RETURNED, BRANDS } from '../src/erp/stock.js';

const DB = 'https://ndaxzdzkotubloaehpqe.supabase.co/rest/v1/tasks';
const DB_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO';
const dbHeaders = { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}`, 'Content-Type': 'application/json' };
const TAGS = { SW: BRANDS[0], SR: BRANDS[1] };

// First value found under any of these names, searched a few levels deep
const PRIVATE = /customer|billing|shipping|address|contact|phone|mobile|email|recipient|receiver|user|note|ip/i;
function find(obj, names, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 3) return undefined;
  for (const n of names) if (obj[n] !== undefined && obj[n] !== null && obj[n] !== '' && typeof obj[n] !== 'object') return obj[n];
  for (const [k, v] of Object.entries(obj)) {
    if (PRIVATE.test(k) || Array.isArray(v) || !v || typeof v !== 'object') continue;
    const x = find(v, names, depth + 1);
    if (x !== undefined) return x;
  }
  return undefined;
}
function findList(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 3) return null;
  for (const k of ['items', 'line_items', 'lineItems', 'order_items', 'orderItems', 'products', 'cart']) if (Array.isArray(obj[k]) && obj[k].length) return obj[k];
  for (const [k, v] of Object.entries(obj)) {
    if (PRIVATE.test(k) || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    const x = findList(v, depth + 1);
    if (x) return x;
  }
  return null;
}
// Size from the item's own field, its variant, or its attributes such as [{ name: 'Size', value: 'XL' }]
function sizeOf(it) {
  const direct = it.size ?? it.Size ?? it.variant_size;
  if (direct && typeof direct !== 'object') return String(direct);
  for (const list of [it.attributes, it.meta_data, it.meta, it.options, it.variation_attributes, it.variant?.attributes]) {
    if (Array.isArray(list)) {
      const a = list.find((x) => /size|সাইজ/i.test(String(x?.name ?? x?.key ?? x?.display_key ?? '')));
      if (a) return String(a.value ?? a.option ?? a.display_value ?? '');
    } else if (list && typeof list === 'object') {
      const k = Object.keys(list).find((x) => /size/i.test(x));
      if (k) return String(list[k]);
    }
  }
  const v = it.variant ?? it.variation ?? it.variant_name ?? it.variation_name;
  return typeof v === 'string' ? v : '';
}
function readOrder(body) {
  const o = body?.data?.order || body?.order || body?.data || body?.payload || body;
  const items = (findList(o) || []).map((it) => ({
    code: it.code ?? it.sku ?? it.product_code ?? it.productCode ?? undefined,
    name: String(it.name ?? it.product_name ?? it.productName ?? it.title ?? it.product?.name ?? ''),
    size: sizeOf(it),
    qty: Number(it.qty ?? it.quantity ?? it.count ?? 1),
  }));
  return {
    event: String(body?.event ?? body?.type ?? body?.topic ?? ''),
    invoice: find(o, ['order_number', 'orderNumber', 'order_no', 'invoice', 'invoice_no', 'order_id', 'orderId', 'code', 'number', 'id']),
    status: find(o, ['status', 'order_status', 'orderStatus', 'state']),
    courier: find(o, ['courier', 'courier_name', 'courierName', 'delivery_partner', 'shipping_method']),
    amount: Number(find(o, ['subtotal', 'sub_total', 'subTotal', 'product_total', 'total', 'grand_total', 'amount'])) || 0,
    made: String(find(o, ['created_at', 'createdAt', 'date_created', 'order_date', 'date']) || ''),
    items,
  };
}
// What the event looked like, without anything about the customer: names of fields, and only short, safe values
function shape(v, key = '', depth = 0) {
  if (depth > 5) return '…';
  if (Array.isArray(v)) return v.slice(0, 5).map((x) => shape(x, key, depth + 1));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).slice(0, 60).map(([k, x]) => [k, PRIVATE.test(k) ? (x && typeof x === 'object' ? '{private}' : `<${typeof x}>`) : shape(x, k, depth + 1)]));
  if (typeof v === 'string') return /^(event|type|topic|status|order_status|state|sku|code|product_code|size|variant|variation|variation_name|variant_name|courier|courier_name|currency|order_number|order_no|invoice|order_id|id|number|source|store|store_name|created_at|updated_at|date|date_created|name|product_name|title|value|key|option)$/i.test(key) ? v.replace(/\d{7,}/g, '…').slice(0, 120) : `<text ${v.length}>`;
  return v;
}
async function keepLog(rec) {
  try { await fetch(DB, { method: 'POST', headers: { ...dbHeaders, Prefer: 'return=minimal' }, body: JSON.stringify([{ role: 'cx:spider', title: JSON.stringify(rec), time: new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10), status: 'log' }]) }); } catch { /* the order still counts */ }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'use POST' });
  if (!keyOk(req.query.key)) return res.status(401).json({ ok: false, error: 'wrong key' });
  const brand = TAGS[String(req.query.brand || '').toUpperCase()];
  if (!brand) return res.status(422).json({ ok: false, error: 'brand must be SW or SR' });
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : req.body || {};
  const o = readOrder(body);
  const from = /^\d{4}-\d\d-\d\d$/.test(req.query.from || '') ? req.query.from : '';
  let result;
  if (!o.invoice && !o.items.length) result = { ok: true, result: 'not an order: nothing to do' };
  else if (from && o.made && o.made.slice(0, 10) < from) result = { ok: true, result: `order made before ${from}: skipped` };
  else {
    let status = String(o.status || (/creat/i.test(o.event) ? 'created' : ''));
    if (req.query.when === 'created' && status && !CANCELLED.test(status) && !RETURNED.test(status)) status = 'Completed';
    try {
      result = await syncOne({ brand, invoice: String(o.invoice ?? ''), status, courier: o.courier, amount: o.amount, items: o.items });
    } catch (e) {
      console.error(e);
      return res.status(502).json({ ok: false, error: 'database not reachable, please send again' });
    }
  }
  await keepLog({ at: new Date().toISOString(), brand, event: o.event, invoice: String(o.invoice ?? ''), status: o.status ?? '', result, read: { courier: o.courier || '', amount: o.amount, made: o.made, items: o.items.map((i) => ({ code: i.code || '', name: i.name.slice(0, 80), size: i.size, qty: i.qty })) }, shape: shape(body) });
  // Always a 2xx for an order we could read, so the platform does not switch the webhook off; the reason is in the answer
  return res.status(200).json(result);
}
