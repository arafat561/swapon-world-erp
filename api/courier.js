// GET /api/courier?from=2026-12-01&to=2026-12-21 — how the brands' courier parcels turned out.
// Add &daily=1 for the same figures day by day (31 days at most).
// Only totals come back (counts and taka), never a customer's name, phone or address.
// The courier keys live in Vercel's Environment Variables, never in this code:
//   STEADFAST_SW_API_KEY, STEADFAST_SW_SECRET_KEY  (Swapon's World)
//   STEADFAST_SR_API_KEY, STEADFAST_SR_SECRET_KEY  (Stone Rose)
const STEADFAST = 'https://portal.packzy.com/api/v1';
const BRANDS = { "Swapon's World": 'SW', 'Stone Rose': 'SR' };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const config = { maxDuration: 30 };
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
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
    return res.status(200).json({ from, to, daily });
  }
  const out = {};
  await Promise.all(Object.entries(BRANDS).map(async ([brand, tag]) => {
    const [stats, states] = await Promise.all([steadfast(tag, `/stats?from=${from}&to=${to}`), steadfast(tag, '/parcel_states')]);
    out[brand] = { steadfast: stats.missing ? { connected: false } : stats.error ? { connected: true, error: stats.error } : {
      connected: true,
      successRate: Number.isFinite(Number(stats.data.success_rate)) ? Number(stats.data.success_rate) : null,
      outcomes: totals(stats.data),
      now: states.data ? totals(states.data.states) : {},
    } };
  }));
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
  return res.status(200).json({ from, to, brands: out });
}
