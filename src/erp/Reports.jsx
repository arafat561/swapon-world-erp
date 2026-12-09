import React, { useState } from 'react';
import {
  FileText, Printer, Download, TrendingUp, Package, Users, Wallet, ClipboardList, Megaphone, Layers,
  Award, ArrowLeft, Target, BarChart3, AlertTriangle, DoorOpen, Calendar
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, Bars, HBars, num, fmtNum, money, pct, shiftDate, localDateStr,
  downloadCsv, isDoneStatus, parseTask, fmtDuration, minutesBetween
} from './core.jsx';
import { parseProd, prodSum, salesSummary, groupSum, accountsTotals } from './metrics.js';
import { FOLLOWUP_DEFS } from './defs.js';

// =========================================================================
// PERIOD PICKER
// =========================================================================
const monthStart = (d) => `${d.slice(0, 7)}-01`;
const monthEnd = (d) => {
  const [y, m] = d.split('-').map(Number);
  return `${d.slice(0, 7)}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};
export const datesBetween = (from, to) => {
  const out = [];
  let d = from;
  for (let i = 0; i < 400 && d <= to; i++) { out.push(d); d = shiftDate(d, 1); }
  return out;
};
export const inRange = (d, p) => !!d && d >= p.from && d <= p.to;

export function usePeriod(initial = 'month') {
  const { workDate } = useERP();
  const [mode, setMode] = useState(initial);
  const [custom, setCustom] = useState({ from: monthStart(workDate), to: workDate });
  const lm = shiftDate(monthStart(workDate), -1);
  const map = {
    today: { from: workDate, to: workDate, label: `আজ (${workDate})` },
    yesterday: { from: shiftDate(workDate, -1), to: shiftDate(workDate, -1), label: `গতকাল (${shiftDate(workDate, -1)})` },
    week: { from: shiftDate(workDate, -6), to: workDate, label: 'শেষ ৭ দিন' },
    month: { from: monthStart(workDate), to: monthEnd(workDate), label: `এই মাস (${workDate.slice(0, 7)})` },
    lastmonth: { from: monthStart(lm), to: lm, label: `গত মাস (${lm.slice(0, 7)})` },
    custom: { ...custom, label: `${custom.from} → ${custom.to}` },
  };
  const p = map[mode];
  const picker = (
    <div className="toolbar no-print">
      {[['today', 'আজ'], ['yesterday', 'গতকাল'], ['week', '৭ দিন'], ['month', 'এই মাস'], ['lastmonth', 'গত মাস'], ['custom', 'কাস্টম']].map(([k, l]) => (
        <button key={k} type="button" className={`x-chip ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>{l}</button>
      ))}
      {mode === 'custom' && (
        <>
          <input type="date" className="input" style={{ width: 150 }} value={custom.from} onChange={e => setCustom({ ...custom, from: e.target.value })} />
          <input type="date" className="input" style={{ width: 150 }} value={custom.to} onChange={e => setCustom({ ...custom, to: e.target.value })} />
        </>
      )}
    </div>
  );
  return { ...p, mode, picker, days: datesBetween(p.from, p.to) };
}

const ReportShell = ({ title, sub, period, onBack, onCsv, children }) => (
  <div className="print-area">
    <div className="x-sec-head no-print" style={{ marginBottom: 16 }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={14} /> সব রিপোর্ট</button>
      <div className="toolbar">
        {onCsv && <button type="button" className="btn btn-ghost btn-sm" onClick={onCsv}><Download size={14} /> CSV / Excel</button>}
        <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}><Printer size={14} /> প্রিন্ট / PDF</button>
      </div>
    </div>
    <Card style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: 'var(--primary)' }}>SWAPON’S WORLD • MANAGEMENT REPORT</div>
          <h2 style={{ fontSize: 22, marginTop: 4 }}>{title}</h2>
          <div className="card-sub">{sub} • পিরিয়ড: <b>{period.label}</b> • তৈরি: {new Date().toLocaleString('en-GB')}</div>
        </div>
        {period.picker}
      </div>
    </Card>
    {children}
  </div>
);

// =========================================================================
// DATA HELPERS FOR A PERIOD
// =========================================================================
function usePeriodData(p) {
  const { factoryList, fabricList, getRecords, tasks, attendanceSheets, getConfig } = useERP();
  const prod = factoryList.map(parseProd).filter(r => inRange(r.date, p));
  const sales = getRecords('cc_sales').filter(r => inRange(r.date, p));
  const ledger = getRecords('acc_entry').filter(r => inRange(r.date, p));
  const courier = getRecords('courier').filter(r => inRange(r.date, p));
  const ptasks = tasks.map(parseTask).filter(t => t.role !== 'orders' && inRange(t.date, p));
  const sheets = attendanceSheets.filter(s => inRange(s.date, p));
  const ads = getRecords('dm_ads').filter(r => inRange(r.date, p));
  const content = getRecords('dm_content').filter(r => inRange(r.date, p));
  const pageRep = getRecords('dm_page').filter(r => inRange(r.date, p)).sort((a, b) => a.date.localeCompare(b.date));
  const followups = getRecords('followup').filter(r => inRange(r.date, p));
  const moves = getRecords('movement').filter(r => inRange(r.date, p));
  const visitors = getRecords('visitor').filter(r => inRange(r.date, p));
  const fabricUse = getRecords('fabric_use').filter(r => inRange(r.date, p));
  const fabricMeta = getRecords('fabric_meta');
  const fabricIn = fabricList.filter(f => {
    const d = fabricMeta.find(m => m.fabricId === f.id)?.purchaseDate || (f.created_at ? localDateStr(new Date(f.created_at)) : '');
    return inRange(d, p);
  });
  const target = num(getConfig('prod_target_daily', 1000));
  const salesTarget = num(getConfig('sales_target_daily', 300000));
  return { days: p.days, prod, sales, ledger, courier, ptasks, sheets, ads, content, pageRep, followups, moves, visitors, fabricUse, fabricIn, target, salesTarget };
}

// Attendance per person from saved sheets
export const attendanceByPerson = (sheets) => {
  const m = {};
  sheets.forEach(s => {
    [...(s.headOffice || []), ...(s.afternoon || [])].forEach(r => {
      const k = r.name + '|' + r.dept;
      if (!m[k]) m[k] = { name: r.name, dept: r.dept, Present: 0, Late: 0, Absent: 0, Leave: 0, days: 0 };
      m[k].days += 1;
      if (r.status === 'Present') m[k].Present += 1;
      else if (r.status === 'Late') m[k].Late += 1;
      else if (r.status === 'Absent') m[k].Absent += 1;
      else m[k].Leave += 1;
    });
  });
  return Object.values(m).map(r => ({ ...r, punctual: pct(r.Present, r.Present + r.Late + r.Absent), attend: pct(r.Present + r.Late, r.Present + r.Late + r.Absent) }));
};

// Department score for a period
export const deptScores = (USERS, ptasks, followups, getConfig, days) => {
  const today = localDateStr();
  return USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders').map(u => {
    const list = ptasks.filter(t => t.role === u.id);
    const done = list.filter(t => isDoneStatus(t.status)).length;
    const overdue = list.filter(t => !isDoneStatus(t.status) && t.due && t.due < today).length;
    const assigned = list.filter(t => t.from).length;
    const assignedDone = list.filter(t => t.from && isDoneStatus(t.status)).length;
    const def = FOLLOWUP_DEFS[u.id];
    let fu = null;
    if (def) {
      const steps = getConfig(def.key, def.defaults).map(x => (typeof x === 'string' ? x : x.name));
      const pastDays = days.filter(d => d <= today);
      const perDay = pastDays.map(d => {
        const logs = followups.filter(l => l.scope === def.scope && l.date === d);
        return steps.length ? steps.filter(s => logs.some(l => l.step === s)).length / steps.length : 0;
      });
      fu = perDay.length ? Math.round((perDay.reduce((a, v) => a + v, 0) / perDay.length) * 100) : 0;
    }
    const taskP = list.length ? pct(done, list.length) : null;
    const onTime = list.length ? 100 - pct(overdue, list.length) : null;
    const parts = [[taskP, 0.5], [fu, 0.3], [onTime, 0.2]].filter(([v]) => v !== null);
    const wsum = parts.reduce((a, [, w]) => a + w, 0);
    const score = wsum ? Math.round(parts.reduce((a, [v, w]) => a + v * w, 0) / wsum) : null;
    const grade = score === null ? '—' : score >= 85 ? 'A+' : score >= 70 ? 'A' : score >= 55 ? 'B' : score >= 40 ? 'C' : 'D';
    return { u, total: list.length, done, overdue, assigned, assignedDone, fu, taskP, score, grade };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
};

const gradeTone = (g) => (g === 'A+' || g === 'A' ? 'green' : g === 'B' ? 'blue' : g === 'C' ? 'amber' : g === 'D' ? 'red' : 'gray');

// =========================================================================
// INDIVIDUAL REPORTS
// =========================================================================
function MISReport({ onBack }) {
  const p = usePeriod('today');
  const { USERS, getConfig } = useERP();
  const d = usePeriodData(p);
  const s = salesSummary(d.sales);
  const fin = accountsTotals(d.ledger);
  const lastSheet = [...d.sheets].sort((a, b) => b.date.localeCompare(a.date))[0];
  const staff = lastSheet ? [...(lastSheet.headOffice || []), ...(lastSheet.afternoon || [])] : [];
  const fac = lastSheet?.factory || [];
  const pcs = prodSum(d.prod);
  const prodTarget = d.target * Math.max(1, d.days.length);
  const doneT = d.ptasks.filter(t => isDoneStatus(t.status)).length;
  const scores = deptScores(USERS, d.ptasks, d.followups, getConfig, d.days);
  const adSpend = d.ads.reduce((a, r) => a + num(r.spend), 0);
  const adRev = d.ads.reduce((a, r) => a + num(r.revenue), 0);
  const cDel = d.courier.reduce((a, r) => a + num(r.deliveredAmount), 0);
  const cRet = d.courier.reduce((a, r) => a + num(r.returnAmount), 0);
  const rows = [
    ['উপস্থিত স্টাফ (শেষ সেভ করা হাজিরা)', lastSheet ? `${staff.filter(r => r.status === 'Present' || r.status === 'Late').length} / ${staff.length} • লেট ${staff.filter(r => r.status === 'Late').length} • অনুপস্থিত ${staff.filter(r => r.status === 'Absent').length}` : 'হাজিরা সেভ হয়নি'],
    ['ফ্যাক্টরি উপস্থিত', lastSheet ? `${fac.reduce((a, r) => a + num(r.present), 0)} / ${fac.reduce((a, r) => a + num(r.total), 0)}` : '—'],
    ['প্রোডাকশন', `${fmtNum(pcs)} pcs / টার্গেট ${fmtNum(prodTarget)} (${pct(pcs, prodTarget)}%)`],
    ['সেলস', `${money(s.amount)} • ${fmtNum(s.orders)} অর্ডার • টার্গেট অর্জন ${pct(s.amount, d.salesTarget * d.days.length)}%`],
    ['ক্যানসেল / রিটার্ন', `${fmtNum(s.cancelled)} / ${fmtNum(s.returned)} (${pct(s.cancelled + s.returned, s.orders)}%)`],
    ['আয় / খরচ / নিট', `${money(fin.income)} / ${money(fin.expense)} / ${money(fin.net)}`],
    ['কুরিয়ার ডেলিভারি / রিটার্ন', `${money(cDel)} / ${money(cRet)}`],
    ['অ্যাড খরচ / অ্যাড থেকে সেল / ROAS', `${money(adSpend)} / ${money(adRev)} / ${adSpend ? (adRev / adSpend).toFixed(2) + 'x' : '—'}`],
    ['কনটেন্ট পাবলিশড', `${d.content.filter(c => c.status === 'Published').length} / ${d.content.length}`],
    ['কাজ সম্পন্ন', `${doneT} / ${d.ptasks.length} (${pct(doneT, d.ptasks.length)}%)`],
    ['ফেব্রিক এসেছে / ব্যবহার', `${fmtNum(d.fabricIn.reduce((a, f) => a + num(f.total_quantity), 0))} / ${fmtNum(d.fabricUse.reduce((a, u) => a + num(u.qty), 0))}`],
    ['ভিজিটর / অফিসের বাইরে যাওয়া', `${d.visitors.length} / ${d.moves.length} বার`],
  ];
  return (
    <ReportShell title="Daily MIS — ব্যবসার সামগ্রিক রিপোর্ট" sub="বসের জন্য এক পেজের সম্পূর্ণ সারসংক্ষেপ" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`mis-${p.from}_${p.to}.csv`, ['Item', 'Value'], rows)}>
      <div className="x-kpis">
        <Kpi tone="blue" icon={Package} label="প্রোডাকশন" value={`${fmtNum(pcs)} pcs`} sub={`${pct(pcs, prodTarget)}% টার্গেট`} />
        <Kpi tone="green" icon={TrendingUp} label="সেলস" value={money(s.amount)} sub={`${fmtNum(s.orders)} অর্ডার`} />
        <Kpi tone={fin.net >= 0 ? 'teal' : 'red'} icon={Wallet} label="নিট ক্যাশ" value={money(fin.net)} />
        <Kpi tone="purple" icon={ClipboardList} label="কাজ সম্পন্ন" value={`${pct(doneT, d.ptasks.length)}%`} sub={`${doneT}/${d.ptasks.length}`} />
      </div>
      <div className="x-split">
        <Card>
          <SectionHead icon={FileText} title="মূল সূচক" />
          {rows.map(([k, v]) => <div key={k} className="x-list-row"><span>{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}
        </Card>
        <Card>
          <SectionHead icon={Award} title="ডিপার্টমেন্ট স্কোর" />
          {scores.map(r => (
            <div key={r.u.id} className="x-list-row">
              <span>{r.u.name}</span>
              <span><span className={`badge ${gradeTone(r.grade)}`}>{r.grade}</span> <b style={{ fontFamily: 'var(--font-num)', marginLeft: 6 }}>{r.score ?? '—'}</b></span>
            </div>
          ))}
        </Card>
      </div>
    </ReportShell>
  );
}

function SalesReport({ onBack }) {
  const p = usePeriod();
  const d = usePeriodData(p);
  const s = salesSummary(d.sales);
  const agents = [...new Set(d.sales.map(r => r.agent))].map(a => {
    const l = d.sales.filter(r => r.agent === a);
    const x = salesSummary(l);
    return { a, shift: l[0]?.shift || '', ...x, aov: x.orders ? x.amount / x.orders : 0 };
  }).sort((a, b) => b.amount - a.amount);
  const platforms = groupSum(d.sales, 'platform', 'amount');
  const daily = d.days.map(ds => ({ label: ds.slice(8), title: ds, value: d.sales.filter(r => r.date === ds).reduce((a, r) => a + num(r.amount), 0) }));
  const shifts = groupSum(d.sales, 'shift', 'amount');
  return (
    <ReportShell title="সেলস রিপোর্ট" sub="এজেন্ট, প্ল্যাটফর্ম ও শিফট অনুযায়ী" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`sales-${p.from}_${p.to}.csv`, ['Agent', 'Shift', 'Orders', 'Confirmed', 'Cancelled', 'Returned', 'Amount', 'AOV'], agents.map(r => [r.a, r.shift, r.orders, r.confirmed, r.cancelled, r.returned, r.amount, Math.round(r.aov)]))}>
      <div className="x-kpis">
        <Kpi tone="green" icon={TrendingUp} label="মোট সেল" value={money(s.amount)} sub={`টার্গেট ${money(d.salesTarget * d.days.length)} • ${pct(s.amount, d.salesTarget * d.days.length)}%`} />
        <Kpi tone="blue" icon={Package} label="অর্ডার" value={fmtNum(s.orders)} sub={`কনফার্মেশন রেট ${pct(s.confirmed, s.orders)}%`} />
        <Kpi tone="red" icon={AlertTriangle} label="ক্যানসেল রেট" value={`${pct(s.cancelled, s.orders)}%`} sub={`রিটার্ন রেট ${pct(s.returned, s.orders)}%`} />
        <Kpi tone="purple" icon={Wallet} label="গড় অর্ডার ভ্যালু" value={money(s.orders ? s.amount / s.orders : 0)} />
        <Kpi tone="amber" icon={Calendar} label="দৈনিক গড় সেল" value={money(s.amount / Math.max(1, daily.filter(x => x.value).length))} />
      </div>
      <Card><SectionHead icon={BarChart3} title="দিন অনুযায়ী সেল" /><Bars data={daily} valueFmt={v => `${Math.round(v / 1000)}k`} /></Card>
      <div style={{ height: 16 }} />
      <Card>
        <SectionHead icon={Award} title="সেলস পারসন লিডারবোর্ড" />
        <div className="table-wrap"><table className="erp-table">
          <thead><tr><th>র‍্যাঙ্ক</th><th>নাম</th><th>শিফট</th><th className="num">অর্ডার</th><th className="num">কনফার্ম</th><th className="num">ক্যানসেল</th><th className="num">রিটার্ন</th><th className="num">সেল</th><th className="num">AOV</th><th style={{ width: 120 }}>শেয়ার</th></tr></thead>
          <tbody>{agents.length === 0 ? <tr><td colSpan={10} className="empty">কোনো সেলস এন্ট্রি নেই</td></tr> : agents.map((r, i) => (
            <tr key={r.a}><td style={{ fontWeight: 800 }}>{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td style={{ fontWeight: 700 }}>{r.a}</td><td>{r.shift}</td>
              <td className="num">{fmtNum(r.orders)}</td><td className="num">{fmtNum(r.confirmed)}</td><td className="num">{fmtNum(r.cancelled)}</td><td className="num">{fmtNum(r.returned)}</td>
              <td className="num" style={{ fontWeight: 800 }}>{money(r.amount)}</td><td className="num">{money(r.aov)}</td><td><Progress value={pct(r.amount, s.amount)} /></td></tr>
          ))}</tbody>
        </table></div>
      </Card>
      <div style={{ height: 16 }} />
      <div className="grid-2">
        <Card><SectionHead title="প্ল্যাটফর্ম অনুযায়ী" /><HBars rows={platforms} valueFmt={money} /></Card>
        <Card><SectionHead title="শিফট অনুযায়ী" /><HBars rows={shifts} valueFmt={money} /></Card>
      </div>
    </ReportShell>
  );
}

function ProductionReport({ onBack }) {
  const p = usePeriod();
  const d = usePeriodData(p);
  const total = prodSum(d.prod);
  const target = d.target * d.days.filter(x => x <= localDateStr()).length;
  const byCat = groupSum(d.prod.map(r => ({ ...r, k: `${r.brand_type === 'Stone Rose' ? 'SR' : 'SW'} • ${r.cat}` })), 'k', 'quantity');
  const byCode = groupSum(d.prod.filter(r => r.code).map(r => ({ ...r, k: `${r.cat} • ${r.code}` })), 'k', 'quantity');
  const daily = d.days.map(ds => ({ label: ds.slice(8), title: ds, value: prodSum(d.prod.filter(r => r.date === ds)) }));
  const best = [...daily].sort((a, b) => b.value - a.value)[0];
  const active = daily.filter(x => x.value).length;
  return (
    <ReportShell title="প্রোডাকশন রিপোর্ট" sub="ক্যাটাগরি, ব্র্যান্ড ও ডিজাইন কোড অনুযায়ী" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`production-${p.from}_${p.to}.csv`, ['Category', 'Pcs'], [...byCat.map(r => [r.label, r.value]), [], ['--- By Code ---', ''], ...byCode.map(r => [r.label, r.value])])}>
      <div className="x-kpis">
        <Kpi tone="blue" icon={Package} label="মোট প্রোডাকশন" value={`${fmtNum(total)} pcs`} sub={`টার্গেট ${fmtNum(target)} • ${pct(total, target)}%`} />
        <Kpi tone="indigo" label="Swapon's World" value={fmtNum(prodSum(d.prod.filter(r => r.brand_type !== 'Stone Rose')))} />
        <Kpi tone="amber" label="Stone Rose" value={fmtNum(prodSum(d.prod.filter(r => r.brand_type === 'Stone Rose')))} />
        <Kpi tone="green" label="দৈনিক গড়" value={fmtNum(active ? total / active : 0)} sub={`${active} কর্মদিবস`} />
        <Kpi tone="teal" label="সেরা দিন" value={best?.value ? fmtNum(best.value) : '—'} sub={best?.value ? best.title : ''} />
      </div>
      <Card><SectionHead icon={BarChart3} title="দিন অনুযায়ী প্রোডাকশন" /><Bars data={daily} /></Card>
      <div style={{ height: 16 }} />
      <div className="grid-2">
        <Card><SectionHead title="ক্যাটাগরি অনুযায়ী" /><HBars rows={byCat} /></Card>
        <Card><SectionHead title="ডিজাইন কোড অনুযায়ী" /><HBars rows={byCode.slice(0, 25)} /></Card>
      </div>
    </ReportShell>
  );
}

function AttendanceReport({ onBack }) {
  const p = usePeriod();
  const d = usePeriodData(p);
  const rows = attendanceByPerson(d.sheets).sort((a, b) => b.Late + b.Absent - (a.Late + a.Absent));
  const fac = d.sheets.map(s => ({ label: s.date.slice(8), title: s.date, value: pct((s.factory || []).reduce((a, r) => a + num(r.present), 0), (s.factory || []).reduce((a, r) => a + num(r.total), 0)) })).sort((a, b) => a.title.localeCompare(b.title));
  const tot = rows.reduce((a, r) => ({ P: a.P + r.Present, L: a.L + r.Late, A: a.A + r.Absent }), { P: 0, L: 0, A: 0 });
  return (
    <ReportShell title="হাজিরা রিপোর্ট" sub="প্রতিজন স্টাফের উপস্থিতি, লেট ও অনুপস্থিতি — Admin-এর সেভ করা হাজিরা থেকে" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`attendance-${p.from}_${p.to}.csv`, ['Name', 'Department', 'Days', 'Present', 'Late', 'Absent', 'Leave/Off', 'Attendance %', 'Punctuality %'], rows.map(r => [r.name, r.dept, r.days, r.Present, r.Late, r.Absent, r.Leave, r.attend, r.punctual]))}>
      <div className="x-kpis">
        <Kpi tone="blue" icon={Calendar} label="হাজিরা সেভ হয়েছে" value={`${d.sheets.length} দিন`} sub={`${d.days.length} দিনের মধ্যে`} />
        <Kpi tone="green" icon={Users} label="গড় উপস্থিতি" value={`${pct(tot.P + tot.L, tot.P + tot.L + tot.A)}%`} />
        <Kpi tone="amber" label="মোট লেট" value={tot.L} />
        <Kpi tone="red" label="মোট অনুপস্থিত" value={tot.A} />
      </div>
      <Card>
        <SectionHead icon={Users} title="স্টাফ অনুযায়ী হাজিরা" sub="সবচেয়ে বেশি লেট/অনুপস্থিত উপরে" />
        <div className="table-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}><table className="erp-table">
          <thead><tr><th>নাম</th><th>ডিপার্টমেন্ট</th><th className="num">দিন</th><th className="num">উপস্থিত</th><th className="num">লেট</th><th className="num">অনুপস্থিত</th><th className="num">ছুটি/অফ</th><th style={{ width: 130 }}>উপস্থিতি %</th><th className="num">সময়ানুবর্তিতা</th></tr></thead>
          <tbody>{rows.length === 0 ? <tr><td colSpan={9} className="empty">এই পিরিয়ডে কোনো হাজিরা সেভ করা হয়নি</td></tr> : rows.map(r => (
            <tr key={r.name + r.dept}><td style={{ fontWeight: 700 }}>{r.name}</td><td>{r.dept}</td><td className="num">{r.days}</td>
              <td className="num" style={{ color: 'var(--green)', fontWeight: 800 }}>{r.Present}</td><td className="num" style={{ color: r.Late ? 'var(--amber)' : 'var(--muted)', fontWeight: 800 }}>{r.Late}</td>
              <td className="num" style={{ color: r.Absent ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{r.Absent}</td><td className="num">{r.Leave}</td>
              <td><Progress value={r.attend} /></td><td className="num">{r.punctual}%</td></tr>
          ))}</tbody>
        </table></div>
      </Card>
      <div style={{ height: 16 }} />
      <Card><SectionHead icon={BarChart3} title="ফ্যাক্টরি উপস্থিতির হার (%)" /><Bars data={fac} valueFmt={v => `${v}%`} /></Card>
    </ReportShell>
  );
}

function FinanceReport({ onBack }) {
  const p = usePeriod();
  const d = usePeriodData(p);
  const fin = accountsTotals(d.ledger);
  const inc = groupSum(d.ledger.filter(r => r.type === 'Income'), 'category', 'amount');
  const exp = groupSum(d.ledger.filter(r => r.type === 'Expense'), 'category', 'amount');
  const cour = [...new Set(d.courier.map(c => c.courier))].map(c => {
    const l = d.courier.filter(x => x.courier === c);
    const del = l.reduce((a, r) => a + num(r.deliveredAmount), 0);
    const ret = l.reduce((a, r) => a + num(r.returnAmount), 0);
    const ch = l.reduce((a, r) => a + num(r.charge), 0);
    const rec = l.reduce((a, r) => a + num(r.received), 0);
    return { c, del, ret, ch, rec, due: del - ch - rec, rate: pct(ret, del + ret) };
  });
  return (
    <ReportShell title="আর্থিক রিপোর্ট (Profit & Loss)" sub="আয়, খরচ, কুরিয়ার ও নিট লাভ" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`pnl-${p.from}_${p.to}.csv`, ['Type', 'Category', 'Amount'], [...inc.map(r => ['Income', r.label, r.value]), ...exp.map(r => ['Expense', r.label, r.value]), ['', 'NET', fin.net]])}>
      <div className="x-kpis">
        <Kpi tone="green" label="মোট আয়" value={money(fin.income)} />
        <Kpi tone="red" label="মোট খরচ" value={money(fin.expense)} />
        <Kpi tone={fin.net >= 0 ? 'teal' : 'red'} label="নিট লাভ / ক্ষতি" value={money(fin.net)} sub={`মার্জিন ${pct(fin.net, fin.income)}%`} />
      </div>
      <Card>
        <SectionHead icon={Wallet} title="Profit & Loss Statement" />
        <div className="table-wrap"><table className="erp-table">
          <thead><tr><th>খাত</th><th className="num">টাকা</th><th className="num">%</th></tr></thead>
          <tbody>
            <tr><td colSpan={3} style={{ fontWeight: 800, background: 'var(--green-soft)' }}>আয়</td></tr>
            {inc.map(r => <tr key={'i' + r.label}><td>{r.label}</td><td className="num">{money(r.value)}</td><td className="num">{pct(r.value, fin.income)}%</td></tr>)}
            <tr><td style={{ fontWeight: 800 }}>মোট আয়</td><td className="num" style={{ fontWeight: 800 }}>{money(fin.income)}</td><td /></tr>
            <tr><td colSpan={3} style={{ fontWeight: 800, background: 'var(--red-soft)' }}>খরচ</td></tr>
            {exp.map(r => <tr key={'e' + r.label}><td>{r.label}</td><td className="num">{money(r.value)}</td><td className="num">{pct(r.value, fin.expense)}%</td></tr>)}
            <tr><td style={{ fontWeight: 800 }}>মোট খরচ</td><td className="num" style={{ fontWeight: 800 }}>{money(fin.expense)}</td><td /></tr>
          </tbody>
          <tfoot><tr><td>নিট লাভ / ক্ষতি</td><td className="num">{money(fin.net)}</td><td className="num">{pct(fin.net, fin.income)}%</td></tr></tfoot>
        </table></div>
      </Card>
      <div style={{ height: 16 }} />
      <Card>
        <SectionHead title="কুরিয়ার অনুযায়ী" />
        <div className="table-wrap"><table className="erp-table">
          <thead><tr><th>কুরিয়ার</th><th className="num">ডেলিভারি</th><th className="num">রিটার্ন</th><th className="num">রিটার্ন রেট</th><th className="num">চার্জ</th><th className="num">পেয়েছি</th><th className="num">পাওনা</th></tr></thead>
          <tbody>{cour.length === 0 ? <tr><td colSpan={7} className="empty">কোনো কুরিয়ার এন্ট্রি নেই</td></tr> : cour.map(r => (
            <tr key={r.c}><td style={{ fontWeight: 700 }}>{r.c}</td><td className="num">{money(r.del)}</td><td className="num">{money(r.ret)}</td><td className="num" style={{ color: r.rate > 15 ? 'var(--red)' : undefined }}>{r.rate}%</td><td className="num">{money(r.ch)}</td><td className="num">{money(r.rec)}</td><td className="num" style={{ fontWeight: 800 }}>{money(r.due)}</td></tr>
          ))}</tbody>
        </table></div>
      </Card>
    </ReportShell>
  );
}

function ScorecardReport({ onBack }) {
  const p = usePeriod('week');
  const { USERS, getConfig } = useERP();
  const d = usePeriodData(p);
  const rows = deptScores(USERS, d.ptasks, d.followups, getConfig, d.days);
  return (
    <ReportShell title="ডিপার্টমেন্ট KPI স্কোরকার্ড" sub="স্কোর = কাজ সম্পন্ন ৫০% + ফলো-আপ চেকলিস্ট ৩০% + সময়মতো কাজ ২০%" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`scorecard-${p.from}_${p.to}.csv`, ['Department', 'Tasks', 'Done', 'Overdue', 'Assigned by mgmt', 'Assigned done', 'Follow-up %', 'Score', 'Grade'], rows.map(r => [r.u.name, r.total, r.done, r.overdue, r.assigned, r.assignedDone, r.fu ?? '', r.score ?? '', r.grade]))}>
      <ScoreTable rows={rows} />
    </ReportShell>
  );
}

export function ScoreTable({ rows }) {
  return (
    <Card>
      <SectionHead icon={Award} title="র‍্যাঙ্কিং" />
      <div className="table-wrap"><table className="erp-table">
        <thead><tr><th>#</th><th>ডিপার্টমেন্ট</th><th className="num">কাজ</th><th className="num">সম্পন্ন</th><th className="num">ডেডলাইন পার</th><th className="num">ম্যানেজমেন্টের কাজ</th><th style={{ width: 120 }}>ফলো-আপ</th><th style={{ width: 140 }}>স্কোর</th><th>গ্রেড</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.u.id}>
            <td style={{ fontWeight: 800 }}>{i + 1}</td><td style={{ fontWeight: 700 }}>{r.u.name}</td>
            <td className="num">{r.total}</td><td className="num" style={{ color: 'var(--green)', fontWeight: 800 }}>{r.done}</td>
            <td className="num" style={{ color: r.overdue ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{r.overdue || '—'}</td>
            <td className="num">{r.assigned ? `${r.assignedDone}/${r.assigned}` : '—'}</td>
            <td>{r.fu === null ? <span style={{ color: 'var(--muted)' }}>—</span> : <><Progress value={r.fu} /><span style={{ fontSize: 11 }}>{r.fu}%</span></>}</td>
            <td>{r.score === null ? <span style={{ color: 'var(--muted)', fontSize: 12 }}>ডেটা নেই</span> : <><Progress value={r.score} /><span style={{ fontSize: 11, fontWeight: 800 }}>{r.score}/100</span></>}</td>
            <td><span className={`badge ${gradeTone(r.grade)}`} style={{ fontSize: 13 }}>{r.grade}</span></td>
          </tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

function InventoryReport({ onBack }) {
  const p = usePeriod();
  const { fabricList, getRecords } = useERP();
  const d = usePeriodData(p);
  const store = getRecords('factory_store').filter(r => inRange(r.date, p));
  const inQ = d.fabricIn.reduce((a, f) => a + num(f.total_quantity), 0);
  const inV = d.fabricIn.reduce((a, f) => a + num(f.total_quantity) * num(f.unit_price), 0);
  const used = d.fabricUse.reduce((a, u) => a + num(u.qty), 0);
  const stock = fabricList.reduce((a, f) => a + num(f.total_quantity) - num(f.used_quantity), 0);
  const low = fabricList.filter(f => num(f.total_quantity) > 0 && (num(f.total_quantity) - num(f.used_quantity)) / num(f.total_quantity) <= 0.2);
  const useBy = groupSum(d.fabricUse, 'fabric', 'qty');
  return (
    <ReportShell title="ইনভেন্টরি রিপোর্ট" sub="ফেব্রিক ক্রয়, ব্যবহার, কম স্টক ও স্টোর মুভমেন্ট" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`inventory-${p.from}_${p.to}.csv`, ['Fabric', 'Used'], useBy.map(r => [r.label, r.value]))}>
      <div className="x-kpis">
        <Kpi tone="blue" label="ফেব্রিক এসেছে" value={fmtNum(inQ)} sub={money(inV)} />
        <Kpi tone="amber" label="ব্যবহার" value={fmtNum(used)} />
        <Kpi tone="green" label="বর্তমান মোট স্টক" value={fmtNum(stock)} />
        <Kpi tone="red" label="কম / শেষ স্টক লট" value={low.length} />
        <Kpi tone="gray" label="স্টোর মুভমেন্ট" value={store.length} sub={`জমা ${fmtNum(store.filter(s => s.direction === 'In (জমা)').reduce((a, s) => a + num(s.qty), 0))} • বের ${fmtNum(store.filter(s => s.direction !== 'In (জমা)').reduce((a, s) => a + num(s.qty), 0))}`} />
      </div>
      <div className="grid-2">
        <Card><SectionHead title="কোন কাপড় কত ব্যবহার" /><HBars rows={useBy} /></Card>
        <Card><SectionHead icon={AlertTriangle} title="রি-অর্ডার দরকার" />
          {low.length === 0 ? <div className="x-empty">সব স্টক পর্যাপ্ত</div> : low.map(f => <div key={f.id} className="x-list-row"><span><b>{f.fabric_name}</b> {f.fabric_color}</span><span className="badge red">{fmtNum(num(f.total_quantity) - num(f.used_quantity))} বাকি</span></div>)}
        </Card>
      </div>
    </ReportShell>
  );
}

function FrontOfficeReport({ onBack }) {
  const p = usePeriod();
  const d = usePeriodData(p);
  const done = d.moves.filter(m => m.inTime).map(m => ({ ...m, mins: minutesBetween(m.outTime, m.inTime) }));
  const byPerson = groupSum(done, 'person', 'mins');
  const byPurpose = groupSum(done, 'purpose', 'mins');
  const vTypes = groupSum(d.visitors.map(v => ({ ...v, one: 1 })), 'type', 'one');
  return (
    <ReportShell title="ফ্রন্ট অফিস রিপোর্ট" sub="কে কত সময় অফিসের বাইরে, ব্রেক/লাঞ্চ ও ভিজিটর" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`front-office-${p.from}_${p.to}.csv`, ['Person', 'Minutes outside'], byPerson.map(r => [r.label, r.value]))}>
      <div className="x-kpis">
        <Kpi tone="amber" icon={DoorOpen} label="বাইরে যাওয়া" value={`${d.moves.length} বার`} sub={`মোট ${fmtDuration(done.reduce((a, m) => a + m.mins, 0))}`} />
        <Kpi tone="blue" icon={Users} label="ভিজিটর" value={d.visitors.length} />
      </div>
      <div className="x-grid-3">
        <Card><SectionHead title="কে কত সময় বাইরে" /><HBars rows={byPerson} valueFmt={fmtDuration} /></Card>
        <Card><SectionHead title="কারণ অনুযায়ী সময়" /><HBars rows={byPurpose} valueFmt={fmtDuration} /></Card>
        <Card><SectionHead title="ভিজিটরের ধরন" /><HBars rows={vTypes} /></Card>
      </div>
    </ReportShell>
  );
}

// =========================================================================
// MARKETING REPORT (also used inside the Digital Marketing page)
// =========================================================================
export function MarketingReport({ onBack }) {
  const p = usePeriod();
  const { getConfig, setConfig } = useERP();
  const d = usePeriodData(p);
  const spend = d.ads.reduce((a, r) => a + num(r.spend), 0);
  const rev = d.ads.reduce((a, r) => a + num(r.revenue), 0);
  const results = d.ads.reduce((a, r) => a + num(r.results), 0);
  const budget = num(getConfig('dm_budget_monthly', 0));
  const fbSales = salesSummary(d.sales.filter(s => /facebook|instagram|whatsapp|tiktok/i.test(s.platform || '')));
  const published = d.content.filter(c => c.status === 'Published');
  const reach = d.pageRep.reduce((a, r) => a + num(r.reach), 0);
  const eng = d.pageRep.reduce((a, r) => a + num(r.engagement), 0);
  const msgs = d.pageRep.reduce((a, r) => a + num(r.messages), 0);
  const first = d.pageRep[0];
  const last = d.pageRep[d.pageRep.length - 1];
  const growth = first && last ? num(last.followers) - num(first.followers) + num(first.newFollowers) : d.pageRep.reduce((a, r) => a + num(r.newFollowers), 0);
  const group = (key) => [...new Set(d.ads.map(a => a[key] || '—'))].map(k => {
    const l = d.ads.filter(a => (a[key] || '—') === k);
    const sp = l.reduce((a, r) => a + num(r.spend), 0);
    const rv = l.reduce((a, r) => a + num(r.revenue), 0);
    const rs = l.reduce((a, r) => a + num(r.results), 0);
    return { k, sp, rv, rs, roas: sp ? rv / sp : 0, cpr: rs ? sp / rs : 0 };
  }).sort((a, b) => b.sp - a.sp);
  const byPlatform = group('platform');
  const byCampaign = group('campaign');
  const daily = d.days.map(ds => ({ label: ds.slice(8), title: ds, value: d.ads.filter(a => a.date === ds).reduce((a, r) => a + num(r.spend), 0) }));
  const topContent = [...published].sort((a, b) => num(b.reach) - num(a.reach)).slice(0, 8);
  const contentType = groupSum(d.content.map(c => ({ ...c, one: 1 })), 'type', 'one');
  const followerTrend = d.pageRep.map(r => ({ label: r.date.slice(8), title: r.date, value: num(r.followers) }));
  const AdTable = ({ rows, title }) => (
    <Card>
      <SectionHead title={title} />
      <div className="table-wrap"><table className="erp-table">
        <thead><tr><th>নাম</th><th className="num">খরচ</th><th className="num">রেজাল্ট</th><th className="num">প্রতি রেজাল্ট</th><th className="num">সেল</th><th className="num">ROAS</th></tr></thead>
        <tbody>{rows.length === 0 ? <tr><td colSpan={6} className="empty">কোনো অ্যাড এন্ট্রি নেই</td></tr> : rows.map(r => (
          <tr key={r.k}><td style={{ fontWeight: 700 }}>{r.k}</td><td className="num">{money(r.sp)}</td><td className="num">{fmtNum(r.rs)}</td><td className="num">{money(r.cpr)}</td><td className="num">{money(r.rv)}</td>
            <td className="num"><span className={`badge ${r.roas >= 3 ? 'green' : r.roas >= 1.5 ? 'amber' : 'red'}`}>{r.roas.toFixed(2)}x</span></td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
  return (
    <ReportShell title="ডিজিটাল মার্কেটিং পারফরম্যান্স রিপোর্ট" sub="অ্যাড খরচ, ROAS, কনটেন্ট, পেজ গ্রোথ ও অনলাইন সেলের সাথে তুলনা" period={p} onBack={onBack}
      onCsv={() => downloadCsv(`marketing-${p.from}_${p.to}.csv`, ['Campaign', 'Spend', 'Results', 'Cost/Result', 'Revenue', 'ROAS'], byCampaign.map(r => [r.k, r.sp, r.rs, Math.round(r.cpr), r.rv, r.roas.toFixed(2)]))}>
      <div className="x-kpis">
        <Kpi tone="amber" icon={Target} label="অ্যাড খরচ" value={money(spend)} sub={budget ? `মাসিক বাজেটের ${pct(spend, budget)}%` : 'বাজেট সেট করা নেই'} />
        <Kpi tone="green" icon={TrendingUp} label="অ্যাড থেকে সেল" value={money(rev)} sub={`ROAS ${spend ? (rev / spend).toFixed(2) : '—'}x`} />
        <Kpi tone="blue" label="রেজাল্ট (মেসেজ/অর্ডার)" value={fmtNum(results)} sub={`প্রতি রেজাল্ট ${money(results ? spend / results : 0)}`} />
        <Kpi tone="teal" label="অনলাইন অর্ডার (কল সেন্টার)" value={fmtNum(fbSales.orders)} sub={`${money(fbSales.amount)} • প্রতি অর্ডার অ্যাড খরচ ${money(fbSales.orders ? spend / fbSales.orders : 0)}`} />
        <Kpi tone="purple" icon={Megaphone} label="কনটেন্ট পাবলিশড" value={`${published.length} / ${d.content.length}`} sub={`পাবলিশ রেট ${pct(published.length, d.content.length)}%`} />
        <Kpi tone="indigo" icon={Users} label="ফলোয়ার বৃদ্ধি" value={`+${fmtNum(growth)}`} sub={`রিচ ${fmtNum(reach)} • এনগেজমেন্ট রেট ${reach ? ((eng / reach) * 100).toFixed(1) : 0}% • মেসেজ ${fmtNum(msgs)}`} />
      </div>
      <Card className="no-print" style={{ marginBottom: 16 }}>
        <div className="form-row">
          <span style={{ fontWeight: 700, fontSize: 13 }}>মাসিক অ্যাড বাজেট (৳):</span>
          <input className="input" type="number" style={{ width: 180 }} defaultValue={budget || ''} onBlur={e => num(e.target.value) !== budget && setConfig('dm_budget_monthly', num(e.target.value))} placeholder="যেমন: 150000" />
          {budget > 0 && <div style={{ flex: 1, minWidth: 200 }}><Progress value={pct(spend, budget)} tone={pct(spend, budget) > 100 ? 'red' : ''} /></div>}
        </div>
      </Card>
      <Card><SectionHead icon={BarChart3} title="দৈনিক অ্যাড খরচ" /><Bars data={daily} valueFmt={v => `${Math.round(v / 1000)}k`} color="linear-gradient(180deg,#FBBF24,#B45309)" /></Card>
      <div style={{ height: 16 }} />
      <div className="grid-2">
        <AdTable rows={byPlatform} title="প্ল্যাটফর্ম অনুযায়ী" />
        <AdTable rows={byCampaign} title="ক্যাম্পেইন অনুযায়ী" />
      </div>
      <div className="x-grid-3">
        <Card><SectionHead title="সেরা কনটেন্ট (রিচ অনুযায়ী)" />
          {topContent.length === 0 ? <div className="x-empty">রিচ সহ পাবলিশড কনটেন্ট নেই</div> : topContent.map(c => <div key={c._id} className="x-list-row"><span><b>{c.topic}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>{c.platform} • {c.date}</span></span><b>{fmtNum(c.reach)}</b></div>)}
        </Card>
        <Card><SectionHead title="কনটেন্টের ধরন" /><HBars rows={contentType} /></Card>
        <Card><SectionHead title="ফলোয়ার ট্রেন্ড" />{followerTrend.length ? <Bars data={followerTrend} height={120} valueFmt={v => `${(v / 1000).toFixed(1)}k`} /> : <div className="x-empty">পেজ রিপোর্ট দেওয়া হয়নি</div>}</Card>
      </div>
    </ReportShell>
  );
}

// =========================================================================
// REPORT CENTER
// =========================================================================
const REPORTS = [
  { id: 'mis', icon: FileText, title: 'Daily MIS রিপোর্ট', desc: 'হাজিরা, প্রোডাকশন, সেলস, হিসাব, মার্কেটিং ও কাজ — এক পেজে', C: MISReport, tone: '#1D4ED8' },
  { id: 'sales', icon: TrendingUp, title: 'সেলস রিপোর্ট', desc: 'এজেন্ট লিডারবোর্ড, প্ল্যাটফর্ম, শিফট, ক্যানসেল ও রিটার্ন রেট', C: SalesReport, tone: '#15803D' },
  { id: 'production', icon: Package, title: 'প্রোডাকশন রিপোর্ট', desc: 'ক্যাটাগরি ও ডিজাইন কোড অনুযায়ী, টার্গেট বনাম অর্জন', C: ProductionReport, tone: '#4338CA' },
  { id: 'attendance', icon: Users, title: 'হাজিরা রিপোর্ট', desc: 'প্রতিজনের উপস্থিতি, লেট, অনুপস্থিতি ও সময়ানুবর্তিতা', C: AttendanceReport, tone: '#0F766E' },
  { id: 'finance', icon: Wallet, title: 'Profit & Loss', desc: 'আয়-ব্যয়ের খাত, নিট লাভ, কুরিয়ার রিটার্ন ও পাওনা', C: FinanceReport, tone: '#B91C1C' },
  { id: 'score', icon: Award, title: 'ডিপার্টমেন্ট KPI স্কোরকার্ড', desc: 'প্রতিটি ডিপার্টমেন্টের স্কোর, গ্রেড ও র‍্যাঙ্কিং', C: ScorecardReport, tone: '#B45309' },
  { id: 'marketing', icon: Megaphone, title: 'মার্কেটিং পারফরম্যান্স', desc: 'অ্যাড খরচ, ROAS, CPR, কনটেন্ট ও পেজ গ্রোথ', C: MarketingReport, tone: '#6D28D9' },
  { id: 'inventory', icon: Layers, title: 'ইনভেন্টরি রিপোর্ট', desc: 'ফেব্রিক ক্রয়-ব্যবহার, রি-অর্ডার লিস্ট, স্টোর', C: InventoryReport, tone: '#0369A1' },
  { id: 'front', icon: DoorOpen, title: 'ফ্রন্ট অফিস রিপোর্ট', desc: 'কে কত সময় বাইরে, ব্রেক/লাঞ্চ, ভিজিটর', C: FrontOfficeReport, tone: '#64748B' },
];

export function ReportCenter({ only }) {
  const [open, setOpen] = useState(null);
  const list = only ? REPORTS.filter(r => only.includes(r.id)) : REPORTS;
  const cur = REPORTS.find(r => r.id === open);
  if (cur) return <cur.C onBack={() => setOpen(null)} />;
  return (
    <Card>
      <SectionHead icon={FileText} title="রিপোর্ট সেন্টার" sub="যেকোনো রিপোর্ট খুলুন → পিরিয়ড বাছুন (আজ / ৭ দিন / মাস / কাস্টম) → প্রিন্ট, PDF বা CSV/Excel" />
      <div className="x-tile-grid">
        {list.map(r => {
          const Icon = r.icon;
          return (
            <button key={r.id} type="button" className="x-dept-tile" onClick={() => setOpen(r.id)}>
              <span style={{ width: 40, height: 40, borderRadius: 12, background: r.tone, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={19} /></span>
              <b style={{ fontSize: 14, color: 'var(--text-strong)' }}>{r.title}</b>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{r.desc}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// Staff performance (attendance + sales) quick view for the boss
export function StaffPerformance() {
  const p = usePeriod();
  const d = usePeriodData(p);
  const att = attendanceByPerson(d.sheets);
  const sales = groupSum(d.sales, 'agent', 'amount');
  const lateTop = [...att].filter(r => r.Late).sort((a, b) => b.Late - a.Late).slice(0, 10);
  const absTop = [...att].filter(r => r.Absent).sort((a, b) => b.Absent - a.Absent).slice(0, 10);
  const perfect = att.filter(r => r.days > 0 && r.Late === 0 && r.Absent === 0);
  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <div className="x-sec-head" style={{ marginBottom: 0 }}><div className="card-title">স্টাফ পারফরম্যান্স — {p.label}</div>{p.picker}</div>
      </Card>
      <div className="x-grid-3">
        <Card><SectionHead icon={Award} title="সেরা সেলস পারসন" /><HBars rows={sales.slice(0, 10)} valueFmt={money} /></Card>
        <Card><SectionHead icon={AlertTriangle} title="সবচেয়ে বেশি লেট" />{lateTop.length ? <HBars rows={lateTop.map(r => ({ label: r.name, value: r.Late }))} valueFmt={v => `${v} দিন`} /> : <div className="x-empty">কেউ লেট করেনি 🎉</div>}</Card>
        <Card><SectionHead icon={AlertTriangle} title="সবচেয়ে বেশি অনুপস্থিত" />{absTop.length ? <HBars rows={absTop.map(r => ({ label: r.name, value: r.Absent }))} valueFmt={v => `${v} দিন`} /> : <div className="x-empty">কেউ অনুপস্থিত ছিল না</div>}</Card>
      </div>
      <Card>
        <SectionHead icon={Award} title={`১০০% উপস্থিত ও সময়মতো (${perfect.length} জন)`} />
        {perfect.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{perfect.map(r => <span key={r.name + r.dept} className="badge green">⭐ {r.name}</span>)}</div> : <div className="x-empty">এই পিরিয়ডে হাজিরা সেভ হলে এখানে দেখাবে</div>}
      </Card>
    </>
  );
}

export function ScorecardLive() {
  const p = usePeriod('week');
  const { USERS, getConfig } = useERP();
  const d = usePeriodData(p);
  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <div className="x-sec-head" style={{ marginBottom: 0 }}>
          <div><div className="card-title">ডিপার্টমেন্ট KPI স্কোরকার্ড — {p.label}</div><div className="card-sub">স্কোর = কাজ সম্পন্ন ৫০% + ফলো-আপ চেকলিস্ট ৩০% + সময়মতো কাজ ২০%</div></div>
          {p.picker}
        </div>
      </Card>
      <ScoreTable rows={deptScores(USERS, d.ptasks, d.followups, getConfig, d.days)} />
    </>
  );
}
