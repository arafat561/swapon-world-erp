// GET /api/courier?from=2026-12-01&to=2026-12-21 — how the brands' courier parcels turned out.
// Add &daily=1 for the same figures day by day (31 days at most), or &list=1 for every parcel with its order number.
// Only totals come back (counts and taka), never a customer's name, phone or address.
// The courier keys live in Vercel's Environment Variables, never in this code:
//   STEADFAST_SW_API_KEY, STEADFAST_SW_SECRET_KEY  (Swapon's World)
//   STEADFAST_SR_API_KEY, STEADFAST_SR_SECRET_KEY  (Stone Rose)
const STEADFAST = 'https://portal.packzy.com/api/v1';
const BRANDS = { "Swapon's World": 'SW', 'Stone Rose': 'SR' };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const config = { maxDuration: 30 };
const DB = 'https://ndaxzdzkotubloaehpqe.supabase.co/rest/v1/tasks';
const DB_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO';
// Pathao parcels, kept by /api/pathao-hook, booked between two days
const pathaoRows = async (from, to) => {
  try {
    const rows = await fetch(`${DB}?select=title,time&role=eq.cx:pathao&time=gte.${from}&time=lte.${to}&limit=20000`, { headers: { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}` } }).then((r) => r.json());
    return (Array.isArray(rows) ? rows : []).map((r) => ({ ...JSON.parse(r.title), booked: r.time }));
  } catch { return []; }
};
const pathaoOn = () => !!process.env.PATHAO_WEBHOOK_SECRET;
// Counts in the shape SteadFast's /stats uses: total, delivered, partial, cancelled, pending, approval
const PGROUP = { delivered: 'delivered', partial_delivered: 'partial', cancelled: 'cancelled', pickup_cancelled: 'cancelled' };
function pathaoTotals(list) {
  const o = { total: { count: 0, cod: 0 }, delivered: { count: 0, cod: 0 }, partial: { count: 0, cod: 0 }, cancelled: { count: 0, cod: 0 }, pending: { count: 0, cod: 0 }, approval: { count: 0, cod: 0 } };
  list.forEach((p) => { const g = PGROUP[p.status] || 'pending'; [o.total, o[g]].forEach((x) => { x.count += 1; x.cod += Number(p.cod) || 0; }); });
  const done = o.delivered.count + o.partial.count + o.cancelled.count;
  return { outcomes: o, successRate: done ? Math.round(((o.delivered.count + o.partial.count) / done) * 100) : null };
}
const STATES = ['in_review', 'delivery_processing', 'cod_processing', 'return_requests'];
// A parcel without the customer's name, phone or address
const parcel = (p, brand, state) => ({
  brand, cid: String(p.consignment_id ?? p.id ?? ''), invoice: String(p.invoice ?? ''), tracking: String(p.tracking_code ?? ''),
  status: String(p.status ?? p.delivery_status ?? '').toLowerCase(), cod: Number(p.cod_amount) || 0,
  booked: String(p.created_at ?? '').slice(0, 10), updated: String(p.updated_at ?? ''), state,
  ...(p.item_description ? { items: String(p.item_description).slice(0, 200) } : {}),
});
const addDay = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
// Runs the jobs a few at a time so SteadFast is not flooded
async function few(jobs, n = 8) {
  const out = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

async function steadfast(tag, path) {
  const key = process.env[`STEADFAST_${tag}_API_KEY`]; const secret = process.env[`STEADFAST_${tag}_SECRET_KEY`];
  if (!key || !secret) return { missing: true };
  try {
    const r = await fetch(STEADFAST + path, { headers: { 'Api-Key': key.trim(), 'Secret-Key': secret.trim(), Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) return { error: 'SteadFast did not accept the key' };
    if (!r.ok) return { error: `SteadFast answered ${r.status}` };
    return { data: j };
  } catch { return { error: 'SteadFast could not be reached' }; }
}

// Keeps only numbers: { delivered: { count, cod_amount }, … } and the success rate
const totals = (j) => {
  const out = {};
  Object.entries(j || {}).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && Number.isFinite(Number(v.count))) out[k] = { count: Number(v.count), cod: Number(v.cod_amount) || 0 };
  });
  return out;
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const { from, to } = req.query || {};
  if (!DAY.test(from || '') || !DAY.test(to || '') || from > to) return res.status(422).json({ error: 'from and to must be dates, from not after to' });
  if (req.query.list) {
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
    if (days > 62) return res.status(422).json({ error: 'the parcel list is for 62 days at most' });
    const out = {};
    await Promise.all(Object.entries(BRANDS).map(async ([brand, tag]) => {
      const b = out[brand] = { connected: true, parcels: [] };
      await Promise.all(STATES.map(async (state) => {
        for (let page = 1; page <= 30; page += 1) {
          const r = await steadfast(tag, `/parcel_states/${state}?page=${page}&per_page=100`);
          if (r.missing) { b.connected = false; return; }
          if (r.error) { b.error = r.error; return; }
          const list = Array.isArray(r.data.data) ? r.data.data : [];
          list.forEach((p) => b.parcels.push(parcel(p, brand, state)));
          if (!list.length || page >= Number(r.data.meta?.last_page || 1)) break;
        }
      }));
    }));
    // Parcels SteadFast reported through the webhook, including the finished ones
    try {
      const rows = await fetch(`${DB}?select=title,time&role=eq.cx:steadfast&time=gte.${from}&time=lte.${to}&limit=20000`, { headers: { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}` } }).then((r) => r.json());
      (Array.isArray(rows) ? rows : []).forEach((row) => {
        const x = JSON.parse(row.title); const b = out[x.brand]; if (!b) return;
        const live = b.parcels.find((p) => p.cid === x.cid);
        if (live) { if ((x.updated || '') > (live.updated || '')) Object.assign(live, { status: x.status || live.status, updated: x.updated }); }
        else b.parcels.push({ brand: x.brand, cid: x.cid, invoice: x.invoice, tracking: x.tracking || '', status: x.status || '', cod: x.cod || 0, booked: row.time, updated: x.updated || '', state: '' });
      });
    } catch { /* the live list is still shown */ }
    Object.values(out).forEach((b) => b.parcels.forEach((p) => { p.courier = 'SteadFast'; }));
    const plist = {};
    (pathaoOn() ? await pathaoRows(from, to) : []).forEach((x) => {
      const b = plist[x.brand] = plist[x.brand] || { connected: true, parcels: [] };
      b.parcels.push({ courier: 'Pathao', brand: x.brand, cid: x.cid, invoice: x.invoice || '', tracking: '', status: x.status || '', cod: x.cod || 0, booked: x.booked, updated: x.updated || '', state: '', ...(x.reason ? { note: x.reason } : {}) });
    });
    Object.keys(BRANDS).forEach((brand) => { if (!plist[brand]) plist[brand] = { connected: pathaoOn(), parcels: [] }; });
    Object.values(out).forEach((b) => { b.parcels = b.parcels.filter((p) => !p.booked || (p.booked >= from && p.booked <= to)).sort((x, y) => (y.booked + y.cid).localeCompare(x.booked + x.cid)); });
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json({ from, to, list: out, pathao: plist });
  }
  if (req.query.daily) {
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
    if (days > 31) return res.status(422).json({ error: 'daily figures are for 31 days at most' });
    const list = Array.from({ length: days }, (_, i) => addDay(from, i));
    const jobs = Object.entries(BRANDS).flatMap(([brand, tag]) => list.map((d) => async () => [brand, d, await steadfast(tag, `/stats?from=${d}&to=${d}`)]));
    const daily = {};
    (await few(jobs)).forEach(([brand, d, r]) => {
      const b = daily[brand] = daily[brand] || { connected: !r.missing, days: [] };
      if (r.missing) return;
      if (r.error) { b.error = r.error; return; }
      b.days.push({ date: d, successRate: Number(r.data.success_rate) || 0, outcomes: totals(r.data) });
    });
    Object.values(daily).forEach((b) => b.days.sort((x, y) => y.date.localeCompare(x.date)));
    const pdaily = {};
    const prow = pathaoOn() ? await pathaoRows(from, to) : [];
    Object.keys(BRANDS).forEach((brand) => {
      pdaily[brand] = { connected: pathaoOn(), days: list.slice().reverse().map((d) => { const t = pathaoTotals(prow.filter((p) => p.brand === brand && p.booked === d)); return { date: d, successRate: t.successRate, outcomes: t.outcomes }; }) };
    });
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
    return res.status(200).json({ from, to, daily, pathao: pdaily });
  }
  const out = {};
  const pathao = pathaoOn() ? await pathaoRows(from, to) : [];
  await Promise.all(Object.entries(BRANDS).map(async ([brand, tag]) => {
    const [stats, states] = await Promise.all([steadfast(tag, `/stats?from=${from}&to=${to}`), steadfast(tag, '/parcel_states')]);
    out[brand] = { pathao: pathaoOn() ? { connected: true, ...pathaoTotals(pathao.filter((p) => p.brand === brand)), now: {} } : { connected: false }, steadfast: stats.missing ? { connected: false } : stats.error ? { connected: true, error: stats.error } : {
      connected: true,
      successRate: Number.isFinite(Number(stats.data.success_rate)) ? Number(stats.data.success_rate) : null,
      outcomes: totals(stats.data),
      now: states.data ? totals(states.data.states) : {},
    } };
  }));
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
  return res.status(200).json({ from, to, brands: out });
}
