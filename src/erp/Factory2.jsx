import React, { useState } from 'react';
import {
  Lock, Scissors, Truck, ShoppingBag, PackageCheck, Scale, Target, BarChart3, ClipboardCheck, AlertTriangle
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, Bars, RecordManager,
  num, fmtNum, money, pct, shiftDate, downloadCsv
} from './core.jsx';
import { Ring } from './Gamify.jsx';

// Editable option lists (the user can add more from any dropdown → "➕ নতুন যোগ করুন")
export const FAC_PRODUCTS = ['পাঞ্জাবি', 'ট্রাউজার', 'পলো', 'শার্ট', 'ট্র্যাকস্যুট', 'জগার্স', 'জ্যাকেট', 'টি-শার্ট', 'সোয়েটশার্ট', 'হুডি', 'কামিজ', 'ধুতি'];
export const FAC_PROCESSES = ['সেলাই', 'ফিনিশিং', 'প্রিন্ট'];
export const FAC_PURCHASE_TYPES = ['রেগুলার বাটন', 'স্ন্যাপ বাটন', 'সুতা', 'জিপার', 'লেবেল / ট্যাগ', 'প্যাকেট / পলি', 'ইলাস্টিক', 'ইন্টারলাইনিং', 'অন্যান্য'];
export const FAC_COLORS = ['সাদা', 'কালো', 'নেভি', 'অফ হোয়াইট', 'গোল্ডেন', 'সিলভার', 'ব্রাউন', 'মেরুন', 'গ্রে', 'স্বচ্ছ'];
export const WH_SHOPS = ['মিরপুর শপ', 'হেড অফিস', 'দিনাজপুর শপ', 'সিলেট শপ'];

const PROC_TONE = { 'সেলাই': '#2563EB', 'ফিনিশিং': '#16A34A', 'প্রিন্ট': '#9333EA' };
const toneOf = (p, i) => PROC_TONE[p] || ['#D97706', '#0E7490', '#DB2777', '#4338CA'][i % 4];

// =========================================================================
// 1) PROCESS TARGETS — sewing / finishing / print, target vs achievement
// =========================================================================
export function processSummary(rows) {
  const t = rows.reduce((a, r) => a + num(r.target), 0);
  const d = rows.reduce((a, r) => a + num(r.achieved), 0);
  return { target: t, done: d, pct: pct(d, t) };
}

export function ProcessPlan() {
  const { getRecords, updateRecord, workDate, getConfig, currentUser } = useERP();
  const all = getRecords('fac_process');
  const day = all.filter(r => r.date === workDate);
  const processes = [...new Set([...getConfig('fac_processes', FAC_PROCESSES), ...day.map(r => r.process)])].filter(Boolean);
  const tot = processSummary(day);
  const trend = Array.from({ length: 10 }, (_, i) => {
    const ds = shiftDate(workDate, i - 9);
    const s = processSummary(all.filter(r => r.date === ds));
    return { label: ds.slice(8), title: `${ds}: ${fmtNum(s.done)} / ${fmtNum(s.target)}`, value: s.pct };
  });
  return (
    <>
      <div className="x-proc-hero">
        <Ring value={tot.pct} size={128} />
        <div style={{ minWidth: 0 }}>
          <div className="x-score-kicker"><Target size={14} /> আজকের প্রোডাকশন প্ল্যান — {workDate}</div>
          <div className="x-proc-total">মোট টার্গেট <b>{fmtNum(tot.target)}</b> পিস • অর্জন <b style={{ color: '#16A34A' }}>{fmtNum(tot.done)}</b> পিস • বাকি <b style={{ color: tot.target - tot.done > 0 ? '#DC2626' : '#16A34A' }}>{fmtNum(Math.max(0, tot.target - tot.done))}</b></div>
          <div className="x-proc-cards">
            {processes.map((p, i) => {
              const s = processSummary(day.filter(r => r.process === p));
              return (
                <div key={p} className="x-proc-card" style={{ '--k': toneOf(p, i) }}>
                  <div className="x-proc-name">{p}</div>
                  <div className="x-proc-num">{fmtNum(s.done)}<span> / {fmtNum(s.target)}</span></div>
                  <div className="x-progress" style={{ marginTop: 6, height: 8 }}><div style={{ width: `${Math.min(100, s.pct)}%`, background: toneOf(p, i) }} /></div>
                  <div className="x-proc-pct">{s.target ? `${s.pct}% অর্জন` : 'আজ টার্গেট নেই'}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Card>
        <SectionHead icon={ClipboardCheck} title="আজকের লাইন — অর্জন লিখুন" sub="দিনের শেষে প্রতিটা লাইনের অর্জন পিস লিখে 'সেভ' চাপুন — একবার সেভ হলে লক হয়ে যাবে 🔒" />
        {day.length === 0 ? <div className="x-empty">আজকের কোনো টার্গেট দেওয়া হয়নি — নিচে "টার্গেট যোগ করুন" চাপুন</div> : (
          <div className="table-wrap">
            <table className="erp-table">
              <thead><tr><th>প্রোডাক্ট</th><th>প্রসেস</th><th>কোড</th><th className="num">টার্গেট</th><th className="num" style={{ width: 130 }}>অর্জন (পিস)</th><th style={{ width: 170 }}>অগ্রগতি</th><th>নোট</th></tr></thead>
              <tbody>
                {day.map(r => {
                  const p = pct(r.achieved, r.target);
                  return (
                    <tr key={r._id}>
                      <td style={{ fontWeight: 700 }}>{r.product}</td>
                      <td><span className="badge" style={{ background: `${toneOf(r.process, 0)}1A`, color: toneOf(r.process, 0) }}>{r.process}</span></td>
                      <td>{r.code || '—'}</td>
                      <td className="num">{fmtNum(r.target)}</td>
                      <td className="num">
                        {r.achieved !== undefined && r.achieved !== '' && r.achieved !== null ? (
                          <span className="x-locked-val" title="সেভ হয়েছে — আর বদলানো যাবে না"><Lock size={11} /> {fmtNum(r.achieved)}</span>
                        ) : (
                          <form className="x-ach-form" onSubmit={e => {
                            e.preventDefault();
                            const v = e.currentTarget.elements.ach.value;
                            if (v === '' || !window.confirm(`${r.product} (${r.process}) — অর্জন ${v} পিস সেভ করবেন? সেভের পর আর বদলানো যাবে না।`)) return;
                            updateRecord(r._id, { achieved: num(v), achievedAt: new Date().toISOString(), achievedBy: currentUser.name });
                          }}>
                            <input name="ach" className="input" type="number" min="0" placeholder="পিস" />
                            <button type="submit" className="btn btn-primary btn-sm">সেভ</button>
                          </form>
                        )}
                      </td>
                      <td><Progress value={p} /><span style={{ fontSize: 11, fontWeight: 800 }}>{p}%</span></td>
                      <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>{r.note || ''}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr><td colSpan={3}>মোট</td><td className="num">{fmtNum(tot.target)}</td><td className="num">{fmtNum(tot.done)}</td><td colSpan={2}>{tot.pct}%</td></tr></tfoot>
            </table>
          </div>
        )}
      </Card>

      <RecordManager col="fac_process" title="টার্গেট রেজিস্টার" sub="কোন প্রোডাক্ট কোন প্রসেসে আজ কত পিস — প্রোডাক্ট বা প্রসেস নতুন হলে ড্রপডাউনে '➕ নতুন যোগ করুন'" icon={Scissors} addLabel="টার্গেট যোগ করুন" locked
        fields={[
          { key: 'date', label: 'তারিখ', type: 'date', required: true },
          { key: 'product', label: 'প্রোডাক্ট', type: 'select', options: FAC_PRODUCTS, optionsKey: 'fac_products', required: true, strong: true },
          { key: 'process', label: 'প্রসেস', type: 'select', options: FAC_PROCESSES, optionsKey: 'fac_processes', required: true },
          { key: 'code', label: 'কোড (ঐচ্ছিক)' },
          { key: 'target', label: 'টার্গেট (পিস)', type: 'number', required: true },
          { key: 'achieved', label: 'অর্জন (পিস)', type: 'number', noInput: true },
          { key: 'pc', label: 'অর্জন %', computed: r => (num(r.target) ? `${pct(r.achieved, r.target)}%` : '—') },
          { key: 'note', label: 'নোট', hideInTable: true },
        ]} />

      <Card>
        <SectionHead icon={BarChart3} title="১০ দিনের অর্জন % (টার্গেটের তুলনায়)" />
        <Bars data={trend} valueFmt={v => `${v}%`} />
      </Card>
    </>
  );
}

// =========================================================================
// 2) SUBCONTRACT — products given outside
// =========================================================================
export function Subcontract() {
  const { getRecords, addRecord, notify, workDate, currentUser } = useERP();
  const rets = getRecords('fac_contract_return');
  const backOf = (id) => rets.filter(x => x.contractId === id).reduce((a, x) => a + num(x.qty), 0);
  const all = getRecords('fac_contract').map(r => ({ ...r, qtyReceived: backOf(r._id) }));
  const by = {};
  all.forEach(r => {
    const k = r.contractor || '—';
    if (!by[k]) by[k] = { name: k, given: 0, back: 0, amount: 0, open: 0 };
    by[k].given += num(r.qtyGiven); by[k].back += num(r.qtyReceived); by[k].amount += num(r.qtyReceived) * num(r.rate);
    if (num(r.qtyGiven) > num(r.qtyReceived)) by[k].open += 1;
  });
  const rows = Object.values(by).sort((a, b) => (b.given - b.back) - (a.given - a.back));
  const given = rows.reduce((a, r) => a + r.given, 0);
  const back = rows.reduce((a, r) => a + r.back, 0);
  return (
    <>
      <div className="x-kpis">
        <Kpi tone="blue" icon={Truck} label="মোট বাইরে দেওয়া" value={`${fmtNum(given)} পিস`} />
        <Kpi tone="green" icon={PackageCheck} label="ফেরত পাওয়া" value={`${fmtNum(back)} পিস`} sub={`${pct(back, given)}%`} />
        <Kpi tone="red" icon={AlertTriangle} label="এখনও বাইরে" value={`${fmtNum(given - back)} পিস`} />
        <Kpi tone="amber" label="কন্ট্রাক্টরের বিল (ফেরত × রেট)" value={money(rows.reduce((a, r) => a + r.amount, 0))} />
      </div>
      <Card>
        <SectionHead icon={Truck} title="কন্ট্রাক্টর অনুযায়ী হিসাব" />
        <div className="table-wrap">
          <table className="erp-table">
            <thead><tr><th>কন্ট্রাক্টর</th><th className="num">দেওয়া</th><th className="num">ফেরত</th><th className="num">বাকি</th><th style={{ width: 150 }}>ফেরতের হার</th><th className="num">বিল</th></tr></thead>
            <tbody>{rows.length === 0 ? <tr><td colSpan={6} className="empty">এখনও কিছু বাইরে দেওয়া হয়নি</td></tr> : rows.map(r => (
              <tr key={r.name}><td style={{ fontWeight: 700 }}>{r.name}</td><td className="num">{fmtNum(r.given)}</td><td className="num">{fmtNum(r.back)}</td>
                <td className="num" style={{ fontWeight: 800, color: r.given - r.back > 0 ? 'var(--red)' : 'var(--green)' }}>{fmtNum(r.given - r.back)}</td>
                <td><Progress value={pct(r.back, r.given)} /></td><td className="num">{money(r.amount)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <RecordManager col="fac_contract" title="বাইরে কন্ট্রাক্ট রেজিস্টার" sub="মাল ফেরত এলে সেই লাইনের 'ফেরত পেলাম' বাটনে পিস লিখুন — একাধিকবার আংশিক ফেরতও দেওয়া যায়" icon={Truck} addLabel="বাইরে দিলাম" dateMode="month" locked
        rowActions={r => backOf(r._id) < num(r.qtyGiven) && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={async () => {
            const left = num(r.qtyGiven) - backOf(r._id);
            const v = window.prompt(`${r.contractor} — ${r.product}: কত পিস ফেরত পেলেন? (বাকি ${left})`, String(left));
            if (!v || !num(v)) return;
            if (!window.confirm(`${num(v)} পিস ফেরত এন্ট্রি সেভ করবেন? পরে বদলানো যাবে না।`)) return;
            const ok = await addRecord('fac_contract_return', { contractId: r._id, date: workDate, qty: num(v), by: currentUser.name });
            if (ok) notify('ফেরত এন্ট্রি সেভ হয়েছে ✓', 'ok');
          }}><PackageCheck size={13} /> ফেরত পেলাম</button>
        )}
        fields={[
          { key: 'date', label: 'দেওয়ার তারিখ', type: 'date', required: true },
          { key: 'contractor', label: 'কন্ট্রাক্টর / কারখানা', type: 'select', options: [], optionsKey: 'fac_contractors', required: true, strong: true },
          { key: 'product', label: 'প্রোডাক্ট', type: 'select', options: FAC_PRODUCTS, optionsKey: 'fac_products', required: true },
          { key: 'process', label: 'কী কাজ', type: 'select', options: ['ফুল প্রোডাক্ট', ...FAC_PROCESSES], optionsKey: 'fac_contract_work', required: true },
          { key: 'code', label: 'কোড' },
          { key: 'qtyGiven', label: 'দেওয়া (পিস)', type: 'number', required: true },
          { key: 'got', label: 'ফেরত পেয়েছি', computed: r => backOf(r._id), render: v => fmtNum(v) },
          { key: 'left', label: 'বাকি', computed: r => num(r.qtyGiven) - backOf(r._id), render: v => <b style={{ color: v > 0 ? 'var(--red)' : 'var(--green)' }}>{fmtNum(v)}</b> },
          { key: 'rate', label: 'রেট (প্রতি পিস ৳)', type: 'money' },
          { key: 'dueDate', label: 'ফেরতের তারিখ', type: 'date' },
          { key: 'note', label: 'নোট', hideInTable: true },
        ]} />
    </>
  );
}

// =========================================================================
// 3) PURCHASES — buttons (regular / snap) by colour, thread, zipper, ...
// =========================================================================
export function Purchases() {
  const { getRecords, workDate } = useERP();
  const all = getRecords('fac_purchase');
  const month = all.filter(r => (r.date || '').slice(0, 7) === workDate.slice(0, 7));
  const cost = (rs) => rs.reduce((a, r) => a + num(r.qty) * num(r.rate), 0);
  const byType = {};
  month.forEach(r => {
    const t = r.itemType || '—';
    if (!byType[t]) byType[t] = { type: t, qty: 0, unit: r.unit || 'পিস', cost: 0, colors: {} };
    byType[t].qty += num(r.qty); byType[t].cost += num(r.qty) * num(r.rate);
    const c = r.color || '—';
    byType[t].colors[c] = (byType[t].colors[c] || 0) + num(r.qty);
  });
  const types = Object.values(byType).sort((a, b) => b.cost - a.cost);
  return (
    <>
      <div className="x-kpis">
        <Kpi tone="blue" icon={ShoppingBag} label="আজকের পারচেস" value={money(cost(all.filter(r => r.date === workDate)))} sub={`${all.filter(r => r.date === workDate).length} এন্ট্রি`} />
        <Kpi tone="indigo" label={`এই মাসে (${workDate.slice(0, 7)})`} value={money(cost(month))} sub={`${month.length} এন্ট্রি`} />
        <Kpi tone="amber" label="বাটন কেনা (এই মাস)" value={`${fmtNum(month.filter(r => /বাটন/.test(r.itemType || '')).reduce((a, r) => a + num(r.qty), 0))} পিস`} />
      </div>
      <Card>
        <SectionHead icon={ShoppingBag} title="এই মাসে কী কী কেনা হলো — ধরন ও কালার অনুযায়ী" />
        {types.length === 0 ? <div className="x-empty">এই মাসে কোনো পারচেস নেই</div> : (
          <div className="x-buy-grid">
            {types.map(t => (
              <div key={t.type} className="x-buy">
                <div className="x-buy-top"><b>{t.type}</b><span>{money(t.cost)}</span></div>
                <div className="x-buy-qty">{fmtNum(t.qty)} <small>{t.unit}</small></div>
                <div className="x-buy-colors">
                  {Object.entries(t.colors).sort((a, b) => b[1] - a[1]).map(([c, q]) => <span key={c} className="badge gray">{c}: <b>{fmtNum(q)}</b></span>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <RecordManager col="fac_purchase" title="পারচেস রেজিস্টার" sub="বাটন (রেগুলার / স্ন্যাপ), সুতা, জিপার, লেবেল — যা কেনা হয়। নতুন ধরন বা কালার হলে ড্রপডাউনে '➕ নতুন যোগ করুন'" icon={ShoppingBag} addLabel="পারচেস যোগ করুন" dateMode="month" locked
        fields={[
          { key: 'date', label: 'তারিখ', type: 'date', required: true },
          { key: 'itemType', label: 'কী কেনা হলো', type: 'select', options: FAC_PURCHASE_TYPES, optionsKey: 'fac_purchase_types', required: true, strong: true },
          { key: 'item', label: 'বিবরণ / সাইজ', placeholder: 'যেমন: ১৮ লাইন, ৪ ছিদ্র' },
          { key: 'color', label: 'কালার', type: 'select', options: FAC_COLORS, optionsKey: 'fac_colors' },
          { key: 'qty', label: 'পরিমাণ', type: 'number', required: true },
          { key: 'unit', label: 'ইউনিট', type: 'select', options: ['পিস', 'গ্রোস', 'ডজন', 'কেজি', 'রোল', 'গজ', 'প্যাকেট', 'বক্স'], optionsKey: 'fac_units', default: 'পিস' },
          { key: 'rate', label: 'দর (৳)', type: 'money', required: true },
          { key: 'amount', label: 'মোট (৳)', computed: r => num(r.qty) * num(r.rate), render: v => <b>{money(v)}</b> },
          { key: 'supplier', label: 'সাপ্লায়ার', type: 'select', options: [], optionsKey: 'fac_suppliers' },
          { key: 'note', label: 'নোট', hideInTable: true },
        ]} />
    </>
  );
}

// 4) Warehouse flow (send, receive, sale, return, stock) lives in Stock.jsx

export const FACTORY2_CSS = `
  .x-proc-hero { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 22px; align-items: center; margin-bottom: 18px; border-radius: 20px; padding: 18px 20px; background: linear-gradient(120deg, #fff, #F5F8FF 60%, #EEF6FF); border: 1px solid #DCE6F7; box-shadow: var(--shadow), var(--bevel); animation: x-rise .45s ease both; }
  .x-proc-total { font-size: 14px; color: #475569; margin: 4px 0 12px; }
  .x-proc-total b { font-family: var(--font-num); font-size: 17px; color: var(--text-strong); }
  .x-proc-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
  .x-proc-card { background: #fff; border: 1px solid var(--border); border-top: 3px solid var(--k); border-radius: 14px; padding: 12px 14px; }
  .x-proc-name { font-size: 13px; font-weight: 800; color: var(--k); }
  .x-proc-num { font-size: 24px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); }
  .x-proc-num span { font-size: 14px; color: var(--muted); }
  .x-proc-pct { font-size: 11.5px; font-weight: 700; color: var(--muted); margin-top: 4px; }
  .x-buy-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
  .x-buy { border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px; background: linear-gradient(180deg, #FAFCFF, #fff); }
  .x-buy-top { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; }
  .x-buy-top span { font-weight: 800; color: var(--green); font-family: var(--font-num); }
  .x-buy-qty { font-size: 22px; font-weight: 800; font-family: var(--font-num); margin: 4px 0 8px; }
  .x-buy-qty small { font-size: 12px; color: var(--muted); }
  .x-buy-colors { display: flex; flex-wrap: wrap; gap: 5px; }
  .x-ach-form { display: inline-flex; gap: 6px; justify-content: flex-end; }
  .x-ach-form .input { width: 84px; padding: 6px 8px; text-align: right; }
  .x-locked-val { display: inline-flex; align-items: center; gap: 5px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 4px 10px; }
  .x-locked-val svg { color: var(--muted); }
  @media (max-width: 900px) { .x-proc-hero { grid-template-columns: 1fr; justify-items: start; } }
`;

// =========================================================================
// 5) FABRIC MONTHLY REPORT — bought, used, wasted, pieces made
// =========================================================================
export function FabricMonthReport() {
  const { fabricList, getRecords, workDate } = useERP();
  const [month, setMonth] = useState(workDate.slice(0, 7));
  const meta = getRecords('fabric_meta');
  const metaOf = (id) => meta.find(m => m.fabricId === id);
  const pDate = (f) => metaOf(f.id)?.purchaseDate || (f.created_at ? String(f.created_at).slice(0, 10) : '');
  const bought = fabricList.filter(f => pDate(f).slice(0, 7) === month);
  const uses = getRecords('fabric_use').filter(u => (u.date || '').slice(0, 7) === month);
  const keyOf = (name, color) => `${name || '—'}|${color || '—'}`;
  const fabById = Object.fromEntries(fabricList.map(f => [f.id, f]));
  const map = {};
  const row = (name, color) => {
    const k = keyOf(name, color);
    if (!map[k]) map[k] = { name: name || '—', color: color || '—', bought: 0, cost: 0, used: 0, waste: 0, pieces: 0, products: {} };
    return map[k];
  };
  bought.forEach(f => { const r = row(f.fabric_name, f.fabric_color); r.bought += num(f.total_quantity); r.cost += num(f.total_quantity) * num(f.unit_price); });
  uses.forEach(u => {
    const f = fabById[u.fabricId];
    const r = row(f ? f.fabric_name : (u.fabric || '').split(' • ')[0], f ? f.fabric_color : '');
    r.used += num(u.qty); r.waste += num(u.waste); r.pieces += num(u.pieces);
    if (u.product) r.products[u.product] = (r.products[u.product] || 0) + num(u.pieces);
  });
  const rows = Object.values(map).sort((a, b) => b.bought + b.used - (a.bought + a.used));
  const T = rows.reduce((a, r) => ({ bought: a.bought + r.bought, cost: a.cost + r.cost, used: a.used + r.used, waste: a.waste + r.waste, pieces: a.pieces + r.pieces }), { bought: 0, cost: 0, used: 0, waste: 0, pieces: 0 });
  const byProduct = Object.entries(uses.reduce((m, u) => { if (u.product) { m[u.product] = m[u.product] || { pcs: 0, yd: 0 }; m[u.product].pcs += num(u.pieces); m[u.product].yd += num(u.qty); } return m; }, {}))
    .map(([p, v]) => ({ p, ...v })).sort((a, b) => b.pcs - a.pcs);
  const daily = bought.map(f => ({ date: pDate(f), name: f.fabric_name, color: f.fabric_color, qty: num(f.total_quantity), rate: num(f.unit_price), sup: metaOf(f.id)?.supplier || '' })).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <div className="x-sec-head" style={{ marginBottom: 0 }}>
          <div><div className="card-title">ফেব্রিক মাসিক রিপোর্ট</div><div className="card-sub">কত গজ কিনলাম → কত গজে প্রোডাক্ট হলো → কত গজ ওয়েস্ট হলো</div></div>
          <div className="toolbar">
            <input type="month" className="input" style={{ width: 160 }} value={month} onChange={e => setMonth(e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`fabric-report-${month}.csv`, ['Fabric', 'Color', 'Bought', 'Cost', 'Used for production', 'Wastage', 'Wastage %', 'Pieces', 'Yards per piece', 'Products'], rows.map(r => [r.name, r.color, r.bought, r.cost, r.used, r.waste, pct(r.waste, r.used + r.waste), r.pieces, r.pieces ? (r.used / r.pieces).toFixed(2) : '', Object.entries(r.products).map(([p, q]) => `${p}:${q}`).join(' | ')]))}>CSV</button>
            <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}>প্রিন্ট / PDF</button>
          </div>
        </div>
      </Card>
      <div className="x-kpis">
        <Kpi tone="blue" label="এই মাসে কেনা" value={`${fmtNum(T.bought)} গজ`} sub={`${money(T.cost)} • গড় দর ${money(T.bought ? T.cost / T.bought : 0)}`} />
        <Kpi tone="green" label="প্রোডাকশনে গেছে" value={`${fmtNum(T.used)} গজ`} sub={`${fmtNum(T.pieces)} পিস তৈরি`} />
        <Kpi tone="red" label="ওয়েস্টেজ" value={`${fmtNum(T.waste)} গজ`} sub={`মোট ব্যবহারের ${pct(T.waste, T.used + T.waste)}%`} />
        <Kpi tone="purple" label="প্রতি পিসে গড়" value={T.pieces ? `${(T.used / T.pieces).toFixed(2)} গজ` : '—'} />
      </div>
      <Card>
        <SectionHead icon={Scale} title="কাপড় ও কালার অনুযায়ী — কেনা, ব্যবহার, ওয়েস্টেজ" />
        <div className="table-wrap">
          <table className="erp-table">
            <thead><tr><th>কাপড়</th><th>কালার</th><th className="num">কেনা (গজ)</th><th className="num">খরচ</th><th className="num">প্রোডাকশনে</th><th className="num">ওয়েস্টেজ</th><th className="num">ওয়েস্ট %</th><th className="num">পিস</th><th className="num">গজ / পিস</th><th>কোন প্রোডাক্ট কত পিস</th></tr></thead>
            <tbody>{rows.length === 0 ? <tr><td colSpan={10} className="empty">এই মাসে কোনো কেনা বা ব্যবহার নেই</td></tr> : rows.map(r => {
              const wp = pct(r.waste, r.used + r.waste);
              return (
                <tr key={r.name + r.color}>
                  <td style={{ fontWeight: 700 }}>{r.name}</td><td>{r.color}</td>
                  <td className="num">{fmtNum(r.bought)}</td><td className="num">{money(r.cost)}</td>
                  <td className="num">{fmtNum(r.used)}</td>
                  <td className="num" style={{ color: r.waste ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{fmtNum(r.waste)}</td>
                  <td className="num"><span className={`badge ${wp > 10 ? 'red' : wp > 5 ? 'amber' : 'green'}`}>{wp}%</span></td>
                  <td className="num">{fmtNum(r.pieces)}</td>
                  <td className="num">{r.pieces ? (r.used / r.pieces).toFixed(2) : '—'}</td>
                  <td style={{ fontSize: 12 }}>{Object.entries(r.products).map(([p, q]) => <span key={p} className="badge gray" style={{ marginRight: 4 }}>{p}: {fmtNum(q)}</span>)}</td>
                </tr>
              );
            })}</tbody>
            {rows.length > 0 && <tfoot><tr><td colSpan={2}>মোট</td><td className="num">{fmtNum(T.bought)}</td><td className="num">{money(T.cost)}</td><td className="num">{fmtNum(T.used)}</td><td className="num">{fmtNum(T.waste)}</td><td className="num">{pct(T.waste, T.used + T.waste)}%</td><td className="num">{fmtNum(T.pieces)}</td><td className="num">{T.pieces ? (T.used / T.pieces).toFixed(2) : '—'}</td><td /></tr></tfoot>}
          </table>
        </div>
      </Card>
      <div className="grid-2">
        <Card>
          <SectionHead title="প্রোডাক্ট অনুযায়ী — কত পিস, কত গজ" />
          {byProduct.length === 0 ? <div className="x-empty">ব্যবহার এন্ট্রিতে প্রোডাক্ট ও পিস দিলে এখানে দেখাবে</div> : byProduct.map(r => (
            <div key={r.p} className="x-list-row"><span><b>{r.p}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>{fmtNum(r.yd)} গজ • {r.pcs ? (r.yd / r.pcs).toFixed(2) : '—'} গজ/পিস</span></span><b>{fmtNum(r.pcs)} পিস</b></div>
          ))}
        </Card>
        <Card>
          <SectionHead title="এই মাসের কেনাকাটা — কোন দিন কোন রেটে" />
          <div className="table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
            <table className="erp-table">
              <thead><tr><th>তারিখ</th><th>কাপড় / কালার</th><th className="num">গজ</th><th className="num">রেট</th><th className="num">মোট</th></tr></thead>
              <tbody>{daily.length === 0 ? <tr><td colSpan={5} className="empty">এই মাসে কেনা হয়নি</td></tr> : daily.map((d, i) => (
                <tr key={i}><td>{d.date}</td><td><b>{d.name}</b> {d.color}{d.sup ? <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{d.sup}</div> : null}</td><td className="num">{fmtNum(d.qty)}</td><td className="num">{money(d.rate)}</td><td className="num">{money(d.qty * d.rate)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
