// POST /api/pathao-hook?brand=SW (or SR) — Pathao calls this every time a parcel moves (picked, delivered, returned …).
// Only the order number, the status, the amounts and the dates are kept, never the customer's name, phone or address.
// The secret typed in Pathao's Webhook Integration must equal PATHAO_WEBHOOK_SECRET in Vercel's Environment Variables.
import { timingSafeEqual } from 'node:crypto';

const DB = 'https://ndaxzdzkotubloaehpqe.supabase.co/rest/v1/tasks';
const DB_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO';
const dbHeaders = { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}`, 'Content-Type': 'application/json' };
const BRANDS = { SW: "Swapon's World", SR: 'Stone Rose' };
const ROLE = 'cx:pathao';
const PATHAO_REPLY = 'f3992ecc-59da-4cbe-a049-a13da2018d51'; // the value Pathao's page asks every answer to carry
// Pathao writes times like "2026-12-21 15:37:50", already in Dhaka time
const dhakaDay = (t) => { if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(String(t || ''))) return String(t).slice(0, 10); const d = t ? new Date(t) : new Date(); return new Date((Number.isNaN(d.getTime()) ? Date.now() : d.getTime()) + 6 * 3600e3).toISOString().slice(0, 10); };
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const clean = (v, n = 60) => String(v ?? '').replace(/[^\w\-./: ]/g, '').slice(0, n);
const num = (v) => Number(v) || 0;

// Pathao event → the same words SteadFast uses, so both couriers are counted alike
export function statusOf(event) {
  if (/^store/i.test(String(event || ''))) return '';
  const e = String(event || '').toLowerCase().replace(/^order[._ -]?/, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  if (/^delivered$/.test(e)) return 'delivered';
  if (/partial/.test(e)) return 'partial_delivered';
  if (/exchange/.test(e)) return 'delivered';
  if (/^return|returned|paid-return/.test(e)) return 'cancelled';
  if (/pickup-cancel/.test(e)) return 'pickup_cancelled';
  if (/hold/.test(e)) return 'hold';
  if (/delivery-failed/.test(e)) return 'pending';
  if (/^(pickup|picked)$|sorting|transit|last-mile|assigned-for-delivery/.test(e)) return 'pending';
  if (/created|pickup-requested|assigned-for-pickup|pickup-failed/.test(e)) return 'in_review';
  return ''; // order updated, payment invoice, store events: the status stays as it was
}
const FINAL = ['delivered', 'partial_delivered', 'cancelled', 'pickup_cancelled'];
const reply = (res, code, body) => { res.setHeader('X-Pathao-Merchant-Webhook-Integration-Secret', PATHAO_REPLY); return res.status(code).json(body); };

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'POST only' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  if (body.event === 'webhook_integration') return reply(res, 202, { status: 'ok' }); // Pathao's check when the webhook is added
  const secret = process.env.PATHAO_WEBHOOK_SECRET;
  if (!secret) return reply(res, 500, { error: 'Webhook secret is not set up' });
  // Pathao sends the secret in a header; any header carrying it exactly is accepted
  if (!Object.values(req.headers || {}).some((v) => same(String(v).replace(/^Bearer\s+/i, '').trim(), secret.trim()))) return reply(res, 401, { error: 'Unauthorized' });
  const tag = String(req.query?.brand || '').toUpperCase();
  if (!BRANDS[tag]) return reply(res, 422, { error: 'brand must be SW or SR' });
  const cid = clean(body.consignment_id, 40);
  if (!cid) return reply(res, 202, { status: 'ok', note: 'not a parcel update' });
  const event = clean(body.event, 60);
  const status = statusOf(event);
  const at = clean(body.updated_at || body.timestamp, 30) || new Date().toISOString();
  const day = dhakaDay(at);
  const rec = {
    courier: 'Pathao', brand: BRANDS[tag], cid, invoice: clean(body.merchant_order_id || body.invoice_id || body.invoice), event, updated: at,
    ...(num(body.collected_amount) ? { cod: num(body.collected_amount) } : {}), ...(num(body.amount_to_collect) ? { cod: num(body.amount_to_collect) } : {}),
    ...(num(body.delivery_fee) ? { charge: num(body.delivery_fee) } : {}), ...(body.reason ? { reason: String(body.reason).replace(/\d{6,}/g, '…').slice(0, 120) } : {}),
  };
  try {
    const found = await fetch(`${DB}?select=id,title&role=eq.${ROLE}&title=like.*${encodeURIComponent(`"cid":"${cid}"`)}*&limit=1`, { headers: dbHeaders }).then((r) => r.json());
    const old = Array.isArray(found) && found.length ? JSON.parse(found[0].title) : null;
    const late = old && at < (old.updated || '');
    const next = { ...(old || {}), ...rec, ...(late ? { event: old.event, updated: old.updated } : {}), status: old?.status || 'in_review', days: { ...(old?.days || {}) } };
    // A later event never undoes a delivery or a return, and an old event arriving late changes nothing
    if (status && (!old || (at >= (old.statusAt || '') && !(FINAL.includes(old.status) && !FINAL.includes(status))))) { next.status = status; next.statusAt = at; }
    if (status === 'pending' && !next.days.picked && /pick/i.test(event)) next.days.picked = day;
    if (FINAL.includes(status) && !next.days[status]) next.days[status] = day;
    if (old) await fetch(`${DB}?id=eq.${found[0].id}`, { method: 'PATCH', headers: dbHeaders, body: JSON.stringify({ title: JSON.stringify(next) }) });
    else await fetch(DB, { method: 'POST', headers: dbHeaders, body: JSON.stringify([{ role: ROLE, time: day, title: JSON.stringify(next) }]) });
  } catch { return reply(res, 500, { error: 'could not save' }); }
  return reply(res, 202, { status: 'ok' });
}
