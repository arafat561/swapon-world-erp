import React, { useState } from 'react';
import { Calculator, Wallet, TrendingUp, TrendingDown, Truck, Users, Receipt, BarChart3, ClipboardList, Download, Factory, Banknote } from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, PageHead, MiniTabs, Bars, HBars, RecordManager, FollowUpChecklist, AssignedInbox, NoticeBoard,
  num, money, pct, downloadCsv
} from './core.jsx';
import { FOLLOWUP_DEFS, INCOME_CATS, EXPENSE_CATS, COURIERS, PAY_METHODS } from './defs.js';
import { groupSum } from './metrics.js';
import { ReportCenter } from './Reports.jsx';
import { FileText } from 'lucide-react';

const inMonth = (m) => (r) => String(r.date || r.month || '').slice(0, 7) === m;

export default function SeniorAccounts() {
  const { workDate, getRecords } = useERP();
  const [tab, setTab] = useState('summary');
  const [vendor, setVendor] = useState('');
  const def = FOLLOWUP_DEFS.senior_accounts;
  const month = workDate.slice(0, 7);

  const ledger = getRecords('acc_entry');
  const mLedger = ledger.filter(inMonth(month));
  const income = mLedger.filter(r => r.type === 'Income').reduce((a, r) => a + num(r.amount), 0);
  const expense = mLedger.filter(r => r.type === 'Expense').reduce((a, r) => a + num(r.amount), 0);
  const dayIn = ledger.filter(r => r.date === workDate && r.type === 'Income').reduce((a, r) => a + num(r.amount), 0);
  const dayOut = ledger.filter(r => r.date === workDate && r.type === 'Expense').reduce((a, r) => a + num(r.amount), 0);

  const courier = getRecords('courier').filter(inMonth(month));
  const cDelivered = courier.reduce((a, r) => a + num(r.deliveredAmount), 0);
  const cReturn = courier.reduce((a, r) => a + num(r.returnAmount), 0);
  const cCharge = courier.reduce((a, r) => a + num(r.charge), 0);
  const cReceived = courier.reduce((a, r) => a + num(r.received), 0);
  const cDue = cDelivered - cCharge - cReceived;

  const salary = getRecords('salary').filter(r => r.month === month);
  const netSal = (r) => num(r.basic) + num(r.bonus) - num(r.deduction);
  const salTotal = salary.reduce((a, r) => a + netSal(r), 0);
  const salPaid = salary.filter(r => r.status === 'Paid').reduce((a, r) => a + netSal(r), 0);

  const vtx = getRecords('vendor_txn');
  const vendors = [...new Set(vtx.map(v => v.vendor).filter(Boolean))].sort();
  const vSummary = vendors.map(v => {
    const l = vtx.filter(t => t.vendor === v);
    const bill = l.filter(t => t.kind === 'Bill (বিল)').reduce((a, t) => a + num(t.amount), 0);
    const paid = l.filter(t => t.kind !== 'Bill (বিল)').reduce((a, t) => a + num(t.amount), 0);
    return { v, bill, paid, due: bill - paid };
  }).sort((a, b) => b.due - a.due);
  const vendorDue = vSummary.reduce((a, r) => a + r.due, 0);

  const expByCat = groupSum(mLedger.filter(r => r.type === 'Expense'), 'category', 'amount');
  const incByCat = groupSum(mLedger.filter(r => r.type === 'Income'), 'category', 'amount');
  const factoryCost = mLedger.filter(r => r.type === 'Expense' && String(r.category).includes('ফ্যাক্টরি')).reduce((a, r) => a + num(r.amount), 0);
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const flow = Array.from({ length: days }, (_, i) => {
    const ds = `${month}-${String(i + 1).padStart(2, '0')}`;
    const l = ledger.filter(r => r.date === ds);
    return { label: String(i + 1), title: ds, value: l.filter(r => r.type === 'Income').reduce((a, r) => a + num(r.amount), 0) - l.filter(r => r.type === 'Expense').reduce((a, r) => a + num(r.amount), 0) };
  });

  const exportSummary = () => downloadCsv(`accounts-summary-${month}.csv`, ['Section', 'Item', 'Amount'], [
    ['Summary', 'Total Income', income], ['Summary', 'Total Expense', expense], ['Summary', 'Net', income - expense],
    ['Courier', 'Delivered Amount', cDelivered], ['Courier', 'Return Amount', cReturn], ['Courier', 'Courier Charge', cCharge], ['Courier', 'Received', cReceived], ['Courier', 'Due from Courier', cDue],
    ['Salary', 'Total Payable', salTotal], ['Salary', 'Paid', salPaid], ['Vendor', 'Total Due', vendorDue],
    ...incByCat.map(r => ['Income by Category', r.label, r.value]), ...expByCat.map(r => ['Expense by Category', r.label, r.value]),
  ]);

  const ledgerFields = (type, cats, key) => [
    { key: 'date', label: 'তারিখ', type: 'date', required: true },
    { key: 'category', label: 'খাত', type: 'select', options: cats, optionsKey: key, required: true, strong: true },
    { key: 'party', label: type === 'Income' ? 'কার কাছ থেকে' : 'কাকে দেওয়া' },
    { key: 'method', label: 'মাধ্যম', type: 'select', options: PAY_METHODS, default: 'Cash' },
    { key: 'amount', label: 'টাকা', type: 'money', required: true },
    { key: 'voucher', label: 'ভাউচার নং' },
    { key: 'note', label: 'নোট' },
  ];

  return (
    <div>
      <PageHead icon={Calculator} title="Senior Accounts — আর্থিক নিয়ন্ত্রণ কেন্দ্র" sub="আয়-ব্যয়, কুরিয়ার ডেলিভারি/রিটার্ন, ভেন্ডর স্টেটমেন্ট, স্যালারি, ফ্যাক্টরি খরচ ও মাসিক সামারি"
        right={<button type="button" className="btn btn-dark btn-sm" onClick={exportSummary}><Download size={14} /> মাসিক সামারি CSV</button>} />
      <NoticeBoard />
      <AssignedInbox role="senior_accounts" />
      <div className="x-kpis">
        <Kpi tone="green" icon={TrendingUp} label={`মোট আয় (${month})`} value={money(income)} sub={`আজ ${money(dayIn)}`} onClick={() => setTab('income')} />
        <Kpi tone="red" icon={TrendingDown} label="মোট খরচ" value={money(expense)} sub={`আজ ${money(dayOut)}`} onClick={() => setTab('expense')} />
        <Kpi tone={income - expense >= 0 ? 'teal' : 'red'} icon={Wallet} label="নিট (আয় − খরচ)" value={money(income - expense)} />
        <Kpi tone="blue" icon={Truck} label="কুরিয়ার ডেলিভারি" value={money(cDelivered)} sub={`রিটার্ন ${money(cReturn)} • পাওনা ${money(cDue)}`} onClick={() => setTab('courier')} />
        <Kpi tone="purple" icon={Users} label="স্যালারি" value={money(salTotal)} sub={`পরিশোধ ${money(salPaid)} • বাকি ${money(salTotal - salPaid)}`} onClick={() => setTab('salary')} />
        <Kpi tone="amber" icon={Receipt} label="ভেন্ডর বকেয়া" value={money(vendorDue)} sub={`${vendors.length} ভেন্ডর`} onClick={() => setTab('vendor')} />
      </div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'summary', label: 'মাসিক সামারি', icon: BarChart3 },
        { id: 'income', label: 'আয় / ক্যাশ ইন', icon: TrendingUp },
        { id: 'expense', label: 'খরচ / ক্যাশ আউট', icon: TrendingDown },
        { id: 'courier', label: 'কুরিয়ার রিপোর্ট', icon: Truck },
        { id: 'vendor', label: 'ভেন্ডর স্টেটমেন্ট', icon: Receipt },
        { id: 'salary', label: 'স্যালারি শিট', icon: Users },
        { id: 'reports', label: 'রিপোর্ট (P&L)', icon: FileText },
        { id: 'followup', label: 'দৈনিক চেকলিস্ট', icon: ClipboardList },
      ]} />
      {tab === 'reports' && <ReportCenter only={['finance', 'sales', 'inventory', 'mis']} />}

      {tab === 'summary' && (
        <>
          <div className="x-split">
            <Card>
              <SectionHead icon={Banknote} title={`${month} — সম্পূর্ণ হিসাব`} sub="উপরের তারিখ বার থেকে মাস পরিবর্তন করুন" />
              <div className="x-list-row"><span>মোট আয় (ক্যাশ ইন)</span><b style={{ color: 'var(--green)' }}>{money(income)}</b></div>
              <div className="x-list-row"><span>মোট খরচ (ক্যাশ আউট)</span><b style={{ color: 'var(--red)' }}>{money(expense)}</b></div>
              <div className="x-list-row" style={{ fontSize: 15 }}><span><b>নিট লাভ / ক্ষতি</b></span><b style={{ color: income - expense >= 0 ? 'var(--green)' : 'var(--red)', fontSize: 18 }}>{money(income - expense)}</b></div>
              <div style={{ height: 10 }} />
              <div className="x-list-row"><span>কুরিয়ারে ডেলিভারি হয়েছে</span><b>{money(cDelivered)}</b></div>
              <div className="x-list-row"><span>কুরিয়ার রিটার্ন</span><b style={{ color: 'var(--red)' }}>{money(cReturn)} ({pct(cReturn, cDelivered + cReturn)}%)</b></div>
              <div className="x-list-row"><span>কুরিয়ার চার্জ</span><b>{money(cCharge)}</b></div>
              <div className="x-list-row"><span>কুরিয়ার থেকে পাওনা</span><b style={{ color: 'var(--amber)' }}>{money(cDue)}</b></div>
              <div className="x-list-row"><span>স্যালারি (মোট / বাকি)</span><b>{money(salTotal)} / {money(salTotal - salPaid)}</b></div>
              <div className="x-list-row"><span>ফ্যাক্টরি খরচ (বিল সহ)</span><b>{money(factoryCost)}</b></div>
              <div className="x-list-row"><span>ভেন্ডর বকেয়া</span><b style={{ color: 'var(--amber)' }}>{money(vendorDue)}</b></div>
              <div style={{ marginTop: 12 }}>
                <div className="stat-label">খরচ / আয় অনুপাত</div>
                <Progress value={pct(expense, income)} tone={pct(expense, income) > 90 ? 'red' : pct(expense, income) > 70 ? 'amber' : 'green'} />
                <div className="stat-sub" style={{ marginTop: 4 }}>আয়ের {pct(expense, income)}% খরচ হয়েছে</div>
              </div>
            </Card>
            <Card>
              <SectionHead icon={TrendingDown} title="খাত অনুযায়ী খরচ" />
              <HBars rows={expByCat} valueFmt={money} />
            </Card>
          </div>
          <div className="x-split">
            <Card>
              <SectionHead icon={BarChart3} title="দৈনিক নিট ক্যাশ ফ্লো" sub="প্রতিদিন আয় − খরচ" />
              <Bars data={flow.map(d => ({ ...d, value: Math.max(0, d.value) }))} valueFmt={v => `${Math.round(v / 1000)}k`} color="linear-gradient(180deg,#4ADE80,#15803D)" />
            </Card>
            <Card>
              <SectionHead icon={TrendingUp} title="খাত অনুযায়ী আয়" />
              <HBars rows={incByCat} valueFmt={money} />
            </Card>
          </div>
        </>
      )}
      {tab === 'income' && <RecordManager col="acc_entry" title="আয় / ক্যাশ ইন রেজিস্টার" icon={TrendingUp} dateMode="month" addLabel="আয় যোগ করুন"
        filterFn={r => r.type === 'Income'} defaults={{ type: 'Income' }} fields={ledgerFields('Income', INCOME_CATS, 'opt_income_cats')} />}
      {tab === 'expense' && <RecordManager col="acc_entry" title="খরচ / ক্যাশ আউট রেজিস্টার" sub="স্যালারি, ভেন্ডর, ফ্যাক্টরি কারেন্ট বিল, ফ্যাক্টরি খরচ, ভাড়া — সব খরচ এখানে" icon={TrendingDown} dateMode="month" addLabel="খরচ যোগ করুন"
        filterFn={r => r.type === 'Expense'} defaults={{ type: 'Expense' }} fields={ledgerFields('Expense', EXPENSE_CATS, 'opt_expense_cats')} />}
      {tab === 'courier' && <RecordManager col="courier" title="কুরিয়ার রিপোর্ট" sub="কোন কুরিয়ারে কত পার্সেল ডেলিভারি/রিটার্ন, কত টাকা পাওনা" icon={Truck} dateMode="month" addLabel="কুরিয়ার এন্ট্রি"
        fields={[
          { key: 'date', label: 'তারিখ', type: 'date', required: true },
          { key: 'courier', label: 'কুরিয়ার', type: 'select', options: COURIERS, optionsKey: 'opt_couriers', required: true, strong: true },
          { key: 'sent', label: 'পাঠানো পার্সেল', type: 'number' },
          { key: 'deliveredParcels', label: 'ডেলিভারি পার্সেল', type: 'number' },
          { key: 'deliveredAmount', label: 'ডেলিভারি টাকা', type: 'money', required: true },
          { key: 'returnParcels', label: 'রিটার্ন পার্সেল', type: 'number' },
          { key: 'returnAmount', label: 'রিটার্ন টাকা', type: 'money' },
          { key: 'charge', label: 'কুরিয়ার চার্জ', type: 'money' },
          { key: 'received', label: 'পেমেন্ট পেয়েছি', type: 'money' },
          { key: 'due', label: 'পাওনা', type: 'money', computed: r => num(r.deliveredAmount) - num(r.charge) - num(r.received) },
        ]} />}
      {tab === 'vendor' && (
        <>
          <Card>
            <SectionHead icon={Receipt} title="ভেন্ডর ব্যালেন্স" sub="বিল − পেমেন্ট = বকেয়া • নাম ক্লিক করলে স্টেটমেন্ট" />
            <div className="table-wrap">
              <table className="erp-table">
                <thead><tr><th>ভেন্ডর</th><th className="num">মোট বিল</th><th className="num">পরিশোধ</th><th className="num">বকেয়া</th></tr></thead>
                <tbody>
                  {vSummary.length === 0 ? <tr><td colSpan={4} className="empty">কোনো ভেন্ডর এন্ট্রি নেই</td></tr> : vSummary.map(r => (
                    <tr key={r.v} style={{ cursor: 'pointer', background: vendor === r.v ? 'var(--primary-soft)' : undefined }} onClick={() => setVendor(vendor === r.v ? '' : r.v)}>
                      <td style={{ fontWeight: 700 }}>{r.v}</td><td className="num">{money(r.bill)}</td><td className="num" style={{ color: 'var(--green)' }}>{money(r.paid)}</td>
                      <td className="num" style={{ fontWeight: 800, color: r.due > 0 ? 'var(--red)' : 'var(--green)' }}>{money(r.due)}</td>
                    </tr>
                  ))}
                </tbody>
                {vSummary.length > 0 && <tfoot><tr><td>মোট</td><td className="num">{money(vSummary.reduce((a, r) => a + r.bill, 0))}</td><td className="num">{money(vSummary.reduce((a, r) => a + r.paid, 0))}</td><td className="num">{money(vendorDue)}</td></tr></tfoot>}
              </table>
            </div>
          </Card>
          <RecordManager col="vendor_txn" title={vendor ? `ভেন্ডর স্টেটমেন্ট — ${vendor}` : 'ভেন্ডর বিল ও পেমেন্ট'} icon={Receipt} dateMode="all" addLabel="বিল / পেমেন্ট"
            filterFn={vendor ? (r => r.vendor === vendor) : undefined} defaults={vendor ? { vendor } : {}}
            sortFn={(a, b) => String(a.date).localeCompare(String(b.date)) || a._id - b._id}
            fields={[
              { key: 'date', label: 'তারিখ', type: 'date', required: true },
              { key: 'vendor', label: 'ভেন্ডর', required: true, strong: true },
              { key: 'kind', label: 'ধরন', type: 'select', options: ['Bill (বিল)', 'Payment (পরিশোধ)'], required: true, render: v => <span className={`badge ${v === 'Bill (বিল)' ? 'red' : 'green'}`}>{v}</span> },
              { key: 'item', label: 'কী বাবদ' },
              { key: 'method', label: 'মাধ্যম', type: 'select', options: PAY_METHODS },
              { key: 'amount', label: 'টাকা', type: 'money', required: true },
              { key: 'ref', label: 'ইনভয়েস / রেফ' },
            ]} />
        </>
      )}
      {tab === 'salary' && <RecordManager col="salary" title={`স্যালারি শিট — ${month}`} icon={Users} dateKey="month" dateMode="month" addLabel="স্যালারি এন্ট্রি"
        fields={[
          { key: 'month', label: 'মাস', type: 'month', required: true, default: () => month },
          { key: 'name', label: 'কর্মীর নাম', required: true, strong: true },
          { key: 'dept', label: 'ডিপার্টমেন্ট' },
          { key: 'basic', label: 'মূল বেতন', type: 'money', required: true },
          { key: 'bonus', label: 'বোনাস / ওভারটাইম', type: 'money' },
          { key: 'deduction', label: 'কর্তন / অগ্রিম', type: 'money' },
          { key: 'net', label: 'নিট বেতন', type: 'money', computed: r => num(r.basic) + num(r.bonus) - num(r.deduction) },
          { key: 'status', label: 'স্ট্যাটাস', type: 'select', options: ['Unpaid', 'Paid'], default: 'Unpaid', required: true, render: v => <span className={`badge ${v === 'Paid' ? 'green' : 'amber'}`}>{v}</span> },
          { key: 'payDate', label: 'পরিশোধের তারিখ', type: 'date', default: '' },
        ]} />}
      {tab === 'followup' && <FollowUpChecklist scope={def.scope} listKey={def.key} defaults={def.defaults} withTime title="অ্যাকাউন্টস — দৈনিক চেকলিস্ট" />}
    </div>
  );
}
