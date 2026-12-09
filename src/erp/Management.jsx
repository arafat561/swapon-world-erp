import React, { useState } from 'react';
import {
  LayoutDashboard, TrendingUp, ShieldCheck, Users, Factory, Package, ClipboardList, AlertTriangle,
  Megaphone, Headphones, DoorOpen, Layers, Wallet, ArrowRight, CalendarDays, ShoppingCart, Wrench, Bell, Building2
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, PageHead, MiniTabs, FollowUpChecklist, TaskMonitor, AssignedInbox,
  AssignTaskButton, RecordManager, NoticeBoard, HBars, num, fmtNum, money, pct, shiftDate, isDoneStatus, parseTask, localDateStr
} from './core.jsx';
import { FOLLOWUP_DEFS, LEAVE_TYPES, ADMIN_REQ_STATUS } from './defs.js';
import { ReportCenter, ScorecardLive } from './Reports.jsx';
import { FileText, Award } from 'lucide-react';
import { parseProd, prodSum, salesSummary, followupProgress, deptTaskStats, accountsTotals, groupSum } from './metrics.js';

// ---------- shared overview numbers ----------
function useOverview() {
  const { att, factoryList, fabricList, tasks, workDate, getRecords, getConfig } = useERP();
  const staff = att.staff;
  const working = staff.filter(r => r.status !== 'Day Off' && r.status !== 'Leave');
  const present = staff.filter(r => r.status === 'Present' || r.status === 'Late').length;
  const late = staff.filter(r => r.status === 'Late').length;
  const absent = staff.filter(r => r.status === 'Absent').length;
  const facTotal = att.factory.reduce((a, r) => a + num(r.total), 0);
  const facPresent = att.factory.reduce((a, r) => a + num(r.present), 0);
  const prod = factoryList.map(parseProd);
  const dayPcs = prodSum(prod.filter(p => p.date === workDate));
  const target = num(getConfig('prod_target_daily', 1000));
  const sales = getRecords('cc_sales');
  const sDay = salesSummary(sales.filter(s => s.date === workDate));
  const sYest = salesSummary(sales.filter(s => s.date === shiftDate(workDate, -1)));
  const parsed = tasks.map(parseTask).filter(t => t.role !== 'orders');
  const today = localDateStr();
  const overdue = parsed.filter(t => !isDoneStatus(t.status) && t.due && t.due < today).length;
  const openTasks = parsed.filter(t => (t.date === workDate || (t.from && t.date <= workDate)) && !isDoneStatus(t.status)).length;
  const outNow = getRecords('movement').filter(m => m.date === workDate && m.outTime && !m.inTime).length;
  const lowFabric = fabricList.filter(f => num(f.total_quantity) > 0 && (num(f.total_quantity) - num(f.used_quantity)) / num(f.total_quantity) <= 0.2).length;
  return { working, present, late, absent, facTotal, facPresent, dayPcs, target, sDay, sYest, overdue, openTasks, outNow, lowFabric };
}

function OverviewKpis() {
  const { go } = useERP();
  const o = useOverview();
  return (
    <div className="x-kpis">
      <Kpi tone="green" icon={Users} label="স্টাফ উপস্থিত" value={`${o.present} / ${o.working.length}`} sub={`লেট ${o.late} • অনুপস্থিত ${o.absent}`} onClick={() => go('admin')} />
      <Kpi tone="indigo" icon={Factory} label="ফ্যাক্টরি উপস্থিত" value={`${o.facPresent} / ${o.facTotal}`} sub={`${pct(o.facPresent, o.facTotal)}%`} onClick={() => go('admin')} />
      <Kpi tone="blue" icon={Package} label="আজকের প্রোডাকশন" value={`${fmtNum(o.dayPcs)} pcs`} sub={`টার্গেট ${fmtNum(o.target)} • ${pct(o.dayPcs, o.target)}%`} onClick={() => go('factory')} />
      <Kpi tone="teal" icon={TrendingUp} label="আজকের সেলস" value={money(o.sDay.amount)} sub={`গতকাল ${money(o.sYest.amount)}`} onClick={() => go('cc_coordinator')} />
      <Kpi tone="purple" icon={ClipboardList} label="চলমান কাজ" value={o.openTasks} sub={`ডেডলাইন পার ${o.overdue}`} />
      <Kpi tone="gray" icon={DoorOpen} label="অফিসের বাইরে" value={`${o.outNow} জন`} onClick={() => go('reception')} />
    </div>
  );
}

function DeptFollowupBoard() {
  const { USERS, tasks, workDate, getConfig, getRecords, go } = useERP();
  const depts = USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders');
  return (
    <Card>
      <SectionHead icon={ClipboardList} title="সব ডিপার্টমেন্ট — কাজ ও ফলো-আপ স্ট্যাটাস" sub={`${workDate} • কে কতটুকু কাজ শেষ করেছে`} />
      <div className="table-wrap">
        <table className="erp-table">
          <thead><tr><th>ডিপার্টমেন্ট</th><th className="num">কাজ</th><th className="num">সম্পন্ন</th><th className="num">বাকি</th><th className="num">ডেডলাইন পার</th><th style={{ width: 160 }}>ফলো-আপ চেকলিস্ট</th><th /></tr></thead>
          <tbody>
            {depts.map(d => {
              const st = deptTaskStats(tasks, d.id, workDate);
              const fu = followupProgress(d.id, getConfig, getRecords, workDate);
              return (
                <tr key={d.id}>
                  <td style={{ fontWeight: 700 }}>{d.name}</td>
                  <td className="num">{st.total}</td>
                  <td className="num" style={{ color: 'var(--green)', fontWeight: 800 }}>{st.done}</td>
                  <td className="num" style={{ color: st.open ? 'var(--amber)' : 'var(--muted)', fontWeight: 800 }}>{st.open}</td>
                  <td className="num" style={{ color: st.overdue ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{st.overdue || '—'}</td>
                  <td>{fu ? <div><Progress value={fu.pct} /><div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>{fu.done}/{fu.total} ধাপ</div></div> : <span style={{ color: 'var(--muted)', fontSize: 12 }}>—</span>}</td>
                  <td className="ta-right"><button type="button" className="btn btn-ghost btn-sm" onClick={() => go(d.id)}>খুলুন <ArrowRight size={12} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// =========================================================================
// GENERAL MANAGER
// =========================================================================
export function GeneralManager() {
  const { USERS } = useERP();
  const [tab, setTab] = useState('overview');
  const def = FOLLOWUP_DEFS.manager;
  return (
    <div>
      <PageHead icon={LayoutDashboard} title="General Manager — কন্ট্রোল সেন্টার" sub="সব ডিপার্টমেন্টের কাজ দেখুন, ফলো-আপ নিন, যে কাউকে কাজ দিন" right={<AssignTaskButton label="যেকোনো ডিপার্টমেন্টে কাজ দিন" />} />
      <NoticeBoard />
      <AssignedInbox role="manager" />
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'overview', label: 'ওভারভিউ', icon: LayoutDashboard },
        { id: 'followup', label: '১৮-পয়েন্ট ফলো-আপ', icon: ClipboardList },
        { id: 'tasks', label: 'সব কাজ ও ফলো-আপ', icon: AlertTriangle },
        { id: 'approvals', label: 'অ্যাপ্রুভাল', icon: ShieldCheck },
        { id: 'score', label: 'স্কোরকার্ড', icon: Award },
        { id: 'reports', label: 'রিপোর্ট', icon: FileText },
      ]} />
      {tab === 'score' && <ScorecardLive />}
      {tab === 'reports' && <ReportCenter />}
      {tab === 'overview' && (<><OverviewKpis /><DeptFollowupBoard /><div style={{ height: 20 }} /><TaskMonitor title="আজকের চলমান কাজ (সব ডিপার্টমেন্ট)" /></>)}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} title="GM — ১৮-পয়েন্ট দৈনিক ফলো-আপ" />}
      {tab === 'tasks' && <TaskMonitor title={`সব ডিপার্টমেন্টের কাজ — ${USERS.length - 2} ডিপার্টমেন্ট`} />}
      {tab === 'approvals' && <Approvals />}
    </div>
  );
}

function Approvals() {
  const { getRecords, updateRecord } = useERP();
  const leaves = getRecords('leave').filter(l => l.status === 'Pending');
  const reqs = getRecords('requisition').filter(l => l.status === 'Pending');
  const Row = ({ r, label }) => (
    <div className="x-list-row">
      <div><b>{label}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>{r.note || r.reason || ''}</div></div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" className="btn btn-done btn-sm" onClick={() => updateRecord(r._id, { status: 'Approved' })}>✓ অ্যাপ্রুভ</button>
        <button type="button" className="btn btn-absent btn-sm" onClick={() => updateRecord(r._id, { status: 'Rejected' })}>✗ বাতিল</button>
      </div>
    </div>
  );
  return (
    <div className="grid-2">
      <Card>
        <SectionHead icon={CalendarDays} title="পেন্ডিং ছুটির আবেদন" sub={`${leaves.length} টি`} />
        {leaves.length === 0 ? <div className="x-empty">কোনো পেন্ডিং আবেদন নেই</div> : leaves.map(r => <Row key={r._id} r={r} label={`${r.name} — ${r.type} (${r.from} → ${r.to})`} />)}
      </Card>
      <Card>
        <SectionHead icon={ShoppingCart} title="পেন্ডিং রিকুইজিশন / কেনাকাটা" sub={`${reqs.length} টি`} />
        {reqs.length === 0 ? <div className="x-empty">কোনো পেন্ডিং রিকুইজিশন নেই</div> : reqs.map(r => <Row key={r._id} r={r} label={`${r.item} × ${r.qty} — ${money(r.cost)} (${r.dept})`} />)}
      </Card>
    </div>
  );
}

// =========================================================================
// HEAD OF OPERATION
// =========================================================================
export function HeadOfOperation() {
  const { workDate, getRecords, factoryList, go } = useERP();
  const [tab, setTab] = useState('ops');
  const def = FOLLOWUP_DEFS.head_sales;
  const o = useOverview();
  const sales = getRecords('cc_sales').filter(s => s.date === workDate);
  const shiftRows = groupSum(sales, 'shift', 'amount');
  const prod = factoryList.map(parseProd).filter(p => p.date === workDate);
  const catRows = groupSum(prod.map(p => ({ ...p, c: p.cat })), 'c', 'quantity');
  const courier = getRecords('courier').filter(c => (c.date || '').slice(0, 7) === workDate.slice(0, 7));
  const delivered = courier.reduce((a, c) => a + num(c.deliveredAmount), 0);
  const returned = courier.reduce((a, c) => a + num(c.returnAmount), 0);
  const content = getRecords('dm_content').filter(c => c.date === workDate);
  const published = content.filter(c => c.status === 'Published').length;

  const Stream = ({ icon: Icon, title, dept, children }) => (
    <Card>
      <SectionHead icon={Icon} title={title} right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => go(dept)}><ArrowRight size={13} /></button>} />
      {children}
    </Card>
  );

  return (
    <div>
      <PageHead icon={TrendingUp} title="Head of Operation — অপারেশন কন্ট্রোল" sub="ফ্যাক্টরি থেকে সেলস পর্যন্ত সব অপারেশন এক জায়গায় — মনিটর, ফলো-আপ ও কাজ বণ্টন" right={<AssignTaskButton />} />
      <NoticeBoard />
      <AssignedInbox role="head_sales" />
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'ops', label: 'অপারেশন ওভারভিউ', icon: LayoutDashboard },
        { id: 'followup', label: 'দৈনিক ফলো-আপ', icon: ClipboardList },
        { id: 'tasks', label: 'টিমের কাজ মনিটর', icon: AlertTriangle },
        { id: 'score', label: 'স্কোরকার্ড', icon: Award },
        { id: 'reports', label: 'রিপোর্ট', icon: FileText },
      ]} />
      {tab === 'score' && <ScorecardLive />}
      {tab === 'reports' && <ReportCenter only={['mis', 'sales', 'production', 'inventory', 'marketing', 'front', 'attendance']} />}
      {tab === 'ops' && (
        <>
          <OverviewKpis />
          <div className="x-grid-3">
            <Stream icon={Factory} title="ফ্যাক্টরি প্রোডাকশন (আজ)" dept="factory">
              <div className="x-vs"><span className="big">{fmtNum(o.dayPcs)}</span><span className="of">/ {fmtNum(o.target)} pcs</span></div>
              <Progress value={pct(o.dayPcs, o.target)} />
              <div style={{ height: 12 }} />
              <HBars rows={catRows.slice(0, 5)} />
            </Stream>
            <Stream icon={Headphones} title="কল সেন্টার সেলস (আজ)" dept="cc_coordinator">
              <div className="x-vs"><span className="big">{money(o.sDay.amount)}</span></div>
              <div style={{ fontSize: 12, color: 'var(--muted)', margin: '4px 0 12px' }}>{o.sDay.orders} অর্ডার • কনফার্ম {o.sDay.confirmed} • ক্যানসেল {o.sDay.cancelled}</div>
              <HBars rows={shiftRows} valueFmt={money} />
            </Stream>
            <Stream icon={Wallet} title="কুরিয়ার (এই মাস)" dept="senior_accounts">
              <div className="x-list-row"><span>ডেলিভারি অ্যামাউন্ট</span><b style={{ color: 'var(--green)' }}>{money(delivered)}</b></div>
              <div className="x-list-row"><span>রিটার্ন অ্যামাউন্ট</span><b style={{ color: 'var(--red)' }}>{money(returned)}</b></div>
              <div className="x-list-row"><span>রিটার্ন রেট</span><b>{pct(returned, delivered + returned)}%</b></div>
            </Stream>
            <Stream icon={Megaphone} title="ডিজিটাল মার্কেটিং (আজ)" dept="marketing">
              <div className="x-list-row"><span>প্ল্যান করা কনটেন্ট</span><b>{content.length}</b></div>
              <div className="x-list-row"><span>পাবলিশড</span><b style={{ color: 'var(--green)' }}>{published}</b></div>
              <Progress value={pct(published, content.length)} />
            </Stream>
            <Stream icon={Layers} title="ফেব্রিক স্টক" dept="fabric_stock">
              <div className="x-list-row"><span>কম স্টক লট</span><b style={{ color: o.lowFabric ? 'var(--red)' : 'var(--green)' }}>{o.lowFabric}</b></div>
            </Stream>
            <Stream icon={DoorOpen} title="রিসেপশন মুভমেন্ট" dept="reception">
              <div className="x-list-row"><span>এখন বাইরে</span><b>{o.outNow} জন</b></div>
              <div className="x-list-row"><span>আজ ভিজিটর</span><b>{getRecords('visitor').filter(v => v.date === workDate).length} জন</b></div>
            </Stream>
          </div>
          <DeptFollowupBoard />
        </>
      )}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title="Head of Operation — দৈনিক অপারেশন ফলো-আপ" />}
      {tab === 'tasks' && <TaskMonitor />}
    </div>
  );
}

// =========================================================================
// ADMIN — extra professional sections (attendance sheet stays in App.jsx)
// =========================================================================
export function AdminExtras() {
  const [tab, setTab] = useState('followup');
  const { getRecords } = useERP();
  const def = FOLLOWUP_DEFS.admin;
  const pendingLeave = getRecords('leave').filter(l => l.status === 'Pending').length;
  const pendingReq = getRecords('requisition').filter(l => l.status === 'Pending').length;
  const openMaint = getRecords('maintenance').filter(l => l.status !== 'Done').length;
  return (
    <div style={{ marginTop: 20 }}>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'followup', label: 'দৈনিক চেকলিস্ট', icon: ClipboardList },
        { id: 'tasks', label: 'অ্যাডমিন কাজ', icon: AlertTriangle },
        { id: 'leave', label: 'ছুটি ব্যবস্থাপনা', icon: CalendarDays, count: pendingLeave },
        { id: 'req', label: 'রিকুইজিশন / কেনাকাটা', icon: ShoppingCart, count: pendingReq },
        { id: 'maint', label: 'অ্যাসেট ও মেইনটেন্যান্স', icon: Wrench, count: openMaint },
        { id: 'notice', label: 'নোটিশ বোর্ড', icon: Bell },
        { id: 'staff', label: 'স্টাফ ডিরেক্টরি', icon: Building2 },
      ]} />
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title="অ্যাডমিন — দৈনিক ফলো-আপ চেকলিস্ট" />}
      {tab === 'tasks' && <AdminTasks />}
      {tab === 'leave' && (
        <RecordManager col="leave" title="ছুটির আবেদন ও রেকর্ড" icon={CalendarDays} dateKey="from" dateMode="month" addLabel="নতুন আবেদন"
          fields={[
            { key: 'name', label: 'স্টাফের নাম', required: true, strong: true },
            { key: 'dept', label: 'ডিপার্টমেন্ট' },
            { key: 'type', label: 'ছুটির ধরন', type: 'select', options: LEAVE_TYPES, optionsKey: 'opt_leave_types', required: true },
            { key: 'from', label: 'শুরু', type: 'date', required: true },
            { key: 'to', label: 'শেষ', type: 'date', required: true },
            { key: 'days', label: 'দিন', type: 'number' },
            { key: 'reason', label: 'কারণ', type: 'textarea' },
            { key: 'status', label: 'স্ট্যাটাস', type: 'select', options: ADMIN_REQ_STATUS, required: true, default: 'Pending', render: v => <span className={`badge ${v === 'Approved' ? 'green' : v === 'Rejected' ? 'red' : 'amber'}`}>{v}</span> },
          ]} />
      )}
      {tab === 'req' && (
        <RecordManager col="requisition" title="রিকুইজিশন / অফিস সাপ্লাই কেনাকাটা" icon={ShoppingCart} dateMode="month" addLabel="নতুন রিকুইজিশন"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'dept', label: 'কোন ডিপার্টমেন্ট' },
            { key: 'item', label: 'আইটেম', required: true, strong: true },
            { key: 'qty', label: 'পরিমাণ', type: 'number' },
            { key: 'cost', label: 'আনুমানিক খরচ', type: 'money' },
            { key: 'note', label: 'নোট', type: 'textarea' },
            { key: 'status', label: 'স্ট্যাটাস', type: 'select', options: [...ADMIN_REQ_STATUS, 'Purchased'], default: 'Pending', required: true, render: v => <span className={`badge ${v === 'Approved' || v === 'Purchased' ? 'green' : v === 'Rejected' ? 'red' : 'amber'}`}>{v}</span> },
          ]} />
      )}
      {tab === 'maint' && (
        <RecordManager col="maintenance" title="অ্যাসেট ও মেইনটেন্যান্স লগ" sub="এসি, কম্পিউটার, মেশিন, ইন্টারনেট — কী নষ্ট, কে ঠিক করছে, খরচ কত" icon={Wrench} dateMode="all" addLabel="নতুন রিকোয়েস্ট"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'asset', label: 'অ্যাসেট / জিনিস', required: true, strong: true },
            { key: 'location', label: 'লোকেশন', type: 'select', options: ['Head Office', 'Factory', 'Warehouse', 'Mirpur Shop', 'Dinajpur Shop', 'Sylhet Shop'], optionsKey: 'opt_locations' },
            { key: 'issue', label: 'সমস্যা' },
            { key: 'assignedTo', label: 'দায়িত্বে' },
            { key: 'cost', label: 'খরচ', type: 'money' },
            { key: 'status', label: 'স্ট্যাটাস', type: 'select', options: ['Open', 'In Progress', 'Done'], default: 'Open', required: true, render: v => <span className={`badge ${v === 'Done' ? 'green' : v === 'In Progress' ? 'blue' : 'amber'}`}>{v}</span> },
          ]} />
      )}
      {tab === 'notice' && (
        <RecordManager col="notice" title="নোটিশ বোর্ড" sub="এখানে দেওয়া নোটিশ সব ডিপার্টমেন্টের ড্যাশবোর্ডের উপরে দেখাবে" icon={Bell} dateMode="all" addLabel="নতুন নোটিশ"
          fields={[
            { key: 'date', label: 'প্রকাশের তারিখ', type: 'date', required: true },
            { key: 'until', label: 'কত তারিখ পর্যন্ত দেখাবে', type: 'date' },
            { key: 'title', label: 'শিরোনাম', required: true, strong: true },
            { key: 'body', label: 'বিস্তারিত', type: 'textarea' },
          ]} />
      )}
      {tab === 'staff' && (
        <RecordManager col="staff" title="স্টাফ ডিরেক্টরি" sub="কর্মীদের তথ্য — মোবাইল, পদবী, যোগদান, বেতন" icon={Users} dateKey={null} addLabel="নতুন স্টাফ"
          fields={[
            { key: 'name', label: 'নাম', required: true, strong: true },
            { key: 'dept', label: 'ডিপার্টমেন্ট' },
            { key: 'designation', label: 'পদবী' },
            { key: 'phone', label: 'মোবাইল' },
            { key: 'joinDate', label: 'যোগদান', type: 'date' },
            { key: 'salary', label: 'বেতন', type: 'money' },
            { key: 'nid', label: 'NID / ঠিকানা', hideInTable: true },
          ]} />
      )}
    </div>
  );
}

function AdminTasks() {
  const { insertTask, notify } = useERP();
  const [txt, setTxt] = useState('');
  return (
    <>
      <Card style={{ marginBottom: 20 }}>
        <form className="form-row" onSubmit={async e => {
          e.preventDefault();
          if (!txt.trim()) return;
          if (await insertTask('admin', txt.trim(), 'Pending')) { setTxt(''); notify('কাজ যুক্ত হয়েছে ✓', 'ok'); }
        }}>
          <input className="input grow" placeholder="অ্যাডমিনের নতুন কাজ / নোট লিখুন..." value={txt} onChange={e => setTxt(e.target.value)} />
          <button type="submit" className="btn btn-primary">+ যোগ করুন</button>
        </form>
      </Card>
      <TaskMonitor title="অ্যাডমিন ডিপার্টমেন্টের কাজ" onlyRole="admin" showAssign={false} />
    </>
  );
}
