import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Flame, Target, Star, Award, ChevronDown, ChevronUp } from 'lucide-react';
import { useERP, num, fmtNum, isDoneStatus, parseTask, shiftDate, localDateStr } from './core.jsx';
import { FOLLOWUP_DEFS } from './defs.js';
import { parseProd } from './metrics.js';

// =========================================================================
// DAILY SCORE — what each department had to do today vs what it did
//   • Checklist: follow-up steps ticked / total steps
//   • Tasks: tasks done / tasks for today (own + sent by management)
//   • Data entry: at least one entry of the department's main register
// =========================================================================
const ENTRY_SOURCES = {
  admin: { label: 'হাজিরা সেভ', count: (c, d) => (c.attendanceSheets.some(s => s.date === d) ? 1 : 0) },
  marketing: { label: 'কনটেন্ট / অ্যাড / পেজ এন্ট্রি', count: (c, d) => ['dm_content', 'dm_ads', 'dm_page'].reduce((a, k) => a + c.getRecords(k).filter(r => r.date === d).length, 0) },
  cc_coordinator: { label: 'সেলস / হ্যান্ডওভার এন্ট্রি', count: (c, d) => c.getRecords('cc_sales').filter(r => r.date === d).length + c.getRecords('cc_orders_handover').filter(r => r.date === d).length },
  cc_leader_morning: { label: 'মর্নিং সেলস এন্ট্রি', count: (c, d) => c.getRecords('cc_sales').filter(r => r.date === d && r.shift === 'Morning').length },
  cc_leader_evening: { label: 'ইভিনিং সেলস এন্ট্রি', count: (c, d) => c.getRecords('cc_sales').filter(r => r.date === d && r.shift === 'Evening').length },
  reception: { label: 'মুভমেন্ট / ভিজিটর এন্ট্রি', count: (c, d) => ['movement', 'visitor', 'parcel'].reduce((a, k) => a + c.getRecords(k).filter(r => r.date === d).length, 0) },
  senior_accounts: { label: 'আয়-ব্যয় / কুরিয়ার এন্ট্রি', count: (c, d) => ['acc_entry', 'courier', 'vendor_txn'].reduce((a, k) => a + c.getRecords(k).filter(r => r.date === d).length, 0) },
  factory: { label: 'প্রোডাকশন / প্রসেস এন্ট্রি', count: (c, d) => c.factoryList.map(parseProd).filter(r => r.date === d).length + c.getRecords('fac_process').filter(r => r.date === d).length + c.getRecords('wh_send').filter(r => r.date === d).length },
  warehouse: { label: 'রিসিভ / সেল / রিটার্ন এন্ট্রি', count: (c, d) => ['wh_receive', 'wh_sale', 'wh_return', 'wh_dispatch'].reduce((a, k) => a + c.getRecords(k).filter(r => r.date === d).length, 0) },
  fabric_stock: { label: 'ফেব্রিক ক্রয় / ব্যবহার এন্ট্রি', count: (c, d) => c.getRecords('fabric_use').filter(r => r.date === d).length + c.getRecords('fabric_meta').filter(r => r.purchaseDate === d).length },
};

export const GAME_DEPTS = ['admin', 'manager', 'head_sales', 'marketing', 'creative_it', 'cc_coordinator', 'cc_leader_morning', 'cc_leader_evening', 'reception', 'factory', 'fabric_stock', 'warehouse', 'senior_accounts'];

export function dayScore(c, deptId, date, parsedTasks) {
  const today = localDateStr();
  const parts = [];
  let points = 0;

  // checklist
  const def = FOLLOWUP_DEFS[deptId];
  let earlyBird = false;
  if (def) {
    const steps = c.getConfig(def.key, def.defaults).map(x => (typeof x === 'string' ? x : x.name));
    const logs = c.getRecords('followup').filter(r => r.scope === def.scope && r.date === date);
    const done = steps.filter(s => logs.some(l => l.step === s)).length;
    if (steps.length) parts.push({ key: 'fu', label: 'ফলো-আপ চেকলিস্ট', done, target: steps.length, weight: 40 });
    points += done * 10;
    earlyBird = logs.some(l => (l.at || '') && (l.at || '') < '11:00');
  }

  // tasks
  const list = parsedTasks.filter(t => t.role === deptId && (t.date === date || (t.from && t.date <= date && (!isDoneStatus(t.status) || t.date === date))));
  const tDone = list.filter(t => isDoneStatus(t.status)).length;
  const overdue = list.filter(t => !isDoneStatus(t.status) && t.due && t.due < today).length;
  if (list.length) parts.push({ key: 'task', label: 'আজকের কাজ', done: tDone, target: list.length, weight: 40 });
  list.filter(t => isDoneStatus(t.status)).forEach(t => { points += t.from ? 30 : 20; });

  // data entry
  const src = ENTRY_SOURCES[deptId];
  let entries = 0;
  if (src) {
    entries = src.count(c, date);
    parts.push({ key: 'entry', label: src.label, done: Math.min(entries, 1), target: 1, weight: 20, raw: entries });
    points += Math.min(entries, 10) * 5;
  }

  const wsum = parts.reduce((a, p) => a + p.weight, 0);
  const pctV = wsum ? Math.round(parts.reduce((a, p) => a + (p.target ? Math.min(1, p.done / p.target) : 0) * p.weight, 0) / wsum * 100) : 0;
  if (pctV === 100) points += 50;
  return { parts, pct: pctV, points, overdue, tasksTotal: list.length, entries, earlyBird, hasWork: parts.length > 0 };
}

export const LEVELS = [
  { name: 'ব্রোঞ্জ', min: 0, color: '#B45309', icon: '🥉' },
  { name: 'সিলভার', min: 500, color: '#64748B', icon: '🥈' },
  { name: 'গোল্ড', min: 1500, color: '#CA8A04', icon: '🥇' },
  { name: 'প্লাটিনাম', min: 3000, color: '#0E7490', icon: '💎' },
  { name: 'লেজেন্ড', min: 5000, color: '#7C3AED', icon: '👑' },
];
const levelOf = (pts) => {
  let i = 0;
  LEVELS.forEach((l, k) => { if (pts >= l.min) i = k; });
  const next = LEVELS[i + 1];
  return { ...LEVELS[i], next, toNext: next ? next.min - pts : 0, pctToNext: next ? Math.round(((pts - LEVELS[i].min) / (next.min - LEVELS[i].min)) * 100) : 100 };
};

export function useDeptGame(deptId) {
  const c = useERP();
  const { tasks, workDate } = c;
  return useMemo(() => {
    const parsed = tasks.map(parseTask);
    const today = dayScore(c, deptId, workDate, parsed);
    // streak: consecutive days (ending yesterday, plus today when reached) at 80%+
    let streak = 0;
    for (let i = 1; i <= 60; i++) {
      const s = dayScore(c, deptId, shiftDate(workDate, -i), parsed);
      if (s.hasWork && s.pct >= 80) streak += 1; else break;
    }
    if (today.pct >= 80) streak += 1;
    // month points
    let monthPts = 0;
    const m = workDate.slice(0, 7);
    for (let d = `${m}-01`; d <= workDate; d = shiftDate(d, 1)) monthPts += dayScore(c, deptId, d, parsed).points;
    const yesterday = dayScore(c, deptId, shiftDate(workDate, -1), parsed);
    const badges = [];
    if (today.pct === 100) badges.push({ icon: '🎯', name: 'আজ ১০০%', tip: 'আজকের সব টার্গেট পূরণ' });
    if (streak >= 3) badges.push({ icon: '🔥', name: `${streak} দিনের স্ট্রিক`, tip: 'টানা ৮০%+ অর্জন' });
    if (today.tasksTotal > 0 && today.overdue === 0) badges.push({ icon: '⚡', name: 'সময়মতো', tip: 'কোনো কাজ ডেডলাইন পার হয়নি' });
    if (today.earlyBird) badges.push({ icon: '🌅', name: 'আর্লি বার্ড', tip: 'সকাল ১১টার আগে চেকলিস্ট শুরু' });
    const fu = today.parts.find(p => p.key === 'fu');
    if (fu && fu.done === fu.target) badges.push({ icon: '✅', name: 'চেকলিস্ট মাস্টার', tip: 'পুরো চেকলিস্ট শেষ' });
    if (today.entries >= 5) badges.push({ icon: '📊', name: 'ডেটা হিরো', tip: 'আজ ৫+ এন্ট্রি' });
    return { today, yesterday, streak, monthPts, level: levelOf(monthPts), badges };
    // eslint-disable-next-line
  }, [tasks, workDate, deptId, c.factoryList, c.fabricList]);
}

// =========================================================================
// UI
// =========================================================================
export function Ring({ value, size = 132, stroke = 12, color }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(value), 60); return () => clearTimeout(t); }, [value]);
  const col = color || (value >= 80 ? '#16A34A' : value >= 50 ? '#2563EB' : value >= 25 ? '#D97706' : '#DC2626');
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="x-ring">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EDF4" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(100, shown) / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)' }} />
      <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: size * 0.22, fontWeight: 800, fill: '#0F172A', fontFamily: 'var(--font-num)' }}>{value}%</text>
      <text x="50%" y="68%" textAnchor="middle" style={{ fontSize: size * 0.085, fontWeight: 700, fill: '#64748B' }}>অর্জন</text>
    </svg>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 70 }, (_, i) => i);
  const colors = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'];
  return (
    <div className="x-confetti" aria-hidden="true">
      {pieces.map(i => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 14) * 0.06}s`, animationDuration: `${2.2 + (i % 5) * 0.3}s`, transform: `rotate(${i * 23}deg)` }} />
      ))}
    </div>
  );
}

const motto = (p) => (p >= 100 ? 'অসাধারণ! আজকের সব টার্গেট পূরণ 🎉' : p >= 80 ? 'দারুণ চলছে — আর একটু হলেই ১০০%!' : p >= 50 ? 'অর্ধেকের বেশি শেষ — চালিয়ে যান 💪' : p > 0 ? 'ভালো শুরু! পরের কাজটা শেষ করুন' : 'চলুন শুরু করি — প্রথম কাজটা টিক দিন ✓');

export function TodayScore({ deptId }) {
  const { workDate } = useERP();
  const g = useDeptGame(deptId);
  const [open, setOpen] = useState(true);
  const [party, setParty] = useState(false);
  const { today, yesterday, streak, monthPts, level, badges } = g;
  useEffect(() => {
    if (today.pct !== 100 || workDate !== localDateStr()) return;
    const k = `swerp_party_${deptId}_${workDate}`;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) { /* ignore */ }
    setParty(true);
    const t = setTimeout(() => setParty(false), 4200);
    return () => clearTimeout(t);
  }, [today.pct, deptId, workDate]);
  if (!today.hasWork) return null;
  const diff = today.pct - yesterday.pct;
  return (
    <div className="x-score">
      {party && <Confetti />}
      <div className="x-score-main">
        <Ring value={today.pct} />
        <div className="x-score-body">
          <div className="x-score-kicker"><Target size={14} /> আজকের টার্গেট বনাম অর্জন</div>
          <div className="x-score-motto">{motto(today.pct)}</div>
          {open && (
            <div className="x-score-parts">
              {today.parts.map(p => {
                const pc = p.target ? Math.round(Math.min(1, p.done / p.target) * 100) : 0;
                return (
                  <div key={p.key} className="x-part">
                    <div className="x-part-top"><span>{p.label}</span><b>{p.key === 'entry' ? (p.raw ? `${p.raw} টি ✓` : 'বাকি') : `${p.done} / ${p.target}`}</b></div>
                    <div className={`x-progress ${pc >= 100 ? 'green' : pc >= 50 ? '' : pc > 0 ? 'amber' : 'red'}`} style={{ marginTop: 6 }}><div style={{ width: `${pc}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="x-score-meta">
            <span className={diff >= 0 ? 'up' : 'down'}>{diff >= 0 ? '▲' : '▼'} গতকাল {yesterday.pct}%</span>
            {today.overdue > 0 && <span className="down">⚠ {today.overdue}টি কাজ ডেডলাইন পার</span>}
            <button type="button" onClick={() => setOpen(!open)}>{open ? <>ছোট করুন <ChevronUp size={13} /></> : <>বিস্তারিত <ChevronDown size={13} /></>}</button>
          </div>
        </div>
        <div className="x-score-side">
          <div className="x-stat"><Star size={16} color="#F59E0B" /><div><b>{fmtNum(today.points)}</b><span>আজকের পয়েন্ট</span></div></div>
          <div className="x-stat"><Flame size={16} color={streak ? '#EF4444' : '#94A3B8'} className={streak >= 3 ? 'x-flame' : ''} /><div><b>{streak} দিন</b><span>টানা ৮০%+ স্ট্রিক</span></div></div>
          <div className="x-stat" title={level.next ? `${level.next.name} লেভেলে যেতে আর ${fmtNum(level.toNext)} পয়েন্ট` : 'সর্বোচ্চ লেভেল'}>
            <span style={{ fontSize: 17 }}>{level.icon}</span>
            <div style={{ flex: 1 }}><b style={{ color: level.color }}>{level.name} লেভেল</b><span>এই মাসে {fmtNum(monthPts)} পয়েন্ট</span>
              <div className="x-progress" style={{ height: 6, marginTop: 5 }}><div style={{ width: `${level.pctToNext}%`, background: level.color }} /></div>
            </div>
          </div>
        </div>
      </div>
      {badges.length > 0 && (
        <div className="x-badges">
          <span className="x-badges-l"><Award size={14} /> আজকের ব্যাজ:</span>
          {badges.map(b => <span key={b.name} className="x-badge" title={b.tip}>{b.icon} {b.name}</span>)}
        </div>
      )}
    </div>
  );
}

// Boss view: today's department ranking
export function Leaderboard() {
  const c = useERP();
  const { tasks, workDate, USERS } = c;
  const rows = useMemo(() => {
    const parsed = tasks.map(parseTask);
    return GAME_DEPTS.map(id => {
      const u = USERS.find(x => x.id === id);
      const s = dayScore(c, id, workDate, parsed);
      return { u, ...s };
    }).filter(r => r.u && r.hasWork).sort((a, b) => b.pct - a.pct || b.points - a.points);
    // eslint-disable-next-line
  }, [tasks, workDate, c.factoryList, c.fabricList]);
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length) : 0;
  const top = rows.slice(0, 3);
  return (
    <div className="card x-lead">
      <div className="x-sec-head">
        <div>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Trophy size={18} color="#CA8A04" /> আজকের লিডারবোর্ড — টার্গেট বনাম অর্জন</div>
          <div className="card-sub">প্রতিটা ডিপার্টমেন্ট আজ কত % কাজ শেষ করেছে • পুরো কোম্পানির গড় <b>{avg}%</b></div>
        </div>
        <Ring value={avg} size={74} stroke={8} />
      </div>
      {top.length > 0 && (
        <div className="x-podium">
          {[top[1], top[0], top[2]].map((r, i) => r && (
            <div key={r.u.id} className={`x-pod p${[2, 1, 3][i]}`} style={{ animationDelay: `${i * 0.12}s` }}>
              <div className="medal">{['🥈', '🥇', '🥉'][i]}</div>
              <b>{r.u.name}</b>
              <span>{r.pct}% • {fmtNum(r.points)} পয়েন্ট</span>
              <div className="bar" />
            </div>
          ))}
        </div>
      )}
      <div className="x-lead-list">
        {rows.map((r, i) => (
          <div key={r.u.id} className="x-lead-row" style={{ animationDelay: `${i * 0.04}s` }} onClick={() => c.go(r.u.id)}>
            <span className="rk">{i + 1}</span>
            <span className="nm">{r.u.name}</span>
            <div className="pg"><div className={`x-progress ${r.pct >= 80 ? 'green' : r.pct >= 50 ? '' : r.pct >= 25 ? 'amber' : 'red'}`} style={{ marginTop: 0 }}><div style={{ width: `${r.pct}%` }} /></div></div>
            <b className="pc">{r.pct}%</b>
            <span className="pt">⭐ {fmtNum(r.points)}</span>
            {r.overdue > 0 && <span className="badge red">⚠ {r.overdue}</span>}
          </div>
        ))}
        {rows.length === 0 && <div className="x-empty">আজ এখনও কোনো কাজ বা চেকলিস্ট শুরু হয়নি</div>}
      </div>
    </div>
  );
}

export const GAME_CSS = `
  .x-score { position: relative; overflow: hidden; margin-bottom: 18px; border-radius: 20px; padding: 18px 20px; background: linear-gradient(120deg, #FFFFFF 0%, #F5F8FF 55%, #EEF6FF 100%); border: 1px solid #DCE6F7; box-shadow: 0 18px 40px -30px rgba(15,23,42,.45); animation: x-rise .5s cubic-bezier(.2,.8,.2,1) both; }
  .x-score::before { content: ''; position: absolute; left: -80px; bottom: -120px; width: 260px; height: 260px; border-radius: 50%; background: radial-gradient(circle, rgba(16,185,129,.12), transparent 70%); }
  .x-score-main { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) 250px; gap: 22px; align-items: center; }
  .x-score-kicker { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; letter-spacing: .04em; color: #2563EB; text-transform: uppercase; }
  .x-score-motto { font-size: 18px; font-weight: 800; color: var(--text-strong); margin: 4px 0 10px; }
  .x-score-parts { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
  .x-part { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; }
  .x-part-top { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 600; color: #475569; }
  .x-part-top b { font-family: var(--font-num); color: var(--text-strong); white-space: nowrap; }
  .x-score-meta { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-top: 10px; font-size: 12px; font-weight: 700; }
  .x-score-meta .up { color: #16A34A; } .x-score-meta .down { color: #DC2626; }
  .x-score-meta button { margin-left: auto; border: 0; background: transparent; color: var(--muted); font-weight: 700; font-size: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 3px; font-family: inherit; }
  .x-score-side { display: grid; gap: 8px; }
  .x-stat { display: flex; align-items: center; gap: 10px; background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 9px 12px; }
  .x-stat b { display: block; font-size: 15px; font-family: var(--font-num); color: var(--text-strong); }
  .x-stat span { font-size: 11px; color: var(--muted); font-weight: 600; }
  .x-flame { animation: x-flick 1.2s ease-in-out infinite; }
  @keyframes x-flick { 0%,100% { transform: scale(1) rotate(-3deg); } 50% { transform: scale(1.18) rotate(4deg); } }
  .x-badges { position: relative; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 14px; padding-top: 12px; border-top: 1px dashed #D5DFEE; }
  .x-badges-l { display: inline-flex; gap: 5px; align-items: center; font-size: 12px; font-weight: 800; color: #64748B; }
  .x-badge { padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 800; color: #7C2D12; background: linear-gradient(135deg, #FEF3C7, #FDE68A); border: 1px solid #FCD34D; box-shadow: 0 4px 10px -6px rgba(202,138,4,.8); animation: x-pop .5s cubic-bezier(.3,1.6,.6,1) both; }
  .x-ring { flex-shrink: 0; }
  .x-confetti { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
  .x-confetti i { position: absolute; top: -12px; width: 8px; height: 13px; border-radius: 2px; animation-name: x-fall; animation-timing-function: cubic-bezier(.25,.6,.4,1); animation-fill-mode: both; }
  @keyframes x-fall { 0% { opacity: 1; transform: translateY(0) rotate(0); } 100% { opacity: 0; transform: translateY(320px) rotate(540deg); } }

  .x-lead { margin-bottom: 20px; }
  .x-podium { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; align-items: end; margin: 6px 0 16px; }
  .x-pod { text-align: center; border-radius: 16px; padding: 14px 10px 0; background: linear-gradient(180deg, #FFFBEB, #fff); border: 1px solid #F6E2B3; overflow: hidden; animation: x-rise .5s ease both; }
  .x-pod .medal { font-size: 30px; line-height: 1; }
  .x-pod b { display: block; font-size: 13.5px; color: var(--text-strong); margin-top: 6px; }
  .x-pod span { display: block; font-size: 12px; color: var(--muted); font-weight: 700; margin: 2px 0 10px; font-family: var(--font-num); }
  .x-pod .bar { height: 10px; background: linear-gradient(90deg, #F59E0B, #FBBF24); }
  .x-pod.p1 { padding-top: 22px; background: linear-gradient(180deg, #FEF3C7, #fff); border-color: #FCD34D; }
  .x-pod.p1 .medal { font-size: 40px; }
  .x-lead-list { display: grid; gap: 6px; }
  .x-lead-row { display: grid; grid-template-columns: 30px minmax(140px, 1.2fr) minmax(120px, 2fr) 52px 74px auto; gap: 12px; align-items: center; padding: 8px 10px; border-radius: 10px; cursor: pointer; animation: x-rise .4s ease both; }
  .x-lead-row:hover { background: #F5F8FF; }
  .x-lead-row .rk { width: 26px; height: 26px; border-radius: 8px; background: #EEF2F7; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; font-family: var(--font-num); color: #475569; }
  .x-lead-row .nm { font-weight: 700; font-size: 13px; color: var(--text-strong); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .x-lead-row .pc { font-family: var(--font-num); text-align: right; }
  .x-lead-row .pt { font-size: 12px; color: #92400E; font-weight: 700; font-family: var(--font-num); }

  .x-more { position: relative; }
  .x-more-menu { position: absolute; right: 0; top: calc(100% + 6px); min-width: 210px; background: #fff; border: 1px solid var(--border); border-radius: 12px; box-shadow: 0 20px 40px -16px rgba(15,23,42,.35); padding: 6px; z-index: 60; animation: x-rise .18s ease both; }
  .x-more-menu button { width: 100%; justify-content: flex-start; color: var(--text-strong) !important; background: transparent !important; box-shadow: none !important; }
  .x-more-menu button:hover { background: #F1F5FB !important; }

  @media (max-width: 1100px) { .x-score-main { grid-template-columns: auto minmax(0, 1fr); } .x-score-side { grid-column: 1 / -1; grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 680px) { .x-score-main { grid-template-columns: 1fr; justify-items: center; } .x-score-body { width: 100%; } .x-score-side { grid-template-columns: 1fr; width: 100%; } .x-lead-row { grid-template-columns: 26px 1fr 52px; } .x-lead-row .pg, .x-lead-row .pt { display: none; } }
  @media (prefers-reduced-motion: reduce) { .x-score, .x-badge, .x-pod, .x-lead-row, .x-flame, .x-confetti { animation: none !important; } .x-confetti { display: none; } }
`;
