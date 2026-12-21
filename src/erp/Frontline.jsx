import React, { useState } from 'react';
import {
  Megaphone, ClipboardList, CalendarDays, BarChart3, Target, TrendingUp, Headphones, UserCheck,
  BellRing, DoorOpen, LogIn, Users, Package, Clock, Settings, Phone, AlertTriangle, CheckCircle2, Coffee, MonitorPlay, ExternalLink
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, PageHead, MiniTabs, FollowUpChecklist, TaskMonitor, AssignedInbox,
  AssignTaskButton, RecordManager, NoticeBoard, HBars, Bars, ListEditor, num, fmtNum, money, pct, shiftDate,
  isDoneStatus, parseTask, localDateStr, nowHM, minutesBetween, fmtDuration, Avatar, DeptTaskList
} from './core.jsx';
import {
  FOLLOWUP_DEFS, DM_PLATFORMS, CONTENT_TYPES, CONTENT_STATUSES, AD_OBJECTIVES, SALES_PLATFORMS,
  MORNING_AGENTS, EVENING_AGENTS, MOVE_PURPOSES, VISITOR_TYPES
} from './defs.js';
import { MarketingReport, ReportCenter } from './Reports.jsx';
import { FileText } from 'lucide-react';
import { salesSummary, groupSum, deptTaskStats } from './metrics.js';

// =========================================================================
// DIGITAL MARKETING
// =========================================================================
export function DigitalMarketing() {
  const { workDate, getRecords, tasks } = useERP();
  const [tab, setTab] = useState('today');
  const def = FOLLOWUP_DEFS.marketing;
  const content = getRecords('dm_content');
  const dayContent = content.filter(c => c.date === workDate);
  const published = dayContent.filter(c => c.status === 'Published').length;
  const ads = getRecords('dm_ads');
  const monthAds = ads.filter(a => (a.date || '').slice(0, 7) === workDate.slice(0, 7));
  const spend = monthAds.reduce((a, r) => a + num(r.spend), 0);
  const revenue = monthAds.reduce((a, r) => a + num(r.revenue), 0);
  const results = monthAds.reduce((a, r) => a + num(r.results), 0);
  const page = getRecords('dm_page').filter(p => p.date === workDate)[0];
  const st = deptTaskStats(tasks, 'marketing', workDate);
  const weekContent = Array.from({ length: 7 }, (_, i) => {
    const ds = shiftDate(workDate, i);
    const list = content.filter(c => c.date === ds);
    return { ds, list };
  });

  return (
    <div>
      <PageHead icon={Megaphone} title="Digital Marketing — গ্রোথ ড্যাশবোর্ড" sub="কনটেন্ট প্ল্যান, পেজ ম্যানেজমেন্ট, অ্যাড ক্যাম্পেইন ও ১৮-পয়েন্ট দৈনিক ফলো-আপ" />
      <NoticeBoard />
      <AssignedInbox role="marketing" />
      <div className="x-kpis">
        <Kpi tone="blue" icon={ClipboardList} label="আজকের কাজ" value={`${st.done} / ${st.total}`} sub={`বাকি ${st.open} • বসের দেওয়া ${st.assigned}`} />
        <Kpi tone="green" icon={CalendarDays} label="আজকের কনটেন্ট" value={`${published} / ${dayContent.length}`} sub="পাবলিশড / প্ল্যান" onClick={() => setTab('content')} />
        <Kpi tone="amber" icon={Target} label="অ্যাড খরচ (মাস)" value={money(spend)} sub={`${monthAds.length} ক্যাম্পেইন এন্ট্রি`} onClick={() => setTab('ads')} />
        <Kpi tone="teal" icon={TrendingUp} label="ROAS (মাস)" value={spend ? `${(revenue / spend).toFixed(2)}x` : '—'} sub={`রেজাল্ট ${fmtNum(results)} • সেল ${money(revenue)}`} />
        <Kpi tone="indigo" icon={Users} label="পেজ (আজ)" value={page ? fmtNum(page.followers) : '—'} sub={page ? `রিচ ${fmtNum(page.reach)} • মেসেজ ${fmtNum(page.messages)}` : 'আজকের পেজ রিপোর্ট দেওয়া হয়নি'} onClick={() => setTab('page')} />
      </div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'today', label: 'আজকের প্ল্যান', icon: ClipboardList },
        { id: 'followup', label: '১৮-পয়েন্ট ফলো-আপ', icon: CheckCircle2 },
        { id: 'content', label: 'কনটেন্ট ক্যালেন্ডার', icon: CalendarDays, count: dayContent.length },
        { id: 'ads', label: 'অ্যাড ক্যাম্পেইন', icon: Target },
        { id: 'page', label: 'পেজ রিপোর্ট', icon: BarChart3 },
        { id: 'report', label: 'পারফরম্যান্স রিপোর্ট', icon: FileText },
        { id: 'tasks', label: 'কাজের তালিকা', icon: AlertTriangle },
      ]} />
      {tab === 'report' && <MarketingReport onBack={() => setTab('today')} />}
      {tab === 'today' && (
        <>
          <Card>
            <SectionHead icon={CalendarDays} title="আগামী ৭ দিনের কনটেন্ট প্ল্যান" sub="কোন দিন কী পোস্ট হবে — কনটেন্ট ক্যালেন্ডার ট্যাব থেকে যোগ/এডিট করুন" />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {weekContent.map(d => (
                <div key={d.ds} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 10, background: d.ds === workDate ? 'var(--primary-soft)' : '#fff' }}>
                  <div style={{ fontWeight: 800, fontSize: 12.5, marginBottom: 6 }}>{new Date(d.ds + 'T00:00:00').toLocaleDateString('bn-BD', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                  {d.list.length === 0 ? <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>কিছু নেই</div> : d.list.map(c => (
                    <div key={c._id} style={{ fontSize: 11.5, marginBottom: 4 }}>
                      <span className={`x-status-dot`} style={{ background: c.status === 'Published' ? '#15803D' : c.status === 'Ready' ? '#1D4ED8' : '#D97706', marginRight: 5 }} />
                      {c.platform}: {c.topic}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
          <div style={{ height: 20 }} />
          <TaskMonitor title="মার্কেটিং টিমের আজকের কাজ" onlyRole="marketing" showAssign={false} />
        </>
      )}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} title="Digital Marketing — ১৮-পয়েন্ট দৈনিক ফলো-আপ" />}
      {tab === 'content' && (
        <RecordManager col="dm_content" title="কনটেন্ট ক্যালেন্ডার" icon={CalendarDays} dateMode="month" addLabel="নতুন কনটেন্ট"
          fields={[
            { key: 'date', label: 'পোস্টের তারিখ', type: 'date', required: true },
            { key: 'time', label: 'সময়', type: 'time' },
            { key: 'platform', label: 'প্ল্যাটফর্ম', type: 'select', options: DM_PLATFORMS, optionsKey: 'opt_dm_platforms', required: true },
            { key: 'type', label: 'ধরন', type: 'select', options: CONTENT_TYPES, optionsKey: 'opt_content_types' },
            { key: 'topic', label: 'টপিক / প্রোডাক্ট', required: true, strong: true },
            { key: 'owner', label: 'দায়িত্বে' },
            { key: 'status', label: 'স্ট্যাটাস', type: 'select', options: CONTENT_STATUSES, default: 'Planned', required: true, render: v => <span className={`badge ${v === 'Published' ? 'green' : v === 'Ready' ? 'blue' : v === 'Cancelled' ? 'red' : 'amber'}`}>{v}</span> },
            { key: 'reach', label: 'রিচ', type: 'number' },
            { key: 'link', label: 'পোস্ট লিংক', hideInTable: true },
          ]} />
      )}
      {tab === 'ads' && (
        <RecordManager col="dm_ads" title="অ্যাড ক্যাম্পেইন ট্র্যাকার" sub="প্রতিদিনের খরচ ও রেজাল্ট লিখুন — মাস শেষে ROAS অটো হিসাব" icon={Target} dateMode="month" addLabel="ক্যাম্পেইন এন্ট্রি"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'platform', label: 'প্ল্যাটফর্ম', type: 'select', options: DM_PLATFORMS, optionsKey: 'opt_dm_platforms' },
            { key: 'campaign', label: 'ক্যাম্পেইন', required: true, strong: true },
            { key: 'objective', label: 'উদ্দেশ্য', type: 'select', options: AD_OBJECTIVES },
            { key: 'budget', label: 'বাজেট', type: 'money' },
            { key: 'spend', label: 'খরচ', type: 'money', required: true },
            { key: 'results', label: 'রেজাল্ট (মেসেজ/অর্ডার)', type: 'number' },
            { key: 'revenue', label: 'সেল', type: 'money' },
            { key: 'cpr', label: 'প্রতি রেজাল্ট খরচ', type: 'money', computed: r => (num(r.results) ? num(r.spend) / num(r.results) : 0) },
          ]} />
      )}
      {tab === 'page' && (
        <RecordManager col="dm_page" title="ফেসবুক পেজ দৈনিক রিপোর্ট" icon={BarChart3} dateMode="month" addLabel="আজকের রিপোর্ট"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'page', label: 'পেজ', type: 'select', options: ["Swapon's World", 'Stone Rose'], optionsKey: 'opt_pages' },
            { key: 'followers', label: 'ফলোয়ার', type: 'number' },
            { key: 'newFollowers', label: 'নতুন ফলোয়ার', type: 'number' },
            { key: 'reach', label: 'রিচ', type: 'number' },
            { key: 'engagement', label: 'এনগেজমেন্ট', type: 'number' },
            { key: 'messages', label: 'মেসেজ', type: 'number' },
            { key: 'posts', label: 'পোস্ট', type: 'number' },
          ]} />
      )}
      {tab === 'tasks' && <DeptTaskList role="marketing" title="ডিজিটাল মার্কেটিং কাজের তালিকা" />}
    </div>
  );
}

// =========================================================================
// SALES SHARED
// =========================================================================
const salesFields = (agentsKey, agentsDefault, fixedShift) => [
  { key: 'date', label: 'তারিখ', type: 'date', required: true },
  ...(fixedShift ? [] : [{ key: 'shift', label: 'শিফট', type: 'select', options: ['Morning', 'Evening'], required: true }]),
  { key: 'agent', label: 'সেলস পারসন', type: 'select', options: agentsDefault, optionsKey: agentsKey, required: true, strong: true },
  { key: 'platform', label: 'প্ল্যাটফর্ম', type: 'select', options: SALES_PLATFORMS, optionsKey: 'opt_sales_platforms', required: true },
  { key: 'orders', label: 'অর্ডার', type: 'number', required: true },
  { key: 'confirmed', label: 'কনফার্ম', type: 'number' },
  { key: 'cancelled', label: 'ক্যানসেল', type: 'number' },
  { key: 'returned', label: 'রিটার্ন', type: 'number' },
  { key: 'amount', label: 'সেল (৳)', type: 'money', required: true },
  { key: 'note', label: 'নোট', hideInTable: true },
];

function SalesBoard({ shift }) {
  const { workDate, getRecords } = useERP();
  const [day, setDay] = useState('today');
  const all = getRecords('cc_sales').filter(s => !shift || s.shift === shift);
  const date = day === 'today' ? workDate : shiftDate(workDate, -1);
  const rows = day === 'month' ? all.filter(s => (s.date || '').slice(0, 7) === workDate.slice(0, 7)) : all.filter(s => s.date === date);
  const sum = salesSummary(rows);
  const byAgent = groupSum(rows, 'agent', 'amount');
  const byPlatform = groupSum(rows, 'platform', 'amount');
  const agentOrders = groupSum(rows, 'agent', 'orders');
  const trend = Array.from({ length: 14 }, (_, i) => {
    const ds = shiftDate(workDate, i - 13);
    return { label: ds.slice(8), title: ds, value: all.filter(s => s.date === ds).reduce((a, s) => a + num(s.amount), 0) };
  });
  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {[['today', `আজ (${workDate})`], ['yesterday', `গতকাল (${shiftDate(workDate, -1)})`], ['month', `এই মাস (${workDate.slice(0, 7)})`]].map(([k, l]) => (
          <button key={k} type="button" className={`x-chip ${day === k ? 'on' : ''}`} onClick={() => setDay(k)}>{l}</button>
        ))}
      </div>
      <div className="x-kpis">
        <Kpi tone="green" icon={TrendingUp} label="মোট সেল" value={money(sum.amount)} />
        <Kpi tone="blue" icon={Package} label="অর্ডার" value={fmtNum(sum.orders)} sub={`কনফার্ম ${fmtNum(sum.confirmed)} • ${pct(sum.confirmed, sum.orders)}%`} />
        <Kpi tone="red" icon={AlertTriangle} label="ক্যানসেল / রিটার্ন" value={`${fmtNum(sum.cancelled)} / ${fmtNum(sum.returned)}`} sub={`ক্যানসেল রেট ${pct(sum.cancelled, sum.orders)}%`} />
        <Kpi tone="purple" icon={Users} label="গড় অর্ডার ভ্যালু" value={money(sum.orders ? sum.amount / sum.orders : 0)} />
      </div>
      <div className="x-grid-3">
        <Card>
          <SectionHead icon={Users} title="সেলস পারসন অনুযায়ী (৳)" sub="কার কত সেল" />
          <HBars rows={byAgent} valueFmt={money} />
        </Card>
        <Card>
          <SectionHead icon={Phone} title="প্ল্যাটফর্ম অনুযায়ী (৳)" />
          <HBars rows={byPlatform} valueFmt={money} />
        </Card>
        <Card>
          <SectionHead icon={Package} title="সেলস পারসন অনুযায়ী অর্ডার" />
          <HBars rows={agentOrders} />
        </Card>
      </div>
      <Card>
        <SectionHead icon={BarChart3} title="১৪ দিনের সেলস ট্রেন্ড" />
        <Bars data={trend} valueFmt={v => `${Math.round(v / 1000)}k`} />
      </Card>
      <div style={{ height: 20 }} />
    </>
  );
}

// =========================================================================
// CALL CENTER COORDINATOR
// =========================================================================
export function CallCenterCoordinator() {
  const { workDate, getRecords } = useERP();
  const [tab, setTab] = useState('sales');
  const def = FOLLOWUP_DEFS.cc_coordinator;
  const handover = getRecords('cc_orders_handover').filter(h => h.date === workDate);
  return (
    <div>
      <PageHead icon={Headphones} title="Call Center Coordinator — সেলস ও অর্ডার কন্ট্রোল" sub="দুই শিফটের সেলস, অর্ডার বুঝে নেওয়া, ফলো-আপ চেকলিস্ট ও টিমকে কাজ দেওয়া" right={<AssignTaskButton label="টিম লিডারকে কাজ দিন" defaultDept="cc_leader_morning" />} />
      <NoticeBoard />
      <AssignedInbox role="cc_coordinator" />
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'sales', label: 'সেলস ড্যাশবোর্ড', icon: TrendingUp },
        { id: 'live', label: 'লাইভ ড্যাশবোর্ড', icon: MonitorPlay },
        { id: 'followup', label: 'দৈনিক ফলো-আপ', icon: ClipboardList },
        { id: 'entry', label: 'সেলস এন্ট্রি (সব শিফট)', icon: Package },
        { id: 'handover', label: 'অর্ডার বুঝে নেওয়া', icon: CheckCircle2, count: handover.length },
        { id: 'reports', label: 'রিপোর্ট', icon: FileText },
        { id: 'tasks', label: 'কাজ', icon: AlertTriangle },
      ]} />
      {tab === 'reports' && <ReportCenter only={['sales', 'score']} />}
      {tab === 'live' && <LiveDashboards />}
      {tab === 'sales' && (
        <>
          <SalesBoard />
          <ShiftCompare />
        </>
      )}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title="Coordinator — দৈনিক ফলো-আপ চেকলিস্ট" />}
      {tab === 'entry' && <RecordManager col="cc_sales" title="সেলস এন্ট্রি — সব শিফট" icon={Package} addLabel="সেলস যোগ করুন" fields={salesFields('opt_agents_all', [...MORNING_AGENTS, ...EVENING_AGENTS])} />}
      {tab === 'handover' && (
        <RecordManager col="cc_orders_handover" title="অর্ডার বুঝে নেওয়া (টিম লিডার → কোঅর্ডিনেটর)" sub="প্রতিটি শিফট শেষে কত অর্ডার, কত টাকা বুঝিয়ে দেওয়া হলো" icon={CheckCircle2} addLabel="হ্যান্ডওভার এন্ট্রি"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'shift', label: 'শিফট', type: 'select', options: ['Morning', 'Evening'], required: true },
            { key: 'leader', label: 'টিম লিডার', strong: true },
            { key: 'orders', label: 'মোট অর্ডার', type: 'number', required: true },
            { key: 'amount', label: 'মোট টাকা', type: 'money', required: true },
            { key: 'pending', label: 'পেন্ডিং অর্ডার', type: 'number' },
            { key: 'verified', label: 'যাচাই', type: 'select', options: ['হ্যাঁ', 'না', 'আংশিক'], default: 'হ্যাঁ' },
            { key: 'note', label: 'নোট', type: 'textarea' },
          ]} />
      )}
      {tab === 'tasks' && <DeptTaskList role="cc_coordinator" title="কোঅর্ডিনেটরের কাজের তালিকা" />}
    </div>
  );
}

function ShiftCompare() {
  const { workDate, getRecords, getConfig } = useERP();
  const rows = getRecords('cc_sales').filter(s => s.date === workDate);
  const target = num(getConfig('sales_target_daily', 300000));
  const m = salesSummary(rows.filter(r => r.shift === 'Morning'));
  const e = salesSummary(rows.filter(r => r.shift === 'Evening'));
  const total = m.amount + e.amount;
  return (
    <div className="grid-2">
      {[['🌅 মর্নিং টিম', m], ['🌙 ইভিনিং টিম', e]].map(([label, s]) => (
        <Card key={label}>
          <SectionHead title={label} sub={`${workDate}`} />
          <div className="x-vs"><span className="big">{money(s.amount)}</span><span className="of">{s.orders} অর্ডার</span></div>
          <Progress value={pct(s.amount, total)} />
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>মোট সেলের {pct(s.amount, total)}% • ক্যানসেল {s.cancelled} • রিটার্ন {s.returned}</div>
        </Card>
      ))}
      <Card>
        <SectionHead icon={Target} title="দৈনিক টার্গেট বনাম অর্জন" />
        <div className="x-vs"><span className="big">{money(total)}</span><span className="of">/ {money(target)}</span></div>
        <Progress value={pct(total, target)} />
      </Card>
    </div>
  );
}

// =========================================================================
// LIVE CALL REPORT (Issabel CDR) — page served from /callcenter/
// =========================================================================
function CallCenterLive() {
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid var(--line, #e5e7eb)' }}>
        <b>📞 লাইভ কল রিপোর্ট (Issabel)</b>
        <a href="/callcenter/index.html" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">নতুন ট্যাবে খুলুন ↗</a>
      </div>
      <iframe title="Call Center Dashboard" src="/callcenter/index.html?embed=1" style={{ width: '100%', height: 'calc(100vh - 220px)', minHeight: 640, border: 0, display: 'block' }} />
    </Card>
  );
}

// =========================================================================
// LIVE DASHBOARDS on the Hostinger server. They do not allow being shown inside another site, so each opens in its own tab.
// =========================================================================
const LIVE_LINKS = [
  { url: 'https://69.62.79.116.sslip.io/', title: 'লাইভ অ্যানালিটিক্স ও অ্যাড রিপোর্ট', sub: 'মোট অ্যাড খরচ, ক্যাম্পেইন আর দৈনিক রিপোর্ট', icon: BarChart3, color: '#2F5FA8' },
  { url: 'https://69.62.79.116.sslip.io/team-leader', title: 'টিম লিডার ড্যাশবোর্ড', sub: 'টিমের পারফরম্যান্স, অর্ডার, রিপ্লাই না পাওয়া মেসেজ', icon: Users, color: '#0F766E' },
];
function LiveDashboards() {
  return (
    <Card>
      <SectionHead icon={MonitorPlay} title="লাইভ ড্যাশবোর্ড" sub="ক্লিক করলে নতুন ট্যাবে খুলবে। প্রথমবার ওই পেজের নিজের লগইন লাগতে পারে।" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
        {LIVE_LINKS.map(l => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="x-live-link" style={{ '--k': l.color }}>
            <span className="x-live-ic"><l.icon size={24} /></span>
            <span style={{ flex: 1, minWidth: 0 }}><b>{l.title}</b><small>{l.sub}</small></span>
            <ExternalLink size={18} />
          </a>
        ))}
      </div>
    </Card>
  );
}
export const LIVE_CSS = `
  .x-live-link { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 20px; text-decoration: none; color: #fff; background: linear-gradient(120deg, var(--k), color-mix(in srgb, var(--k) 78%, #000)); box-shadow: 0 16px 28px -20px var(--k); transition: transform .2s, box-shadow .2s; }
  .x-live-link:hover { transform: translateY(-3px); box-shadow: 0 22px 34px -18px var(--k); } .x-live-link:focus-visible { outline: 3px solid #9CC2FF; outline-offset: 3px; }
  .x-live-link b { display: block; font-size: 16px; } .x-live-link small { display: block; margin-top: 3px; font-size: 13px; color: #fff; opacity: .92; }
  .x-live-ic { flex: none; display: grid; place-items: center; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,.18); }
`;

// =========================================================================
// CALL CENTER TEAM LEADER (Morning / Evening)
// =========================================================================
export function CallCenterLeader({ shift }) {
  const deptId = shift === 'Morning' ? 'cc_leader_morning' : 'cc_leader_evening';
  const def = FOLLOWUP_DEFS[deptId];
  const [tab, setTab] = useState('followup');
  const [editAgents, setEditAgents] = useState(false);
  const agentsKey = shift === 'Morning' ? 'opt_agents_morning' : 'opt_agents_evening';
  const agentsDefault = shift === 'Morning' ? MORNING_AGENTS : EVENING_AGENTS;
  return (
    <div>
      <PageHead icon={UserCheck} title={`Call Center Team Leader — ${shift === 'Morning' ? '🌅 মর্নিং' : '🌙 ইভিনিং'} শিফট`}
        sub="১৫-ধাপের ঘণ্টাভিত্তিক ফলো-আপ, এজেন্ট অনুযায়ী সেলস এন্ট্রি ও রিপোর্ট"
        right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditAgents(true)}><Settings size={14} /> এজেন্ট লিস্ট</button>} />
      <NoticeBoard />
      <AssignedInbox role={deptId} />
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'followup', label: '১৫-ধাপ ফলো-আপ', icon: ClipboardList },
        { id: 'calls', label: 'কল রিপোর্ট', icon: Phone },
        { id: 'live', label: 'লাইভ ড্যাশবোর্ড', icon: MonitorPlay },
        { id: 'sales', label: 'সেলস রিপোর্ট', icon: TrendingUp },
        { id: 'entry', label: 'সেলস এন্ট্রি', icon: Package },
        { id: 'tasks', label: 'কাজ', icon: AlertTriangle },
      ]} />
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title={`${shift} শিফট — ঘণ্টাভিত্তিক ফলো-আপ`} sub="প্রতিটি ধাপের পাশে সময় আছে — সময়মতো 'ফলো-আপ' বাটনে ক্লিক করুন, প্রয়োজনে নোট লিখুন" />}
      {tab === 'calls' && <CallCenterLive />}
      {tab === 'live' && <LiveDashboards />}
      {tab === 'sales' && <SalesBoard shift={shift} />}
      {tab === 'entry' && <RecordManager col="cc_sales" title={`${shift} শিফট — সেলস এন্ট্রি`} sub="প্রতিজন সেলস পারসনের প্ল্যাটফর্ম অনুযায়ী সেল লিখুন" icon={Package} addLabel="সেলস যোগ করুন" startOpen
        filterFn={r => r.shift === shift} defaults={{ shift }} fields={salesFields(agentsKey, agentsDefault, true)} />}
      {tab === 'tasks' && <DeptTaskList role={deptId} title={`${shift} টিমের কাজের তালিকা`} />}
      {editAgents && <ListEditor configKey={agentsKey} defaults={agentsDefault} title={`${shift} শিফটের সেলস পারসন লিস্ট`} onClose={() => setEditAgents(false)} />}
    </div>
  );
}

// =========================================================================
// RECEPTION DESK
// =========================================================================
export function ReceptionDesk() {
  const { workDate, getRecords, addRecord, updateRecord, notify, att, getConfig } = useERP();
  const [tab, setTab] = useState('live');
  const def = FOLLOWUP_DEFS.reception;
  const moves = getRecords('movement').filter(m => m.date === workDate);
  const outNow = moves.filter(m => m.outTime && !m.inTime);
  const visitors = getRecords('visitor').filter(v => v.date === workDate);
  const visitorsIn = visitors.filter(v => !v.outTime);
  const parcels = getRecords('parcel').filter(p => p.date === workDate);
  const isToday = workDate === localDateStr();
  const staffNames = [...new Set([...att.staff.map(s => s.name), ...getRecords('staff').map(s => s.name)])].sort();
  const purposes = getConfig('opt_move_purposes', MOVE_PURPOSES);
  const [qp, setQp] = useState({ person: '', purpose: purposes[0] || '' , note: '' });
  const breakMins = moves.filter(m => m.inTime && ['ব্রেক', 'লাঞ্চ', 'নামাজ'].includes(m.purpose)).reduce((a, m) => a + minutesBetween(m.outTime, m.inTime), 0);
  const durationRows = groupSum(moves.filter(m => m.inTime).map(m => ({ ...m, mins: minutesBetween(m.outTime, m.inTime) })), 'person', 'mins');

  return (
    <div>
      <PageHead icon={BellRing} title="Reception Desk — ফ্রন্ট অফিস কন্ট্রোল" sub="কে অফিসে ঢুকলো/বের হলো, ভিজিটর, বসের অতিথি, লাঞ্চ-ব্রেকের সময় ও পার্সেল" />
      <NoticeBoard />
      <AssignedInbox role="reception" />
      <div className="x-kpis">
        <Kpi tone="amber" icon={DoorOpen} label="এখন অফিসের বাইরে" value={`${outNow.length} জন`} onClick={() => setTab('live')} />
        <Kpi tone="blue" icon={Users} label="আজকের ভিজিটর" value={visitors.length} sub={`এখন ভিতরে ${visitorsIn.length} জন`} onClick={() => setTab('visitor')} />
        <Kpi tone="purple" icon={UserCheck} label="বসের অতিথি / আত্মীয়" value={visitors.filter(v => v.type === 'বসের আত্মীয়').length} />
        <Kpi tone="teal" icon={Coffee} label="ব্রেক / লাঞ্চে মোট সময়" value={fmtDuration(breakMins)} />
        <Kpi tone="gray" icon={Package} label="পার্সেল / কুরিয়ার" value={parcels.length} onClick={() => setTab('parcel')} />
      </div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'live', label: 'লাইভ মুভমেন্ট', icon: DoorOpen, count: outNow.length },
        { id: 'moves', label: 'আউট/ইন রেজিস্টার', icon: Clock },
        { id: 'visitor', label: 'ভিজিটর ম্যানেজমেন্ট', icon: Users },
        { id: 'parcel', label: 'পার্সেল / ডকুমেন্ট', icon: Package },
        { id: 'followup', label: 'চেকলিস্ট', icon: ClipboardList },
      ]} />
      {tab === 'live' && (
        <>
          <Card>
            <SectionHead icon={LogIn} title="দ্রুত এন্ট্রি — কেউ বের হচ্ছে" sub="নাম ও কারণ দিন, বের হওয়ার সময় অটো বসবে" />
            <form className="x-form" onSubmit={async e => {
              e.preventDefault();
              if (!qp.person.trim()) return;
              const ok = await addRecord('movement', { date: workDate, person: qp.person.trim(), purpose: qp.purpose, outTime: nowHM(), inTime: '', note: qp.note });
              if (ok) { notify(`${qp.person} — বের হওয়া রেকর্ড হয়েছে`, 'ok'); setQp({ ...qp, person: '', note: '' }); }
            }}>
              <label className="field"><span>নাম *</span>
                <input className="input" list="staff-names" value={qp.person} onChange={e => setQp({ ...qp, person: e.target.value })} placeholder="স্টাফের নাম" />
                <datalist id="staff-names">{staffNames.map(n => <option key={n} value={n} />)}</datalist>
              </label>
              <label className="field"><span>কারণ</span>
                <select className="input" value={qp.purpose} onChange={e => setQp({ ...qp, purpose: e.target.value })}>{purposes.map(p => <option key={p}>{p}</option>)}</select>
              </label>
              <label className="field"><span>নোট</span><input className="input" value={qp.note} onChange={e => setQp({ ...qp, note: e.target.value })} placeholder="কোথায় যাচ্ছে..." /></label>
              <button type="submit" className="btn btn-primary"><DoorOpen size={15} /> বের হলো (Out)</button>
            </form>
          </Card>
          <div className="grid-2">
            <Card>
              <SectionHead icon={DoorOpen} title="এখন যারা বাইরে" sub="ফিরে এলে 'ফিরেছে' বাটনে ক্লিক করুন" />
              {outNow.length === 0 ? <div className="x-empty">সবাই অফিসে আছে ✓</div> : outNow.map(m => {
                const mins = isToday ? minutesBetween(m.outTime, nowHM()) : 0;
                const long = ['ব্রেক', 'লাঞ্চ', 'নামাজ'].includes(m.purpose) ? mins > 45 : mins > 180;
                return (
                  <div key={m._id} className="x-person" style={{ marginBottom: 8, borderColor: long ? '#F5C2C2' : undefined, background: long ? '#FFF8F8' : undefined }}>
                    <Avatar name={m.person} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{m.person} <span className="badge amber">{m.purpose}</span></div>
                      <div style={{ fontSize: 12, color: long ? 'var(--red)' : 'var(--muted)', fontWeight: long ? 700 : 500 }}>{m.outTime} থেকে বাইরে{isToday ? ` • ${fmtDuration(mins)}` : ''}{m.note ? ` • ${m.note}` : ''}</div>
                    </div>
                    <button type="button" className="btn btn-done btn-sm" onClick={() => updateRecord(m._id, { inTime: nowHM() })}>✓ ফিরেছে</button>
                  </div>
                );
              })}
            </Card>
            <Card>
              <SectionHead icon={Clock} title="আজ কে কত সময় বাইরে ছিল" />
              <HBars rows={durationRows} valueFmt={fmtDuration} />
            </Card>
          </div>
        </>
      )}
      {tab === 'moves' && (
        <RecordManager col="movement" title="আউট / ইন রেজিস্টার" icon={Clock} addLabel="ম্যানুয়াল এন্ট্রি"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'person', label: 'নাম', required: true, strong: true },
            { key: 'purpose', label: 'কারণ', type: 'select', options: MOVE_PURPOSES, optionsKey: 'opt_move_purposes' },
            { key: 'outTime', label: 'বের হয়েছে', type: 'time', nowDefault: true, required: true },
            { key: 'inTime', label: 'ফিরেছে', type: 'time' },
            { key: 'dur', label: 'সময়', computed: r => (r.inTime ? fmtDuration(minutesBetween(r.outTime, r.inTime)) : 'বাইরে') },
            { key: 'note', label: 'নোট' },
          ]} />
      )}
      {tab === 'visitor' && (
        <RecordManager col="visitor" title="ভিজিটর রেজিস্টার" sub="কে এসেছে, কার সাথে দেখা, কখন ঢুকলো ও বের হলো" icon={Users} addLabel="নতুন ভিজিটর" startOpen={visitors.length === 0}
          rowActions={r => (!r.outTime ? <button type="button" className="btn btn-done btn-sm" onClick={() => updateRecord(r._id, { outTime: nowHM() })}>বের হলো</button> : null)}
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'name', label: 'ভিজিটরের নাম', required: true, strong: true },
            { key: 'phone', label: 'মোবাইল' },
            { key: 'type', label: 'ধরন', type: 'select', options: VISITOR_TYPES, optionsKey: 'opt_visitor_types', required: true },
            { key: 'meet', label: 'কার সাথে দেখা' },
            { key: 'purpose', label: 'উদ্দেশ্য' },
            { key: 'inTime', label: 'প্রবেশ', type: 'time', nowDefault: true },
            { key: 'outTime', label: 'প্রস্থান', type: 'time' },
          ]} />
      )}
      {tab === 'parcel' && (
        <RecordManager col="parcel" title="পার্সেল / কুরিয়ার / ডকুমেন্ট" icon={Package} addLabel="নতুন এন্ট্রি"
          fields={[
            { key: 'date', label: 'তারিখ', type: 'date', required: true },
            { key: 'direction', label: 'ধরন', type: 'select', options: ['রিসিভ', 'পাঠানো'], required: true },
            { key: 'item', label: 'কী', required: true, strong: true },
            { key: 'party', label: 'কোথা থেকে / কোথায়' },
            { key: 'courier', label: 'কুরিয়ার' },
            { key: 'handedTo', label: 'কাকে দেওয়া হলো' },
            { key: 'time', label: 'সময়', type: 'time', nowDefault: true },
          ]} />
      )}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title="রিসেপশন — দৈনিক চেকলিস্ট" />}
    </div>
  );
}
