import React, { useState } from 'react';
import {
  Factory, Package, Target, BarChart3, Hash, Warehouse, Settings, Plus, Trash2, Pencil, Download, Search,
  Layers, Calculator, AlertTriangle, TrendingUp, TrendingDown, Check, X, Boxes, Lock
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, Progress, PageHead, MiniTabs, Modal, Bars, HBars, ListEditor, RecordManager, AssignedInbox, NoticeBoard,
  num, fmtNum, money, pct, shiftDate, downloadCsv, localDateStr, useSelectedMonthDates
} from './core.jsx';
import { SW_CATS, SR_CATS, STORE_ITEM_TYPES, FABRIC_CATEGORIES, FABRIC_UNITS } from './defs.js';
import { parseProd, prodSum } from './metrics.js';
import { ReportCenter } from './Reports.jsx';
import { ProcessPlan, Subcontract, Purchases, FabricMonthReport, processSummary, FAC_PRODUCTS } from './Factory2.jsx';
import { WarehouseSend } from './Stock.jsx';
import { Scissors, Truck, ShoppingBag, Send } from 'lucide-react';
import { FileText } from 'lucide-react';

const BRANDS = [
  { id: "Swapon's World", key: 'factory_cats_sw', defaults: SW_CATS, badge: 'blue' },
  { id: 'Stone Rose', key: 'factory_cats_sr', defaults: SR_CATS, badge: 'amber' },
];

function useFactory() {
  const ctx = useERP();
  const { factoryList, getConfig } = ctx;
  const prod = factoryList.map(parseProd);
  const catsOf = (brand) => {
    const b = BRANDS.find(x => x.id === brand);
    const cfg = getConfig(b.key, b.defaults);
    const fromData = [...new Set(prod.filter(p => p.brand_type === brand).map(p => p.cat))].filter(c => c && !cfg.includes(c));
    return [...cfg, ...fromData];
  };
  const codes = getConfig('factory_codes', {});
  const codesOf = (cat) => {
    const fromData = [...new Set(prod.filter(p => p.cat === cat && p.code).map(p => p.code))];
    return [...new Set([...(codes[cat] || []), ...fromData])];
  };
  return { ...ctx, prod, catsOf, codes, codesOf };
}

// ---------------------------------------------------------------- category / code drill-down
function CategoryModal({ brand, cat, onClose }) {
  const { prod, codesOf, codes, setConfig, workDate } = useFactory();
  const [newCode, setNewCode] = useState('');
  const list = prod.filter(p => p.brand_type === brand && p.cat === cat);
  const day = list.filter(p => p.date === workDate);
  const month = list.filter(p => (p.date || '').slice(0, 7) === workDate.slice(0, 7));
  const codeList = codesOf(cat);
  const rows = [...codeList, ''].map(code => ({
    code,
    day: prodSum(day.filter(p => p.code === code)),
    month: prodSum(month.filter(p => p.code === code)),
    all: prodSum(list.filter(p => p.code === code)),
  })).filter(r => r.code || r.all);
  const dates = useSelectedMonthDates();
  const trend = dates.map(ds => ({ label: ds.slice(8), title: ds, value: prodSum(month.filter(p => p.date === ds)) }));
  const addCode = async () => {
    const c = newCode.trim();
    if (!c) return;
    await setConfig('factory_codes', { ...codes, [cat]: [...new Set([...(codes[cat] || []), c])] });
    setNewCode('');
  };
  const removeCode = async (c) => {
    if (!window.confirm(`কোড "${c}" লিস্ট থেকে সরাবেন? (আগের এন্ট্রি থাকবে)`)) return;
    await setConfig('factory_codes', { ...codes, [cat]: (codes[cat] || []).filter(x => x !== c) });
  };
  return (
    <Modal wide title={`${cat} — কোড অনুযায়ী প্রোডাকশন`} sub={`${brand} • আজ ${fmtNum(prodSum(day))} pcs • এই মাসে ${fmtNum(prodSum(month))} pcs`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        <input className="input" placeholder="নতুন ডিজাইন কোড লিখুন (যেমন: EP-1021)" value={newCode} onChange={e => setNewCode(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCode(); } }} />
        <button type="button" className="btn btn-dark btn-sm" onClick={addCode}><Plus size={14} /> কোড যোগ</button>
      </div>
      {rows.length === 0 ? <div className="x-empty">এই ক্যাটাগরিতে এখনও কোনো কোড নেই — উপরে কোড যোগ করুন, তারপর দৈনিক এন্ট্রিতে কোড সিলেক্ট করে পিস লিখুন</div> : (
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="erp-table">
            <thead><tr><th>কোড</th><th className="num">আজ ({workDate})</th><th className="num">এই মাস</th><th className="num">সর্বমোট</th><th /></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.code || '_none'}>
                  <td style={{ fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-num)' }}>{r.code || <span style={{ color: 'var(--muted)' }}>কোড ছাড়া</span>}</td>
                  <td className="num" style={{ fontWeight: 800 }}>{r.day ? fmtNum(r.day) : '—'}</td>
                  <td className="num" style={{ fontWeight: 800 }}>{r.month ? fmtNum(r.month) : '—'}</td>
                  <td className="num" style={{ color: 'var(--muted)' }}>{fmtNum(r.all)}</td>
                  <td className="ta-right">{r.code && (codes[cat] || []).includes(r.code) && <button type="button" className="x-icon-btn red" onClick={() => removeCode(r.code)}><Trash2 size={13} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="section-title">📊 {workDate.slice(0, 7)} — প্রতিদিন কত পিস</div>
      <Bars data={trend} height={120} />
    </Modal>
  );
}

function CatTiles({ brand }) {
  const { prod, catsOf, workDate, codesOf } = useFactory();
  const [open, setOpen] = useState(null);
  const cats = catsOf(brand);
  const rows = cats.map(cat => {
    const l = prod.filter(p => p.brand_type === brand && p.cat === cat);
    return { cat, day: prodSum(l.filter(p => p.date === workDate)), month: prodSum(l.filter(p => (p.date || '').slice(0, 7) === workDate.slice(0, 7))), codes: codesOf(cat).length };
  });
  const max = Math.max(1, ...rows.map(r => r.day));
  return (
    <>
      <div className="cat-grid">
        {rows.map(r => (
          <button key={r.cat} type="button" className={`cat-tile ${r.day ? 'on' : 'off'}`} style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setOpen(r.cat)}>
            <div className="nm" style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{r.cat}</span>{r.codes > 0 && <span className="badge indigo" style={{ fontSize: 10 }}>{r.codes} কোড</span>}</div>
            <div className="pc">{fmtNum(r.day)}<span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginLeft: 4 }}>pcs</span></div>
            <div className="progress" style={{ marginTop: 8, height: 5 }}><div style={{ width: `${(r.day / max) * 100}%` }} /></div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>মাসে: <b>{fmtNum(r.month)}</b> • ক্লিক → কোড</div>
          </button>
        ))}
      </div>
      {open && <CategoryModal brand={brand} cat={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// ---------------------------------------------------------------- production entry
function ProductionEntry() {
  const { prod, catsOf, codesOf, workDate, addProduction, updateProduction, deleteProduction, notify, currentUser } = useFactory();
  const isBoss = !!currentUser?.isBoss;
  const [brand, setBrand] = useState(BRANDS[0].id);
  const [cat, setCat] = useState('');
  const [code, setCode] = useState('');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(workDate);
  const [editing, setEditing] = useState(null);
  const cats = catsOf(brand);
  const curCat = cat && cats.includes(cat) ? cat : cats[0];
  const codeList = codesOf(curCat);
  const dayRows = prod.filter(p => p.date === date).sort((a, b) => b.id - a.id);

  return (
    <>
      <Card>
        <SectionHead icon={Plus} title="দৈনিক প্রোডাকশন এন্ট্রি" sub="ব্র্যান্ড → ক্যাটাগরি → (কোড থাকলে কোড) → পিস লিখে সেভ করুন" />
        <form className="x-form" onSubmit={async e => {
          e.preventDefault();
          if (!num(qty)) return;
          const ok = await addProduction({ brand_type: brand, category_name: code ? `${curCat}#${code}` : curCat, quantity: num(qty), production_date: date });
          if (ok) { setQty(''); notify(`${curCat}${code ? ` (${code})` : ''} — ${qty} pcs সেভ হয়েছে ✓`, 'ok'); }
        }}>
          <label className="field"><span>তারিখ</span><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field"><span>ব্র্যান্ড</span>
            <select className="input" value={brand} onChange={e => { setBrand(e.target.value); setCat(''); setCode(''); }}>{BRANDS.map(b => <option key={b.id}>{b.id}</option>)}</select>
          </label>
          <label className="field"><span>ক্যাটাগরি</span>
            <select className="input" value={curCat} onChange={e => { setCat(e.target.value); setCode(''); }}>{cats.map(c => <option key={c}>{c}</option>)}</select>
          </label>
          <label className="field"><span>ডিজাইন কোড {codeList.length ? '' : '(এই ক্যাটাগরিতে কোড নেই)'}</span>
            <select className="input" value={code} onChange={e => setCode(e.target.value)} disabled={!codeList.length}>
              <option value="">— কোড ছাড়া —</option>
              {codeList.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field"><span>পরিমাণ (pcs) *</span><input className="input" type="number" min="1" required value={qty} onChange={e => setQty(e.target.value)} placeholder="যেমন: 120" /></label>
          <button type="submit" className="btn btn-primary"><Plus size={15} /> সেভ করুন</button>
        </form>
      </Card>
      <Card>
        <SectionHead icon={Package} title={`${date} তারিখের এন্ট্রি`} sub={`${dayRows.length} টি এন্ট্রি • মোট ${fmtNum(prodSum(dayRows))} pcs`} />
        <div className="table-wrap">
          <table className="erp-table">
            <thead><tr><th>#</th><th>ব্র্যান্ড</th><th>ক্যাটাগরি</th><th>কোড</th><th className="num">পিস</th><th className="ta-right">অ্যাকশন</th></tr></thead>
            <tbody>
              {dayRows.length === 0 ? <tr><td colSpan={6} className="empty">এই তারিখে কোনো এন্ট্রি নেই</td></tr> : dayRows.map((p, i) => (
                <tr key={p.id}>
                  <td style={{ color: 'var(--muted)', fontWeight: 700 }}>{i + 1}</td>
                  <td><span className={`badge ${p.brand_type === 'Stone Rose' ? 'amber' : 'blue'}`}>{p.brand_type}</span></td>
                  <td style={{ fontWeight: 700 }}>{p.cat}</td>
                  <td style={{ fontFamily: 'var(--font-num)', fontWeight: 700, color: 'var(--primary)' }}>{p.code || '—'}</td>
                  <td className="num" style={{ fontWeight: 800 }}>{fmtNum(p.qty)}</td>
                  <td className="ta-right">
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      {isBoss ? <button type="button" className="x-icon-btn red" title="ভুল এন্ট্রি মুছুন (শুধু Boss)" onClick={() => deleteProduction(p.id)}><Trash2 size={13} /></button>
                        : <span className="x-lock"><Lock size={12} /> লক</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editing && (
        <Modal title="প্রোডাকশন এন্ট্রি এডিট" onClose={() => setEditing(null)}>
          <div className="form-grid">
            <label className="field"><span>তারিখ</span><input className="input" type="date" value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></label>
            <label className="field"><span>ব্র্যান্ড</span><select className="input" value={editing.brand_type} onChange={e => setEditing({ ...editing, brand_type: e.target.value })}>{BRANDS.map(b => <option key={b.id}>{b.id}</option>)}</select></label>
            <label className="field"><span>ক্যাটাগরি</span><select className="input" value={editing.cat} onChange={e => setEditing({ ...editing, cat: e.target.value, code: '' })}>{catsOf(editing.brand_type).map(c => <option key={c}>{c}</option>)}</select></label>
            <label className="field"><span>কোড</span><select className="input" value={editing.code} onChange={e => setEditing({ ...editing, code: e.target.value })}><option value="">— কোড ছাড়া —</option>{codesOf(editing.cat).map(c => <option key={c}>{c}</option>)}</select></label>
            <label className="field"><span>পিস</span><input className="input" type="number" value={editing.qty} onChange={e => setEditing({ ...editing, qty: e.target.value })} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>বাতিল</button>
            <button type="button" className="btn btn-primary" onClick={async () => {
              const ok = await updateProduction(editing.id, { brand_type: editing.brand_type, category_name: editing.code ? `${editing.cat}#${editing.code}` : editing.cat, quantity: num(editing.qty), production_date: editing.date });
              if (ok) setEditing(null);
            }}><Check size={15} /> আপডেট</button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------- monthly target & report
function MonthlyReport() {
  const { prod, catsOf, codesOf, workDate, getConfig, setConfig } = useFactory();
  const [month, setMonth] = useState(workDate.slice(0, 7));
  const [editT, setEditT] = useState(false);
  const allTargets = getConfig('factory_targets', {});
  const targets = allTargets[month] || {};
  const [draft, setDraft] = useState(targets);
  const mList = prod.filter(p => (p.date || '').slice(0, 7) === month);
  const rows = BRANDS.flatMap(b => catsOf(b.id).map(cat => {
    const k = `${b.id}|${cat}`;
    const got = prodSum(mList.filter(p => p.brand_type === b.id && p.cat === cat));
    return { brand: b.id, badge: b.badge, cat, k, target: num(targets[k]), got };
  }));
  const totT = rows.reduce((a, r) => a + r.target, 0);
  const totG = rows.reduce((a, r) => a + r.got, 0);
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const daily = Array.from({ length: days }, (_, i) => {
    const ds = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { label: String(i + 1), title: ds, value: prodSum(mList.filter(p => p.date === ds)) };
  });
  const active = daily.filter(d => d.value).length;

  const exportCsv = () => {
    const out = [];
    rows.forEach(r => {
      out.push([month, r.brand, r.cat, '', r.target || '', r.got, r.target ? `${pct(r.got, r.target)}%` : '']);
      codesOf(r.cat).forEach(c => {
        const q = prodSum(mList.filter(p => p.brand_type === r.brand && p.cat === r.cat && p.code === c));
        if (q) out.push([month, r.brand, r.cat, c, '', q, '']);
      });
    });
    out.push([month, 'TOTAL', '', '', totT, totG, totT ? `${pct(totG, totT)}%` : '']);
    downloadCsv(`production-target-report-${month}.csv`, ['Month', 'Brand', 'Category', 'Code', 'Target (pcs)', 'Achieved (pcs)', 'Achievement'], out);
  };
  const exportDaily = () => {
    const cats = BRANDS.flatMap(b => catsOf(b.id).map(c => [b.id, c]));
    const out = daily.map(d => [d.title, ...cats.map(([b, c]) => prodSum(mList.filter(p => p.date === d.title && p.brand_type === b && p.cat === c)) || ''), d.value]);
    downloadCsv(`daily-production-${month}.csv`, ['Date', ...cats.map(([b, c]) => `${b === 'Stone Rose' ? 'SR' : 'SW'} ${c}`), 'Total'], out);
  };

  return (
    <>
      <div className="x-kpis">
        <Kpi tone="blue" icon={Target} label={`মাসিক টার্গেট (${month})`} value={`${fmtNum(totT)} pcs`} sub={totT ? '' : 'টার্গেট সেট করা হয়নি'} />
        <Kpi tone="green" icon={TrendingUp} label="অর্জিত" value={`${fmtNum(totG)} pcs`} sub={totT ? `${pct(totG, totT)}% অর্জিত` : ''} />
        <Kpi tone="amber" icon={BarChart3} label="দৈনিক গড়" value={`${fmtNum(active ? totG / active : 0)} pcs`} sub={`${active} দিন প্রোডাকশন হয়েছে`} />
        <Kpi tone="red" icon={TrendingDown} label="বাকি" value={`${fmtNum(Math.max(0, totT - totG))} pcs`} />
      </div>
      <Card>
        <SectionHead icon={Target} title="মাসিক টার্গেট বনাম অর্জন — ক্যাটাগরি অনুযায়ী"
          right={<div className="toolbar">
            <input type="month" className="input" style={{ width: 160 }} value={month} onChange={e => { setMonth(e.target.value); setDraft((allTargets[e.target.value]) || {}); setEditT(false); }} />
            {!editT ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(targets); setEditT(true); }}><Pencil size={14} /> টার্গেট সেট</button>
              : <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await setConfig('factory_targets', { ...allTargets, [month]: draft }); setEditT(false); }}><Check size={14} /> টার্গেট সেভ</button>}
            <button type="button" className="btn btn-dark btn-sm" onClick={exportCsv}><Download size={14} /> টার্গেট রিপোর্ট CSV</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportDaily}><Download size={14} /> দৈনিক CSV</button>
          </div>} />
        <div className="table-wrap">
          <table className="erp-table">
            <thead><tr><th>ব্র্যান্ড</th><th>ক্যাটাগরি</th><th className="num">টার্গেট</th><th className="num">অর্জিত</th><th style={{ width: 180 }}>অগ্রগতি</th><th className="num">বাকি</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.k}>
                  <td><span className={`badge ${r.badge}`}>{r.brand === 'Stone Rose' ? 'Stone Rose' : "Swapon's"}</span></td>
                  <td style={{ fontWeight: 700 }}>{r.cat}</td>
                  <td className="num">{editT ? <input className="input" type="number" style={{ width: 100, textAlign: 'right', padding: '5px 8px' }} value={draft[r.k] ?? ''} onChange={e => setDraft({ ...draft, [r.k]: e.target.value })} /> : (r.target ? fmtNum(r.target) : '—')}</td>
                  <td className="num" style={{ fontWeight: 800, color: r.got ? 'var(--primary)' : 'var(--muted)' }}>{r.got ? fmtNum(r.got) : '—'}</td>
                  <td>{r.target ? <><Progress value={pct(r.got, r.target)} /><span style={{ fontSize: 11, color: 'var(--muted)' }}>{pct(r.got, r.target)}%</span></> : <span style={{ fontSize: 11, color: 'var(--muted)' }}>—</span>}</td>
                  <td className="num" style={{ color: 'var(--muted)' }}>{r.target ? fmtNum(Math.max(0, r.target - r.got)) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={2}>মোট</td><td className="num">{fmtNum(totT)}</td><td className="num">{fmtNum(totG)}</td><td>{totT ? `${pct(totG, totT)}%` : ''}</td><td className="num">{fmtNum(Math.max(0, totT - totG))}</td></tr></tfoot>
          </table>
        </div>
      </Card>
      <Card>
        <SectionHead icon={BarChart3} title={`${month} — প্রতিদিনের প্রোডাকশন`} />
        <Bars data={daily} />
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- store / storage
function StoreSection() {
  const { getRecords } = useERP();
  const all = getRecords('factory_store');
  const bal = {};
  all.forEach(r => {
    const k = `${r.itemType}|${r.item}${r.code ? ` (${r.code})` : ''}`;
    if (!bal[k]) bal[k] = { type: r.itemType, item: `${r.item}${r.code ? ` (${r.code})` : ''}`, unit: r.unit, inQ: 0, outQ: 0 };
    if (r.direction === 'In (জমা)') bal[k].inQ += num(r.qty); else bal[k].outQ += num(r.qty);
  });
  const rows = Object.values(bal).sort((a, b) => (b.inQ - b.outQ) - (a.inQ - a.outQ));
  return (
    <>
      <Card>
        <SectionHead icon={Warehouse} title="স্টোর ব্যালেন্স — কোন আইটেম কত আছে" sub="জমা (In) − বের (Out) = বর্তমান স্টক" />
        <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table className="erp-table">
            <thead><tr><th>ধরন</th><th>আইটেম</th><th className="num">মোট জমা</th><th className="num">মোট বের</th><th className="num">বর্তমান স্টক</th></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={5} className="empty">স্টোরে এখনও কোনো এন্ট্রি নেই</td></tr> : rows.map(r => (
                <tr key={r.type + r.item}>
                  <td><span className="badge gray">{r.type}</span></td>
                  <td style={{ fontWeight: 700 }}>{r.item}</td>
                  <td className="num">{fmtNum(r.inQ)} {r.unit}</td>
                  <td className="num">{fmtNum(r.outQ)} {r.unit}</td>
                  <td className="num" style={{ fontWeight: 800, color: r.inQ - r.outQ <= 0 ? 'var(--red)' : 'var(--green)' }}>{fmtNum(r.inQ - r.outQ)} {r.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <RecordManager col="factory_store" title="স্টোর / স্টোরেজ রেজিস্টার" sub="তৈরি মাল গোডাউনে জমা, শোরুমে পাঠানো, এক্সেসরিজ ইন/আউট" icon={Boxes} addLabel="স্টোর এন্ট্রি" dateMode="month" locked
        fields={[
          { key: 'date', label: 'তারিখ', type: 'date', required: true },
          { key: 'direction', label: 'ইন / আউট', type: 'select', options: ['In (জমা)', 'Out (বের)'], required: true, render: v => <span className={`badge ${v === 'In (জমা)' ? 'green' : 'red'}`}>{v}</span> },
          { key: 'itemType', label: 'আইটেমের ধরন', type: 'select', options: STORE_ITEM_TYPES, optionsKey: 'opt_store_types', required: true },
          { key: 'item', label: 'আইটেম / প্রোডাক্ট', required: true, strong: true },
          { key: 'code', label: 'কোড' },
          { key: 'qty', label: 'পরিমাণ', type: 'number', required: true },
          { key: 'unit', label: 'ইউনিট', type: 'select', options: ['pcs', 'ডজন', 'কেজি', 'রোল', 'বক্স', 'গজ'], default: 'pcs' },
          { key: 'party', label: 'কোথা থেকে / কোথায়' },
          { key: 'note', label: 'নোট', hideInTable: true },
        ]} />
    </>
  );
}

// ---------------------------------------------------------------- FACTORY MANAGER PAGE
export function FactoryManager() {
  const f = useFactory();
  const { prod, workDate, getConfig, att } = f;
  const [tab, setTab] = useState('process');
  const [editCats, setEditCats] = useState(null);
  const procToday = processSummary(f.getRecords('fac_process').filter(r => r.date === workDate));
  const dayPcs = prodSum(prod.filter(p => p.date === workDate));
  const yPcs = prodSum(prod.filter(p => p.date === shiftDate(workDate, -1)));
  const monthPcs = prodSum(prod.filter(p => (p.date || '').slice(0, 7) === workDate.slice(0, 7)));
  const target = num(getConfig('prod_target_daily', 1000));
  const brandDay = (b) => prodSum(prod.filter(p => p.date === workDate && p.brand_type === b));
  const facTotal = att.factory.reduce((a, r) => a + num(r.total), 0);
  const facPresent = att.factory.reduce((a, r) => a + num(r.present), 0);
  const trend = Array.from({ length: 14 }, (_, i) => {
    const ds = shiftDate(workDate, i - 13);
    return { label: ds.slice(8), title: ds, value: prodSum(prod.filter(p => p.date === ds)) };
  });

  return (
    <div>
      <PageHead icon={Factory} title="Factory Manager — প্রোডাকশন কন্ট্রোল" sub="Swapon's World ও Stone Rose — ক্যাটাগরি ও ডিজাইন কোড অনুযায়ী দৈনিক/মাসিক প্রোডাকশন" />
      <NoticeBoard />
      <AssignedInbox role="factory" />
      <div className="x-kpis">
        <Kpi tone="purple" icon={Scissors} label="আজকের প্রসেস টার্গেট" value={`${fmtNum(procToday.done)} / ${fmtNum(procToday.target)}`} sub={`সেলাই • ফিনিশিং • প্রিন্ট — ${procToday.pct}% অর্জন`} onClick={() => setTab('process')} />
        <Kpi tone="blue" icon={Package} label={`আজ উঠেছে (${workDate})`} value={`${fmtNum(dayPcs)} pcs`} sub={`টার্গেট ${fmtNum(target)} • ${pct(dayPcs, target)}% • গতকাল ${fmtNum(yPcs)}`} />
        <Kpi tone="indigo" icon={Factory} label="Swapon's World (আজ)" value={`${fmtNum(brandDay("Swapon's World"))} pcs`} />
        <Kpi tone="amber" icon={Factory} label="Stone Rose (আজ)" value={`${fmtNum(brandDay('Stone Rose'))} pcs`} />
        <Kpi tone="green" icon={BarChart3} label={`এই মাসে (${workDate.slice(0, 7)})`} value={`${fmtNum(monthPcs)} pcs`} onClick={() => setTab('month')} />
        <Kpi tone="teal" icon={Target} label="ফ্যাক্টরি হাজিরা" value={`${facPresent} / ${facTotal}`} sub={`${pct(facPresent, facTotal)}% উপস্থিত`} />
      </div>
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <div className="card-title">আজকের টার্গেট অগ্রগতি</div>
          <div className="x-vs"><span className="big" style={{ fontSize: 22 }}>{fmtNum(dayPcs)}</span><span className="of">/ {fmtNum(target)} pcs</span></div>
        </div>
        <Progress value={pct(dayPcs, target)} />
      </Card>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'process', label: 'সেলাই / ফিনিশিং / প্রিন্ট', icon: Scissors },
        { id: 'entry', label: 'দৈনিক প্রোডাকশন এন্ট্রি', icon: Plus },
        { id: 'warehouse', label: 'ওয়্যারহাউসে পাঠানো', icon: Send },
        { id: 'contract', label: 'বাইরে কন্ট্রাক্ট', icon: Truck },
        { id: 'purchase', label: 'পারচেস', icon: ShoppingBag },
        { id: 'dash', label: 'ক্যাটাগরি ও কোড', icon: BarChart3 },
        { id: 'month', label: 'মাসিক টার্গেট ও CSV', icon: Target },
        { id: 'store', label: 'স্টোর / স্টোরেজ', icon: Warehouse },
        { id: 'reports', label: 'রিপোর্ট', icon: FileText },
      ]} />
      {tab === 'process' && <ProcessPlan />}
      {tab === 'warehouse' && <WarehouseSend />}
      {tab === 'contract' && <Subcontract />}
      {tab === 'purchase' && <Purchases />}
      {tab === 'reports' && <ReportCenter only={['production', 'inventory']} />}
      {tab === 'dash' && (
        <>
          {BRANDS.map(b => (
            <Card key={b.id}>
              <SectionHead title={<><span className={`badge ${b.badge}`}>{b.id}</span> ক্যাটাগরি অনুযায়ী — {workDate}</>} sub="যেকোনো ক্যাটাগরিতে ক্লিক করলে কোড অনুযায়ী হিসাব দেখাবে ও নতুন কোড যোগ করতে পারবেন"
                right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditCats(b)}><Settings size={14} /> ক্যাটাগরি এডিট</button>} />
              <CatTiles brand={b.id} />
            </Card>
          ))}
          <Card>
            <SectionHead icon={BarChart3} title="১৪ দিনের প্রোডাকশন ট্রেন্ড" />
            <Bars data={trend} />
          </Card>
        </>
      )}
      {tab === 'entry' && <ProductionEntry />}
      {tab === 'month' && <MonthlyReport />}
      {tab === 'store' && <StoreSection />}
      {editCats && <ListEditor configKey={editCats.key} defaults={editCats.defaults} title={`${editCats.id} — ক্যাটাগরি লিস্ট`} onClose={() => setEditCats(null)} />}
    </div>
  );
}

// =========================================================================
// FABRIC STOCK
// =========================================================================
const remOf = (f) => num(f.total_quantity) - num(f.used_quantity);
const valOf = (f) => num(f.total_price ?? num(f.total_quantity) * num(f.unit_price));
const stateOf = (f) => {
  const t = num(f.total_quantity);
  const r = remOf(f);
  if (r <= 0) return ['স্টক শেষ', 'red'];
  if (t > 0 && r / t <= 0.2) return ['কম স্টক', 'amber'];
  return ['পর্যাপ্ত', 'green'];
};

function FabricForm({ initial, onSubmit, onCancel, submitLabel }) {
  const { getConfig } = useERP();
  const [f, setF] = useState(initial);
  const cats = getConfig('opt_fabric_cats', FABRIC_CATEGORIES);
  const set = (k, v) => setF({ ...f, [k]: v });
  return (
    <form className="x-form" onSubmit={e => { e.preventDefault(); onSubmit(f); }}>
      <label className="field"><span>ক্রয়ের তারিখ</span><input className="input" type="date" value={f.purchaseDate} onChange={e => set('purchaseDate', e.target.value)} /></label>
      <label className="field"><span>সাপ্লায়ার / দোকান</span><input className="input" value={f.supplier} onChange={e => set('supplier', e.target.value)} placeholder="কোথা থেকে কেনা" /></label>
      <label className="field"><span>পণ্যের ক্যাটাগরি</span><select className="input" value={f.product_category} onChange={e => set('product_category', e.target.value)}>{[...new Set([...cats, f.product_category].filter(Boolean))].map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="field"><span>কাপড়ের নাম *</span><input className="input" required value={f.fabric_name} onChange={e => set('fabric_name', e.target.value)} placeholder="যেমন: কটন / লিলেন" /></label>
      <label className="field"><span>কালার</span><input className="input" value={f.fabric_color} onChange={e => set('fabric_color', e.target.value)} placeholder="যেমন: নেভি ব্লু" /></label>
      <label className="field"><span>ডিজাইন</span><input className="input" value={f.fabric_design} onChange={e => set('fabric_design', e.target.value)} placeholder="প্রিন্ট / সলিড" /></label>
      <label className="field"><span>পরিমাণ *</span><input className="input" type="number" step="any" required value={f.total_quantity} onChange={e => set('total_quantity', e.target.value)} /></label>
      <label className="field"><span>ইউনিট</span><select className="input" value={f.unit} onChange={e => set('unit', e.target.value)}>{FABRIC_UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
      <label className="field"><span>প্রতি ইউনিট দর (৳) *</span><input className="input" type="number" step="any" required value={f.unit_price} onChange={e => set('unit_price', e.target.value)} /></label>
      <label className="field"><span>ব্যবহৃত</span><input className="input" type="number" step="any" value={f.used_quantity} onChange={e => set('used_quantity', e.target.value)} /></label>
      <label className="field"><span>ঘাটতি</span><input className="input" type="number" step="any" value={f.shortage_quantity} onChange={e => set('shortage_quantity', e.target.value)} /></label>
      <div className="field"><span>মোট মূল্য</span><div style={{ fontWeight: 800, fontSize: 16, padding: '9px 0', fontFamily: 'var(--font-num)' }}>{money(num(f.total_quantity) * num(f.unit_price))}</div></div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" className="btn btn-primary"><Check size={15} /> {submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>বাতিল</button>}
      </div>
    </form>
  );
}

export function FabricStock() {
  const { fabricList, workDate, getRecords, addRecord, updateRecord, deleteRecord, addFabric, updateFabric, deleteFabric, notify, getConfig, currentUser } = useERP();
  const isBoss = !!currentUser?.isBoss;
  const [tab, setTab] = useState('stock');
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [catF, setCatF] = useState('All');
  const [stF, setStF] = useState('All');
  const [use, setUse] = useState({ fabricId: '', qty: '', waste: '', product: '', pieces: '', purpose: '', date: workDate });
  const productOpts = getConfig('fac_products', FAC_PRODUCTS);

  const metaAll = getRecords('fabric_meta');
  const metaOf = (id) => metaAll.find(m => m.fabricId === id);
  const pDate = (f) => metaOf(f.id)?.purchaseDate || (f.created_at ? localDateStr(new Date(f.created_at)) : '');
  const uses = getRecords('fabric_use');
  const label = (f) => `${f.fabric_name}${f.fabric_color ? ` • ${f.fabric_color}` : ''}${f.fabric_design ? ` (${f.fabric_design})` : ''}`;

  const totalQty = fabricList.reduce((a, f) => a + num(f.total_quantity), 0);
  const totalUsed = fabricList.reduce((a, f) => a + num(f.used_quantity), 0);
  const totalVal = fabricList.reduce((a, f) => a + valOf(f), 0);
  const remVal = fabricList.reduce((a, f) => a + remOf(f) * num(f.unit_price), 0);
  const inToday = fabricList.filter(f => pDate(f) === workDate);
  const usedToday = uses.filter(u => u.date === workDate);
  const low = fabricList.filter(f => stateOf(f)[1] !== 'green');

  let rows = fabricList;
  if (catF !== 'All') rows = rows.filter(f => f.product_category === catF);
  if (stF !== 'All') rows = rows.filter(f => stateOf(f)[0] === stF);
  if (q.trim()) rows = rows.filter(f => `${f.fabric_name} ${f.fabric_color} ${f.fabric_design} ${metaOf(f.id)?.supplier || ''}`.toLowerCase().includes(q.toLowerCase()));

  const blank = { purchaseDate: workDate, supplier: '', product_category: getConfig('opt_fabric_cats', FABRIC_CATEGORIES)[0], fabric_name: '', fabric_color: '', fabric_design: '', total_quantity: '', unit: 'গজ', unit_price: '', used_quantity: '0', shortage_quantity: '0' };
  const toPayload = (d) => ({
    product_category: d.product_category, fabric_name: d.fabric_name, fabric_color: d.fabric_color, fabric_design: d.fabric_design,
    total_quantity: num(d.total_quantity), unit_price: num(d.unit_price), used_quantity: num(d.used_quantity), shortage_quantity: num(d.shortage_quantity),
  });
  const saveMeta = async (fabricId, d) => {
    const m = metaOf(fabricId);
    const data = { fabricId, supplier: d.supplier, unit: d.unit, purchaseDate: d.purchaseDate };
    if (m) await updateRecord(m._id, data); else await addRecord('fabric_meta', data);
  };

  // colour summary
  const colorMap = {};
  fabricList.forEach(f => {
    const k = `${f.fabric_name}|${f.fabric_color || '—'}`;
    if (!colorMap[k]) colorMap[k] = { name: f.fabric_name, color: f.fabric_color || '—', cat: f.product_category, total: 0, used: 0, lots: 0, value: 0 };
    colorMap[k].total += num(f.total_quantity); colorMap[k].used += num(f.used_quantity); colorMap[k].lots += 1; colorMap[k].value += remOf(f) * num(f.unit_price);
  });
  const colorRows = Object.values(colorMap).sort((a, b) => (b.total - b.used) - (a.total - a.used));
  const cats = [...new Set(fabricList.map(f => f.product_category).filter(Boolean))];

  return (
    <div>
      <PageHead icon={Layers} title="Fabric Stock — কাপড়ের ইনভেন্টরি" sub="কোন কাপড় কবে কোথা থেকে কত গজ এলো, কত ব্যবহার হলো, কোন কালার কত আছে"
        right={<button type="button" className="btn btn-primary" onClick={() => { setTab('stock'); setOpenForm(true); setEditing(null); }}><Plus size={15} /> নতুন কাপড় ক্রয়</button>} />
      <NoticeBoard />
      <AssignedInbox role="fabric_stock" />
      <div className="x-kpis">
        <Kpi tone="blue" icon={TrendingUp} label={`আজ এসেছে (${workDate})`} value={fmtNum(inToday.reduce((a, f) => a + num(f.total_quantity), 0))} sub={`${inToday.length} লট • ${money(inToday.reduce((a, f) => a + valOf(f), 0))}`} />
        <Kpi tone="amber" icon={TrendingDown} label="আজ ব্যবহার" value={fmtNum(usedToday.reduce((a, u) => a + num(u.qty), 0))} sub={`${usedToday.length} এন্ট্রি • ওয়েস্ট ${fmtNum(usedToday.reduce((a, u) => a + num(u.waste), 0))} • ${fmtNum(usedToday.reduce((a, u) => a + num(u.pieces), 0))} পিস`} onClick={() => setTab('use')} />
        <Kpi tone="green" icon={Package} label="বর্তমান স্টক" value={fmtNum(totalQty - totalUsed)} sub={`মোট ক্রয় ${fmtNum(totalQty)} • ব্যবহার ${fmtNum(totalUsed)}`} />
        <Kpi tone="indigo" icon={Calculator} label="স্টকের মূল্য" value={money(remVal)} sub={`মোট ক্রয়মূল্য ${money(totalVal)}`} />
        <Kpi tone="red" icon={AlertTriangle} label="কম / শেষ স্টক" value={`${low.length} লট`} onClick={() => { setTab('stock'); setStF('কম স্টক'); }} />
      </div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'stock', label: 'স্টক তালিকা', icon: Layers, count: fabricList.length },
        { id: 'use', label: 'ব্যবহার এন্ট্রি', icon: TrendingDown },
        { id: 'color', label: 'কাপড় ও কালার অনুযায়ী', icon: BarChart3 },
        { id: 'report', label: 'মাসিক রিপোর্ট (ওয়েস্টেজ)', icon: FileText },
      ]} />
      {tab === 'report' && <FabricMonthReport />}
      {tab === 'stock' && (
        <Card>
          <SectionHead icon={Layers} title="কাপড়ের স্টক ও হিসাব" sub={`${rows.length} টি লট`}
            right={<div className="toolbar">
              <div className="search-box"><Search size={15} /><input className="input" placeholder="নাম / কালার / সাপ্লায়ার..." value={q} onChange={e => setQ(e.target.value)} /></div>
              <select className="input" style={{ width: 130 }} value={catF} onChange={e => setCatF(e.target.value)}><option value="All">সব ক্যাটাগরি</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
              <select className="input" style={{ width: 120 }} value={stF} onChange={e => setStF(e.target.value)}><option value="All">সব স্ট্যাটাস</option><option>পর্যাপ্ত</option><option>কম স্টক</option><option>স্টক শেষ</option></select>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`fabric-stock-${workDate}.csv`,
                ['Purchase Date', 'Supplier', 'Category', 'Fabric', 'Color', 'Design', 'Qty', 'Unit', 'Rate', 'Total Value', 'Used', 'Remaining', 'Shortage', 'Status'],
                rows.map(f => [pDate(f), metaOf(f.id)?.supplier || '', f.product_category, f.fabric_name, f.fabric_color, f.fabric_design, f.total_quantity, metaOf(f.id)?.unit || 'গজ', f.unit_price, valOf(f), f.used_quantity, remOf(f), f.shortage_quantity, stateOf(f)[0]]))}><Download size={14} /> CSV</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOpenForm(!openForm); setEditing(null); }}><Plus size={14} /> নতুন ক্রয়</button>
            </div>} />
          {openForm && !editing && (
            <FabricForm initial={blank} submitLabel="স্টক সেভ করুন" onCancel={() => setOpenForm(false)} onSubmit={async d => {
              if (!window.confirm('কাপড়ের ক্রয় সেভ করবেন? সেভ করার পর আর বদলানো যাবে না।')) return;
              const row = await addFabric(toPayload(d));
              if (row) { await saveMeta(row.id, d); setOpenForm(false); notify('কাপড়ের স্টক সেভ হয়েছে ✓', 'ok'); }
            }} />
          )}
          {editing && (
            <FabricForm key={editing.id} submitLabel="আপডেট করুন" onCancel={() => setEditing(null)}
              initial={{ ...blank, ...editing, purchaseDate: pDate(editing), supplier: metaOf(editing.id)?.supplier || '', unit: metaOf(editing.id)?.unit || 'গজ' }}
              onSubmit={async d => {
                const ok = await updateFabric(editing.id, toPayload(d));
                if (ok) { await saveMeta(editing.id, d); setEditing(null); notify('আপডেট হয়েছে ✓', 'ok'); }
              }} />
          )}
          <div className="table-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}>
            <table className="erp-table">
              <thead><tr><th>ক্রয়ের তারিখ</th><th>সাপ্লায়ার</th><th>ক্যাটাগরি</th><th>কাপড়</th><th>কালার / ডিজাইন</th><th className="num">মোট</th><th className="num">দর</th><th className="num">মূল্য</th><th className="num">ব্যবহৃত</th><th className="num">অবশিষ্ট</th><th>স্ট্যাটাস</th><th className="ta-right">অ্যাকশন</th></tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={12} className="empty">কোনো কাপড় পাওয়া যায়নি</td></tr> : rows.map(f => {
                  const [st, tone] = stateOf(f);
                  const unit = metaOf(f.id)?.unit || 'গজ';
                  return (
                    <tr key={f.id}>
                      <td style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12.5 }}>{pDate(f)}</td>
                      <td style={{ fontSize: 12.5 }}>{metaOf(f.id)?.supplier || '—'}</td>
                      <td>{f.product_category}</td>
                      <td style={{ fontWeight: 700 }}>{f.fabric_name}</td>
                      <td>{f.fabric_color}{f.fabric_design ? ` (${f.fabric_design})` : ''}</td>
                      <td className="num">{fmtNum(f.total_quantity)} {unit}</td>
                      <td className="num">{money(f.unit_price)}</td>
                      <td className="num" style={{ fontWeight: 700, color: 'var(--green)' }}>{money(valOf(f))}</td>
                      <td className="num">{fmtNum(f.used_quantity)}</td>
                      <td className="num" style={{ fontWeight: 800, color: 'var(--primary)' }}>{fmtNum(remOf(f))} {unit}</td>
                      <td><span className={`badge ${tone}`}>{st}</span></td>
                      <td className="ta-right" style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          {isBoss ? <button type="button" className="x-icon-btn red" title="ভুল এন্ট্রি মুছুন (শুধু Boss)" onClick={() => deleteFabric(f.id)}><Trash2 size={13} /></button>
                            : <span className="x-lock"><Lock size={12} /> লক</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {rows.length > 0 && (
                <tfoot><tr>
                  <td colSpan={5}>মোট</td>
                  <td className="num">{fmtNum(rows.reduce((a, f) => a + num(f.total_quantity), 0))}</td><td />
                  <td className="num">{money(rows.reduce((a, f) => a + valOf(f), 0))}</td>
                  <td className="num">{fmtNum(rows.reduce((a, f) => a + num(f.used_quantity), 0))}</td>
                  <td className="num">{fmtNum(rows.reduce((a, f) => a + remOf(f), 0))}</td><td colSpan={2} />
                </tr></tfoot>
              )}
            </table>
          </div>
        </Card>
      )}
      {tab === 'use' && (
        <>
          <Card>
            <SectionHead icon={TrendingDown} title="কাপড় ব্যবহার এন্ট্রি" sub="প্রোডাকশনে কাপড় দিলে এখানে লিখুন — লটের ব্যবহৃত ও অবশিষ্ট অটো আপডেট হবে" />
            <form className="x-form" onSubmit={async e => {
              e.preventDefault();
              const fab = fabricList.find(f => String(f.id) === String(use.fabricId));
              if (!fab || !num(use.qty)) return;
              if (!window.confirm(`${label(fab)} — ${num(use.qty)} গজ ব্যবহার${num(use.waste) ? ` + ${num(use.waste)} গজ ওয়েস্ট` : ''} সেভ করবেন? পরে বদলানো যাবে না।`)) return;
              const ok = await updateFabric(fab.id, { used_quantity: num(fab.used_quantity) + num(use.qty) + num(use.waste) });
              if (ok) {
                await addRecord('fabric_use', { date: use.date, fabricId: fab.id, fabric: label(fab), qty: num(use.qty), waste: num(use.waste), product: use.product, pieces: num(use.pieces), purpose: use.purpose });
                setUse({ ...use, qty: '', waste: '', pieces: '', purpose: '' });
                notify('ব্যবহার এন্ট্রি সেভ হয়েছে ✓', 'ok');
              }
            }}>
              <label className="field"><span>তারিখ</span><input className="input" type="date" value={use.date} onChange={e => setUse({ ...use, date: e.target.value })} /></label>
              <label className="field wide"><span>কোন কাপড় (লট) *</span>
                <select className="input" required value={use.fabricId} onChange={e => setUse({ ...use, fabricId: e.target.value })}>
                  <option value="">— নির্বাচন করুন —</option>
                  {fabricList.filter(f => remOf(f) > 0).map(f => <option key={f.id} value={f.id}>{label(f)} — বাকি {fmtNum(remOf(f))} ({pDate(f)})</option>)}
                </select>
              </label>
              <label className="field"><span>প্রোডাকশনে গেছে (গজ) *</span><input className="input" type="number" step="any" required value={use.qty} onChange={e => setUse({ ...use, qty: e.target.value })} /></label>
              <label className="field"><span>ওয়েস্টেজ (গজ)</span><input className="input" type="number" step="any" value={use.waste} onChange={e => setUse({ ...use, waste: e.target.value })} placeholder="0" /></label>
              <label className="field"><span>কোন প্রোডাক্ট</span>
                <input className="input" list="fab-products" value={use.product} onChange={e => setUse({ ...use, product: e.target.value })} placeholder="যেমন: পাঞ্জাবি" />
                <datalist id="fab-products">{productOpts.map(p => <option key={p} value={p} />)}</datalist>
              </label>
              <label className="field"><span>কত পিস কাটিং / তৈরি</span><input className="input" type="number" value={use.pieces} onChange={e => setUse({ ...use, pieces: e.target.value })} placeholder="0" /></label>
              <label className="field"><span>কোড / নোট</span><input className="input" value={use.purpose} onChange={e => setUse({ ...use, purpose: e.target.value })} placeholder="যেমন: EP-1021" /></label>
              <button type="submit" className="btn btn-primary"><Check size={15} /> সেভ</button>
            </form>
          </Card>
          <RecordManager col="fabric_use" title="ব্যবহারের রেকর্ড" icon={TrendingDown} canEdit={false}
            rowActions={r => !isBoss ? <span className="x-lock"><Lock size={12} /> লক</span> : (
              <button type="button" className="x-icon-btn red" title="ডিলিট (স্টকে ফেরত যাবে)" onClick={async () => {
                if (!window.confirm('এই ব্যবহার এন্ট্রি ডিলিট করলে পরিমাণটা আবার স্টকে যোগ হবে। ডিলিট করবেন?')) return;
                const fab = fabricList.find(f => f.id === r.fabricId);
                if (fab) await updateFabric(fab.id, { used_quantity: Math.max(0, num(fab.used_quantity) - num(r.qty) - num(r.waste)) });
                await deleteRecord(r._id, true);
              }}><Trash2 size={13} /></button>
            )}
            fields={[
              { key: 'date', label: 'তারিখ', type: 'date' },
              { key: 'fabric', label: 'কাপড়', strong: true },
              { key: 'qty', label: 'প্রোডাকশনে (গজ)', type: 'number' },
              { key: 'waste', label: 'ওয়েস্টেজ', type: 'number' },
              { key: 'product', label: 'প্রোডাক্ট' },
              { key: 'pieces', label: 'পিস', type: 'number' },
              { key: 'purpose', label: 'কোড / নোট' },
            ]} />
        </>
      )}
      {tab === 'color' && (
        <Card>
          <SectionHead icon={BarChart3} title="কাপড় ও কালার অনুযায়ী স্টক" sub="একই কাপড়-কালারের সব লট একসাথে" />
          <div className="table-wrap">
            <table className="erp-table">
              <thead><tr><th>কাপড়</th><th>কালার</th><th>ক্যাটাগরি</th><th className="num">লট</th><th className="num">মোট এসেছে</th><th className="num">ব্যবহার</th><th className="num">বাকি</th><th style={{ width: 140 }}>ব্যবহারের হার</th><th className="num">বাকি মূল্য</th></tr></thead>
              <tbody>
                {colorRows.map(r => (
                  <tr key={r.name + r.color}>
                    <td style={{ fontWeight: 700 }}>{r.name}</td><td>{r.color}</td><td>{r.cat}</td>
                    <td className="num">{r.lots}</td><td className="num">{fmtNum(r.total)}</td><td className="num">{fmtNum(r.used)}</td>
                    <td className="num" style={{ fontWeight: 800, color: r.total - r.used <= 0 ? 'var(--red)' : 'var(--primary)' }}>{fmtNum(r.total - r.used)}</td>
                    <td><Progress value={pct(r.used, r.total)} tone="amber" /></td>
                    <td className="num">{money(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
