import React, { useState } from 'react';
import {
  Users, Factory, ClipboardList, Package, Target, TrendingUp, Clock, AlertTriangle,
  DoorOpen, Wallet, Send, ArrowRight, Activity, Layers, Settings, BarChart3
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, Modal, Bars, HBars, Avatar, AssignTaskForm,
  TaskMonitor, num, fmtNum, money, pct, shiftDate, isDoneStatus, parseTask, localDateStr, minutesBetween, nowHM, fmtDuration, NoticeBoard
} from './core.jsx';
import { Leaderboard } from './Gamify.jsx';
import { ReportCenter, StaffPerformance, ScorecardLive } from './Reports.jsx';
import { MiniTabs } from './core.jsx';
import { FileText, Award } from 'lucide-react';
import { parseProd, prodSum, salesSummary, groupSum, followupProgress, deptTaskStats, accountsTotals } from './metrics.js';

const statusTone = (s) => (s === 'Present' ? 'green' : s === 'Late' ? 'amber' : s === 'Absent' ? 'red' : 'gray');

function AttendanceModal({ initial, onClose }) {
  const { att } = useERP();
  const [tab, setTab] = useState(initial);
  const groups = {
    Present: att.staff.filter(r => r.status === 'Present'),
    Late: att.staff.filter(r => r.status === 'Late'),
    Absent: att.staff.filter(r => r.status === 'Absent'),
    'Off/Leave': att.staff.filter(r => r.status === 'Day Off' || r.status === 'Leave'),
  };
  const list = groups[tab] || [];
  return (
    <Modal wide title="স্টাফ হাজিরা — বিস্তারিত" sub={att.saved ? 'Admin হাজিরা সেভ করেছে' : '⚠ এই তারিখের হাজিরা Admin এখনও সেভ করেনি — ডিফল্ট রোস্টার দেখানো হচ্ছে'} onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {Object.entries(groups).map(([k, v]) => (
          <button key={k} type="button" className={`x-chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            {k} <b>{v.length}</b>
          </button>
        ))}
      </div>
      {list.length === 0 ? <div className="x-empty">কেউ নেই</div> : (
        <div className="x-people">
          {list.map((r, i) => (
            <div key={r.name + i} className="x-person">
              <Avatar name={r.name} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-strong)' }}>{r.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{r.dept} • শিফট {r.shift}{r.inTime ? ` • এসেছে ${r.inTime}` : ''}</div>
              </div>
              <span className={`badge ${statusTone(r.status)}`}>{r.status}</span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function FactoryAttModal({ onClose }) {
  const { att } = useERP();
  const secs = [...new Set(att.factory.map(f => f.dept))];
  return (
    <Modal wide title="ফ্যাক্টরি হাজিরা — সেকশন ও পোস্ট অনুযায়ী" onClose={onClose}>
      <div className="table-wrap">
        <table className="erp-table">
          <thead><tr><th>সেকশন</th><th>পোস্ট</th><th className="num">মোট</th><th className="num">উপস্থিত</th><th className="num">অনুপস্থিত</th></tr></thead>
          <tbody>
            {secs.flatMap(sec => att.factory.filter(f => f.dept === sec).map((f, i) => {
              const abs = Math.max(0, num(f.total) - num(f.present));
              return (
                <tr key={f.id}>
                  <td style={{ fontWeight: 700 }}>{i === 0 ? sec : ''}</td>
                  <td>{f.post}</td>
                  <td className="num">{f.total}</td>
                  <td className="num" style={{ color: 'var(--green)', fontWeight: 800 }}>{f.present}</td>
                  <td className="num" style={{ color: abs ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{abs || '—'}</td>
                </tr>
              );
            }))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

function TargetEditor({ onClose }) {
  const { getConfig, setConfig } = useERP();
  const [daily, setDaily] = useState(getConfig('prod_target_daily', 1000));
  const [sales, setSales] = useState(getConfig('sales_target_daily', 300000));
  return (
    <Modal title="দৈনিক টার্গেট সেট করুন" onClose={onClose}>
      <div className="form-grid">
        <label className="field"><span>ফ্যাক্টরি প্রোডাকশন টার্গেট (pcs / দিন)</span><input className="input" type="number" value={daily} onChange={e => setDaily(e.target.value)} /></label>
        <label className="field"><span>সেলস টার্গেট (৳ / দিন)</span><input className="input" type="number" value={sales} onChange={e => setSales(e.target.value)} /></label>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
        <button type="button" className="btn btn-primary" onClick={async () => { await setConfig('prod_target_daily', num(daily)); await setConfig('sales_target_daily', num(sales)); onClose(); }}>সেভ করুন</button>
      </div>
    </Modal>
  );
}

export default function Executive() {
  const [tab, setTab] = useState('live');
  return (
    <div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'live', label: 'লাইভ ড্যাশবোর্ড', icon: Activity },
        { id: 'reports', label: 'রিপোর্ট সেন্টার', icon: FileText },
        { id: 'score', label: 'ডিপার্টমেন্ট স্কোরকার্ড', icon: Award },
        { id: 'staff', label: 'স্টাফ পারফরম্যান্স', icon: Users },
      ]} />
      {tab === 'live' && <LiveDashboard />}
      {tab === 'reports' && <ReportCenter />}
      {tab === 'score' && <ScorecardLive />}
      {tab === 'staff' && <StaffPerformance />}
    </div>
  );
}

function LiveDashboard() {
  const ctx = useERP();
  const { att, factoryList, fabricList, tasks, USERS, workDate, getRecords, getConfig, go, currentUser } = ctx;
  const [attModal, setAttModal] = useState(null);
  const [facModal, setFacModal] = useState(false);
  const [targetModal, setTargetModal] = useState(false);

  // ---- attendance
  const staff = att.staff;
  const working = staff.filter(r => r.status !== 'Day Off' && r.status !== 'Leave');
  const present = staff.filter(r => r.status === 'Present').length;
  const late = staff.filter(r => r.status === 'Late').length;
  const absent = staff.filter(r => r.status === 'Absent').length;
  const offLeave = staff.length - present - late - absent;
  const attRate = pct(present + late, working.length);
  const facTotal = att.factory.reduce((a, r) => a + num(r.total), 0);
  const facPresent = att.factory.reduce((a, r) => a + num(r.present), 0);
  const facRate = pct(facPresent, facTotal);

  // ---- production
  const prod = factoryList.map(parseProd);
  const dayProd = prod.filter(p => p.date === workDate);
  const dayPcs = prodSum(dayProd);
  const yPcs = prodSum(prod.filter(p => p.date === shiftDate(workDate, -1)));
  const monthProd = prod.filter(p => (p.date || '').slice(0, 7) === workDate.slice(0, 7));
  const monthPcs = prodSum(monthProd);
  const dailyTarget = num(getConfig('prod_target_daily', 1000));
  const daysInMonth = new Date(Number(workDate.slice(0, 4)), Number(workDate.slice(5, 7)), 0).getDate();
  const monthTarget = dailyTarget * 26;
  const catRows = groupSum(dayProd.map(p => ({ ...p, c: p.cat })), 'c', 'quantity');
  const trend = Array.from({ length: 7 }, (_, i) => {
    const ds = shiftDate(workDate, i - 6);
    return { label: ds.slice(8) + '/' + ds.slice(5, 7), value: prodSum(prod.filter(p => p.date === ds)) };
  });

  // ---- sales (call center entries)
  const sales = getRecords('cc_sales');
  const sDay = salesSummary(sales.filter(s => s.date === workDate));
  const sYest = salesSummary(sales.filter(s => s.date === shiftDate(workDate, -1)));
  const sMonth = salesSummary(sales.filter(s => (s.date || '').slice(0, 7) === workDate.slice(0, 7)));
  const salesTarget = num(getConfig('sales_target_daily', 300000));
  const salesTrend = Array.from({ length: 7 }, (_, i) => salesSummary(sales.filter(s => s.date === shiftDate(workDate, i - 6))).amount);
  const platformRows = groupSum(sales.filter(s => s.date === workDate), 'platform', 'amount');

  // ---- tasks
  const parsed = tasks.map(parseTask).filter(t => t.role !== 'orders');
  const today = localDateStr();
  const dayTasks = parsed.filter(t => t.date === workDate || (t.from && !isDoneStatus(t.status) && t.date <= workDate));
  const doneTasks = dayTasks.filter(t => isDoneStatus(t.status)).length;
  const overdue = parsed.filter(t => !isDoneStatus(t.status) && t.due && t.due < today);
  const myAssigned = parsed.filter(t => t.from === currentUser.id).sort((a, b) => b.id - a.id).slice(0, 8);

  // ---- reception live
  const moves = getRecords('movement').filter(m => m.date === workDate);
  const outNow = moves.filter(m => m.outTime && !m.inTime);
  const visitors = getRecords('visitor').filter(v => v.date === workDate);

  // ---- finance (month)
  const accMonth = getRecords('acc_entry').filter(r => (r.date || '').slice(0, 7) === workDate.slice(0, 7));
  const fin = accountsTotals(accMonth);

  // ---- fabric alerts
  const lowFabric = fabricList.filter(f => {
    const total = num(f.total_quantity);
    const rem = total - num(f.used_quantity);
    return total > 0 && rem / total <= 0.2;
  });

  // ---- staff attendance by department (overflow at a glance)
  const depts = [...new Set(staff.map(s => s.dept))];
  const deptAtt = depts.map(d => {
    const list = staff.filter(s => s.dept === d);
    return {
      d, total: list.length,
      p: list.filter(s => s.status === 'Present').length,
      l: list.filter(s => s.status === 'Late').length,
      a: list.filter(s => s.status === 'Absent').length,
      o: list.filter(s => s.status === 'Day Off' || s.status === 'Leave').length,
    };
  });

  const execDepts = USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders');
  const prettyDate = new Date(workDate + 'T00:00:00').toLocaleDateString('bn-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const prodP = pct(dayPcs, dailyTarget);
  const salesP = pct(sDay.amount, salesTarget);

  return (
    <div>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">📅 {prettyDate}</div>
          <h2>Executive Dashboard</h2>
          <p>পুরো কোম্পানি এক নজরে — হাজিরা, প্রোডাকশন, সেলস, হিসাব ও প্রতিটি ডিপার্টমেন্টের কাজের লাইভ অবস্থা।</p>
        </div>
        <div className="hero-chips">
          <div className="hero-chip">আজকের প্রোডাকশন<b>{fmtNum(dayPcs)} / {fmtNum(dailyTarget)}</b></div>
          <div className="hero-chip">আজকের সেলস<b>{money(sDay.amount)}</b></div>
          <div className="hero-chip">উপস্থিত স্টাফ<b>{present + late} / {working.length}</b></div>
          <div className="hero-chip">চলমান কাজ<b>{dayTasks.length - doneTasks}</b></div>
        </div>
      </div>

      <NoticeBoard />
      <Leaderboard />
      {overdue.length > 0 && (
        <div className="x-banner" style={{ background: '#FFF1F1', borderColor: '#F5C2C2', color: '#8A1C1C' }}>
          <AlertTriangle size={18} /> <span><b>{overdue.length} টি কাজের ডেডলাইন পার হয়ে গেছে</b> — নিচের টাস্ক মনিটরে "ডেডলাইন পার" ফিল্টার দিয়ে দেখুন।</span>
        </div>
      )}

      <div className="x-kpis">
        <Kpi tone="green" icon={Users} label="স্টাফ উপস্থিত" value={`${present + late} / ${working.length}`} sub={`হাজিরার হার ${attRate}%${att.saved ? '' : ' • হাজিরা সেভ হয়নি'}`} onClick={() => setAttModal('Present')} />
        <Kpi tone="amber" icon={Clock} label="লেট এসেছে" value={`${late} জন`} sub="ক্লিক করে নাম দেখুন" onClick={() => setAttModal('Late')} />
        <Kpi tone="red" icon={AlertTriangle} label="অনুপস্থিত" value={`${absent} জন`} sub={`ছুটি / অফ: ${offLeave} জন`} onClick={() => setAttModal('Absent')} />
        <Kpi tone="indigo" icon={Factory} label="ফ্যাক্টরি হাজিরা" value={`${facPresent} / ${facTotal}`} sub={`অনুপস্থিত ${facTotal - facPresent} জন • ${facRate}%`} onClick={() => setFacModal(true)} />
        <Kpi tone="blue" icon={Package} label="আজকের প্রোডাকশন" value={`${fmtNum(dayPcs)} pcs`} sub={`টার্গেট ${fmtNum(dailyTarget)} • ${prodP}% • গতকাল ${fmtNum(yPcs)}`} onClick={() => go('factory')} spark={trend.map(t => t.value)} />
        <Kpi tone="teal" icon={TrendingUp} label="আজকের সেলস" value={money(sDay.amount)} sub={`গতকাল ${money(sYest.amount)} • ${sDay.orders} অর্ডার`} onClick={() => go('cc_coordinator')} spark={salesTrend} />
        <Kpi tone="purple" icon={ClipboardList} label="কাজের অগ্রগতি" value={`${doneTasks} / ${dayTasks.length}`} sub={`ডেডলাইন পার: ${overdue.length} টি`} />
        <Kpi tone="gray" icon={DoorOpen} label="এখন অফিসের বাইরে" value={`${outNow.length} জন`} sub={`আজ ভিজিটর ${visitors.length} জন`} onClick={() => go('reception')} />
      </div>

      <div className="x-split">
        <Card>
          <SectionHead icon={Target} title="প্রোডাকশন — টার্গেট বনাম অর্জন" sub={`${workDate} • ক্যাটাগরি অনুযায়ী আজ কত পিস উঠলো`}
            right={<div className="toolbar">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTargetModal(true)}><Settings size={14} /> টার্গেট</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => go('factory')}>বিস্তারিত <ArrowRight size={13} /></button>
            </div>} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 18, marginBottom: 18 }}>
            <div>
              <div className="stat-label">আজ উঠেছে</div>
              <div className="x-vs"><span className="big">{fmtNum(dayPcs)}</span><span className="of">/ {fmtNum(dailyTarget)} pcs</span></div>
              <Progress value={prodP} />
              <div className="stat-sub" style={{ marginTop: 6 }}>{prodP}% অর্জিত • বাকি {fmtNum(Math.max(0, dailyTarget - dayPcs))} pcs</div>
            </div>
            <div>
              <div className="stat-label">এই মাসে ({workDate.slice(0, 7)})</div>
              <div className="x-vs"><span className="big">{fmtNum(monthPcs)}</span><span className="of">/ {fmtNum(monthTarget)} pcs</span></div>
              <Progress value={pct(monthPcs, monthTarget)} />
              <div className="stat-sub" style={{ marginTop: 6 }}>{daysInMonth} দিনের মাস • ২৬ কর্মদিবস ধরে</div>
            </div>
          </div>
          <HBars rows={catRows.slice(0, 10)} valueFmt={v => `${fmtNum(v)} pcs`} />
        </Card>
        <Card>
          <SectionHead icon={Activity} title="৭ দিনের প্রোডাকশন ট্রেন্ড" sub="প্রতিদিনের মোট pcs" />
          <Bars data={trend} />
          <div className="divider-dash" style={{ justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>৭ দিনে মোট</span>
            <b style={{ fontFamily: 'var(--font-num)' }}>{fmtNum(trend.reduce((a, d) => a + d.value, 0))} pcs</b>
          </div>
        </Card>
      </div>

      <div className="x-split">
        <Card>
          <SectionHead icon={Users} title="ডিপার্টমেন্ট অনুযায়ী হাজিরা" sub="কোন টিমে কতজন উপস্থিত / লেট / অনুপস্থিত — ক্লিক করলে নাম দেখাবে" right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go('admin')}>হাজিরা শিট <ArrowRight size={13} /></button>} />
          <div className="table-wrap">
            <table className="erp-table">
              <thead><tr><th>ডিপার্টমেন্ট</th><th className="num">মোট</th><th className="num">উপস্থিত</th><th className="num">লেট</th><th className="num">অনুপস্থিত</th><th className="num">ছুটি/অফ</th><th style={{ width: 120 }}>হার</th></tr></thead>
              <tbody>
                {deptAtt.map(r => (
                  <tr key={r.d} style={{ cursor: 'pointer' }} onClick={() => setAttModal(r.a ? 'Absent' : r.l ? 'Late' : 'Present')}>
                    <td style={{ fontWeight: 700 }}>{r.d}</td>
                    <td className="num">{r.total}</td>
                    <td className="num" style={{ color: 'var(--green)', fontWeight: 800 }}>{r.p}</td>
                    <td className="num" style={{ color: r.l ? 'var(--amber)' : 'var(--muted)', fontWeight: 800 }}>{r.l || '—'}</td>
                    <td className="num" style={{ color: r.a ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{r.a || '—'}</td>
                    <td className="num" style={{ color: 'var(--muted)' }}>{r.o || '—'}</td>
                    <td><Progress value={pct(r.p + r.l, r.total - r.o)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <SectionHead icon={TrendingUp} title="সেলস সামারি" sub="কল সেন্টার টিমের এন্ট্রি থেকে" right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go('cc_coordinator')}>বিস্তারিত <ArrowRight size={13} /></button>} />
          <div className="x-vs"><span className="big">{money(sDay.amount)}</span><span className="of">/ {money(salesTarget)}</span></div>
          <Progress value={salesP} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '14px 0' }}>
            <div><div className="stat-label">গতকাল</div><b style={{ fontFamily: 'var(--font-num)' }}>{money(sYest.amount)}</b></div>
            <div><div className="stat-label">এই মাস</div><b style={{ fontFamily: 'var(--font-num)' }}>{money(sMonth.amount)}</b></div>
            <div><div className="stat-label">অর্ডার / ক্যানসেল</div><b style={{ fontFamily: 'var(--font-num)' }}>{sDay.orders} / {sDay.cancelled}</b></div>
          </div>
          <HBars rows={platformRows.slice(0, 6)} valueFmt={money} />
        </Card>
      </div>

      <Card>
        <SectionHead icon={BarChart3} title="ডিপার্টমেন্ট হেলথ — এক নজরে" sub="কাজ, ফলো-আপ চেকলিস্ট ও ডেডলাইন — কার্ডে ক্লিক করলে ডিপার্টমেন্ট খুলবে" />
        <div className="x-tile-grid">
          {execDepts.map(d => {
            const st = deptTaskStats(tasks, d.id, workDate);
            const fu = followupProgress(d.id, getConfig, getRecords, workDate);
            const Icon = d.icon;
            const taskP = pct(st.done, st.total);
            return (
              <button key={d.id} type="button" className="x-dept-tile" onClick={() => go(d.id)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13, color: 'var(--text-strong)' }}><Icon size={15} color="#1D4ED8" /> {d.name}</span>
                  {st.overdue > 0 && <span className="badge red">⚠ {st.overdue}</span>}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>কাজ: {st.done}/{st.total} সম্পন্ন{st.assigned ? ` • বসের/অন্যের দেওয়া চলমান ${st.assigned}` : ''}</div>
                <Progress value={taskP} />
                {fu && <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>ফলো-আপ চেকলিস্ট: <b style={{ color: fu.pct >= 70 ? 'var(--green)' : fu.pct >= 30 ? 'var(--amber)' : 'var(--red)' }}>{fu.done}/{fu.total} ({fu.pct}%)</b></div>}
              </button>
            );
          })}
        </div>
      </Card>

      <div style={{ height: 20 }} />
      <div className="x-split">
        <Card>
          <SectionHead icon={Send} title="👑 সরাসরি কাজ দিন" sub="ডিপার্টমেন্ট / নির্দিষ্ট ব্যক্তিকে কাজ দিন — তাদের প্যানেলে সাথে সাথে নোটিফিকেশন যাবে" />
          <AssignTaskForm />
        </Card>
        <Card>
          <SectionHead icon={ClipboardList} title="আমার দেওয়া কাজের অবস্থা" sub="সর্বশেষ ৮টি" />
          {myAssigned.length === 0 ? <div className="x-empty">এখনও কোনো কাজ পাঠানো হয়নি</div> : myAssigned.map(t => (
            <div key={t.id} className="x-list-row">
              <div style={{ minWidth: 0 }}>
                <div className="task-text" style={{ fontSize: 13 }}>{t.text}</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{USERS.find(u => u.id === t.role)?.name}{t.to ? ` • ${t.to}` : ''}{t.due ? ` • ⏰ ${t.due}` : ''}</div>
              </div>
              <span className={`badge ${isDoneStatus(t.status) ? 'green' : t.status === 'In Progress' ? 'blue' : t.due && t.due < today ? 'red' : 'amber'}`}>{t.status}</span>
            </div>
          ))}
        </Card>
      </div>

      <div className="x-grid-3">
        <Card>
          <SectionHead icon={Wallet} title={`হিসাব — ${workDate.slice(0, 7)}`} right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go('senior_accounts')}><ArrowRight size={13} /></button>} />
          <div className="x-list-row"><span>মোট আয়</span><b style={{ color: 'var(--green)' }}>{money(fin.income)}</b></div>
          <div className="x-list-row"><span>মোট খরচ</span><b style={{ color: 'var(--red)' }}>{money(fin.expense)}</b></div>
          <div className="x-list-row"><span>নিট</span><b style={{ color: fin.net >= 0 ? 'var(--green)' : 'var(--red)', fontSize: 16 }}>{money(fin.net)}</b></div>
        </Card>
        <Card>
          <SectionHead icon={DoorOpen} title="এখন অফিসের বাইরে" right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go('reception')}><ArrowRight size={13} /></button>} />
          {outNow.length === 0 ? <div className="x-empty">সবাই অফিসে আছে</div> : outNow.map(m => (
            <div key={m._id} className="x-list-row">
              <span><b>{m.person}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>• {m.purpose}</span></span>
              <span className="badge amber">{m.outTime} থেকে • {workDate === localDateStr() ? fmtDuration(minutesBetween(m.outTime, nowHM())) : ''}</span>
            </div>
          ))}
        </Card>
        <Card>
          <SectionHead icon={Layers} title="ফেব্রিক অ্যালার্ট" sub="২০% বা কম স্টক" right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go('fabric_stock')}><ArrowRight size={13} /></button>} />
          {lowFabric.length === 0 ? <div className="x-empty">সব ফেব্রিক পর্যাপ্ত আছে</div> : lowFabric.slice(0, 6).map(f => (
            <div key={f.id} className="x-list-row">
              <span><b>{f.fabric_name}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>{f.fabric_color}</span></span>
              <span className="badge red">{fmtNum(num(f.total_quantity) - num(f.used_quantity))} বাকি</span>
            </div>
          ))}
        </Card>
      </div>

      <TaskMonitor />

      {attModal && <AttendanceModal initial={attModal} onClose={() => setAttModal(null)} />}
      {facModal && <FactoryAttModal onClose={() => setFacModal(false)} />}
      {targetModal && <TargetEditor onClose={() => setTargetModal(false)} />}
    </div>
  );
}
