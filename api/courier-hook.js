// POST /api/courier-hook?brand=SW (or SR) — SteadFast calls this every time a parcel's status changes.
// Only the order number, the status and the amount are kept, never the customer's name, phone or address.
// SteadFast sends "Authorization: Bearer <token>"; the token is STEADFAST_WEBHOOK_TOKEN in Vercel's Environment Variables.
import { timingSafeEqual } from 'node:crypto';

const DB = 'https://ndaxzdzkotubloaehpqe.supabase.co/rest/v1/tasks';
const DB_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO';
const dbHeaders = { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}`, 'Content-Type': 'application/json' };
const BRANDS = { SW: "Swapon's World", SR: 'Stone Rose' };
export const ROLE = 'cx:steadfast';
const dhakaDay = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const clean = (v, n = 60) => String(v ?? '').replace(/[^\w\-./: ]/g, '').slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const token = process.env.STEADFAST_WEBHOOK_TOKEN;
  if (!token) return res.status(500).json({ error: 'Webhook token is not set up' });
  if (!same(req.headers.authorization || '', `Bearer ${token.trim()}`)) return res.status(401).json({ error: 'Unauthorized' });
  const tag = String(req.query?.brand || '').toUpperCase();
  if (!BRANDS[tag]) return res.status(422).json({ error: 'brand must be SW or SR' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const cid = clean(body?.consignment_id, 30);
  if (!cid) return res.status(200).json({ status: 'success', note: 'not a parcel update' }); // payouts, return lists
  const status = clean(body.status || body.delivery_status, 40).toLowerCase();
  const updated = clean(body.updated_at, 25);
  const rec = { courier: 'SteadFast', brand: BRANDS[tag], cid, invoice: clean(body.invoice), tracking: clean(body.tracking_code, 30), cod: Number(body.cod_amount) || 0, ...(Number(body.delivery_charge) ? { charge: Number(body.delivery_charge) } : {}), ...(status ? { status } : {}), ...(body.tracking_message ? { message: String(body.tracking_message).replace(/\d{6,}/g, '…').slice(0, 160) } : {}), updated: updated || new Date().toISOString() };
  try {
    const found = await fetch(`${DB}?select=id,title&role=eq.${ROLE}&title=like.*${encodeURIComponent(`"cid":"${cid}"`)}*&limit=1`, { headers: dbHeaders }).then((r) => r.json());
    if (Array.isArray(found) && found.length) {
      const old = JSON.parse(found[0].title);
      if ((old.updated || '') > rec.updated) return res.status(200).json({ status: 'success', note: 'older update ignored' });
      await fetch(`${DB}?id=eq.${found[0].id}`, { method: 'PATCH', headers: dbHeaders, body: JSON.stringify({ title: JSON.stringify({ ...old, ...rec, status: rec.status || old.status }) }) });
    } else {
      await fetch(DB, { method: 'POST', headers: dbHeaders, body: JSON.stringify([{ role: ROLE, time: dhakaDay(), title: JSON.stringify(rec) }]) });
    }
  } catch { return res.status(500).json({ error: 'could not save' }); }
  return res.status(200).json({ status: 'success' });
}
