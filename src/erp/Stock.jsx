import React, { useMemo, useState } from 'react';
import {
  Warehouse, PackageCheck, Store, Scale, Send, Check, ClipboardCheck, Boxes, AlertTriangle, Truck, ShoppingCart, Undo2,
  Plus, Trash2, Search, Download, Settings, Upload, ClipboardList, Factory, X, Layers
} from 'lucide-react';
import {
  useERP, Card, SectionHead, Kpi, PageHead, MiniTabs, Modal, HBars, AssignedInbox, NoticeBoard, ListEditor,
  num, fmtNum, shiftDate, downloadCsv
} from './core.jsx';
import { FAC_PRODUCTS, WH_SHOPS } from './Factory2.jsx';
import {
  NO_SIZE, DEFAULT_SIZES, GOOD, DAMAGED, toLatin, normCode, normInvoice, normSize, sumSizes, cleanSizes, sizeText, sortSizes,
  buildStock, availOf, shortages, parseOrders, checkOrders
} from './stock.js';

const SOURCES = ['Website', 'Facebook', 'WhatsApp', 'Phone Call', 'Daraz', 'অন্যান্য'];
const sizeLabel = (s) => (s === NO_SIZE ? 'সাইজ ছাড়া' : s);
const TYPES = {
  send: ['ফ্যাক্টরি পাঠিয়েছে', 'gray'], receive: ['রিসিভ', 'green'], sale: ['সেল', 'blue'], return: ['রিটার্ন', 'purple'],
  damaged: ['ড্যামেজ রিটার্ন', 'red'], shop: ['শপে গেছে', 'amber'], adjust: ['গুনে বসানো', 'gray'],
};

// =========================================================================
// SHARED DATA
// =========================================================================
export function useWarehouse() {
  const { getRecords, getConfig } = useERP();
  const sends = getRecords('wh_send');
  const recv = getRecords('wh_receive');
  const sales = getRecords('wh_sale');
  const returns = getRecords('wh_return');
  const disp = getRecords('wh_dispatch');
  const adjust = getRecords('wh_adjust');
  const stock = useMemo(() => buildStock({ sends, recv, sales, returns, disp, adjust }), [sends, recv, sales, returns, disp, adjust]);
  const sizeCfg = getConfig('wh_sizes', DEFAULT_SIZES);
  const baseSizes = useMemo(() => [...new Set(sizeCfg.map(normSize))].filter(s => s !== NO_SIZE), [sizeCfg]);
  const low = num(getConfig('wh_low', 10));
  const recvOf = (id) => recv.filter(r => r.sendId === id).reduce((a, r) => a + num(r.qtyReceived), 0);
  const statusOf = (s) => {
    const got = recvOf(s._id);
    if (!recv.some(r => r.sendId === s._id)) return ['রিসিভের অপেক্ষায়', 'amber'];
    if (got === num(s.qty)) return ['পুরো রিসিভ ✓', 'green'];
    if (got < num(s.qty)) return [`কম এসেছে (${fmtNum(num(s.qty) - got)})`, 'red'];
    return [`বেশি এসেছে (${fmtNum(got - num(s.qty))})`, 'purple'];
  };
  const pending = sends.filter(s => !recv.some(r => r.sendId === s._id));
  return { ...stock, sends, recv, disp, recvOf, statusOf, pending, baseSizes, low };
}

// =========================================================================
// SMALL INPUT PIECES
// =========================================================================
// One box per size. `avail` shows how many pieces are left; asking for more turns the box red.
function SizeGrid({ sizes, value, onChange, avail, availLabel = 'আছে', sent, allowZero }) {
  const set = (s, raw) => {
    const d = toLatin(raw).replace(/\D/g, '').slice(0, 6);
    onChange({ ...value, [s]: d });
  };
  return (
    <div className="w-sizes">
      {sizes.map(s => {
        const have = avail ? avail(s) : null;
        const over = have !== null && num(value[s]) > have;
        const diff = sent ? num(value[s]) - num(sent[s]) : 0;
        return (
          <label key={s} className={`w-size ${over || (sent && diff !== 0) ? 'bad' : num(value[s]) > 0 || (allowZero && value[s] !== '' && value[s] !== undefined) ? 'on' : ''}`}>
            <span className="w-size-name">{sizeLabel(s)}</span>
            <input inputMode="numeric" placeholder="0" value={value[s] ?? ''} onChange={e => set(s, e.target.value)} onFocus={e => e.target.select()} aria-label={`${sizeLabel(s)} পিস`} />
            {have !== null && <small>{availLabel} {fmtNum(have)}</small>}
            {sent && <small>{diff === 0 ? `পাঠানো ${fmtNum(sent[s])}` : `${diff > 0 ? '+' : ''}${diff} (পাঠানো ${fmtNum(sent[s])})`}</small>}
          </label>
        );
      })}
      <div className="w-size total"><span className="w-size-name">মোট</span><b>{fmtNum(sumSizes(value))}</b><small>পিস</small></div>
    </div>
  );
}

function ProductSelect({ value, onChange, required }) {
  const { getConfig, setConfig } = useERP();
  const opts = getConfig('fac_products', FAC_PRODUCTS);
  return (
    <select className="input" value={value} required={required} onChange={async e => {
      if (e.target.value !== '__new__') { onChange(e.target.value); return; }
      const nv = (window.prompt('নতুন প্রোডাক্টের নাম লিখুন:') || '').trim();
      if (!nv) return;
      if (!opts.includes(nv)) await setConfig('fac_products', [...opts, nv]);
      onChange(nv);
    }}>
      <option value="">— প্রোডাক্ট —</option>
      {[...new Set([...opts, ...(value ? [value] : [])])].map(o => <option key={o} value={o}>{o}</option>)}
      <option value="__new__">➕ নতুন যোগ করুন…</option>
    </select>
  );
}

const CodeList = ({ rows }) => <datalist id="wh-codes">{rows.map(r => <option key={r.code} value={r.code}>{r.product} • {r.stock} পিস</option>)}</datalist>;
const emptyLine = () => ({ key: Math.random().toString(36).slice(2), code: '', product: '', sizes: {} });

// Code + size lines, used by factory send, invoice sale and shop dispatch.
// mode "out" takes pieces out of stock, so it checks what is available.
function CodeLines({ lines, setLines, w, mode }) {
  const upd = (i, patch) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  return (
    <>
      <CodeList rows={mode === 'out' ? w.rows.filter(r => r.stock > 0) : w.rows} />
      {lines.map((l, i) => {
        const row = w.byCode[normCode(l.code)];
        const unknown = mode === 'out' && l.code.trim() && !row;
        const unsized = mode === 'out' && row && num(row.sizes[NO_SIZE]?.stock) > 0;
        const sizes = sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE && (mode === 'in' || row.sizes[s].stock > 0))], w.baseSizes);
        return (
          <div key={l.key} className="w-line">
            <div className="w-line-top">
              <label className="field"><span>কোড *</span>
                <input className="input w-code" list="wh-codes" required value={l.code} placeholder="যেমন 26-392" autoComplete="off"
                  onChange={e => { const r = w.byCode[normCode(e.target.value)]; upd(i, { code: e.target.value, product: r ? r.product : l.product }); }} />
              </label>
              {mode === 'in'
                ? <label className="field"><span>প্রোডাক্ট *</span><ProductSelect required value={l.product} onChange={v => upd(i, { product: v })} /></label>
                : <div className="w-line-info">{unknown ? <span className="badge red">এই কোড স্টকে নেই</span> : row ? <><span className="badge blue">{row.product || 'প্রোডাক্ট'}</span><span>মোট আছে <b>{fmtNum(row.stock)}</b> পিস</span></> : <span>কোড লিখলে স্টক দেখাবে</span>}</div>}
              {lines.length > 1 && <button type="button" className="x-icon-btn red" title="এই কোড বাদ দিন" onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={14} /></button>}
            </div>
            <SizeGrid sizes={sizes} value={l.sizes} onChange={v => upd(i, { sizes: v })} avail={mode === 'out' && row ? (s => Math.max(0, availOf(w.byCode, l.code, s))) : undefined} />
            {unsized && <div className="w-hint">এই কোডের {fmtNum(row.sizes[NO_SIZE].stock)} পিসের সাইজ লেখা নেই। আগে "স্টক ড্যাশবোর্ড" → "স্টক গুনে বসান" দিয়ে সাইজ ভাগ করুন।</div>}
          </div>
        );
      })}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLines([...lines, emptyLine()])}><Plus size={14} /> আরেকটি কোড</button>
    </>
  );
}

const linesReady = (lines) => lines.every(l => normCode(l.code) && sumSizes(l.sizes) > 0);
const lineItem = (l, w) => ({ code: normCode(l.code), product: w.byCode[normCode(l.code)]?.product || l.product, sizes: cleanSizes(l.sizes) });
const Short = ({ list }) => (list.length ? <div className="w-alert"><AlertTriangle size={15} /> স্টকে এত নেই — {list.map(x => `${x.code} ${sizeLabel(x.size)}: চাই ${x.want}, আছে ${Math.max(0, x.have)}`).join(' • ')}</div> : null);

// Stops a double click from saving the same entry twice
function useBusy() {
  const [busy, setBusy] = useState(false);
  const lock = React.useRef(false);
  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await fn(); } finally { lock.current = false; setBusy(false); }
  };
  return [busy, run];
}

// =========================================================================
// FACTORY SIDE — send finished pieces, size by size
// =========================================================================
export function WarehouseSend() {
  const w = useWarehouse();
  const { workDate, addRecord, deleteRecord, notify, currentUser } = useERP();
  const [lines, setLines] = useState([emptyLine()]);
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const total = lines.reduce((a, l) => a + sumSizes(l.sizes), 0);
  const month = w.sends.filter(s => String(s.date || '').slice(0, 7) === workDate.slice(0, 7));
  const save = (e) => {
    e.preventDefault();
    if (!linesReady(lines)) { notify('প্রতিটা কোডে অন্তত একটা সাইজের পিস লিখুন'); return; }
    if (!window.confirm(`${lines.length} কোডের মোট ${fmtNum(total)} পিস ওয়্যারহাউসে পাঠানো হলো — সেভ করবেন? পরে বদলানো যাবে না।`)) return;
    run(async () => {
      const left = [...lines];
      for (const l of lines) {
        const sizes = cleanSizes(l.sizes);
        const ok = await addRecord('wh_send', { date: workDate, code: normCode(l.code), product: l.product, sizes, qty: sumSizes(sizes), note, by: currentUser.name });
        if (!ok) { setLines(left); return; }
        left.shift();
      }
      notify(`${fmtNum(total)} পিস পাঠানো হয়েছে — ওয়্যারহাউস এখন রিসিভ করবে ✓`, 'ok');
      setLines([emptyLine()]); setNote('');
    });
  };
  return (
    <>
      <Card>
        <SectionHead icon={Send} title="ওয়্যারহাউসে মাল পাঠান" sub="কোড লিখুন, তারপর কোন সাইজ কত পিস — বারকোড লাগবে না" />
        <form onSubmit={save}>
          <CodeLines lines={lines} setLines={setLines} w={w} mode="in" />
          <div className="w-foot">
            <label className="field" style={{ flex: 1 }}><span>নোট / কার্টন নম্বর</span><input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary" disabled={busy || !total}><Send size={15} /> {fmtNum(total)} পিস পাঠালাম</button>
          </div>
        </form>
      </Card>
      <Card>
        <SectionHead icon={Truck} title={`এই মাসে পাঠানো (${workDate.slice(0, 7)})`} sub="ওয়্যারহাউস রিসিভ করলে স্ট্যাটাস নিজে বদলাবে" />
        <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}>
          <table className="erp-table">
            <thead><tr><th>তারিখ</th><th>কোড</th><th>প্রোডাক্ট</th><th>সাইজ</th><th className="num">পাঠানো</th><th className="num">রিসিভ</th><th>স্ট্যাটাস</th><th>নোট</th>{currentUser.isBoss && <th />}</tr></thead>
            <tbody>{month.length === 0 ? <tr><td colSpan={9} className="empty">এই মাসে এখনও কিছু পাঠানো হয়নি</td></tr> : month.map(s => (
              <tr key={s._id}><td>{s.date}</td><td className="w-codecell">{normCode(s.code)}</td><td>{s.product}</td><td>{s.sizes ? <SizeBadges sizes={s.sizes} /> : '—'}</td>
                <td className="num">{fmtNum(s.qty)}</td><td className="num">{fmtNum(w.recvOf(s._id))}</td><td><span className={`badge ${w.statusOf(s)[1]}`}>{w.statusOf(s)[0]}</span></td><td>{s.note}</td>
                {currentUser.isBoss && <td className="ta-right"><button type="button" className="x-icon-btn red" title="ভুল এন্ট্রি মুছুন (শুধু Boss)" onClick={() => deleteRecord(s._id)}><Trash2 size={14} /></button></td>}</tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <StockReconcile />
    </>
  );
}

const SizeBadges = ({ sizes }) => <span className="w-badges">{sortSizes(Object.keys(cleanSizes(sizes))).map(s => <span key={s}><i>{sizeLabel(s)}</i>{fmtNum(cleanSizes(sizes)[s])}</span>)}</span>;

// =========================================================================
// RECEIVE
// =========================================================================
function ReceiveBox({ s, w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const sent = s.sizes ? cleanSizes(s.sizes) : null;
  const sizes = sent ? sortSizes([...w.baseSizes, ...Object.keys(sent)], w.baseSizes) : w.baseSizes;
  const [q, setQ] = useState(() => (sent ? Object.fromEntries(Object.entries(sent).map(([k, v]) => [k, String(v)])) : {}));
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const total = sumSizes(q);
  const diff = total - num(s.qty);
  return (
    <form className="w-recv" onSubmit={e => {
      e.preventDefault();
      if (!total) { notify('কোন সাইজ কত পিস পেয়েছেন লিখুন'); return; }
      if (!window.confirm(`কোড ${normCode(s.code)}: ${fmtNum(total)} পিস (${sizeText(cleanSizes(q))}) রিসিভ করবেন?${diff ? `\n\n⚠ পাঠানোর সাথে ${Math.abs(diff)} পিস ${diff < 0 ? 'কম' : 'বেশি'}।` : ''}`)) return;
      run(async () => {
        const ok = await addRecord('wh_receive', { sendId: s._id, date: workDate, code: normCode(s.code), product: s.product, qtySent: num(s.qty), sizes: cleanSizes(q), qtyReceived: total, note, by: currentUser.name });
        if (ok) notify(`কোড ${normCode(s.code)}: ${fmtNum(total)} পিস স্টকে যোগ হয়েছে ✓`, 'ok');
      });
    }}>
      <div className="w-recv-head">
        <div><b className="w-code-big">{normCode(s.code)}</b> <span className="badge blue">{s.product}</span></div>
        <span>ফ্যাক্টরি পাঠিয়েছে <b>{fmtNum(s.qty)}</b> পিস • {s.date}{s.note ? ` • ${s.note}` : ''}</span>
      </div>
      {!sent && <div className="w-hint">এই চালানে সাইজ লেখা ছিল না — গুনে সাইজ অনুযায়ী লিখুন।</div>}
      <SizeGrid sizes={sizes} value={q} onChange={setQ} sent={sent} />
      <div className="w-foot">
        <label className="field" style={{ flex: 1 }}><span>মন্তব্য</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="যেমন: ২ পিস ড্যামেজ" /></label>
        <button type="submit" className={`btn ${diff ? 'btn-dark' : 'btn-primary'}`} disabled={busy || !total}><Check size={15} /> {diff ? `${fmtNum(total)} পিস রিসিভ (${diff > 0 ? '+' : ''}${diff})` : `পুরো ${fmtNum(total)} পিস পেয়েছি`}</button>
      </div>
    </form>
  );
}

// =========================================================================
// SALE — one invoice, or many at once
// =========================================================================
function SaleOne({ w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [invoice, setInvoice] = useState('');
  const [source, setSource] = useState(SOURCES[0]);
  const [lines, setLines] = useState([emptyLine()]);
  const [busy, run] = useBusy();
  const invRef = React.useRef(null);
  const inv = normInvoice(invoice);
  const dup = inv && w.invoices[inv];
  const short = shortages(w.byCode, lines.filter(l => w.byCode[normCode(l.code)]));
  const unknown = lines.some(l => normCode(l.code) && !w.byCode[normCode(l.code)]);
  const total = lines.reduce((a, l) => a + sumSizes(l.sizes), 0);
  const save = (e) => {
    e.preventDefault();
    if (!linesReady(lines)) { notify('কোড আর সাইজের পিস লিখুন'); return; }
    run(async () => {
      const ok = await addRecord('wh_sale', { date: workDate, source, qty: total, orders: [{ invoice: inv, items: lines.map(l => lineItem(l, w)) }], by: currentUser.name });
      if (!ok) return;
      notify(`ইনভয়েস ${inv}: ${fmtNum(total)} পিস স্টক থেকে মাইনাস হয়েছে ✓`, 'ok');
      setInvoice(''); setLines([emptyLine()]);
      if (invRef.current) invRef.current.focus();
    });
  };
  return (
    <form onSubmit={save}>
      <div className="w-two">
        <label className="field"><span>ইনভয়েস / অর্ডার নম্বর *</span><input ref={invRef} className="input w-code" required value={invoice} onChange={e => setInvoice(e.target.value)} placeholder="যেমন 10452" autoComplete="off" /></label>
        <label className="field"><span>কোথা থেকে অর্ডার</span><select className="input" value={source} onChange={e => setSource(e.target.value)}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label>
      </div>
      {dup && <div className="w-alert"><AlertTriangle size={15} /> ইনভয়েস {inv} {dup.date} তারিখে আগেই মাইনাস হয়েছে — আবার দেওয়া যাবে না</div>}
      <CodeLines lines={lines} setLines={setLines} w={w} mode="out" />
      <Short list={short} />
      <div className="w-foot end"><button type="submit" className="btn btn-primary" disabled={busy || !!dup || unknown || short.length > 0 || !total}><ShoppingCart size={15} /> {fmtNum(total)} পিস মাইনাস করুন</button></div>
    </form>
  );
}

const STATE = { ok: ['মাইনাস হবে', 'green'], dup: ['আগেই হয়েছে', 'gray'], skip: ['বাদ', 'gray'], short: ['স্টক কম', 'red'], bad: ['ঠিক করুন', 'amber'] };
function SaleMany({ w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [text, setText] = useState('');
  const [source, setSource] = useState(SOURCES[0]);
  const [busy, run] = useBusy();
  const known = w.rows.map(r => r.code);
  const allSizes = sortSizes([...w.baseSizes, ...w.rows.flatMap(r => Object.keys(r.sizes))], w.baseSizes).filter(s => s !== NO_SIZE);
  const orders = useMemo(() => (text.trim() ? checkOrders(parseOrders(text, { known, sizes: allSizes }), w) : []), [text, w.byCode]); // eslint-disable-line
  const good = orders.filter(o => o.state === 'ok');
  const pcs = good.reduce((a, o) => a + o.items.reduce((b, i) => b + sumSizes(i.sizes), 0), 0);
  const readFile = async (file) => {
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) { notify('Excel ফাইল খুলে সব সিলেক্ট করে কপি করুন, তারপর নিচের ঘরে পেস্ট করুন'); return; }
    setText(await file.text());
  };
  return (
    <div>
      <div className="w-two">
        <label className="field"><span>কোথা থেকে অর্ডার</span><select className="input" value={source} onChange={e => setSource(e.target.value)}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="btn btn-ghost w-file"><Upload size={15} /> CSV ফাইল দিন<input type="file" accept=".csv,.txt,.tsv,.xls,.xlsx" onChange={e => { readFile(e.target.files[0]); e.target.value = ''; }} /></label>
      </div>
      <label className="field"><span>দোকানের সফটওয়্যার বা Excel থেকে অর্ডারের সারি কপি করে এখানে পেস্ট করুন</span>
        <textarea className="input w-paste" rows={7} value={text} onChange={e => setText(e.target.value)} placeholder={'প্রতি লাইনে: ইনভয়েস  কোড  সাইজ  পিস\n\n10452  26-392  M 2\n10453  26-392  L 1  XL 1\n10454  17526  XXL 1'} /></label>
      {orders.length > 0 && (
        <>
          <div className="w-sumline"><span className="badge green">{good.length} অর্ডার মাইনাস হবে</span>
            {['short', 'bad', 'dup', 'skip'].map(k => { const c = orders.filter(o => o.state === k).length; return c ? <span key={k} className={`badge ${STATE[k][1]}`}>{c} টি: {STATE[k][0]}</span> : null; })}</div>
          <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="erp-table"><thead><tr><th>ইনভয়েস</th><th>কোড ও সাইজ</th><th>অবস্থা</th></tr></thead>
              <tbody>{orders.map((o, i) => (
                <tr key={i}><td className="w-codecell">{o.invoice || '—'}</td>
                  <td>{o.items.length ? o.items.map(it => <div key={it.code} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 2 }}><b>{it.code}</b><SizeBadges sizes={it.sizes} /></div>) : <span style={{ color: 'var(--muted)', fontSize: 12 }}>{o.raw[0].slice(0, 90)}</span>}</td>
                  <td><span className={`badge ${STATE[o.state][1]}`}>{STATE[o.state][0]}</span>{o.state !== 'ok' && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>{o.why}</div>}</td></tr>
              ))}</tbody></table>
          </div>
        </>
      )}
      <div className="w-foot end">
        {text && <button type="button" className="btn btn-ghost" onClick={() => setText('')}><X size={15} /> মুছুন</button>}
        <button type="button" className="btn btn-primary" disabled={busy || !good.length} onClick={() => {
          if (!window.confirm(`${good.length} টি অর্ডারের মোট ${fmtNum(pcs)} পিস স্টক থেকে মাইনাস করবেন?`)) return;
          run(async () => {
            const ok = await addRecord('wh_sale', { date: workDate, source, qty: pcs, orders: good.map(o => ({ invoice: o.invoice, items: o.items.map(i => ({ code: i.code, product: w.byCode[i.code]?.product || '', sizes: i.sizes })) })), by: currentUser.name });
            if (ok) { notify(`${good.length} অর্ডারের ${fmtNum(pcs)} পিস মাইনাস হয়েছে ✓`, 'ok'); if (good.length === orders.length) setText(''); }
          });
        }}><ShoppingCart size={15} /> {fmtNum(good.length)} অর্ডার • {fmtNum(pcs)} পিস মাইনাস করুন</button>
      </div>
    </div>
  );
}

function SaleTab({ w }) {
  const { workDate } = useERP();
  const [many, setMany] = useState(false);
  const today = w.moves.filter(m => m.type === 'sale' && m.date === workDate);
  return (
    <>
      <Card>
        <SectionHead icon={ShoppingCart} title="অনলাইন অর্ডার — স্টক থেকে মাইনাস" sub="ইনভয়েস দেখে কোড ও সাইজ দিন। একই ইনভয়েস দুইবার মাইনাস হবে না।"
          right={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" className={`x-chip ${!many ? 'on' : ''}`} onClick={() => setMany(false)}>একটা ইনভয়েস</button><button type="button" className={`x-chip ${many ? 'on' : ''}`} onClick={() => setMany(true)}>একসাথে অনেক অর্ডার</button></div>} />
        {many ? <SaleMany w={w} /> : <SaleOne w={w} />}
      </Card>
      <MoveTable title={`আজকের সেল (${workDate})`} moves={today} empty="আজ এখনও কোনো অর্ডার মাইনাস হয়নি" />
    </>
  );
}

// =========================================================================
// RETURN
// =========================================================================
function ReturnTab({ w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [invoice, setInvoice] = useState('');
  const [code, setCode] = useState('');
  const [val, setVal] = useState({});
  const [cond, setCond] = useState(GOOD);
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const inv = normInvoice(invoice);
  const found = inv ? w.invoices[inv] : null;
  const remain = (it) => Object.fromEntries(Object.entries(it.sizes).map(([s, v]) => [s, v - num(it.back[s])]).filter(([, v]) => v > 0));
  const save = (c, product, sizes) => run(async () => {
    const clean = cleanSizes(sizes);
    const qty = sumSizes(clean);
    if (!qty) { notify('কোন সাইজ কত পিস ফেরত এসেছে লিখুন'); return; }
    const ok = await addRecord('wh_return', { date: workDate, invoice: inv, code: normCode(c), product, sizes: clean, qty, condition: cond, note, by: currentUser.name });
    if (!ok) return;
    notify(cond === GOOD ? `${normCode(c)}: ${fmtNum(qty)} পিস আবার স্টকে যোগ হয়েছে ✓` : `${normCode(c)}: ${fmtNum(qty)} পিস ড্যামেজ হিসেবে লেখা হয়েছে (স্টকে যোগ হয়নি)`, 'ok');
    setVal({}); setCode(''); setNote('');
  });
  const row = w.byCode[normCode(code)];
  const setLine = (k, v) => setVal({ ...val, [k]: v });
  const today = w.moves.filter(m => (m.type === 'return' || m.type === 'damaged') && m.date === workDate);
  return (
    <>
      <Card>
        <SectionHead icon={Undo2} title="রিটার্ন — স্টকে আবার প্লাস" sub="ইনভয়েস নম্বর দিলে কী কী গেছে নিজে দেখাবে। নম্বর না থাকলে কোড দিয়ে দিন।" />
        <div className="w-two">
          <label className="field"><span>ইনভয়েস নম্বর</span><input className="input w-code" value={invoice} onChange={e => { setInvoice(e.target.value); setVal({}); }} placeholder="যেমন 10452" autoComplete="off" /></label>
          <div className="field"><span>মালের অবস্থা</span><div style={{ display: 'flex', gap: 8 }}>{[[GOOD, '✓ ভালো — স্টকে যোগ হবে'], [DAMAGED, '✕ ড্যামেজ — যোগ হবে না']].map(([k, l]) => <button key={k} type="button" className={`x-chip ${cond === k ? 'on' : ''}`} onClick={() => setCond(k)}>{l}</button>)}</div></div>
          <label className="field"><span>নোট</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="ফেরতের কারণ" /></label>
        </div>
        {found ? found.items.map((it, i) => {
          const left = remain(it);
          const sizes = sortSizes(Object.keys(left), w.baseSizes);
          const over = sizes.some(s => num(val[i]?.[s]) > left[s]);
          return (
            <div key={i} className="w-line">
              <div className="w-recv-head"><div><b className="w-code-big">{it.code}</b> <span className="badge blue">{it.product}</span></div><span>{found.date} তারিখে গেছে: {sizeText(it.sizes)}</span></div>
              {sizes.length === 0 ? <div className="w-hint ok">এই কোডের সব পিস আগেই ফেরত নেওয়া হয়েছে ✓</div> : (
                <>
                  <SizeGrid sizes={sizes} value={val[i] || {}} onChange={v => setLine(i, v)} avail={s => left[s]} availLabel="গেছে" />
                  <div className="w-foot end">
                    <button type="button" className="btn btn-ghost" onClick={() => setLine(i, Object.fromEntries(sizes.map(s => [s, String(left[s])])))}>সব পিস ফেরত</button>
                    <button type="button" className="btn btn-primary" disabled={busy || over || !sumSizes(val[i])} onClick={() => save(it.code, it.product, val[i])}><Undo2 size={15} /> {fmtNum(sumSizes(val[i]))} পিস {cond === GOOD ? 'স্টকে যোগ করুন' : 'ড্যামেজ লিখুন'}</button>
                  </div>
                </>
              )}
            </div>
          );
        }) : (
          <div className="w-line">
            {inv && <div className="w-hint">ইনভয়েস {inv} এই সিস্টেমে মাইনাস করা নেই — কোড দিয়ে রিটার্ন নিতে পারেন।</div>}
            <CodeList rows={w.rows} />
            <div className="w-line-top">
              <label className="field"><span>কোড</span><input className="input w-code" list="wh-codes" value={code} onChange={e => setCode(e.target.value)} placeholder="যেমন 26-392" autoComplete="off" /></label>
              <div className="w-line-info">{row ? <><span className="badge blue">{row.product}</span><span>এখন আছে <b>{fmtNum(row.stock)}</b> পিস</span></> : code.trim() ? <span className="badge red">এই কোড স্টকে নেই</span> : null}</div>
            </div>
            <SizeGrid sizes={sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE)], w.baseSizes)} value={val.code || {}} onChange={v => setLine('code', v)} />
            <div className="w-foot end"><button type="button" className="btn btn-primary" disabled={busy || !row || !sumSizes(val.code)} onClick={() => save(code, row.product, val.code)}><Undo2 size={15} /> {fmtNum(sumSizes(val.code))} পিস {cond === GOOD ? 'স্টকে যোগ করুন' : 'ড্যামেজ লিখুন'}</button></div>
          </div>
        )}
      </Card>
      <MoveTable title={`আজকের রিটার্ন (${workDate})`} moves={today} empty="আজ কোনো রিটার্ন নেই" />
    </>
  );
}

// =========================================================================
// SHOP DISPATCH
// =========================================================================
function ShopTab({ w }) {
  const { addRecord, notify, currentUser, workDate, getConfig, setConfig } = useERP();
  const shops = getConfig('wh_shops', WH_SHOPS);
  const [shop, setShop] = useState(shops[0] || '');
  const [takenBy, setTakenBy] = useState('');
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [busy, run] = useBusy();
  const short = shortages(w.byCode, lines.filter(l => w.byCode[normCode(l.code)]));
  const unknown = lines.some(l => normCode(l.code) && !w.byCode[normCode(l.code)]);
  const total = lines.reduce((a, l) => a + sumSizes(l.sizes), 0);
  const month = workDate.slice(0, 7);
  const per = {};
  w.disp.filter(d => String(d.date || '').slice(0, 7) === month).forEach(d => { per[d.shop || '—'] = (per[d.shop || '—'] || 0) + num(d.qty); });
  const shopRows = Object.entries(per).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  return (
    <>
      <Card>
        <SectionHead icon={Store} title="শপে / হেড অফিসে পাঠানো" sub="কোন শপে কোন কোডের কোন সাইজ কত পিস গেল — স্টক নিজে কমবে" />
        <form onSubmit={e => {
          e.preventDefault();
          if (!linesReady(lines)) { notify('কোড আর সাইজের পিস লিখুন'); return; }
          if (!window.confirm(`${shop}-এ মোট ${fmtNum(total)} পিস পাঠানো হলো — সেভ করবেন?`)) return;
          run(async () => {
            const left = [...lines];
            for (const l of lines) {
              const it = lineItem(l, w);
              const ok = await addRecord('wh_dispatch', { date: workDate, ...it, qty: sumSizes(it.sizes), shop, takenBy, remarks, by: currentUser.name });
              if (!ok) { setLines(left); return; }
              left.shift();
            }
            notify(`${shop}: ${fmtNum(total)} পিস পাঠানো হয়েছে ✓`, 'ok');
            setLines([emptyLine()]); setTakenBy(''); setRemarks('');
          });
        }}>
          <div className="w-two">
            <label className="field"><span>কোথায় গেল *</span>
              <select className="input" required value={shop} onChange={async e => {
                if (e.target.value !== '__new__') { setShop(e.target.value); return; }
                const nv = (window.prompt('নতুন শপের নাম লিখুন:') || '').trim();
                if (!nv) return;
                if (!shops.includes(nv)) await setConfig('wh_shops', [...shops, nv]);
                setShop(nv);
              }}>{[...new Set([...shops, shop])].filter(Boolean).map(s => <option key={s}>{s}</option>)}<option value="__new__">➕ নতুন যোগ করুন…</option></select></label>
            <label className="field"><span>কে নিয়ে গেল</span><input className="input" value={takenBy} onChange={e => setTakenBy(e.target.value)} /></label>
            <label className="field"><span>রিমার্কস</span><input className="input" value={remarks} onChange={e => setRemarks(e.target.value)} /></label>
          </div>
          <CodeLines lines={lines} setLines={setLines} w={w} mode="out" />
          <Short list={short} />
          <div className="w-foot end"><button type="submit" className="btn btn-primary" disabled={busy || unknown || short.length > 0 || !total}><Store size={15} /> {fmtNum(total)} পিস পাঠালাম</button></div>
        </form>
      </Card>
      {shopRows.length > 0 && <Card><SectionHead icon={Store} title="এই মাসে কোন শপে কত পিস গেছে" /><HBars rows={shopRows} valueFmt={v => `${fmtNum(v)} পিস`} /></Card>}
      <MoveTable title="এই মাসে শপে পাঠানো" moves={w.moves.filter(m => m.type === 'shop' && String(m.date || '').slice(0, 7) === month)} empty="এই মাসে শপে কিছু যায়নি" />
    </>
  );
}

// =========================================================================
// HISTORY
// =========================================================================
function MoveTable({ title, moves, empty, icon = ClipboardCheck, right, height = 420 }) {
  const { currentUser, deleteRecord, getRecords, updateRecord } = useERP();
  // A pasted batch holds many invoices in one entry: remove only the chosen invoice
  const remove = async (m) => {
    if (m.type === 'sale') {
      const rec = getRecords('wh_sale').find(r => r._id === m.id);
      const rest = (rec?.orders || []).filter(o => normInvoice(o.invoice) !== m.invoice);
      if (rest.length) {
        if (!window.confirm(`ইনভয়েস ${m.invoice} মুছবেন? পিসগুলো আবার স্টকে ফিরে আসবে।`)) return;
        await updateRecord(m.id, { orders: rest, qty: rest.reduce((a, o) => a + o.items.reduce((b, i) => b + sumSizes(i.sizes), 0), 0) });
        return;
      }
    }
    deleteRecord(m.id);
  };
  const shown = moves.slice(0, 300);
  return (
    <Card>
      <SectionHead icon={icon} title={title} sub={`${fmtNum(moves.length)} টি এন্ট্রি${new Set(moves.map(m => m.type)).size === 1 ? ` • ${fmtNum(moves.reduce((a, m) => a + m.qty, 0))} পিস` : ''}${moves.length > 300 ? ' • শেষ ৩০০টি দেখানো হচ্ছে, সব পেতে CSV নিন' : ''}`} right={right} />
      <div className="table-wrap" style={{ maxHeight: height, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead><tr><th>তারিখ</th><th>ধরন</th><th>কোড</th><th>সাইজ</th><th className="num">পিস</th><th>ইনভয়েস / কোথায়</th><th>নোট</th><th>কে</th>{currentUser.isBoss && <th />}</tr></thead>
          <tbody>{shown.length === 0 ? <tr><td colSpan={9} className="empty">{empty || 'কোনো এন্ট্রি নেই'}</td></tr> : shown.map((m, i) => (
            <tr key={`${m.id}-${i}`}>
              <td style={{ whiteSpace: 'nowrap' }}>{m.date}</td><td><span className={`badge ${TYPES[m.type][1]}`}>{TYPES[m.type][0]}</span></td>
              <td className="w-codecell">{m.code}<small>{m.product}</small></td><td><SizeBadges sizes={m.sizes} /></td>
              <td className="num" style={{ fontWeight: 800, color: m.dir * m.qty > 0 ? 'var(--green)' : m.dir * m.qty < 0 ? 'var(--red)' : 'var(--muted)' }}>{m.dir * m.qty > 0 ? '+' : ''}{fmtNum(m.dir ? m.dir * m.qty : m.qty)}</td>
              <td>{m.invoice ? `#${m.invoice}` : m.shop || ''}{m.source ? <small className="w-sub">{m.source}</small> : null}</td><td>{m.note}</td><td>{m.by}</td>
              {currentUser.isBoss && <td className="ta-right"><button type="button" className="x-icon-btn red" title="ভুল এন্ট্রি মুছুন (শুধু Boss)" onClick={() => remove(m)}><Trash2 size={14} /></button></td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}

function HistoryTab({ w }) {
  const { workDate } = useERP();
  const [scope, setScope] = useState('month');
  const [type, setType] = useState('all');
  const [q, setQ] = useState('');
  const s = normCode(q);
  const moves = w.moves.filter(m => m.type !== 'send')
    .filter(m => scope === 'all' || (scope === 'day' ? m.date === workDate : String(m.date || '').slice(0, 7) === workDate.slice(0, 7)))
    .filter(m => type === 'all' || m.type === type)
    .filter(m => !s || m.code.includes(s) || (m.invoice || '').includes(s) || normCode(m.product).includes(s) || normCode(m.shop).includes(s));
  return (
    <MoveTable title="সব এন্ট্রির হিস্ট্রি" moves={moves} height={600} right={
      <div className="toolbar">
        <div className="search-box"><Search size={15} /><input className="input" placeholder="কোড বা ইনভয়েস..." value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="input" style={{ width: 150 }} value={type} onChange={e => setType(e.target.value)}><option value="all">সব ধরন</option>{Object.entries(TYPES).filter(([k]) => k !== 'send').map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select className="input" style={{ width: 120 }} value={scope} onChange={e => setScope(e.target.value)}><option value="day">এই দিন</option><option value="month">এই মাস</option><option value="all">সব</option></select>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`stock-history-${workDate}.csv`, ['Date', 'Type', 'Code', 'Product', 'Sizes', 'Pieces', 'Invoice', 'Shop', 'Source', 'Note', 'By'], moves.map(m => [m.date, TYPES[m.type][0], m.code, m.product, sizeText(m.sizes), m.dir ? m.dir * m.qty : m.qty, m.invoice, m.shop, m.source, m.note, m.by]))}><Download size={14} /> CSV</button>
      </div>} />
  );
}

// =========================================================================
// COUNT — opening stock, or correcting to what is really on the shelf
// =========================================================================
function CountModal({ w, initialCode = '', onClose }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const fill = (c) => { const r = w.byCode[normCode(c)]; return r ? Object.fromEntries(Object.entries(r.sizes).filter(([, v]) => v.stock).map(([s, v]) => [s, String(Math.max(0, v.stock))])) : {}; };
  const [code, setCode] = useState(initialCode);
  const [product, setProduct] = useState(w.byCode[normCode(initialCode)]?.product || '');
  const [val, setVal] = useState(() => fill(initialCode));
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const row = w.byCode[normCode(code)];
  const sizes = sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE || row.sizes[s].stock !== 0)], w.baseSizes);
  const delta = {};
  sizes.forEach(s => { const d = num(val[s]) - num(row?.sizes[s]?.stock); if (d) delta[s] = d; });
  const net = sumSizes(delta);
  return (
    <Modal wide title="স্টক গুনে বসান" sub="তাকে এখন আসলে যত পিস আছে সেটাই লিখুন — পুরোনো স্টক তোলা বা গরমিল ঠিক করার জন্য" onClose={onClose}>
      <form onSubmit={e => {
        e.preventDefault();
        if (!Object.keys(delta).length) { notify('কোনো পরিবর্তন নেই'); return; }
        if (!window.confirm(`কোড ${normCode(code)}: স্টক ${fmtNum(row?.stock || 0)} → ${fmtNum((row?.stock || 0) + net)} পিস হবে। সেভ করবেন?`)) return;
        run(async () => {
          const ok = await addRecord('wh_adjust', { date: workDate, code: normCode(code), product: row?.product || product, sizes: delta, qty: net, note: note || (row ? 'গুনে মিলানো' : 'ওপেনিং স্টক'), by: currentUser.name });
          if (ok) { notify(`কোড ${normCode(code)} — স্টক আপডেট হয়েছে ✓`, 'ok'); if (initialCode) onClose(); else { setCode(''); setVal({}); setNote(''); } }
        });
      }}>
        <CodeList rows={w.rows} />
        <div className="w-two">
          <label className="field"><span>কোড *</span><input className="input w-code" list="wh-codes" required value={code} onChange={e => { const was = row; const r = w.byCode[normCode(e.target.value)]; setCode(e.target.value); if (r) { setVal(fill(e.target.value)); setProduct(r.product); } else if (was) setVal({}); }} placeholder="যেমন 26-392" autoComplete="off" /></label>
          <label className="field"><span>প্রোডাক্ট *</span>{row && row.product ? <input className="input" value={row.product} disabled /> : <ProductSelect required value={product} onChange={setProduct} />}</label>
          <label className="field"><span>কারণ</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder={row ? 'গুনে মিলানো' : 'ওপেনিং স্টক'} /></label>
        </div>
        {row && num(row.sizes[NO_SIZE]?.stock) > 0 && <div className="w-hint">{fmtNum(row.sizes[NO_SIZE].stock)} পিসের সাইজ লেখা নেই। "সাইজ ছাড়া" ঘরে 0 দিয়ে বাকি ঘরে সাইজ অনুযায়ী পিস লিখুন।</div>}
        <SizeGrid sizes={sizes} value={val} onChange={setVal} allowZero />
        <div className="w-foot end">
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>{Object.keys(delta).length ? `পরিবর্তন: ${Object.entries(delta).map(([s, v]) => `${sizeLabel(s)} ${v > 0 ? '+' : ''}${v}`).join(', ')}` : 'কোনো পরিবর্তন নেই'}</span>
          <button type="submit" className="btn btn-primary" disabled={busy || !Object.keys(delta).length}><Check size={15} /> স্টক সেভ করুন</button>
        </div>
      </form>
    </Modal>
  );
}

// =========================================================================
// DASHBOARD
// =========================================================================
const FLOW = [
  ['received', 'ওয়্যারহাউস পেয়েছে', PackageCheck, '#16A34A'], ['sold', 'অনলাইনে সেল', ShoppingCart, '#2563EB'],
  ['shop', 'শপে গেছে', Store, '#D97706'], ['returned', 'রিটার্ন যোগ', Undo2, '#7C3AED'],
];

function CodeModal({ code, w, onClose, onCount }) {
  const r = w.byCode[code];
  if (!r) return null;
  const sizes = sortSizes(Object.keys(r.sizes).filter(s => s !== NO_SIZE || r.sizes[s].received || r.sizes[s].stock), w.baseSizes);
  const lines = [['sent', 'ফ্যাক্টরি পাঠিয়েছে'], ['received', 'ওয়্যারহাউস পেয়েছে'], ['adjusted', 'গুনে বসানো'], ['sold', 'সেল (−)'], ['shop', 'শপে গেছে (−)'], ['returned', 'রিটার্ন (+)'], ['damaged', 'ড্যামেজ রিটার্ন']].filter(([k]) => r[k] || sizes.some(s => r.sizes[s][k]));
  const moves = w.moves.filter(m => m.code === code);
  return (
    <Modal wide title={`কোড ${code} — ${r.product || 'প্রোডাক্ট'}`} sub={`এখন আছে ${fmtNum(r.stock)} পিস • মোট উঠেছে ${fmtNum(r.base)} পিসের ${r.left}%`} onClose={onClose}>
      <div className="table-wrap" style={{ marginBottom: 14 }}>
        <table className="erp-table"><thead><tr><th />{sizes.map(s => <th key={s} className="num">{sizeLabel(s)}</th>)}<th className="num">মোট</th></tr></thead>
          <tbody>{lines.map(([k, l]) => <tr key={k}><td>{l}</td>{sizes.map(s => <td key={s} className="num">{fmtNum(r.sizes[s][k])}</td>)}<td className="num"><b>{fmtNum(r[k])}</b></td></tr>)}</tbody>
          <tfoot><tr><td>এখন আছে</td>{sizes.map(s => <td key={s} className="num">{fmtNum(r.sizes[s].stock)}</td>)}<td className="num">{fmtNum(r.stock)}</td></tr></tfoot></table>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}><button type="button" className="btn btn-ghost btn-sm" onClick={() => onCount(code)}><Scale size={14} /> গুনে মিলান</button></div>
      <div className="w-ledger">{moves.slice(0, 60).map((m, i) => (
        <div key={i}><span className={`badge ${TYPES[m.type][1]}`}>{TYPES[m.type][0]}</span><span>{m.date}</span><SizeBadges sizes={m.sizes} /><span className="w-grow">{[m.invoice && `#${m.invoice}`, m.shop, m.note].filter(Boolean).join(' • ')}</span>
          <b style={{ color: m.dir * m.qty > 0 ? 'var(--green)' : m.dir * m.qty < 0 ? 'var(--red)' : 'var(--muted)' }}>{m.dir * m.qty > 0 ? '+' : ''}{fmtNum(m.dir ? m.dir * m.qty : m.qty)}</b></div>
      ))}{moves.length > 60 && <div>বাকি {moves.length - 60} টি এন্ট্রি "হিস্ট্রি" ট্যাবে</div>}</div>
    </Modal>
  );
}

function StockBoard({ w }) {
  const { getConfig, setConfig } = useERP();
  const [q, setQ] = useState('');
  const [product, setProduct] = useState('');
  const [only, setOnly] = useState('all');
  const [open, setOpen] = useState(null);
  const [count, setCount] = useState(null);
  const [editSizes, setEditSizes] = useState(false);
  const live = w.rows.filter(r => r.base || r.stock || r.sold || r.shop || r.returned);
  const tot = (k) => live.reduce((a, r) => a + r[k], 0);
  const cats = Object.values(live.reduce((m, r) => { const k = r.product || 'অন্যান্য'; m[k] = m[k] || { name: k, stock: 0, codes: 0, base: 0 }; m[k].stock += r.stock; m[k].base += r.base; m[k].codes += 1; return m; }, {})).sort((a, b) => b.stock - a.stock);
  const lowSizes = (r) => Object.entries(r.sizes).filter(([s, v]) => s !== NO_SIZE && (v.received || v.adjusted || v.sold) && v.stock <= w.low).map(([s]) => s);
  const s = normCode(q);
  const rows = live.filter(r => (!product || (r.product || 'অন্যান্য') === product) && (!s || r.code.includes(s) || normCode(r.product).includes(s)))
    .filter(r => (only === 'low' ? lowSizes(r).length > 0 : only === 'out' ? r.stock <= 0 : true));
  const cols = sortSizes([...w.baseSizes, ...live.flatMap(r => Object.keys(r.sizes).filter(x => r.sizes[x].stock))], w.baseSizes);
  const cell = (r, c) => {
    const v = r.sizes[c];
    if (!v || (c === NO_SIZE && !v.stock) || (!v.received && !v.adjusted && !v.sold && !v.returned && !v.shop && !v.stock)) return <span className="w-cell none">·</span>;
    return <span className={`w-cell ${v.stock <= 0 ? 'out' : c !== NO_SIZE && v.stock <= w.low ? 'low' : ''}`}>{fmtNum(v.stock)}</span>;
  };
  return (
    <>
      <div className="w-hero">
        <div className="w-hero-main"><span>এখন ওয়্যারহাউসে আছে</span><b>{fmtNum(tot('stock'))}<small> পিস</small></b>
          <div className="w-meter"><i style={{ width: `${Math.max(0, Math.min(100, tot('base') ? (tot('stock') / tot('base')) * 100 : 0))}%` }} /></div>
          <span>মোট ওঠা {fmtNum(tot('base'))} পিসের {tot('base') ? Math.round((tot('stock') / tot('base')) * 100) : 0}% • {live.filter(r => r.stock > 0).length} কোড</span></div>
        <div className="w-flow">{[...FLOW, ...(tot('adjusted') ? [['adjusted', 'গুনে বসানো', Scale, '#475569']] : [])].map(([k, l, Icon, c]) => <div key={k} style={{ '--k': c }}><Icon size={17} /><b>{fmtNum(tot(k))}</b><span>{l}</span></div>)}</div>
      </div>
      {cats.length > 1 && <div className="w-cats">
        <button type="button" className={!product ? 'on' : ''} onClick={() => setProduct('')}><span>সব প্রোডাক্ট</span><b>{fmtNum(tot('stock'))}</b><small>{live.length} কোড</small></button>
        {cats.map(c => <button key={c.name} type="button" className={product === c.name ? 'on' : ''} onClick={() => setProduct(product === c.name ? '' : c.name)}><span>{c.name}</span><b>{fmtNum(c.stock)}</b><small>{c.codes} কোড</small></button>)}
      </div>}
      <Card>
        <SectionHead icon={Boxes} title="কোড ও সাইজ অনুযায়ী স্টক" sub={`কোডে ক্লিক করলে পুরো হিসাব • হলুদ = ${w.low} বা কম • লাল = শেষ`} right={
          <div className="toolbar">
            <div className="search-box"><Search size={15} /><input className="input" placeholder="কোড খুঁজুন..." value={q} onChange={e => setQ(e.target.value)} /></div>
            <select className="input" style={{ width: 130 }} value={only} onChange={e => setOnly(e.target.value)}><option value="all">সব কোড</option><option value="low">কম স্টক</option><option value="out">শেষ</option></select>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCount('')}><Scale size={14} /> স্টক গুনে বসান</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditSizes(true)}><Settings size={14} /> সাইজ</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
              const v = window.prompt('কত পিস বা তার কম হলে "কম স্টক" দেখাবে?', String(getConfig('wh_low', 10)));
              if (v === null) return;
              const x = parseInt(toLatin(v), 10);
              if (x >= 0) setConfig('wh_low', x);
            }}><AlertTriangle size={14} /> সীমা {w.low}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv('stock.csv', ['Code', 'Product', ...cols.map(c => (c === NO_SIZE ? 'No size' : c)), 'Stock', 'Total in', 'Sold', 'Returned', 'To shops', 'Left %'], rows.map(r => [r.code, r.product, ...cols.map(c => r.sizes[c]?.stock || 0), r.stock, r.base, r.sold, r.returned, r.shop, r.left]))}><Download size={14} /> CSV</button>
          </div>} />
        <div className="table-wrap" style={{ maxHeight: 620, overflowY: 'auto' }}>
          <table className="erp-table w-stock">
            <thead><tr><th>কোড</th>{cols.map(c => <th key={c} className="w-c">{sizeLabel(c)}</th>)}<th className="num">মোট আছে</th><th style={{ minWidth: 130 }}>কত % আছে</th><th className="num">সেল</th><th className="num">রিটার্ন</th><th className="num">শপে</th></tr></thead>
            <tbody>{rows.length === 0 ? <tr><td colSpan={cols.length + 6} className="empty">{live.length ? 'এই খোঁজে কিছু মেলেনি' : 'এখনও স্টক নেই — ফ্যাক্টরির মাল রিসিভ করুন, অথবা "স্টক গুনে বসান" দিয়ে পুরোনো স্টক তুলুন'}</td></tr> : rows.map(r => (
              <tr key={r.code} className="w-row" tabIndex={0} onClick={() => setOpen(r.code)} onKeyDown={e => { if (e.key === 'Enter') setOpen(r.code); }}>
                <td className="w-codecell">{r.code}<small>{r.product}</small></td>
                {cols.map(c => <td key={c} className="w-c">{cell(r, c)}</td>)}
                <td className="num w-total">{fmtNum(r.stock)}</td>
                <td><div className="w-left"><div><i className={r.left <= 15 ? 'red' : r.left <= 40 ? 'amber' : ''} style={{ width: `${Math.max(0, Math.min(100, r.left))}%` }} /></div><span>{r.left}%</span></div></td>
                <td className="num">{fmtNum(r.sold)}</td><td className="num">{fmtNum(r.returned)}</td><td className="num">{fmtNum(r.shop)}</td>
              </tr>
            ))}</tbody>
            {rows.length > 1 && <tfoot><tr><td>{rows.length} কোড</td>{cols.map(c => <td key={c} className="w-c">{fmtNum(rows.reduce((a, r) => a + num(r.sizes[c]?.stock), 0))}</td>)}<td className="num">{fmtNum(rows.reduce((a, r) => a + r.stock, 0))}</td><td /><td className="num">{fmtNum(rows.reduce((a, r) => a + r.sold, 0))}</td><td className="num">{fmtNum(rows.reduce((a, r) => a + r.returned, 0))}</td><td className="num">{fmtNum(rows.reduce((a, r) => a + r.shop, 0))}</td></tr></tfoot>}
          </table>
        </div>
      </Card>
      <StockReconcile />
      {open && <CodeModal code={open} w={w} onClose={() => setOpen(null)} onCount={c => { setOpen(null); setCount(c); }} />}
      {count !== null && <CountModal key={count} w={w} initialCode={count} onClose={() => setCount(null)} />}
      {editSizes && <ListEditor configKey="wh_sizes" defaults={DEFAULT_SIZES} title="সাইজ লিস্ট" onClose={() => setEditSizes(false)} />}
    </>
  );
}

// Factory sent vs warehouse received, per code
export function StockReconcile() {
  const w = useWarehouse();
  const rows = w.rows.filter(r => r.sent || r.received);
  const waiting = {};
  w.pending.forEach(s => { const k = normCode(s.code); waiting[k] = (waiting[k] || 0) + num(s.qty); });
  return (
    <Card>
      <SectionHead icon={Factory} title="ফ্যাক্টরি পাঠিয়েছে বনাম ওয়্যারহাউস পেয়েছে" sub="প্রতিটা কোডে কত পাঠানো হয়েছে আর কত হাতে এসেছে"
        right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv('stock-reconcile.csv', ['Code', 'Product', 'Factory sent', 'Warehouse received', 'Waiting', 'Difference', 'Shops'], rows.map(r => [r.code, r.product, r.sent, r.received, waiting[r.code] || 0, r.diff + (waiting[r.code] || 0), Object.entries(r.shops).map(([s, q]) => `${s}:${q}`).join(' | ')]))}><Download size={14} /> CSV</button>} />
      <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead><tr><th>কোড</th><th className="num">ফ্যাক্টরি পাঠিয়েছে</th><th className="num">ওয়্যারহাউস পেয়েছে</th><th>মিল</th><th>কোন শপে কত</th></tr></thead>
          <tbody>{rows.length === 0 ? <tr><td colSpan={5} className="empty">এখনও কোনো মাল পাঠানো হয়নি</td></tr> : rows.map(r => {
            const wait = waiting[r.code] || 0;
            const d = r.diff + wait; // pieces still on the way are not a mismatch
            return (
              <tr key={r.code}><td className="w-codecell">{r.code}<small>{r.product}</small></td><td className="num">{fmtNum(r.sent)}</td><td className="num">{fmtNum(r.received)}</td>
                <td><span className="w-badges">{d === 0 ? (!wait && <span className="badge green">মিলেছে ✓</span>) : <span className="badge red">{d > 0 ? `${fmtNum(d)} বেশি` : `${fmtNum(-d)} কম`}</span>}{wait > 0 && <span className="badge amber">{fmtNum(wait)} রিসিভের অপেক্ষায়</span>}</span></td>
                <td>{Object.entries(r.shops).map(([s, q]) => <span key={s} className="badge gray" style={{ marginRight: 4 }}>{s}: {fmtNum(q)}</span>)}</td></tr>
            );
          })}</tbody>
        </table>
      </div>
    </Card>
  );
}

// =========================================================================
// WAREHOUSE PAGE (own login)
// =========================================================================
export function WarehouseDesk() {
  const { workDate } = useERP();
  const w = useWarehouse();
  const [tab, setTab] = useState('stock');
  const day = (type, d = workDate) => w.moves.filter(m => m.type === type && m.date === d).reduce((a, m) => a + m.qty, 0);
  const week = (type) => Array.from({ length: 7 }, (_, i) => day(type, shiftDate(workDate, i - 6)));
  const invToday = Object.values(w.invoices).filter(i => i.date === workDate).length;
  const lowCount = w.rows.reduce((a, r) => a + Object.entries(r.sizes).filter(([s, v]) => s !== NO_SIZE && (v.received || v.adjusted || v.sold) && v.stock <= w.low).length, 0);
  return (
    <div>
      <PageHead icon={Warehouse} title="Warehouse — স্টক কন্ট্রোল" sub="রিসিভ করলে যোগ, ইনভয়েসে মাইনাস, রিটার্নে আবার যোগ — কোড ও সাইজ অনুযায়ী, বারকোড ছাড়া" />
      <NoticeBoard />
      <AssignedInbox role="warehouse" />
      <div className="x-kpis">
        <Kpi tone="amber" icon={Truck} label="রিসিভের অপেক্ষায়" value={`${w.pending.length} চালান`} sub={`${fmtNum(w.pending.reduce((a, s) => a + num(s.qty), 0))} পিস`} onClick={() => setTab('receive')} />
        <Kpi tone="green" icon={PackageCheck} label="আজ রিসিভ" value={`${fmtNum(day('receive'))} পিস`} spark={week('receive')} onClick={() => setTab('receive')} />
        <Kpi tone="blue" icon={ShoppingCart} label="আজ সেল" value={`${fmtNum(day('sale'))} পিস`} sub={`${fmtNum(invToday)} ইনভয়েস`} spark={week('sale')} onClick={() => setTab('sale')} />
        <Kpi tone="purple" icon={Undo2} label="আজ রিটার্ন" value={`${fmtNum(day('return'))} পিস`} sub={day('damaged') ? `ড্যামেজ ${fmtNum(day('damaged'))}` : undefined} onClick={() => setTab('return')} />
        <Kpi tone="red" icon={Layers} label="কম / শেষ সাইজ" value={fmtNum(lowCount)} sub={`${w.low} পিস বা কম`} onClick={() => setTab('stock')} />
      </div>
      <MiniTabs value={tab} onChange={setTab} tabs={[
        { id: 'stock', label: 'স্টক ড্যাশবোর্ড', icon: Boxes },
        { id: 'receive', label: 'রিসিভ করুন', icon: PackageCheck, count: w.pending.length },
        { id: 'sale', label: 'অর্ডার / সেল', icon: ShoppingCart },
        { id: 'return', label: 'রিটার্ন', icon: Undo2 },
        { id: 'shop', label: 'শপে পাঠানো', icon: Store },
        { id: 'history', label: 'হিস্ট্রি', icon: ClipboardList },
      ]} />
      {tab === 'stock' && <StockBoard w={w} />}
      {tab === 'receive' && (
        <>
          <Card>
            <SectionHead icon={PackageCheck} title="ফ্যাক্টরি থেকে আসা মাল" sub="গুনে মিললে এক ক্লিকে রিসিভ। কম-বেশি হলে সংখ্যা বদলে দিন — ফ্যাক্টরি সাথে সাথে দেখতে পাবে।" />
            {w.pending.length === 0 ? <div className="x-empty">সব চালান রিসিভ করা হয়েছে ✓</div> : w.pending.map(s => <ReceiveBox key={s._id} s={s} w={w} />)}
          </Card>
          <MoveTable title="এই মাসের রিসিভ" moves={w.moves.filter(m => m.type === 'receive' && String(m.date || '').slice(0, 7) === workDate.slice(0, 7))} empty="এই মাসে কিছু রিসিভ হয়নি" />
        </>
      )}
      {tab === 'sale' && <SaleTab w={w} />}
      {tab === 'return' && <ReturnTab w={w} />}
      {tab === 'shop' && <ShopTab w={w} />}
      {tab === 'history' && <HistoryTab w={w} />}
    </div>
  );
}

export const STOCK_CSS = `
  .w-hero { display: grid; grid-template-columns: minmax(240px, 1fr) minmax(0, 1.9fr); gap: 22px; align-items: center; margin-bottom: 16px; padding: 22px 24px; border-radius: 20px; color: #fff; background: linear-gradient(125deg, #0A1830 0%, #13305E 65%, #1D4ED8 135%); box-shadow: 0 24px 48px -28px rgba(10,24,48,.8); }
  .w-hero-main > span { font-size: 13px; color: #BFD0EA; }
  .w-hero-main > b { display: block; font-family: var(--font-num); font-size: 42px; line-height: 1.15; font-weight: 800; font-variant-numeric: tabular-nums; }
  .w-hero-main small { font-size: 16px; font-weight: 600; color: #BFD0EA; }
  .w-meter { height: 8px; border-radius: 8px; background: rgba(255,255,255,.16); overflow: hidden; margin: 8px 0; }
  .w-meter i { display: block; height: 100%; border-radius: 8px; background: #4ADE80; transition: width .5s var(--ease); }
  .w-flow { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; }
  .w-flow > div { background: #fff; color: #0F172A; border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
  .w-flow svg { color: var(--k); }
  .w-flow b { font-family: var(--font-num); font-size: 22px; font-variant-numeric: tabular-nums; }
  .w-flow span { font-size: 12px; font-weight: 600; color: #475569; }
  .w-cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; margin-bottom: 18px; }
  .w-cats button { text-align: left; font-family: inherit; cursor: pointer; background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 10px 14px; display: flex; flex-direction: column; color: var(--text-strong); transition: border-color .15s, box-shadow .15s; }
  .w-cats button:hover { border-color: #93B4F8; }
  .w-cats button.on { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(37,99,235,.18); background: var(--primary-soft); }
  .w-cats span { font-size: 12.5px; font-weight: 700; }
  .w-cats b { font-family: var(--font-num); font-size: 20px; font-variant-numeric: tabular-nums; }
  .w-cats small { font-size: 11.5px; color: var(--muted); }
  .w-codecell { font-weight: 800; color: var(--text-strong) !important; font-family: var(--font-num); white-space: nowrap; }
  .w-codecell small, .w-sub { display: block; font-size: 11.5px; font-weight: 500; color: var(--muted); }
  .w-stock th:first-child, .w-stock td:first-child { position: sticky; left: 0; z-index: 1; background: #fff; }
  .w-stock thead th:first-child { z-index: 3; background: #F8FAFC; }
  .w-stock tfoot td:first-child { background: #F8FAFC; }
  .w-stock .w-c { text-align: center; padding-left: 6px; padding-right: 6px; }
  .w-row { cursor: pointer; }
  .w-row:hover td:first-child { background: #F4F8FF; }
  .w-row:focus-visible { outline: 3px solid rgba(59,130,246,.45); outline-offset: -3px; }
  .w-cell { display: inline-block; min-width: 46px; padding: 5px 8px; border-radius: 8px; background: #ECFDF3; color: #14602F; font-weight: 800; font-family: var(--font-num); }
  .w-cell.low { background: #FEF3C7; color: #8A4B08; }
  .w-cell.out { background: #FEE2E2; color: #A11919; }
  .w-cell.none { background: transparent; color: #94A3B8; }
  .w-total { font-size: 16px; font-weight: 800; color: var(--primary) !important; }
  .w-left { display: flex; align-items: center; gap: 8px; }
  .w-left > div { flex: 1; height: 7px; border-radius: 7px; background: #E8EDF4; overflow: hidden; }
  .w-left i { display: block; height: 100%; border-radius: 7px; background: #16A34A; }
  .w-left i.amber { background: #D97706; } .w-left i.red { background: #DC2626; }
  .w-left span { width: 40px; text-align: right; font-size: 12.5px; font-weight: 700; font-family: var(--font-num); }
  .w-line, .w-recv { border: 1px solid var(--border); background: var(--surface-sunken); border-radius: 14px; padding: 14px; margin-bottom: 12px; }
  .w-recv { background: #FFFCF3; border-color: #F6D68B; }
  .w-line-top { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; }
  .w-line-top .field { width: 200px; }
  .w-line-info { flex: 1; min-width: 160px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; min-height: 40px; color: var(--muted); }
  .w-line-info b { color: var(--text-strong); font-family: var(--font-num); }
  .w-code { font-weight: 800; font-family: var(--font-num); }
  .w-code-big { font-size: 19px; font-family: var(--font-num); color: var(--text-strong); margin-right: 4px; }
  .w-recv-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; color: var(--text); margin-bottom: 12px; }
  .w-sizes { display: flex; flex-wrap: wrap; gap: 10px; }
  .w-size { width: 92px; border: 1px solid #D9E1EB; border-radius: 12px; background: #fff; padding: 8px 6px; text-align: center; display: flex; flex-direction: column; align-items: center; transition: border-color .15s, box-shadow .15s; }
  .w-size:focus-within { border-color: #3B82F6; box-shadow: 0 0 0 4px rgba(59,130,246,.15); }
  .w-size-name { font-size: 12.5px; font-weight: 800; color: #475569; }
  .w-size input { width: 100%; border: 0; outline: 0; background: transparent; text-align: center; font-size: 22px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); padding: 2px 0; }
  .w-size input::placeholder { color: #B6C2D1; }
  .w-size small { font-size: 11px; color: var(--muted); }
  .w-size.on { border-color: #86B0FB; background: #F5F9FF; }
  .w-size.bad { border-color: #F08A8A; background: #FFF6F6; } .w-size.bad small { color: var(--red); font-weight: 700; }
  .w-size.total { background: #0F2547; border-color: #0F2547; justify-content: center; } .w-size.total span, .w-size.total small { color: #BFD0EA; } .w-size.total b { color: #fff; font-size: 22px; font-family: var(--font-num); }
  .w-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 12px; align-items: end; }
  .w-two .input, .w-line-top .input, .w-foot .input { height: 42px; padding-top: 0; padding-bottom: 0; }
  .w-foot { display: flex; gap: 12px; align-items: flex-end; margin-top: 14px; flex-wrap: wrap; }
  .w-foot.end { justify-content: flex-end; align-items: center; }
  .w-foot .btn:disabled { opacity: .45; cursor: not-allowed; }
  .w-alert { display: flex; gap: 8px; align-items: center; margin: 10px 0; padding: 10px 12px; border-radius: 10px; background: var(--red-soft); border: 1px solid #F5C2C2; color: var(--red); font-size: 13px; font-weight: 600; }
  .w-alert svg { flex-shrink: 0; }
  .w-hint { margin: 10px 0; padding: 9px 12px; border-radius: 10px; background: #FFFBEB; border: 1px solid #FDE68A; color: #854D0E; font-size: 12.5px; font-weight: 600; }
  .w-hint.ok { background: #F0FDF4; border-color: #BBF7D0; color: #166534; }
  .w-badges { display: inline-flex; flex-wrap: wrap; gap: 4px; }
  .w-badges > span:not(.badge) { display: inline-flex; gap: 5px; font-size: 12px; font-weight: 800; font-family: var(--font-num); background: #F1F5F9; border-radius: 7px; padding: 2px 7px; color: var(--text-strong); }
  .w-badges i { font-style: normal; font-weight: 600; color: var(--muted); }
  .w-paste { font-family: ui-monospace, Consolas, monospace; font-size: 13px; line-height: 1.6; resize: vertical; }
  .w-file { position: relative; overflow: hidden; cursor: pointer; } .w-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .w-file:focus-within { outline: 3px solid rgba(59,130,246,.45); outline-offset: 2px; }
  .w-sumline { display: flex; gap: 6px; flex-wrap: wrap; margin: 12px 0 8px; }
  .w-ledger { max-height: 300px; overflow-y: auto; } .w-ledger > div { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 2px; border-bottom: 1px solid #EEF2F7; font-size: 12.5px; }
  .w-grow { flex: 1; color: var(--muted); }
  @media (max-width: 900px) { .w-hero { grid-template-columns: 1fr; padding: 18px; } .w-size { width: calc(33.33% - 7px); } .w-line-top .field { width: 100%; } .w-foot .btn { width: 100%; } }
`;
