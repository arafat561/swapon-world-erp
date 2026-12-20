import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Warehouse, PackageCheck, Store, Send, Check, ClipboardCheck, Boxes, AlertTriangle, Truck, ShoppingCart, Undo2,
  Plus, Trash2, Search, Download, Settings, Upload, ClipboardList, Factory, X, Gift, ChevronDown, ArrowRight, Ban, Pencil, Building2, Hand, Printer, Barcode, FileText, ArrowLeft, Shirt, LayoutGrid
} from 'lucide-react';
import { useERP, Card, SectionHead, Modal, AssignedInbox, NoticeBoard, num, fmtNum, shiftDate, downloadCsv } from './core.jsx';
import { FAC_PRODUCTS, WH_SHOPS } from './Factory2.jsx';
import {
  BRANDS, brandOf, NO_SIZE, DEFAULT_SIZES, GOOD, DAMAGED, toLatin, normCode, normInvoice, normSize, sumSizes, cleanSizes, sizeText, sortSizes,
  buildBrands, sellPrice, groupMoves, availOf, shortages, parseOrders, checkOrders, dayOrders, idleDays, guessCategory, CATEGORY_EN, COURIERS
} from './stock.js';
import { PAPERS, A4_LABELS, labelsPage, printPage, requisitionPage } from './labels.js';

const SOURCES = ['Website', 'Facebook', 'WhatsApp', 'Phone Call', 'Daraz', 'Other'];
const OFFICE_KINDS = ['Model shoot', 'Photo shoot', 'Video / Reels', 'Display', 'Meeting', 'Other'];
const OTHER_KINDS = ['Boss guest', 'Gift', 'Staff', 'Sample / Photo shoot', 'Damaged / Lost', 'Other'];
export const sizeLabel = (s) => (s === NO_SIZE ? 'No size' : s);
const TYPES = {
  send: ['Factory sent', 'gray'], receive: ['Received', 'green'], sale: ['Sale', 'blue'], cancel: ['Order cancelled', 'green'], return: ['Return', 'purple'],
  damaged: ['Damaged return', 'red'], shop: ['To shop', 'amber'], office: ['Head office', 'purple'], officeBack: ['Back from office', 'green'], other: ['Others', 'gray'], adjust: ['Set by hand', 'gray'],
};
// Saved values stay as they are in the database (the factory pages use them in Bangla); only this page shows them in English
const ENGLISH = {
  ...CATEGORY_EN,
  'মিরপুর শপ': 'Mirpur Shop', 'হেড অফিস': 'Head Office', 'দিনাজপুর শপ': 'Dinajpur Shop', 'সিলেট শপ': 'Sylhet Shop',
  'গুনে মিলানো': 'Set by hand', 'ওপেনিং স্টক': 'Opening stock', 'অন্যান্য': 'Other',
};
// Compare in one Unicode form: the same Bangla letter can be typed two ways (য়)
const ENGLISH_NFC = Object.fromEntries(Object.entries(ENGLISH).map(([k, v]) => [k.normalize('NFC'), v]));
export const en = (v) => ENGLISH_NFC[String(v || '').normalize('NFC')] || v || '';
export const pName = (v) => en(v) || 'Uncategorised';
export const codesText = (n) => `${fmtNum(n)} ${n === 1 ? 'code' : 'codes'}`;
export const pcs = (n) => `${fmtNum(n)} pcs`;
export const tk = (n) => `৳${fmtNum(n)}`;

// =========================================================================
// SHARED DATA
// =========================================================================
export function useWarehouse() {
  const { getRecords, getConfig } = useERP();
  const sends = getRecords('wh_send');
  const recv = getRecords('wh_receive');
  const sales = getRecords('wh_sale');
  const cancels = getRecords('wh_cancel');
  const returns = getRecords('wh_return');
  const disp = getRecords('wh_dispatch');
  const others = getRecords('wh_other');
  const office = getRecords('wh_office');
  const officeBack = getRecords('wh_office_back');
  const adjust = getRecords('wh_adjust');
  const items = getRecords('wh_item');
  const requisitions = getRecords('wh_requisition');
  const data = useMemo(() => ({ sends, recv, sales, cancels, returns, disp, others, office, officeBack, adjust, items, requisitions }), [sends, recv, sales, cancels, returns, disp, others, office, officeBack, adjust, items, requisitions]);
  const brands = useMemo(() => buildBrands(data), [data]);
  const sizeCfg = getConfig('wh_sizes', DEFAULT_SIZES);
  const baseSizes = useMemo(() => [...new Set(sizeCfg.map(normSize))].filter(s => s !== NO_SIZE), [sizeCfg]);
  const low = num(getConfig('wh_low', 10));
  // Categories always come in the order of the category list, so Panjabi never mixes with Jacket
  const catList = getConfig('fac_products', FAC_PRODUCTS).map(en);
  const catRank = (p) => { const i = catList.indexOf(en(p)); return i < 0 ? catList.length : i; };
  const byCategory = (a, b) => catRank(a.product) - catRank(b.product) || pName(a.product).localeCompare(pName(b.product)) || String(a.code).localeCompare(String(b.code), 'en', { numeric: true });
  const gotSend = new Set(recv.map(r => r.sendId));
  const recvOf = (id) => recv.filter(r => r.sendId === id).reduce((a, r) => a + num(r.qtyReceived), 0);
  const statusOf = (s) => {
    if (!gotSend.has(s._id)) return ['Waiting', 'amber'];
    const d = recvOf(s._id) - num(s.qty);
    return d === 0 ? ['Received in full ✓', 'green'] : d < 0 ? [`${fmtNum(-d)} short`, 'red'] : [`${fmtNum(d)} extra`, 'purple'];
  };
  const pending = sends.filter(s => !gotSend.has(s._id));
  const of = (brand) => ({ ...brands[brand], data, brand, byCategory, baseSizes, low, pending: pending.filter(s => brandOf(s) === brand) });
  return { of, sends, recvOf, statusOf };
}

// Counts a number up or down to its new value
function useCountUp(value) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    if (start === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return undefined; }
    const t0 = performance.now();
    let raf;
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 700));
      const v = Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      from.current = v; setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}
export const Count = ({ value }) => <span aria-label={fmtNum(value)}>{fmtNum(useCountUp(value))}</span>;

// Stops a double click from saving the same entry twice
function useBusy() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await fn(); } finally { lock.current = false; setBusy(false); }
  };
  return [busy, run];
}

// =========================================================================
// SMALL INPUT PIECES
// =========================================================================
// One box per size. `avail` shows how many pieces are left; asking for more turns the box red.
function SizeGrid({ sizes, value, onChange, avail, availLabel = 'have', sent, allowZero, signed, soft }) {
  const set = (s, raw) => { const t = toLatin(raw); onChange({ ...value, [s]: (signed && t.trim().startsWith('-') ? '-' : '') + t.replace(/\D/g, '').slice(0, 6) }, s); };
  return (
    <div className="w-sizes">
      {sizes.map(s => {
        const have = avail ? avail(s) : null;
        const over = have !== null && num(value[s]) > have;
        const diff = sent ? num(value[s]) - num(sent[s]) : 0;
        return (
          <label key={s} className={`w-size ${over && soft ? 'soft' : over || (sent && diff !== 0) ? 'bad' : num(value[s]) > 0 || (allowZero && value[s] !== '' && value[s] !== undefined) ? 'on' : ''}`}>
            <span className="w-size-name">{sizeLabel(s)}</span>
            <input inputMode="numeric" placeholder="0" value={value[s] ?? ''} onChange={e => set(s, e.target.value)} onFocus={e => e.target.select()} aria-label={`${sizeLabel(s)} pieces`} />
            {have !== null && <small>{availLabel} {fmtNum(have)}</small>}
            {sent && <small>{diff === 0 ? `sent ${fmtNum(sent[s])}` : `${diff > 0 ? '+' : ''}${diff} (sent ${fmtNum(sent[s])})`}</small>}
          </label>
        );
      })}
      <div className="w-size total"><span className="w-size-name">Total</span><b>{fmtNum(sumSizes(value))}</b><small>pcs</small></div>
    </div>
  );
}

// A dropdown whose list can grow from the dropdown itself
function GrowSelect({ value, onChange, required, configKey, defaults, ask, empty }) {
  const { getConfig, setConfig } = useERP();
  const opts = getConfig(configKey, defaults);
  return (
    <select className="input" value={value} required={required} onChange={async e => {
      if (e.target.value !== '__new__') { onChange(e.target.value); return; }
      const nv = (window.prompt(ask) || '').trim();
      if (!nv) return;
      const same = opts.find(o => o === nv || en(o).toLowerCase() === nv.toLowerCase());
      if (!same) await setConfig(configKey, [...opts, nv]);
      onChange(same || nv);
    }}>
      {empty && <option value="">{empty}</option>}
      {[...new Set([...opts, ...(value ? [value] : [])])].map(o => <option key={o} value={o}>{en(o)}</option>)}
      <option value="__new__">+ Add new…</option>
    </select>
  );
}
const ProductSelect = (props) => <GrowSelect {...props} configKey="fac_products" defaults={FAC_PRODUCTS} ask="New category name:" empty="— Category —" />;

const CodeList = ({ rows }) => <datalist id="wh-codes">{rows.map(r => <option key={r.code} value={r.code}>{pName(r.product)} • {r.stock} pcs</option>)}</datalist>;
const emptyLine = (start) => ({ key: Math.random().toString(36).slice(2), code: start?.code || '', product: start?.product || '', sizes: {} });

// Regular and discount price of a code. Both are optional, but a discount must be lower than the regular price.
const percentOf = (regular, discount) => (num(regular) > 0 && num(discount) > 0 ? String(Math.round((1 - num(discount) / num(regular)) * 10000) / 100) : '');
const priceOf = (row) => ({ regular: row?.regular ? String(row.regular) : '', discount: row?.discount ? String(row.discount) : '', percent: percentOf(row?.regular, row?.discount) });
const priceError = (p) => (num(p.percent) >= 100 ? 'The discount must be below 100%' : num(p.percent) > 0 && !num(p.regular) ? 'Enter the regular price first' : '');
// Type the regular price and the percentage; the discount price works itself out
function PriceFields({ value, onChange }) {
  const digits = (raw) => toLatin(raw).replace(/[^\d.]/g, '').slice(0, 9);
  const off = (regular, percent) => (num(regular) > 0 && num(percent) > 0 && num(percent) < 100 ? String(Math.round(num(regular) * (1 - num(percent) / 100))) : '');
  return (
    <>
      <label className="field"><span>Regular price (৳)</span><input className="input w-code" inputMode="decimal" value={value.regular} onChange={e => { const regular = digits(e.target.value); onChange({ ...value, regular, discount: off(regular, value.percent) }); }} placeholder="e.g. 1500" /></label>
      <label className="field"><span>Discount %</span><input className="input w-code" inputMode="decimal" value={value.percent ?? ''} onChange={e => { const percent = digits(e.target.value).slice(0, 5); onChange({ ...value, percent, discount: off(value.regular, percent) }); }} placeholder="e.g. 20" /></label>
      <div className="field"><span>Discount price</span><output className="w-auto">{value.discount ? tk(value.discount) : '—'}</output></div>
    </>
  );
}
function useSavePrice(w) {
  const { addRecord, updateRecord, currentUser, todayStr } = useERP();
  return async (code, p, product) => {
    const row = w.byCode[normCode(code)];
    const next = { regular: num(p.regular), discount: num(p.discount) };
    if (product && product !== row?.product) next.product = product;
    if (next.regular === num(row?.regular) && next.discount === num(row?.discount) && !next.product) return true;
    // The old price is kept with its last day, so reports of earlier days do not change
    const history = [...(row?.history || [])];
    if (row?.price > 0 && (next.discount || next.regular) !== row.price && history[history.length - 1]?.until !== todayStr) history.push({ price: row.price, until: todayStr });
    return row?.itemId ? !!await updateRecord(row.itemId, { ...next, history, by: currentUser.name }) : !!await addRecord('wh_item', { brand: w.brand, code: normCode(code), ...next, by: currentUser.name });
  };
}
const PriceTag = ({ row }) => (row?.regular ? <span className="w-price">{row.discount ? <><s>{tk(row.regular)}</s> <b>{tk(row.discount)}</b></> : <b>{tk(row.regular)}</b>}</span> : null);

// Code + size lines, used wherever pieces are sent or taken out.
// mode "out" takes pieces out of stock, so it checks what is available.
function CodeLines({ lines, setLines, w, mode, prices }) {
  const upd = (i, patch) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  return (
    <>
      <CodeList rows={mode === 'out' ? w.rows.filter(r => r.stock > 0) : w.rows} />
      {lines.map((l, i) => {
        const row = w.byCode[normCode(l.code)];
        const unknown = mode === 'out' && l.code.trim() && !row;
        const unsized = mode !== 'in' && row && num(row.sizes[NO_SIZE]?.stock) > 0;
        const sizes = sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE && (mode !== 'out' || row.sizes[s].stock > 0))], w.baseSizes);
        return (
          <div key={l.key} className="w-line">
            <div className="w-line-top">
              <label className="field"><span>Code *</span>
                <input className="input w-code" list="wh-codes" required value={l.code} placeholder="e.g. 26-392" autoComplete="off"
                  onChange={e => { const r = w.byCode[normCode(e.target.value)]; upd(i, { code: e.target.value, product: r ? r.product : l.product, ...(prices && r ? { price: priceOf(r) } : {}) }); }} />
              </label>
              {mode === 'in' || (mode === 'sale' && l.code.trim() && !row?.product)
                ? <label className="field"><span>Category *</span>{row?.product ? <input className="input" value={pName(row.product)} disabled /> : <ProductSelect required value={l.product} onChange={v => upd(i, { product: v })} />}</label>
                : <div className="w-line-info">{unknown ? <span className="badge red">Not in {w.brand} stock</span> : row ? <><span className="badge blue">{pName(row.product)}</span><span><b>{fmtNum(row.stock)}</b> pcs in stock</span><PriceTag row={row} /></> : <span>Type a code to see its stock</span>}</div>}
              {prices && <PriceFields value={l.price || priceOf(row)} onChange={v => upd(i, { price: v })} />}
              {lines.length > 1 && <button type="button" className="x-icon-btn red" title="Remove this code" onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={14} /></button>}
            </div>
            <SizeGrid sizes={sizes} value={l.sizes} onChange={v => upd(i, { sizes: v })} avail={mode !== 'in' && (row || mode === 'sale') ? (s => availOf(w.byCode, l.code, s)) : undefined} availLabel={unsized ? 'up to' : 'have'} soft={mode === 'sale'} />
            {prices && l.price && priceError(l.price) && <div className="w-alert"><AlertTriangle size={15} /> {priceError(l.price)}</div>}
            {unsized && <div className="w-hint">{pcs(row.sizes[NO_SIZE].stock)} of this code have no size written. When a size runs out, the rest comes from these.</div>}
          </div>
        );
      })}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLines([...lines, emptyLine()])}><Plus size={14} /> Another code</button>
    </>
  );
}

const linesReady = (lines) => lines.every(l => normCode(l.code) && sumSizes(l.sizes) > 0);
const linesTotal = (lines) => lines.reduce((a, l) => a + sumSizes(l.sizes), 0);
const lineItem = (l, w) => ({ code: normCode(l.code), product: w.byCode[normCode(l.code)]?.product || l.product, sizes: cleanSizes(l.sizes) });
const outProblems = (lines, w) => ({
  short: shortages(w.byCode, lines.filter(l => w.byCode[normCode(l.code)])),
  unknown: lines.some(l => normCode(l.code) && !w.byCode[normCode(l.code)]),
});
const Short = ({ list }) => (list.length ? <div className="w-alert"><AlertTriangle size={15} /> Not enough stock — {list.map(x => `${x.code} ${sizeLabel(x.size)}: need ${x.want}, have ${Math.max(0, x.have)}`).join(' • ')}</div> : null);

function SizeBadges({ sizes }) {
  const c = cleanSizes(sizes);
  return <span className="w-badges">{sortSizes(Object.keys(c)).map(s => <span key={s}><i>{sizeLabel(s)}</i>{fmtNum(c[s])}</span>)}</span>;
}

// =========================================================================
// BRAND SWITCH — each shop has its own stock
// =========================================================================
const BrandMark = ({ brand }) => <span className="w-mark">{BRAND_LOOK[brand].logo ? <img src={BRAND_LOOK[brand].logo} alt="" /> : BRAND_LOOK[brand].mark}</span>;
const BRAND_LOOK = { [BRANDS[0]]: { mark: 'SW', cls: 'sw', logo: '/brand/mark-dark.png' }, [BRANDS[1]]: { mark: 'SR', cls: 'sr' } };
function BrandSwitch({ all, value, onChange }) {
  return (
    <div className="w-brands" role="tablist" aria-label="Brand">
      {BRANDS.map(b => {
        const w = all.of(b);
        return (
          <button key={b} type="button" role="tab" aria-selected={value === b} className={`w-brand ${BRAND_LOOK[b].cls} ${value === b ? 'on' : ''}`} onClick={() => onChange(b)}>
            <BrandMark brand={b} />
            <span className="w-brand-name">{b}<small>{codesText(w.rows.filter(r => r.stock > 0).length)} in warehouse{w.pending.length ? ` • ${w.pending.length} waiting to receive` : ''}</small></span>
            <span className="w-brand-qty"><Count value={w.rows.reduce((a, r) => a + r.stock, 0)} /><small>pcs</small></span>
          </button>
        );
      })}
    </div>
  );
}

// =========================================================================
// FACTORY SIDE — send finished pieces, size by size
// =========================================================================
export function WarehouseSend() {
  const all = useWarehouse();
  const { workDate, addRecord, deleteRecord, notify, currentUser } = useERP();
  const [brand, setBrand] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const w = all.of(brand || BRANDS[0]);
  const total = linesTotal(lines);
  const month = all.sends.filter(s => String(s.date || '').slice(0, 7) === workDate.slice(0, 7));
  const save = (e) => {
    e.preventDefault();
    if (!brand) { notify("Choose the brand first: Swapon's World or Stone Rose"); return; }
    if (!linesReady(lines)) { notify('Enter pieces for at least one size of every code'); return; }
    if (!window.confirm(`Send ${pcs(total)} to the ${brand} warehouse? It cannot be changed afterwards.`)) return;
    run(async () => {
      const left = [...lines];
      for (const l of lines) {
        const sizes = cleanSizes(l.sizes);
        const ok = await addRecord('wh_send', { date: workDate, brand, code: normCode(l.code), product: w.byCode[normCode(l.code)]?.product || l.product, sizes, qty: sumSizes(sizes), note, by: currentUser.name });
        if (!ok) { setLines(left); return; }
        left.shift();
      }
      notify(`${pcs(total)} sent — the warehouse can receive it now ✓`, 'ok');
      setLines([emptyLine()]); setNote('');
    });
  };
  return (
    <>
      {BRANDS.map(b => <RequisitionList key={b} w={all.of(b)} title={`To make — ${b}`} openOnly />)}
      <Card>
        <SectionHead icon={Send} title="Send to Warehouse" sub="Pick the brand, type the code, then the pieces of each size — no barcode" />
        <form onSubmit={save}>
          <div className="w-pick">{BRANDS.map(b => <button key={b} type="button" aria-pressed={brand === b} className={`${BRAND_LOOK[b].cls} ${brand === b ? 'on' : ''}`} onClick={() => setBrand(b)}><BrandMark brand={b} />{b}{brand === b && <Check size={16} />}</button>)}</div>
          <CodeLines lines={lines} setLines={setLines} w={w} mode="in" />
          <div className="w-foot">
            <label className="field" style={{ flex: 1 }}><span>Note / carton number</span><input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary" disabled={busy || !total}><Send size={15} /> Send {pcs(total)}</button>
          </div>
        </form>
      </Card>
      <Card>
        <SectionHead icon={Truck} title={`Sent this month (${workDate.slice(0, 7)})`} sub="The status changes by itself when the warehouse receives it" />
        <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}>
          <table className="erp-table">
            <thead><tr><th>Date</th><th>Brand</th><th>Code</th><th>Sizes</th><th className="num">Sent</th><th className="num">Received</th><th>Status</th><th>Note</th>{currentUser.isBoss && <th />}</tr></thead>
            <tbody>{month.length === 0 ? <tr><td colSpan={9} className="empty">Nothing sent this month yet</td></tr> : month.map(s => (
              <tr key={s._id}><td>{s.date}</td><td>{brandOf(s)}</td><td className="w-codecell">{normCode(s.code)}<small>{pName(s.product)}</small></td><td>{s.sizes ? <SizeBadges sizes={s.sizes} /> : '—'}</td>
                <td className="num">{fmtNum(s.qty)}</td><td className="num">{fmtNum(all.recvOf(s._id))}</td><td><span className={`badge ${all.statusOf(s)[1]}`}>{all.statusOf(s)[0]}</span></td><td>{s.note}</td>
                {currentUser.isBoss && <td className="ta-right"><button type="button" className="x-icon-btn red" title="Delete wrong entry (Boss only)" onClick={() => deleteRecord(s._id)}><Trash2 size={14} /></button></td>}</tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      {BRANDS.map(b => <StockReconcile key={b} w={all.of(b)} />)}
    </>
  );
}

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
      if (!window.confirm(`Receive ${pcs(total)} of code ${normCode(s.code)} (${sizeText(cleanSizes(q))})?${diff ? `\n\n⚠ That is ${Math.abs(diff)} pcs ${diff < 0 ? 'less' : 'more'} than the factory sent.` : ''}`)) return;
      run(async () => {
        const ok = await addRecord('wh_receive', { sendId: s._id, date: workDate, brand: w.brand, code: normCode(s.code), product: s.product, qtySent: num(s.qty), sizes: cleanSizes(q), qtyReceived: total, note, by: currentUser.name });
        if (ok) notify(`Code ${normCode(s.code)}: ${pcs(total)} added to stock ✓`, 'ok');
      });
    }}>
      <div className="w-recv-head">
        <div><b className="w-code-big">{normCode(s.code)}</b> <span className="badge blue">{pName(s.product)}</span></div>
        <span>Factory sent <b>{pcs(s.qty)}</b> • {s.date}{s.note ? ` • ${s.note}` : ''}</span>
      </div>
      {!sent && <div className="w-hint">The factory did not write sizes for this one — count and enter each size.</div>}
      <SizeGrid sizes={sizes} value={q} onChange={setQ} sent={sent} />
      <div className="w-foot">
        <label className="field" style={{ flex: 1 }}><span>Comment</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. 2 pcs damaged" /></label>
        <button type="submit" className={`btn ${diff ? 'btn-dark' : 'btn-primary'}`} disabled={busy || !total}><Check size={15} /> {diff ? `Receive ${pcs(total)} (${diff > 0 ? '+' : ''}${diff})` : `All ${pcs(total)} received`}</button>
      </div>
    </form>
  );
}

// =========================================================================
// ORDERS — one invoice, many at once, or a cancelled order
// =========================================================================
function SaleOne({ w, start, onDone }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [invoice, setInvoice] = useState('');
  const [source, setSource] = useState(SOURCES[0]);
  const [courier, setCourier] = useState('');
  const [lines, setLines] = useState([emptyLine(start)]);
  const [busy, run] = useBusy();
  const invRef = useRef(null);
  const inv = normInvoice(invoice);
  const dup = inv && w.invoices[inv] && !w.invoices[inv].cancelled ? w.invoices[inv] : null;
  const short = shortages(w.byCode, lines);
  const make = short.reduce((a, x) => a + x.gap, 0);
  const total = linesTotal(lines);
  const save = (e) => {
    e.preventDefault();
    if (!linesReady(lines)) { notify('Enter the code and the pieces of each size'); return; }
    run(async () => {
      const ok = await addRecord('wh_sale', { date: workDate, brand: w.brand, source, qty: total, orders: [{ invoice: inv, courier, items: lines.map(l => lineItem(l, w)) }], by: currentUser.name });
      if (!ok) return;
      notify(`${inv ? `Invoice ${inv}: ` : ''}${pcs(total - make)} taken out of stock${make ? `, ${pcs(make)} to make` : ''} ✓`, 'ok');
      if (onDone) { onDone(); return; }
      setInvoice(''); setLines([emptyLine()]);
      if (invRef.current) invRef.current.focus();
    });
  };
  return (
    <form onSubmit={save}>
      <div className="w-two">
        <label className="field"><span>Invoice / order number (if any)</span><input ref={invRef} className="input w-code" value={invoice} onChange={e => setInvoice(e.target.value)} placeholder="e.g. 10452" autoComplete="off" /></label>
        <label className="field"><span>Order came from</span><select className="input" value={source} onChange={e => setSource(e.target.value)}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label>
        <CourierSelect value={courier} onChange={setCourier} />
      </div>
      {dup && <div className="w-alert"><AlertTriangle size={15} /> Invoice {inv} was already taken out of stock on {dup.date}</div>}
      <CodeLines lines={lines} setLines={setLines} w={w} mode="sale" />
      {make > 0 && <div className="w-hint"><b>{pcs(total - make)}</b> from stock, <b>{pcs(make)}</b> go to the requisition: {short.filter(x => x.gap).map(x => `${x.code} ${sizeLabel(x.size)} ${x.gap}`).join(', ')}</div>}
      <div className="w-foot end"><button type="submit" className="btn btn-primary" disabled={busy || !!dup || !total}><ShoppingCart size={15} /> Sell {pcs(total)}</button></div>
    </form>
  );
}

const CourierSelect = ({ value, onChange, label = 'Courier' }) => <label className="field"><span>{label}</span><select className="input" value={value} onChange={e => onChange(e.target.value)}><option value="">Choose a courier</option>{[...new Set([...COURIERS, value].filter(Boolean))].map(c => <option key={c}>{c}</option>)}</select></label>;
const STATE = { ok: ['In stock', 'green'], make: ['To make', 'amber'], cancel: ['Will go back to stock', 'purple'], bad: ['Needs fixing', 'red'], wait: ['Not completed yet', 'gray'], dup: ['Already done', 'gray'], skip: ['Skipped', 'gray'] };
function SaleMany({ w }) {
  const { addRecord, notify, currentUser, workDate, getConfig } = useERP();
  const [text, setText] = useState('');
  const [source, setSource] = useState(SOURCES[0]);
  const [courier, setCourier] = useState('');
  const [busy, run] = useBusy();
  const orders = useMemo(() => {
    if (!text.trim()) return [];
    const sizes = [...new Set([...w.baseSizes, ...w.rows.flatMap(r => Object.keys(r.sizes))])].filter(s => s !== NO_SIZE);
    return checkOrders(parseOrders(text, { known: w.rows.map(r => r.code), sizes }), w);
  }, [text, w.byCode]); // eslint-disable-line
  const good = orders.filter(o => o.state === 'ok' || o.state === 'make');
  const make = good.reduce((a, o) => a + o.make, 0);
  const cats = getConfig('fac_products', FAC_PRODUCTS);
  const back = orders.filter(o => o.state === 'cancel');
  const total = good.reduce((a, o) => a + o.items.reduce((b, i) => b + sumSizes(i.sizes), 0), 0);
  const readFile = async (file) => {
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) { notify('Open the Excel file, select all, copy, and paste it in the box below'); return; }
    setText(await file.text());
  };
  const save = () => {
    if (!window.confirm([good.length ? `Enter ${good.length} orders: ${pcs(total - make)} from stock${make ? `, ${pcs(make)} to make` : ''}` : '', back.length ? `put ${back.length} cancelled orders back in stock` : ''].filter(Boolean).join(' and ') + '?')) return;
    run(async () => {
      const base = { date: workDate, brand: w.brand, source, by: currentUser.name };
      if (good.length && !await addRecord('wh_sale', { ...base, qty: total, orders: good.map(o => ({ invoice: o.invoice, courier: o.courier || courier, ...(o.amount > 0 ? { amount: o.amount } : {}), items: o.items.map(i => ({ code: i.code, product: w.byCode[i.code]?.product || guessCategory(i.name, cats), sizes: i.sizes })) })) })) return;
      if (back.length && !await addRecord('wh_cancel', { ...base, orders: back.map(o => ({ invoice: o.invoice })) })) return;
      notify(`${good.length} orders entered${make ? `, ${pcs(make)} to make` : ''}${back.length ? `, ${back.length} cancelled orders back` : ''} ✓`, 'ok');
      if (good.length + back.length === orders.length) setText('');
    });
  };
  return (
    <div>
      <div className="w-two">
        <label className="field"><span>Orders came from</span><select className="input" value={source} onChange={e => setSource(e.target.value)}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></label>
        <CourierSelect value={courier} onChange={setCourier} label="Courier, if the list does not say" />
        <label className="btn btn-ghost w-file"><Upload size={15} /> Choose CSV file<input type="file" accept=".csv,.txt,.tsv,.xls,.xlsx" onChange={e => { readFile(e.target.files[0]); e.target.value = ''; }} /></label>
      </div>
      <label className="field"><span>On the DokanAI order page press Ctrl+A and Ctrl+C, then paste here. Only Completed orders are deducted, Processing and others change nothing, and cancelled ones go back. Rows from Excel work too.</span>
        <textarea className="input w-paste" rows={7} value={text} onChange={e => setText(e.target.value)} placeholder={'One order per line: invoice  code  size  pieces\n\n10452  26-392  M 2\n10453  26-392  L 1  XL 1\n10454  17526  XXL 1\n10449  cancelled'} /></label>
      {orders.length > 0 && (
        <>
          <div className="w-sumline">{Object.keys(STATE).map(k => { const c = orders.filter(o => o.state === k).length; return c ? <span key={k} className={`badge ${STATE[k][1]}`}>{c} × {STATE[k][0]}</span> : null; })}</div>
          <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="erp-table"><thead><tr><th>Invoice</th><th>Code and sizes</th><th>Courier</th><th>Result</th></tr></thead>
              <tbody>{orders.map((o, i) => (
                <tr key={i}><td className="w-codecell">{o.invoice || '—'}</td>
                  <td>{o.items.length ? o.items.map((it, k) => <div key={k} className="w-inline"><b>{it.code}</b><SizeBadges sizes={it.sizes} /></div>) : <span className="w-muted">{o.raw[0].slice(0, 90)}</span>}</td>
                  <td>{o.courier || courier || '—'}</td>
                  <td><span className={`badge ${STATE[o.state][1]}`}>{STATE[o.state][0]}</span>{o.state !== 'ok' && <div className="w-muted" style={{ marginTop: 3 }}>{o.why}</div>}</td></tr>
              ))}</tbody></table>
          </div>
        </>
      )}
      <div className="w-foot end">
        {text && <button type="button" className="btn btn-ghost" onClick={() => setText('')}><X size={15} /> Clear</button>}
        <button type="button" className="btn btn-primary" disabled={busy || !(good.length + back.length)} onClick={save}><ShoppingCart size={15} /> Enter {fmtNum(good.length)} orders{back.length ? `, ${fmtNum(back.length)} back` : ''}</button>
      </div>
    </div>
  );
}

function CancelOrder({ w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [invoice, setInvoice] = useState('');
  const [busy, run] = useBusy();
  const inv = normInvoice(invoice);
  const found = w.invoices[inv];
  const left = found ? found.items.map(it => ({ ...it, sizes: Object.fromEntries(Object.entries(it.sizes).map(([s, v]) => [s, v - num(it.back[s])]).filter(([, v]) => v > 0)) })).filter(it => sumSizes(it.sizes)) : [];
  const total = left.reduce((a, it) => a + sumSizes(it.sizes), 0);
  return (
    <form onSubmit={e => {
      e.preventDefault();
      run(async () => {
        const ok = await addRecord('wh_cancel', { date: workDate, brand: w.brand, orders: [{ invoice: inv }], by: currentUser.name });
        if (ok) { notify(`Invoice ${inv} cancelled: ${pcs(total)} back in stock ✓`, 'ok'); setInvoice(''); }
      });
    }}>
      <div className="w-two"><label className="field"><span>Cancelled invoice number *</span><input className="input w-code" required value={invoice} onChange={e => setInvoice(e.target.value)} placeholder="e.g. 10452" autoComplete="off" /></label></div>
      {inv && !found && <div className="w-hint">Invoice {inv} was never taken out of {w.brand} stock, so there is nothing to put back.</div>}
      {found?.cancelled && <div className="w-hint ok">Invoice {inv} is already cancelled ✓</div>}
      {found && !found.cancelled && !total && <div className="w-hint ok">Everything on this invoice has already come back ✓</div>}
      {left.map((it, i) => <div key={i} className="w-line w-inline"><b className="w-code-big">{it.code}</b><span className="badge blue">{pName(it.product)}</span><SizeBadges sizes={it.sizes} /></div>)}
      <div className="w-foot end"><button type="submit" className="btn btn-primary" disabled={busy || !total || found.cancelled}><Ban size={15} /> Cancel order, put {pcs(total)} back</button></div>
    </form>
  );
}

function SaleTab({ w }) {
  const { workDate } = useERP();
  const [mode, setMode] = useState('one');
  return (
    <>
      <TabTotals w={w} types={['sale', 'cancel']} extra={['Ordered, not in stock', w.rows.reduce((a, r) => a + r.due, 0)]} />
      <Card>
        <SectionHead icon={ShoppingCart} title="Online Orders" sub="An order takes its pieces out of stock. What is not in stock goes to the requisition. A cancelled order is undone."
          right={<div className="w-chips">{[['one', 'One invoice'], ['many', 'Many orders'], ['cancel', 'Cancel an order']].map(([k, l]) => <button key={k} type="button" className={`x-chip ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>{l}</button>)}</div>} />
        {mode === 'one' ? <SaleOne w={w} /> : mode === 'many' ? <SaleMany w={w} /> : <CancelOrder w={w} />}
      </Card>
      <MoveTable w={w} title={`Orders on ${workDate}`} moves={w.moves.filter(m => (m.type === 'sale' || m.type === 'cancel') && m.date === workDate)} empty="No orders on this day yet" />
    </>
  );
}

// =========================================================================
// RETURN
// =========================================================================
function ReturnForm({ w, start, onDone }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [invoice, setInvoice] = useState('');
  const [code, setCode] = useState(start?.code || '');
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
    const ok = await addRecord('wh_return', { date: workDate, brand: w.brand, invoice: inv, code: normCode(c), product, sizes: clean, qty, condition: cond, note, by: currentUser.name });
    if (!ok) return;
    notify(cond === GOOD ? `${normCode(c)}: ${pcs(qty)} back in stock ✓` : `${normCode(c)}: ${pcs(qty)} noted as damaged (not added to stock)`, 'ok');
    if (onDone) { onDone(); return; }
    setVal({}); setCode(''); setNote('');
  });
  const row = w.byCode[normCode(code)];
  const setLine = (k, v) => setVal({ ...val, [k]: v });
  const button = (n) => (cond === GOOD ? `Add ${pcs(n)} to stock` : `Note ${pcs(n)} damaged`);
  return (
    <>
        <div className="w-two">
          <label className="field"><span>Invoice number (if known)</span><input className="input w-code" value={invoice} onChange={e => { setInvoice(e.target.value); setVal({}); }} placeholder="e.g. 10452" autoComplete="off" /></label>
          <div className="field"><span>Condition</span><div className="w-chips">{[[GOOD, '✓ Good'], [DAMAGED, '✕ Damaged']].map(([k, l]) => <button key={k} type="button" className={`x-chip ${cond === k ? 'on' : ''}`} onClick={() => setCond(k)}>{l}</button>)}</div></div>
          <label className="field"><span>Note</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="Reason for return" /></label>
        </div>
        {found ? found.items.map((it, i) => {
          const left = remain(it);
          const sizes = sortSizes(Object.keys(left), w.baseSizes);
          const over = sizes.some(s => num(val[i]?.[s]) > left[s]);
          return (
            <div key={i} className="w-line">
              <div className="w-recv-head"><div><b className="w-code-big">{it.code}</b> <span className="badge blue">{pName(it.product)}</span></div><span>Sold {found.date}: {sizeText(it.sizes)}</span></div>
              {sizes.length === 0 ? <div className="w-hint ok">{found.cancelled ? 'This order was cancelled; its pieces are already back ✓' : 'All pieces of this code have already come back ✓'}</div> : (
                <>
                  <SizeGrid sizes={sizes} value={val[i] || {}} onChange={v => setLine(i, v)} avail={s => left[s]} availLabel="sold" />
                  <div className="w-foot end">
                    <button type="button" className="btn btn-ghost" onClick={() => setLine(i, Object.fromEntries(sizes.map(s => [s, String(left[s])])))}>All came back</button>
                    <button type="button" className="btn btn-primary" disabled={busy || over || !sumSizes(val[i])} onClick={() => save(it.code, it.product, val[i])}><Undo2 size={15} /> {button(sumSizes(val[i]))}</button>
                  </div>
                </>
              )}
            </div>
          );
        }) : (
          <div className="w-line">
            {inv && <div className="w-hint">Invoice {inv} is not in {w.brand} sales — you can still return it by code.</div>}
            <CodeList rows={w.rows} />
            <div className="w-line-top">
              <label className="field"><span>Code</span><input className="input w-code" list="wh-codes" value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. 26-392" autoComplete="off" /></label>
              <div className="w-line-info">{row ? <><span className="badge blue">{pName(row.product)}</span><span><b>{fmtNum(row.stock)}</b> pcs in stock now</span></> : code.trim() ? <span className="badge red">Not in {w.brand} stock</span> : null}</div>
            </div>
            <SizeGrid sizes={sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE)], w.baseSizes)} value={val.code || {}} onChange={v => setLine('code', v)} />
            <div className="w-foot end"><button type="button" className="btn btn-primary" disabled={busy || !row || !sumSizes(val.code)} onClick={() => save(code, row.product, val.code)}><Undo2 size={15} /> {button(sumSizes(val.code))}</button></div>
          </div>
        )}
    </>
  );
}

function ReturnTab({ w }) {
  const { workDate } = useERP();
  return (
    <>
      <TabTotals w={w} types={['return']} />
      <Card>
        <SectionHead icon={Undo2} title="Returns" sub="Type the invoice to see what was sold, or just type the code. Good pieces go straight back to stock." />
        <ReturnForm w={w} />
      </Card>
      <MoveTable w={w} title={`Returns on ${workDate}`} moves={w.moves.filter(m => (m.type === 'return' || m.type === 'damaged') && m.date === workDate)} empty="No returns on this day" />
    </>
  );
}

// =========================================================================
// PIECES THAT LEAVE WITHOUT AN ORDER — to a shop, the head office, or a guest / gift / staff
// =========================================================================
const TAKE = {
  shop: { col: 'wh_dispatch', icon: Store, title: 'Send to Shops', sub: 'Which shop gets which code, size and pieces', placeLabel: 'Shop', place: 'shop', who: 'takenBy', key: 'wh_shops', defaults: WH_SHOPS, ask: 'New shop name:', types: ['shop'] },
  office: { col: 'wh_office', icon: Building2, title: 'Send to Head Office', sub: 'For model shoots and other work. When the pieces come back, click "Came back" and they return to stock.', placeLabel: 'Purpose', place: 'purpose', who: 'person', needWho: true, key: 'wh_office_kinds', defaults: OFFICE_KINDS, ask: 'New purpose:', types: ['office', 'officeBack'] },
  other: { col: 'wh_other', icon: Gift, title: 'Others', sub: 'Boss guests, gifts, staff and anything else that leaves without an order', placeLabel: 'Reason', place: 'kind', who: 'person', needWho: true, key: 'wh_other_kinds', defaults: OTHER_KINDS, ask: 'New reason:', types: ['other'] },
};
function TakeOutForm({ w, kind, start, onDone, onSent }) {
  const { addRecord, notify, currentUser, workDate, getConfig } = useERP();
  const t = TAKE[kind];
  const [place, setPlace] = useState(() => getConfig(t.key, t.defaults)[0] || '');
  const [person, setPerson] = useState('');
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState([emptyLine(start)]);
  const [busy, run] = useBusy();
  const { short, unknown } = outProblems(lines, w);
  const total = linesTotal(lines);
  const worth = kind === 'shop' ? lines.reduce((a, l) => a + sumSizes(l.sizes) * sellPrice(w.byCode[normCode(l.code)] || {}), 0) : 0;
  const save = (e) => {
    e.preventDefault();
    if (!linesReady(lines)) { notify('Enter the code and the pieces of each size'); return; }
    run(async () => {
      const left = [...lines];
      for (const l of lines) {
        const it = lineItem(l, w);
        const unitPrice = kind === 'shop' ? sellPrice(w.byCode[it.code] || {}) : 0;
        const ok = await addRecord(t.col, { date: workDate, brand: w.brand, ...it, qty: sumSizes(it.sizes), ...(unitPrice ? { unitPrice } : {}), remarks, by: currentUser.name, [t.place]: place, [t.who]: person });
        if (!ok) { setLines(left); return; }
        left.shift();
      }
      notify(`${en(place)}: ${pcs(total)} taken out of stock ✓`, 'ok');
      if (kind === 'shop' && onSent) onSent(lines.map(l => lineItem(l, w)));
      if (onDone) { onDone(); return; }
      setLines([emptyLine()]); setPerson(''); setRemarks('');
    });
  };
  return (
    <form onSubmit={save}>
      <div className="w-two">
        <label className="field"><span>{t.placeLabel} *</span><GrowSelect required value={place} onChange={setPlace} configKey={t.key} defaults={t.defaults} ask={t.ask} /></label>
        <label className="field"><span>Who took it{t.needWho ? ' *' : ''}</span><input className="input" required={!!t.needWho} value={person} onChange={e => setPerson(e.target.value)} /></label>
        <label className="field"><span>Remarks</span><input className="input" value={remarks} onChange={e => setRemarks(e.target.value)} /></label>
      </div>
      <CodeLines lines={lines} setLines={setLines} w={w} mode="out" />
      <Short list={short} />
      <div className="w-foot end">{worth > 0 && <span className="w-worth">Worth <b>{tk(worth)}</b></span>}<button type="submit" className="btn btn-primary" disabled={busy || unknown || short.length > 0 || !total}><t.icon size={15} /> Take out {pcs(total)}</button></div>
    </form>
  );
}

function TakeOutTab({ w, kind }) {
  const { workDate } = useERP();
  const t = TAKE[kind];
  const month = workDate.slice(0, 7);
  const [labels, setLabels] = useState(null);
  return (
    <>
      {labels && <LabelModal w={w} items={labels} title="Print labels for this delivery" onClose={() => setLabels(null)} />}
      <TabTotals w={w} types={t.types} extra={kind === 'office' ? ['At head office now', w.atOffice.reduce((a, x) => a + sumSizes(x.left), 0)] : undefined} />
      {kind === 'office' && <OfficeNow w={w} />}
      <Card>
        <SectionHead icon={t.icon} title={t.title} sub={t.sub} />
        <TakeOutForm w={w} kind={kind} onSent={setLabels} />
      </Card>
      <MoveTable w={w} title={`${TYPES[kind][0]} in ${month}`} moves={w.moves.filter(m => t.types.includes(m.type) && String(m.date || '').slice(0, 7) === month)} empty="Nothing this month yet" />
    </>
  );
}

// Price labels: how many of each size, on which paper, with a preview
// Every size can be chosen, also when nothing is in stock. `fresh`: opened from a code, not from a delivery.
const labelSizes = (row, w) => Object.fromEntries(sortSizes([...w.baseSizes, ...Object.keys(row.sizes).filter(s => s !== NO_SIZE || row.sizes[s].stock > 0)], w.baseSizes).map(s => [s, Math.max(0, num(row.sizes[s]?.stock))]));
// Adds labels size by size until the A4 page is full
const fillPage = (list, w) => {
  const slots = list.flatMap((it, i) => sortSizes(Object.keys(it.count), w.baseSizes).map(s => [i, s]));
  const used = slots.filter(([i, s]) => num(list[i].count[s]));
  const turn = used.length ? used : slots.filter(([, s]) => s !== NO_SIZE).length ? slots.filter(([, s]) => s !== NO_SIZE) : slots;
  const next = list.map(it => ({ ...it, count: { ...it.count } }));
  const have = slots.reduce((a, [i, s]) => a + num(list[i].count[s]), 0);
  const want = Math.max(1, Math.ceil(have / A4_LABELS)) * A4_LABELS;
  for (let k = 0; k < want - have; k++) { const [i, s] = turn[k % turn.length]; next[i].count[s] = String(num(next[i].count[s]) + 1); }
  return next;
};
function LabelModal({ w, items, title, fresh, onClose }) {
  const [paper, setPaper] = useState(() => { try { const p = localStorage.getItem('swerp_label_paper'); return PAPERS[p] ? p : '50x30'; } catch { return '50x30'; } });
  const stockList = () => items.map(it => ({ ...it, count: Object.fromEntries(Object.entries(it.sizes).map(([k, v]) => [k, v > 0 ? String(v) : ''])) }));
  const onePage = () => fillPage(items.map(it => ({ ...it, count: Object.fromEntries(Object.keys(it.sizes).map(k => [k, ''])) })), w);
  const [list, setList] = useState(() => (fresh && paper === 'a4' ? onePage() : stockList()));
  const label = (it, size) => { const r = w.byCode[it.code]; return { brand: w.brand, product: en(it.product), code: it.code, size: size === NO_SIZE ? '' : size, regular: num(r?.regular), discount: num(r?.discount) }; };
  const all = list.flatMap(it => sortSizes(Object.keys(it.count), w.baseSizes).flatMap(size => Array.from({ length: Math.min(2000, num(it.count[size])) }, () => label(it, size))));
  const noPrice = [...new Set(list.filter(it => !num(w.byCode[it.code]?.regular)).map(it => it.code))];
  const sample = all[0] || label(list[0], Object.keys(list[0].count)[0] || NO_SIZE);
  const p = PAPERS[paper];
  const pages = Math.ceil(all.length / A4_LABELS);
  const spare = paper === 'a4' ? pages * A4_LABELS - all.length : 0;
  const choose = (v) => { setPaper(v); if (fresh && (v === 'a4') !== (paper === 'a4')) setList(v === 'a4' ? onePage() : stockList()); try { localStorage.setItem('swerp_label_paper', v); } catch { /* private mode */ } };
  return (
    <Modal wide title={title || 'Print labels'} sub="Each label shows the code, size, prices and a barcode" onClose={onClose}>
      <div className="w-label-top">
        <div>
          <label className="field"><span>Paper</span><select className="input" value={paper} onChange={e => choose(e.target.value)}>{Object.entries(PAPERS).map(([k, x]) => <option key={k} value={k}>{x.name}</option>)}</select></label>
          {paper === 'a4' && <div className={`w-a4 ${all.length && !spare ? 'full' : ''}`}><span><b>{all.length ? `${pages} A4 ${pages === 1 ? 'page' : 'pages'}` : 'A4 page'}</b>{all.length ? (spare ? `, ${spare} of 30 places empty${pages > 1 ? ' on the last one' : ''}` : ', 30 labels on each') : ', 30 labels'}</span>{(spare > 0 || !all.length) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setList(fillPage(list, w))}>Fill to 30</button>}{fresh && pages > 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setList(onePage())}>Only 1 page</button>}</div>}
          {noPrice.length > 0 && <div className="w-hint">No price yet for {noPrice.join(', ')}. The label will print without one. Set it with Edit on the dashboard.</div>}
        </div>
        <iframe className="w-label-view" title="Label preview" srcDoc={labelsPage([sample], paper === 'a4' ? '50x30' : paper)} style={{ width: `${paper === 'a4' ? 50 : p.w}mm`, height: '30mm' }} />
      </div>
      {list.map((it, i) => (
        <div key={i} className="w-line">
          <div className="w-recv-head"><div><b className="w-code-big">{it.code}</b><span className="badge blue">{pName(it.product)}</span></div><PriceTag row={w.byCode[it.code]} /></div>
          <SizeGrid sizes={sortSizes(Object.keys(it.count), w.baseSizes)} value={it.count} onChange={v => setList(list.map((x, k) => (k === i ? { ...x, count: v } : x)))} />
        </div>
      ))}
      <div className="w-foot end"><button type="button" className="btn btn-ghost" onClick={onClose}>Close</button><button type="button" className="btn btn-primary" disabled={!all.length || all.length > 2000} onClick={() => printPage(labelsPage(all, paper))}><Printer size={15} /> Print {fmtNum(all.length)} {all.length === 1 ? 'label' : 'labels'}</button></div>
    </Modal>
  );
}

// What is at the head office right now, who took it and why
function OfficeNow({ w }) {
  return (
    <Card>
      <SectionHead icon={Building2} title="At the head office now" sub={w.atOffice.length ? 'Click "Came back" when the pieces return' : 'Nothing is at the head office'} />
      <div className="w-office">{w.atOffice.map(x => <OfficeItem key={`${x.id}-${sumSizes(x.left)}`} x={x} w={w} />)}</div>
    </Card>
  );
}
function OfficeItem({ x, w }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(() => Object.fromEntries(Object.entries(x.left).map(([k, v]) => [k, String(v)])));
  const [busy, run] = useBusy();
  const days = Math.max(0, Math.round((new Date(workDate) - new Date(x.date)) / 864e5));
  const total = sumSizes(val);
  const over = Object.keys(x.left).some(k => num(val[k]) > x.left[k]);
  const save = () => run(async () => {
    const ok = await addRecord('wh_office_back', { date: workDate, brand: w.brand, refId: x.id, code: x.code, product: x.product, sizes: cleanSizes(val), qty: total, by: currentUser.name });
    if (ok) notify(`${x.code}: ${pcs(total)} back in the warehouse ✓`, 'ok');
  });
  return (
    <div className="w-office-item">
      <div className="w-office-top">
        <div><b className="w-code-big">{x.code}</b><span className="badge blue">{pName(x.product)}</span></div>
        <b className="w-office-qty">{pcs(sumSizes(x.left))}</b>
      </div>
      <div className="w-office-why"><b>{en(x.purpose)}</b><span>{[x.person, x.remarks].filter(Boolean).join(' • ')}</span></div>
      <div className="w-office-foot"><SizeBadges sizes={x.left} /><span className="w-muted">{x.date}{days ? ` • ${days} ${days === 1 ? 'day' : 'days'}` : ' • today'}</span>
        {!open && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}><Undo2 size={14} /> Came back</button>}</div>
      {open && <div className="w-office-back">
        <SizeGrid sizes={sortSizes(Object.keys(x.left), w.baseSizes)} value={val} onChange={setVal} avail={k => x.left[k]} availLabel="out" />
        <div className="w-foot end"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Close</button><button type="button" className="btn btn-primary" disabled={busy || over || !total} onClick={save}><Check size={15} /> {pcs(total)} back to stock</button></div>
      </div>}
    </div>
  );
}

// Day, month and all-time totals, shown on top of every tab
function TabTotals({ w, types, extra }) {
  const { workDate } = useERP();
  const sum = (ok) => w.moves.reduce((a, m) => a + (types.includes(m.type) && ok(String(m.date || '')) ? (m.type === 'cancel' || m.type === 'officeBack' ? -m.qty : m.qty) : 0), 0);
  const tiles = [[workDate, sum(d => d === workDate)], [`Month ${workDate.slice(0, 7)}`, sum(d => d.slice(0, 7) === workDate.slice(0, 7))], ['All time', sum(() => true)], ...(extra ? [extra] : []), ['In warehouse now', w.rows.reduce((a, r) => a + r.stock, 0)]];
  return <div className="w-totals">{tiles.map(([l, v], i) => <div key={l} className={i === tiles.length - 1 ? 'last' : ''}><span>{l}</span><b><Count value={v} /></b><small>pcs</small></div>)}</div>;
}

// =========================================================================
// ENTRY LIST + HISTORY
// =========================================================================
const signed = (m) => (m.dir ? m.dir * m.qty : m.qty);
const moveColor = (m) => (m.dir * m.qty > 0 ? 'var(--green)' : m.dir * m.qty < 0 ? 'var(--red)' : 'var(--muted)');
const Signed = ({ m }) => <b style={{ color: moveColor(m) }}>{m.dir * m.qty > 0 ? '+' : ''}{fmtNum(signed(m))}</b>;

function MoveTable({ w, title, moves, empty, icon = ClipboardCheck, right, height = 420 }) {
  const { currentUser, deleteRecord, getRecords, updateRecord } = useERP();
  const [edit, setEdit] = useState(null);
  const [print, setPrint] = useState(null);
  const sum = moves.reduce((a, m) => a + signed(m), 0);
  // A pasted batch holds many invoices in one entry: remove only the chosen invoice
  const remove = async (m) => {
    if (m.type === 'sale' || m.type === 'cancel') {
      const rec = getRecords(m.type === 'sale' ? 'wh_sale' : 'wh_cancel').find(r => r._id === m.id);
      const rest = (rec?.orders || []).filter(o => normInvoice(o.invoice) !== m.invoice);
      if (rest.length) {
        if (!window.confirm(`Delete this entry of invoice ${m.invoice}? Stock will correct itself.`)) return;
        await updateRecord(m.id, { orders: rest, ...(m.type === 'sale' ? { qty: rest.reduce((a, o) => a + o.items.reduce((b, i) => b + sumSizes(i.sizes), 0), 0) } : {}) });
        return;
      }
    }
    if (window.confirm(`Delete this ${TYPES[m.type][0].toLowerCase()} entry of code ${m.code}? Stock will correct itself.`)) deleteRecord(m.id, true);
  };
  return (
    <Card>
      <SectionHead icon={icon} title={title} sub={`${fmtNum(moves.length)} ${moves.length === 1 ? 'entry' : 'entries'}${new Set(moves.map(m => m.type)).size === 1 ? ` • ${pcs(moves.reduce((a, m) => a + m.qty, 0))}` : ''}${moves.length > 300 ? ' • showing the latest 300' : ''}`} right={right} />
      <div className="table-wrap" style={{ maxHeight: height, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead><tr><th>Date</th><th>Type</th><th>Code</th><th>Sizes</th><th className="num">Pieces</th><th>Invoice / place</th><th>Note</th><th className="num">In stock</th><th className="num">Returned</th><th /></tr></thead>
          <tbody>{moves.length === 0 ? <tr><td colSpan={10} className="empty">{empty || 'No entries'}</td></tr> : moves.slice(0, 300).map((m, i) => (
            <tr key={`${m.id}-${i}`}>
              <td style={{ whiteSpace: 'nowrap' }}>{m.date}{m.edited && <small className="w-sub" title={`Edited by ${m.edited}`}>edited</small>}</td><td><span className={`badge ${TYPES[m.type][1]}`}>{TYPES[m.type][0]}</span></td>
              <td className="w-codecell">{m.code}<small>{pName(m.product)}</small></td><td><SizeBadges sizes={m.sizes} /></td>
              <td className="num"><Signed m={m} />{m.amount > 0 && <small className="w-sub">{tk(m.amount)}</small>}</td>
              <td>{m.invoice ? `#${m.invoice}` : en(m.place)}{m.invoice && m.place ? <small className="w-sub">{[en(m.place), m.courier].filter(Boolean).join(' • ')}</small> : m.courier ? <small className="w-sub">{m.courier}</small> : null}</td><td>{en(m.note)}</td><td className="num"><b>{fmtNum(w.byCode[m.code]?.stock || 0)}</b></td><td className="num">{fmtNum(w.byCode[m.code]?.returned || 0)}</td>
              <td className="w-rowacts">{m.type === 'shop' && <button type="button" className="x-icon-btn" title="Print labels" aria-label="Print labels" onClick={() => setPrint(m)}><Printer size={14} /></button>}{canEdit(m) && <button type="button" className="x-icon-btn" title="Edit this entry" aria-label="Edit this entry" onClick={() => setEdit(m)}><Pencil size={14} /></button>}
                {currentUser.isBoss && <button type="button" className="x-icon-btn red" title="Delete (Boss only)" aria-label="Delete this entry" onClick={() => remove(m)}><Trash2 size={14} /></button>}</td>
            </tr>
          ))}</tbody>
          {moves.length > 1 && <tfoot><tr><td colSpan={4}>Total of {fmtNum(moves.length)} entries</td><td className="num">{sum > 0 ? '+' : ''}{fmtNum(sum)}</td><td colSpan={5} /></tr></tfoot>}
        </table>
      </div>
      {print && <LabelModal w={w} items={[{ code: print.code, product: print.product, sizes: print.sizes }]} onClose={() => setPrint(null)} />}
      {edit && <EditModal m={edit} w={w} onClose={() => setEdit(null)} />}
    </Card>
  );
}

// =========================================================================
// EDIT ONE ENTRY
// =========================================================================
const EDIT_COL = { receive: 'wh_receive', sale: 'wh_sale', return: 'wh_return', damaged: 'wh_return', shop: 'wh_dispatch', office: 'wh_office', officeBack: 'wh_office_back', other: 'wh_other', adjust: 'wh_adjust' };
const DATA_KEY = { wh_receive: 'recv', wh_sale: 'sales', wh_return: 'returns', wh_dispatch: 'disp', wh_office: 'office', wh_office_back: 'officeBack', wh_other: 'others', wh_adjust: 'adjust' };
const canEdit = (m) => !!EDIT_COL[m.type];

function EditModal({ m, w, onClose }) {
  const { getRecords, updateRecord, notify, currentUser, todayStr } = useERP();
  const col = EDIT_COL[m.type];
  const rec = getRecords(col).find(r => r._id === m.id);
  const take = TAKE[m.type];
  const sale = m.type === 'sale';
  const ret = col === 'wh_return';
  const oneOrder = !sale || (rec?.orders || []).length === 1;
  const [date, setDate] = useState(m.date || '');
  const [code, setCode] = useState(m.code);
  const [val, setVal] = useState(() => Object.fromEntries(Object.entries(m.sizes).map(([k, v]) => [k, String(v)])));
  const [invoice, setInvoice] = useState(m.invoice || '');
  const [source, setSource] = useState(rec?.source || SOURCES[0]);
  const [courier, setCourier] = useState(m.courier || '');
  const [place, setPlace] = useState(take ? rec?.[take.place] || '' : '');
  const [person, setPerson] = useState(take ? rec?.[take.who] || '' : '');
  const [cond, setCond] = useState(rec?.condition || GOOD);
  const [note, setNote] = useState((take ? rec?.remarks : rec?.note) || '');
  const [busy, run] = useBusy();
  if (!rec) return null;
  // An entry that others point to keeps its code, so the two cannot drift apart
  const order = m.invoice ? w.invoices[m.invoice] : null;
  const taken = m.type === 'office' ? w.atOffice.find(x => x.id === m.id) : null;
  const officeTouched = m.type === 'office' && (!taken || sumSizes(taken.back) > 0);
  const locked = !!rec.sendId || (ret && !!order) || m.type === 'officeBack' || officeTouched;
  const stopped = sale && order && (order.cancelled || order.items.some(it => sumSizes(it.back)))
    ? (order.cancelled ? 'This order is cancelled, so it cannot be edited.' : 'Part of this order has already come back. Edit or delete the return first.')
    : officeTouched ? 'Some of these pieces have already come back. Edit or delete that entry first.' : '';
  const sizes = sortSizes([...w.baseSizes, ...Object.keys(m.sizes), ...Object.keys(w.byCode[normCode(code)]?.sizes || {}).filter(s => s !== NO_SIZE)], w.baseSizes);
  const clean = cleanSizes(val);
  const qty = sumSizes(clean);
  const product = w.byCode[normCode(code)]?.product || rec.product || m.product;
  const patch = sale
    ? (() => {
      const orders = rec.orders.map((o, i) => (i !== m.orderNo ? o : { ...o, invoice: normInvoice(invoice), courier, ...(sizeText(clean) !== sizeText(m.sizes) || normCode(code) !== m.code ? { amount: 0 } : {}), items: o.items.map((it, k) => (k !== m.itemNo ? it : { ...it, code: normCode(code), product, sizes: clean })) }));
      return { orders, qty: orders.reduce((a, o) => a + o.items.reduce((b, it) => b + sumSizes(it.sizes), 0), 0), date, ...(oneOrder ? { source } : {}) };
    })()
    : { date, code: locked ? rec.code : normCode(code), product, sizes: clean, ...(col === 'wh_receive' ? { qtyReceived: qty } : { qty }), ...(m.type === 'adjust' ? { set: null } : {}), ...(take ? { [take.place]: place, [take.who]: person, remarks: note } : { note }), ...(ret ? { condition: cond } : {}) };

  // Try the change on a copy of the books first: it may not leave any size below zero that was fine before
  const problem = (() => {
    if (stopped) return stopped;
    if (!normCode(code)) return 'Enter a code.';
    if (!Object.keys(clean).length) return 'Enter at least one size. To remove the whole entry, ask the Boss to delete it.';
    const inv = normInvoice(invoice);
    if (sale && inv && inv !== m.invoice && w.invoices[inv] && !w.invoices[inv].cancelled) return `Invoice ${inv} is already used by another sale.`;
    if (['shop', 'office', 'other'].includes(m.type) && !w.byCode[normCode(code)]) return `Code ${normCode(code)} is not in ${w.brand} stock.`;
    if (ret && order) {
      const sold = {}; const back = {};
      order.items.filter(it => it.code === m.code).forEach(it => { Object.entries(it.sizes).forEach(([s, v]) => { sold[s] = num(sold[s]) + v; }); Object.entries(it.back).forEach(([s, v]) => { back[s] = num(back[s]) + v; }); });
      const bad = Object.entries(clean).find(([s, v]) => v > num(sold[s]) - num(back[s]) + num(m.sizes[s]));
      if (bad) return `Only ${num(sold[bad[0]]) - num(back[bad[0]]) + num(m.sizes[bad[0]])} pcs of ${sizeLabel(bad[0])} can come back from this invoice.`;
    }
    if (m.type === 'officeBack') {
      const open = w.atOffice.find(x => x.id === m.refId)?.left || {};
      const bad = Object.entries(clean).find(([s, v]) => v > num(open[s]) + num(m.sizes[s]));
      if (bad) return `Only ${num(open[bad[0]]) + num(m.sizes[bad[0]])} pcs of ${sizeLabel(bad[0])} went out.`;
    }
    if (sale) return ''; // an order may ask for more than there is
    const key = DATA_KEY[col];
    const after = buildBrands({ ...w.data, [key]: w.data[key].map(r => (r._id === m.id ? { ...r, ...patch } : r)) })[w.brand];
    const minus = after.rows.flatMap(r => Object.entries(r.sizes).filter(([s, v]) => v.over > num(w.byCode[r.code]?.sizes[s]?.over)).map(([s, v]) => `${r.code} ${sizeLabel(s)} (${v.over - num(w.byCode[r.code]?.sizes[s]?.over)} short)`));
    return minus.length ? `There are not enough pieces in stock: ${minus.slice(0, 3).join(', ')}.` : '';
  })();
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      if (await updateRecord(m.id, { ...patch, editedBy: currentUser.name, editedOn: todayStr })) { notify('Entry updated, stock corrected ✓', 'ok'); onClose(); }
    });
  };
  return (
    <Modal wide title={`Edit: ${TYPES[m.type][0]} — ${m.code}`} sub="Stock corrects itself as soon as you save" onClose={onClose}>
      <form onSubmit={save}>
        <CodeList rows={w.rows} />
        <div className="w-two">
          <label className="field"><span>Date</span><input className="input" type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field"><span>Code</span><input className="input w-code" list="wh-codes" required disabled={locked} value={code} onChange={e => setCode(e.target.value)} autoComplete="off" /></label>
          {sale && <label className="field"><span>Invoice</span><input className="input w-code" value={invoice} onChange={e => setInvoice(e.target.value)} /></label>}
          {sale && oneOrder && <label className="field"><span>Order came from</span><select className="input" value={source} onChange={e => setSource(e.target.value)}>{[...new Set([...SOURCES, source])].map(x => <option key={x}>{x}</option>)}</select></label>}
          {sale && <CourierSelect value={courier} onChange={setCourier} />}
          {take && <label className="field"><span>{take.placeLabel}</span><GrowSelect value={place} onChange={setPlace} configKey={take.key} defaults={take.defaults} ask={take.ask} /></label>}
          {take && <label className="field"><span>Who took it</span><input className="input" value={person} onChange={e => setPerson(e.target.value)} /></label>}
          {ret && <div className="field"><span>Condition</span><div className="w-chips">{[[GOOD, '✓ Good'], [DAMAGED, '✕ Damaged']].map(([k, l]) => <button key={k} type="button" className={`x-chip ${cond === k ? 'on' : ''}`} onClick={() => setCond(k)}>{l}</button>)}</div></div>}
          {!sale && <label className="field"><span>{take ? 'Remarks' : 'Note'}</span><input className="input" value={en(note)} onChange={e => setNote(e.target.value)} /></label>}
        </div>
        <SizeGrid sizes={sizes} value={val} onChange={setVal} signed={m.type === 'adjust'} />
        {problem && <div className="w-alert"><AlertTriangle size={15} /> {problem}</div>}
        <div className="w-foot end"><span className="w-muted">Was {sizeText(m.sizes)}</span><button type="button" className="btn btn-ghost" onClick={onClose}>Close</button><button type="submit" className="btn btn-primary" disabled={busy || !!problem}><Check size={15} /> Save change</button></div>
      </form>
    </Modal>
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
    .filter(m => !s || [m.code, m.invoice, pName(m.product), m.product, en(m.place), m.note].some(x => normCode(x).includes(s)));
  return (
    <MoveTable w={w} title="Full history" icon={ClipboardList} moves={moves} height={600} right={
      <div className="toolbar">
        <div className="search-box"><Search size={15} /><input className="input" placeholder="Code, invoice, name…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="input" style={{ width: 160 }} value={type} onChange={e => setType(e.target.value)} aria-label="Type"><option value="all">All types</option>{Object.entries(TYPES).filter(([k]) => k !== 'send').map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select className="input" style={{ width: 130 }} value={scope} onChange={e => setScope(e.target.value)} aria-label="Period"><option value="day">This day</option><option value="month">This month</option><option value="all">All time</option></select>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`stock-history-${workDate}.csv`, ['Date', 'Brand', 'Type', 'Code', 'Product', 'Sizes', 'Pieces', 'Invoice', 'Place', 'Note', 'In stock', 'Entered by', 'Edited'], moves.map(m => [m.date, w.brand, TYPES[m.type][0], m.code, pName(m.product), sizeText(m.sizes), signed(m), m.invoice, en(m.place), en(m.note), w.byCode[m.code]?.stock, m.by, m.edited]))}><Download size={14} /> CSV</button>
      </div>} />
  );
}

// =========================================================================
// REQUISITION — what the factory has to make for orders that stock cannot cover
// =========================================================================
const sortedReq = (q, w) => ({ ...q, lines: q.lines.map(l => ({ ...l, product: w.byCode[l.code]?.product || l.product })).sort(w.byCategory) });
// "20 Dec 2026, 7:39 PM", the moment it was made and printed
const stamp = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ (am|pm)$/i, x => x.toUpperCase()) : '');
const clock = (d) => stamp(d).split(', ')[1] || '';
// Several requisitions as one list: the same code becomes one line
const joinRequisitions = (list, date) => {
  const old = [...list].reverse();
  const lines = {};
  old.forEach(q => q.lines.forEach(l => { const x = lines[l.code] = lines[l.code] || { code: l.code, product: l.product, sizes: {} }; Object.entries(l.sizes).forEach(([s, v]) => { x.sizes[s] = num(x.sizes[s]) + num(v); }); }));
  return { no: old.length > 1 ? `${old[0].no} to ${old[old.length - 1].no}` : old[0].no, date, includes: old.map(q => `${q.no}${q._created ? ` (${clock(q._created)})` : ''}`).join(', '), note: old.map(q => q.note).filter(Boolean).join(' • '), by: [...new Set(old.map(q => q.by).filter(Boolean))].join(', '), lines: Object.values(lines) };
};
const printRequisition = (req, w) => {
  const q = sortedReq(req, w);
  const sizes = sortSizes(q.lines.flatMap(l => Object.keys(l.sizes)), w.baseSizes);
  printPage(requisitionPage({ ...q, when: q.includes ? '' : stamp(q._created), brand: w.brand, logo: w.brand === BRANDS[0] ? `${window.location.origin}/brand/logo-dark.png` : '', sizes: sizes.map(sizeLabel), lines: q.lines.map(l => ({ code: l.code, style: pName(w.byCode[l.code]?.product || l.product), sizes: Object.fromEntries(Object.entries(l.sizes).map(([s, v]) => [sizeLabel(s), v])), total: sumSizes(l.sizes) })) }));
};
const csvRequisition = (req, w) => {
  const q = sortedReq(req, w);
  const sizes = sortSizes(q.lines.flatMap(l => Object.keys(l.sizes)), w.baseSizes);
  downloadCsv(`requisition-${q.no}-${q.date}.csv`, ['Code', 'Style', ...sizes.map(sizeLabel), 'Total'], q.lines.map(l => [l.code, pName(w.byCode[l.code]?.product || l.product), ...sizes.map(s => l.sizes[s] || ''), sumSizes(l.sizes)]));
};

// The list for a new requisition: one row per code, pieces can be changed before it is made
function NewRequisition({ w, rows }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [val, setVal] = useState(() => Object.fromEntries(rows.map(r => [r.code, Object.fromEntries(Object.entries(r.toMake).map(([s, v]) => [s, String(v)]))])));
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const cols = sortSizes([...w.baseSizes, ...rows.flatMap(r => Object.keys(r.toMake))], w.baseSizes);
  const total = rows.reduce((a, r) => a + sumSizes(val[r.code]), 0);
  const set = (code, s, raw) => setVal({ ...val, [code]: { ...val[code], [s]: toLatin(raw).replace(/\D/g, '').slice(0, 6) } });
  const save = () => run(async () => {
    const lines = rows.map(r => ({ code: r.code, product: r.product, sizes: cleanSizes(val[r.code]) })).filter(l => sumSizes(l.sizes));
    const no = `${BRAND_LOOK[w.brand].mark}-${Math.max(0, ...w.requisitions.map(q => num(String(q.no).split('-')[1]))) + 1}`;
    const ok = await addRecord('wh_requisition', { date: workDate, brand: w.brand, no, lines, qty: total, note, by: currentUser.name });
    if (!ok) return;
    notify(`Requisition ${no} made: ${pcs(total)} ✓`, 'ok');
    printRequisition({ no, date: workDate, _created: ok.created_at || new Date().toISOString(), note, by: currentUser.name, lines }, w);
  });
  return (
    <>
      <div className="table-wrap">
        <table className="erp-table w-stock">
          <thead><tr><th>Code</th><th>Style</th>{cols.map(c => <th key={c} className="w-c">{sizeLabel(c)}</th>)}<th className="num">To make</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <React.Fragment key={r.code}>{(i === 0 || pName(rows[i - 1].product) !== pName(r.product)) && <tr className="w-catrow"><td colSpan={cols.length + 3}>{pName(r.product)} <span>{pcs(rows.filter(x => pName(x.product) === pName(r.product)).reduce((a, x) => a + sumSizes(val[x.code]), 0))}</span></td></tr>}
            <tr><td className="w-codecell">{r.code}</td><td>{pName(r.product)}</td>
              {cols.map(c => <td key={c} className="w-c"><input className={`w-make ${num(val[r.code]?.[c]) ? 'on' : ''}`} inputMode="numeric" placeholder="·" aria-label={`${r.code} ${sizeLabel(c)} pieces`} value={val[r.code]?.[c] ?? ''} onChange={e => set(r.code, c, e.target.value)} onFocus={e => e.target.select()} /></td>)}
              <td className="num w-total">{fmtNum(sumSizes(val[r.code]))}</td></tr></React.Fragment>
          ))}</tbody>
          <tfoot><tr><td colSpan={2}>Total, {codesText(rows.length)}</td>{cols.map(c => <td key={c} className="w-c">{fmtNum(rows.reduce((a, r) => a + num(val[r.code]?.[c]), 0))}</td>)}<td className="num">{fmtNum(total)}</td></tr></tfoot>
        </table>
      </div>
      <div className="w-foot">
        <label className="field" style={{ flex: 1 }}><span>Note for the factory</span><input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
        <button type="button" className="btn btn-primary" disabled={busy || !total} onClick={save}><FileText size={15} /> Make requisition and print, {pcs(total)}</button>
      </div>
    </>
  );
}

// Requisitions already made, with how much of each has come back from the factory
function RequisitionList({ w, title, openOnly }) {
  const { currentUser, deleteRecord, workDate } = useERP();
  const [open, setOpen] = useState(null);
  const today = w.requisitions.filter(q => q.date === workDate);
  const list = w.requisitions.filter(q => !openOnly || q.received < q.qty);
  if (openOnly && !list.length) return null;
  return (
    <Card>
      <SectionHead icon={ClipboardList} title={title} sub="Click one to see its codes. It is ticked off as the warehouse receives the pieces."
        right={today.length > 1 && <button type="button" className="btn btn-primary" onClick={() => printRequisition(joinRequisitions(today, workDate), w)}><Printer size={15} /> Print all of {workDate} in one, {pcs(today.reduce((a, q) => a + q.qty, 0))}</button>} />
      {list.length === 0 ? <div className="x-empty">No requisition made yet</div> : <div className="w-reqs">{list.map(q => {
        const done = Math.min(100, Math.round((q.received / Math.max(1, q.qty)) * 100));
        const cols = sortSizes(q.lines.flatMap(l => Object.keys(l.sizes)), w.baseSizes);
        return (
          <div key={q.id} className="w-req">
            <div className="w-req-head">
              <button type="button" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>
                <b>{q.no}</b><span>{q.date}<small>{q._created ? `Printed ${clock(q._created)} • ` : ''}{codesText(q.lines.length)}</small></span><span className="w-left"><div><i style={{ width: `${done}%` }} /></div><span>{done}%</span></span><strong>{pcs(q.qty)}<small>{q.received >= q.qty ? 'all received' : `${fmtNum(q.qty - q.received)} to come`}</small></strong><ChevronDown size={18} className={`w-chev ${open === q.id ? 'up' : ''}`} />
              </button>
              <div className="w-rowacts"><button type="button" className="x-icon-btn" title="Print or save as PDF" aria-label={`Print requisition ${q.no}`} onClick={() => printRequisition(q, w)}><Printer size={14} /></button><button type="button" className="x-icon-btn" title="Excel (CSV)" aria-label={`Download requisition ${q.no}`} onClick={() => csvRequisition(q, w)}><Download size={14} /></button>{currentUser.isBoss && <button type="button" className="x-icon-btn red" title="Delete (Boss only)" aria-label={`Delete requisition ${q.no}`} onClick={() => window.confirm(`Delete requisition ${q.no}? Its pieces go back to the "to make" list.`) && deleteRecord(q.id, true)}><Trash2 size={14} /></button>}</div>
            </div>
            {open === q.id && <div className="table-wrap"><table className="erp-table"><thead><tr><th>Code</th><th>Style</th>{cols.map(c => <th key={c} className="w-c">{sizeLabel(c)}</th>)}<th className="num">Total</th><th className="num">To come</th></tr></thead>
              <tbody>{sortedReq(q, w).lines.map((l, i) => <tr key={i}><td className="w-codecell">{l.code}</td><td>{pName(w.byCode[l.code]?.product || l.product)}</td>{cols.map(c => <td key={c} className="w-c">{l.sizes[c] ? fmtNum(l.sizes[c]) : '·'}</td>)}<td className="num"><b>{fmtNum(sumSizes(l.sizes))}</b></td><td className="num">{fmtNum(sumSizes(l.left))}</td></tr>)}</tbody></table>{q.note && <div className="w-muted" style={{ padding: 12 }}>Note: {q.note}</div>}</div>}
          </div>
        );
      })}</div>}
    </Card>
  );
}

function RequisitionTab({ w }) {
  const { workDate } = useERP();
  const rows = w.rows.filter(r => sumSizes(r.toMake)).sort(w.byCategory);
  const day = dayOrders(w.moves, workDate).sort(w.byCategory);
  const sum = (k) => day.reduce((a, r) => a + sumSizes(r[k]), 0);
  const last = w.requisitions[0];
  const asked = w.requisitions.reduce((a, q) => a + Math.max(0, q.qty - q.received), 0);
  return (
    <>
      <div className="w-totals">{[[`Ordered ${workDate}`, sum('ordered')], ['From stock', sum('stock')], ['Had to be made', sum('make')], ['At the factory now', asked], ['Not on a requisition yet', rows.reduce((a, r) => a + sumSizes(r.toMake), 0)]].map(([l, v], i) => <div key={l} className={i === 4 ? 'last' : ''}><span>{l}</span><b><Count value={v} /></b><small>pcs</small></div>)}</div>
      <Card>
        <SectionHead icon={Factory} title="New requisition" sub="Every code that is ordered but not in stock, all categories on one print. Change a number if you want more or fewer." />
        {last && <div className="w-last"><Printer size={17} /><span>Last requisition: <b>{last.no}</b>, printed <b>{stamp(last._created) || last.date}</b>, {pcs(last.qty)}</span><small>Printed pieces are not added again. Only new orders come here.</small></div>}
        {rows.length ? <NewRequisition key={rows.map(r => `${r.code}${sizeText(r.toMake)}`).join()} w={w} rows={rows} /> : <div className="w-none"><Check size={26} /><b>Nothing new to make</b><span>Every order is covered by stock or by a requisition</span></div>}
      </Card>
      <RequisitionList w={w} title="Requisitions made" />
      <Card>
        <SectionHead icon={ShoppingCart} title={`Orders of ${workDate}, code by code`} sub="What was ordered, what came from stock and what had to be made. Pick another day in the calendar above."
          right={day.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`orders-${workDate}.csv`, ['Code', 'Style', 'Ordered', 'Ordered pcs', 'From stock', 'From stock pcs', 'To make', 'To make pcs'], day.map(r => [r.code, pName(r.product), ...['ordered', 'stock', 'make'].flatMap(k => [sizeText(r[k]), sumSizes(r[k])])]))}><Download size={14} /> CSV</button>} />
        <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
          <table className="erp-table"><thead><tr><th>Code</th><th>Style</th><th>Ordered</th><th className="num">Pcs</th><th>From stock</th><th className="num">Pcs</th><th>To make</th><th className="num">Pcs</th></tr></thead>
            <tbody>{day.length === 0 ? <tr><td colSpan={8} className="empty">No orders on this day</td></tr> : day.map(r => (
              <tr key={r.code}><td className="w-codecell">{r.code}</td><td>{pName(r.product)}</td>{['ordered', 'stock', 'make'].map(k => <React.Fragment key={k}><td>{sumSizes(r[k]) ? <SizeBadges sizes={r[k]} /> : '—'}</td><td className="num"><b className={k === 'make' && sumSizes(r[k]) ? 'w-red' : ''}>{fmtNum(sumSizes(r[k]))}</b></td></React.Fragment>)}</tr>
            ))}</tbody>
            {day.length > 1 && <tfoot><tr><td colSpan={2}>Total, {codesText(day.length)}</td><td /><td className="num">{fmtNum(sum('ordered'))}</td><td /><td className="num">{fmtNum(sum('stock'))}</td><td /><td className="num">{fmtNum(sum('make'))}</td></tr></tfoot>}
          </table>
        </div>
      </Card>
    </>
  );
}

// =========================================================================
// ADD STOCK BY HAND, and the pop-up used by every "+ Add" button on the dashboard
// =========================================================================
function AddStockForm({ w, start, onDone }) {
  const { addRecord, notify, currentUser, workDate } = useERP();
  const [lines, setLines] = useState([emptyLine(start)]);
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const savePrice = useSavePrice(w);
  const total = linesTotal(lines);
  const bad = lines.some(l => l.price && priceError(l.price));
  const save = (e) => {
    e.preventDefault();
    if (!linesReady(lines)) { notify('Enter the code and the pieces of each size'); return; }
    run(async () => {
      const left = [...lines];
      for (const l of lines) {
        const it = lineItem(l, w);
        const qty = sumSizes(it.sizes);
        const ok = await addRecord('wh_receive', { date: workDate, brand: w.brand, manual: true, ...it, qtyReceived: qty, note: note || 'Added by hand', by: currentUser.name });
        if (!ok) { setLines(left); return; }
        if (l.price) await savePrice(it.code, l.price);
        left.shift();
      }
      notify(`${pcs(total)} added to ${w.brand} stock ✓`, 'ok');
      onDone();
    });
  };
  return (
    <form onSubmit={save}>
      <CodeLines lines={lines} setLines={setLines} w={w} mode="in" prices />
      <div className="w-foot">
        <label className="field" style={{ flex: 1 }}><span>Note</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="Added by hand" /></label>
        <button type="submit" className="btn btn-primary" disabled={busy || !total || bad}><Plus size={15} /> Add {pcs(total)}</button>
      </div>
    </form>
  );
}

const ENTRY = {
  received: ['Add stock', 'These pieces are added to what is already there. Goods the factory sent are received in the Receive tab instead.'],
  sold: ['Add online sale', 'The pieces come out of the warehouse right away'],
  shop: ['Send to shop', 'The pieces come out of the warehouse right away'],
  returned: ['Add return', 'Good pieces go back into the warehouse right away'],
  office: ['Send to head office', 'Model shoots and other work. Use "Came back" in the Head office tab when the pieces return.'],
  other: ['Add to Others', 'Boss guests, gifts, staff — the pieces come out of the warehouse right away'],
};
function EntryModal({ w, what, start, onClose }) {
  const [sent, setSent] = useState(null);
  const props = { w, start, onDone: what === 'shop' ? () => {} : onClose };
  if (sent) return <LabelModal w={w} items={sent} title="Print labels for this delivery" onClose={onClose} />;
  return (
    <Modal wide title={`${ENTRY[what][0]} — ${w.brand}`} sub={ENTRY[what][1]} onClose={onClose}>
      {what === 'received' ? <AddStockForm {...props} /> : what === 'sold' ? <SaleOne {...props} /> : what === 'returned' ? <ReturnForm {...props} /> : <TakeOutForm {...props} kind={what} onSent={setSent} />}
    </Modal>
  );
}

// One category list for both brands and the factory pages
function CategoryModal({ used, onClose }) {
  const { getConfig, setConfig, notify } = useERP();
  const list = getConfig('fac_products', FAC_PRODUCTS);
  const [name, setName] = useState('');
  const [busy, run] = useBusy();
  const save = (next, msg) => run(async () => { if (await setConfig('fac_products', next) !== false) notify(msg, 'ok'); });
  const add = (e) => {
    e.preventDefault();
    const names = [...new Set(name.split(',').map(x => x.trim()).filter(Boolean))].filter(x => !list.some(o => o === x || en(o).toLowerCase() === en(x).toLowerCase()));
    if (!names.length) { notify('This category is already in the list'); return; }
    save([...list, ...names], `${names.join(', ')} added ✓`); setName('');
  };
  return (
    <Modal title="Categories" sub="Shown for both brands and on the factory pages" onClose={onClose}>
      <form onSubmit={add} className="w-foot" style={{ marginTop: 0, marginBottom: 16 }}>
        <label className="field" style={{ flex: 1 }}><span>New category (several: separate with commas)</span><input className="input" required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Windbreaker, Cargo Pant" /></label>
        <button type="submit" className="btn btn-primary" disabled={busy}><Plus size={15} /> Add</button>
      </form>
      <div className="w-catlist">{list.map(c => (
        <div key={c}><b>{en(c)}</b>{used.has(c) ? <span className="w-muted">in use</span> : <button type="button" className="x-icon-btn red" disabled={busy} title={`Remove ${en(c)}`} aria-label={`Remove ${en(c)}`} onClick={() => window.confirm(`Remove the category ${en(c)}?`) && save(list.filter(x => x !== c), `${en(c)} removed ✓`)}><Trash2 size={14} /></button>}</div>
      ))}</div>
    </Modal>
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
  const [price, setPrice] = useState(() => priceOf(w.byCode[normCode(initialCode)]));
  const savePrice = useSavePrice(w);
  const [byHand, setByHand] = useState(false);
  const [note, setNote] = useState('');
  const [busy, run] = useBusy();
  const row = w.byCode[normCode(code)];
  const loose = Math.max(0, num(row?.sizes[NO_SIZE]?.stock));
  const sizes = sortSizes([...w.baseSizes, ...Object.keys(row?.sizes || {}).filter(s => s !== NO_SIZE || row.sizes[s].stock !== 0)], w.baseSizes);
  // Pieces given a size come out of the "No size" box by themselves, so splitting never changes the total
  const change = (v, s) => {
    if (s === NO_SIZE) { setByHand(true); setVal(v); return; }
    if (!loose || byHand) { setVal(v); return; }
    const sized = sizes.filter(x => x !== NO_SIZE).reduce((a, x) => a + num(v[x]) - Math.max(0, num(row.sizes[x]?.stock)), 0);
    setVal({ ...v, [NO_SIZE]: String(Math.max(0, loose - Math.max(0, sized))) });
  };
  const delta = {};
  sizes.forEach(s => { const d = num(val[s]) - num(row?.sizes[s]?.stock); if (d) delta[s] = d; });
  const net = sumSizes(delta);
  const moved = Object.keys(delta).length > 0;
  const repriced = num(price.regular) !== num(row?.regular) || num(price.discount) !== num(row?.discount) || (!!row && product !== row.product);
  const wrong = priceError(price);
  return (
    <Modal wide title={`Edit stock and price — ${w.brand}`} sub="Enter what is really on the shelf now, and the prices of this code" onClose={onClose}>
      <form onSubmit={e => {
        e.preventDefault();
        if (moved && !window.confirm(`Code ${normCode(code)}: stock ${fmtNum(row?.stock || 0)} → ${pcs((row?.stock || 0) + net)}. Save?`)) return;
        run(async () => {
          if (repriced && !await savePrice(code, price, row ? product : '')) return;
          const ok = !moved || await addRecord('wh_adjust', { date: workDate, brand: w.brand, code: normCode(code), product, sizes: delta, qty: net, set: Object.fromEntries(sizes.map(x => [x, num(val[x])])), note: note || (row ? 'Set by hand' : 'Opening stock'), by: currentUser.name });
          if (ok) { notify(`Code ${normCode(code)} saved ✓`, 'ok'); if (initialCode) onClose(); else { setCode(''); setVal({}); setPrice(priceOf()); setNote(''); setByHand(false); } }
        });
      }}>
        <CodeList rows={w.rows} />
        <div className="w-two">
          <label className="field"><span>Code *</span><input className="input w-code" list="wh-codes" required value={code} onChange={e => { const was = row; const r = w.byCode[normCode(e.target.value)]; setCode(e.target.value); setByHand(false); if (r) { setVal(fill(e.target.value)); setProduct(r.product); setPrice(priceOf(r)); } else if (was) { setVal({}); setPrice(priceOf()); } }} placeholder="e.g. 26-392" autoComplete="off" /></label>
          <label className="field"><span>Category *</span><ProductSelect required value={product} onChange={setProduct} /></label>
          <PriceFields value={price} onChange={setPrice} />
          <label className="field"><span>Reason</span><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder={row ? 'Set by hand' : 'Opening stock'} /></label>
        </div>
        {row?.due > 0 && <div className="w-hint">{pcs(row.due)} of this code are ordered and waiting. Pieces you add go to those orders first.</div>}
        {loose > 0 && <div className="w-hint">{pcs(loose)} have no size yet. Type the pieces of each size — "No size" goes down by itself.</div>}
        <SizeGrid sizes={sizes} value={val} onChange={change} allowZero />
        {wrong && <div className="w-alert"><AlertTriangle size={15} /> {wrong}</div>}
        <div className="w-foot end">
          <span className="w-muted">{moved ? `Change: ${Object.entries(delta).map(([s, v]) => `${sizeLabel(s)} ${v > 0 ? '+' : ''}${v}`).join(', ')} • total ${net > 0 ? '+' : ''}${net}` : repriced ? 'Stock stays the same' : 'No change'}</span>
          <button type="submit" className="btn btn-primary" disabled={busy || !!wrong || !(moved || (repriced && row))}><Check size={15} /> Save</button>
        </div>
      </form>
    </Modal>
  );
}

// =========================================================================
// ONE CODE
// =========================================================================
function CodeModal({ code, w, onClose, onCount, onEntry }) {
  const { currentUser, getRecords, updateRecord, notify } = useERP();
  const [busy, run] = useBusy();
  const [print, setPrint] = useState(false);
  const r = w.byCode[code];
  if (!r) return null;
  const otherBrand = BRANDS.find(b => b !== w.brand);
  const sizes = sortSizes(Object.keys(r.sizes).filter(s => s !== NO_SIZE || r.sizes[s].received || r.sizes[s].stock), w.baseSizes);
  const lines = [['sent', 'Factory sent'], ['received', 'Received'], ['adjusted', 'Set by hand'], ['sorted', 'Size found when sold'], ['returned', 'Returned (+)'], ['sold', 'Online sale (−)'], ['shop', 'To shops (−)'], ['office', 'At head office (−)'], ['other', 'Others (−)'], ['damaged', 'Damaged return']].filter(([k]) => sizes.some(s => r.sizes[s][k]));
  const moves = w.moves.filter(m => m.code === code);
  const hasOrders = moves.some(m => m.type === 'sale');
  const move = () => {
    if (!window.confirm(`Move code ${code} (${pcs(r.stock)}) and all its entries from ${w.brand} to ${otherBrand}?`)) return;
    run(async () => {
      const recs = ['wh_send', 'wh_receive', 'wh_adjust', 'wh_dispatch', 'wh_other', 'wh_office', 'wh_office_back', 'wh_return', 'wh_item'].flatMap(getRecords).filter(x => brandOf(x) === w.brand && normCode(x.code) === code);
      for (const x of recs) if (!await updateRecord(x._id, { brand: otherBrand })) return;
      notify(`Code ${code} moved to ${otherBrand} ✓`, 'ok'); onClose();
    });
  };
  return (
    <Modal wide title={`${code} — ${pName(r.product)}`} sub={`${w.brand} • ${pcs(r.stock)} in stock • ${r.left}% of ${pcs(r.base)} left`} onClose={onClose}>
      <div className="table-wrap" style={{ marginBottom: 14 }}>
        <table className="erp-table"><thead><tr><th />{sizes.map(s => <th key={s} className="num">{sizeLabel(s)}</th>)}<th className="num">Total</th></tr></thead>
          <tbody>{lines.map(([k, l]) => <tr key={k}><td>{l}</td>{sizes.map(s => <td key={s} className="num">{fmtNum(r.sizes[s][k])}</td>)}<td className="num"><b>{fmtNum(r[k])}</b></td></tr>)}</tbody>
          <tfoot><tr><td>In stock now</td>{sizes.map(s => <td key={s} className="num">{fmtNum(r.sizes[s].stock)}</td>)}<td className="num">{fmtNum(r.stock)}</td></tr></tfoot></table>
      </div>
      <div className="w-code-price"><div>{r.regular ? <><span>Regular <b>{tk(r.regular)}</b></span><span>Discount <b>{r.discount ? tk(r.discount) : '—'}</b></span></> : <span>No price set yet</span>}</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPrint(true)}><Printer size={14} /> Print labels</button></div>
      {print && <LabelModal w={w} items={[{ code, product: r.product, sizes: labelSizes(r, w) }]} fresh onClose={() => setPrint(false)} />}
      <div className="w-acts">
        {[['sold', ShoppingCart, 'Sell'], ['shop', Store, 'To shop'], ['office', Building2, 'Head office'], ['other', Gift, 'Others'], ['returned', Undo2, 'Return'], ['received', Plus, 'Add stock']].map(([k, Icon, l]) => <button key={k} type="button" onClick={() => onEntry(k, { code, product: r.product })}><Icon size={16} /> {l}</button>)}
      </div>
      <div className="w-foot end" style={{ marginBottom: 12 }}>
        {currentUser.isBoss && !hasOrders && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={move}><ArrowRight size={14} /> Move to {otherBrand}</button>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCount(code)}><Pencil size={14} /> Edit stock and price</button>
      </div>
      <div className="w-ledger">{moves.slice(0, 60).map((m, i) => (
        <div key={i}><span className={`badge ${TYPES[m.type][1]}`}>{TYPES[m.type][0]}</span><span>{m.date}</span><SizeBadges sizes={m.sizes} /><span className="w-grow">{[m.invoice && `#${m.invoice}`, en(m.place), en(m.note)].filter(Boolean).join(' • ')}</span><Signed m={m} /></div>
      ))}{moves.length > 60 && <div>{moves.length - 60} more in the History tab</div>}</div>
    </Modal>
  );
}

// =========================================================================
// DASHBOARD
// =========================================================================
const CARD_LIGHT = '#2F6BD0'; // the light on the chosen card, the same for all of them
const METRICS = {
  stock: { label: 'In warehouse', icon: Boxes, types: [], about: 'What is on the shelf now' },
  received: { label: 'Received', icon: PackageCheck, types: ['receive'], about: 'Everything that ever came in, from the factory or by hand. It does not go down when pieces leave.' },
  sold: { label: 'Online sale', icon: ShoppingCart, types: ['sale', 'cancel'], about: 'What online orders took, cancelled orders already taken off' },
  shop: { label: 'To shops', icon: Store, types: ['shop'], about: 'What each shop was given' },
  office: { label: 'Head office', icon: Building2, types: ['office', 'officeBack'], about: 'What is at the head office and not back yet' },
  returned: { label: 'Returned', icon: Undo2, types: ['return'], about: 'What came back in good condition' },
  other: { label: 'Others', icon: Gift, types: ['other'], about: 'Boss guests, gifts, staff and samples' },
};

function StockCells({ r, cols, low }) {
  return cols.map(c => {
    const v = r.sizes[c];
    const used = v && (v.stock || (c !== NO_SIZE && (v.received || v.adjusted || v.sold || v.returned || v.shop || v.other || v.office)));
    return <td key={c} className="w-c">{!used ? <span className="w-cell none">·</span> : <span className={`w-cell ${v.stock <= 0 ? 'out' : c !== NO_SIZE && v.stock <= low ? 'low' : ''}`}>{fmtNum(v.stock)}</span>}</td>;
  });
}

// Pieces that came in and went out on each of the last 14 days
function InOutChart({ w }) {
  const { workDate } = useERP();
  const [at, setAt] = useState(null);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = shiftDate(workDate, i - 13);
    const day = w.moves.filter(m => m.date === d && m.dir);
    const sum = (sign) => day.reduce((a, m) => a + (Math.sign(m.dir * m.qty) === sign ? Math.abs(m.qty) : 0), 0);
    return { d, in: sum(1), out: sum(-1) };
  }), [w.moves, workDate]);
  const peak = Math.max(...days.map(x => Math.max(x.in, x.out)));
  const unit = 10 ** Math.floor(Math.log10(Math.max(4, peak)));
  const top = [1, 2, 4, 6, 8, 10].map(k => k * unit).find(v => v >= peak && v % 2 === 0) || 4;
  const label = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <Card>
      <SectionHead title="In and out, last 14 days" right={<div className="w-legend"><span><i className="in" />In</span><span><i className="out" />Out</span></div>} />
      <div className="w-chart" onMouseLeave={() => setAt(null)}>
        <div className="w-axis" aria-hidden="true">{[top, top / 2, 0].map(v => <span key={v}>{fmtNum(v)}</span>)}</div>
        <div className="w-plot">
          {days.map((x, i) => (
            <button key={x.d} type="button" className="w-day" aria-label={`${label(x.d)}: ${x.in} in, ${x.out} out`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
              <span><i className="in" style={{ height: `${(x.in / top) * 100}%` }} /><i className="out" style={{ height: `${(x.out / top) * 100}%` }} /></span>
              <small>{i % 2 === 1 ? label(x.d) : ''}</small>
              {at === i && <em className={i > 9 ? 'left' : ''}><b>{label(x.d)}</b><span><i className="in" />In <b>{fmtNum(x.in)}</b></span><span><i className="out" />Out <b>{fmtNum(x.out)}</b></span></em>}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

// Sizes that are finished or nearly finished
function LowList({ w, rows, onCode }) {
  const list = rows.flatMap(r => Object.entries(r.sizes).filter(([s, v]) => s !== NO_SIZE && (v.received || v.adjusted || v.sold) && v.stock <= w.low).map(([s, v]) => ({ code: r.code, product: r.product, size: s, stock: v.stock }))).sort((a, b) => a.stock - b.stock);
  return (
    <Card>
      <SectionHead title="Running low" sub={list.length ? `${list.length} ${list.length === 1 ? 'size has' : 'sizes have'} ${w.low} pcs or fewer` : undefined} />
      {list.length === 0 ? <div className="w-none"><Check size={24} /><b>Every size is fine</b><span>Nothing is at {w.low} pcs or below</span></div>
        : <div className="w-low">{list.slice(0, 30).map(x => <button key={`${x.code}${x.size}`} type="button" onClick={() => onCode(x.code)}><b>{x.code}</b><span>{pName(x.product)}</span><i>{sizeLabel(x.size)}</i><em className={x.stock <= 0 ? 'out' : ''}>{x.stock <= 0 ? 'Finished' : `${x.stock} left`}</em></button>)}</div>}
    </Card>
  );
}

// In stock, but not sold for a week or more
const IDLE_LIMIT = 7;
function IdleList({ rows, today, onCode }) {
  const list = rows.map(r => ({ ...r, days: idleDays(r, today) })).filter(r => r.days >= IDLE_LIMIT).sort((a, b) => b.days - a.days || b.stock - a.stock);
  return (
    <Card className={list.length ? 'w-idle' : ''}>
      <SectionHead title="Not selling" sub={list.length ? `${codesText(list.length)} with no sale for ${IDLE_LIMIT} days or more` : undefined} />
      {list.length === 0 ? <div className="w-none"><Check size={24} /><b>Everything is moving</b><span>A code shows here after {IDLE_LIMIT} days without a sale</span></div>
        : <div className="w-low">{list.slice(0, 50).map(x => <button key={x.code} type="button" onClick={() => onCode(x.code)}><b>{x.code}</b><span>{pName(x.product)}</span><i>{pcs(x.stock)}</i><em className={x.days >= 30 ? 'out' : ''}>{x.days} days</em></button>)}</div>}
    </Card>
  );
}

// Codes with their sizes. Long lists are drawn 100 at a time so the page stays quick with thousands of codes.
function CodeTable({ w, metric, codes, showCategory, onCode, onEdit }) {
  const { todayStr } = useERP();
  const [print, setPrint] = useState(null);
  const [shown, setShown] = useState(100);
  const isStock = metric === 'stock';
  const qtyOf = (c, s) => num(isStock ? c.sizes[s]?.stock : c.sizes[s]);
  const cols = sortSizes([...(isStock ? w.baseSizes : []), ...codes.flatMap(c => Object.keys(c.sizes).filter(s => qtyOf(c, s)))], w.baseSizes);
  const sum = (f) => fmtNum(codes.reduce((a, c) => a + num(f(c)), 0));
  return (
    <>
      {print && <LabelModal w={w} items={[{ code: print.code, product: print.product, sizes: labelSizes(print, w) }]} fresh onClose={() => setPrint(null)} />}
      <div className="table-wrap w-full">
        <table className="erp-table w-stock">
          <thead><tr><th>Code</th>{showCategory && <th>Category</th>}{cols.map(c => <th key={c} className="w-c">{sizeLabel(c)}</th>)}<th className="num">{isStock ? 'In stock' : 'Pieces'}</th>{isStock ? <><th className="num">Regular</th><th className="num">Discount</th><th style={{ minWidth: 96 }}>Left</th><th className="num">Sold</th></> : <th className="num">In stock</th>}<th className="num">Returned</th><th /></tr></thead>
          <tbody>{codes.length === 0 ? <tr><td colSpan={cols.length + 9} className="empty">No code found</td></tr> : codes.slice(0, shown).map(c => {
            const days = isStock ? idleDays(c, todayStr) : 0;
            return (
              <tr key={`${c.product}|${c.code}`} className="w-row" tabIndex={0} onClick={() => onCode(c.code)} onKeyDown={e => { if (e.key === 'Enter') onCode(c.code); }}>
                <td className="w-codecell">{c.code}{days >= IDLE_LIMIT && <small className="w-idle-tag">no sale {days} days</small>}</td>
                {showCategory && <td>{pName(c.product)}</td>}
                {isStock ? <StockCells r={c} cols={cols} low={w.low} /> : cols.map(s => <td key={s} className="w-c">{c.sizes[s] ? <span className="w-cell plain">{fmtNum(c.sizes[s])}</span> : <span className="w-cell none">·</span>}</td>)}
                <td className="num w-total">{fmtNum(c.qty)}{isStock && c.due > 0 && <small className="w-due">{fmtNum(c.due)} to make</small>}</td>
                {isStock ? <><td className="num">{c.regular ? <span className={c.discount ? 'w-old' : 'w-now'}>{tk(c.regular)}</span> : '—'}</td><td className="num">{c.discount ? <span className="w-now">{tk(c.discount)}</span> : '—'}</td><td><div className="w-left"><div><i className={c.left <= 15 ? 'red' : c.left <= 40 ? 'amber' : ''} style={{ width: `${Math.max(0, Math.min(100, c.left))}%` }} /></div><span>{c.left}%</span></div></td><td className="num">{fmtNum(c.sold)}</td></>
                  : <td className="num"><b>{fmtNum(w.byCode[c.code]?.stock || 0)}</b></td>}
                <td className="num">{fmtNum(w.byCode[c.code]?.returned || 0)}</td>
                <td className="w-rowacts">{isStock && <button type="button" className="x-icon-btn" title={`Barcode labels of ${c.code}`} aria-label={`Barcode labels of ${c.code}`} onClick={e => { e.stopPropagation(); setPrint(c); }} onKeyDown={e => e.stopPropagation()}><Barcode size={14} /></button>}<button type="button" className="x-icon-btn" title={`Edit stock and price of ${c.code}`} aria-label={`Edit stock and price of ${c.code}`} onClick={e => { e.stopPropagation(); onEdit(c.code); }} onKeyDown={e => e.stopPropagation()}><Pencil size={14} /></button></td>
              </tr>
            );
          })}</tbody>
          {codes.length > 0 && <tfoot><tr><td colSpan={showCategory ? 2 : 1}>Total, {codesText(codes.length)}</td>{cols.map(s => <td key={s} className="w-c">{sum(c => qtyOf(c, s))}</td>)}<td className="num w-total">{sum(c => c.qty)}</td>{isStock ? <><td colSpan={3} /><td className="num">{sum(c => c.sold)}</td></> : <td className="num">{sum(c => w.byCode[c.code]?.stock)}</td>}<td className="num">{sum(c => w.byCode[c.code]?.returned)}</td><td /></tr></tfoot>}
        </table>
      </div>
      {codes.length > shown && <button type="button" className="btn btn-ghost w-more" onClick={() => setShown(shown + 100)}>Show 100 more, {fmtNum(codes.length - shown)} left</button>}
    </>
  );
}

// Every category as a card; a card opens its own full page
function CategoryCards({ metric, groups, empty, onOpen, onAdd, onNew }) {
  const total = groups.reduce((a, g) => a + g.qty, 0);
  const codes = groups.reduce((a, g) => a + g.codes.length, 0);
  const card = (key, name, qty, count, Icon, i, all) => (
    <button key={key} type="button" className={`w-cat ${all ? 'all' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} onClick={() => onOpen(all ? null : key)}>
      <span className="w-cat-top"><span className="w-cat-ic"><Icon size={19} /></span><ArrowRight size={17} className="w-cat-go" /></span>
      <span className="w-cat-name">{name}</span><b><Count value={qty} /><small> pcs</small></b>
      <span className="w-cat-foot"><i style={{ width: `${total > 0 ? Math.max(0, (qty / total) * 100) : 0}%` }} /></span><small>{codesText(count)}{!all && total > 0 ? ` • ${Math.round((qty / total) * 100)}%` : ''}</small>
    </button>
  );
  return (
    <div className="w-cats" style={{ '--k': CARD_LIGHT }}>
      {card('__all__', 'All products', total, codes, LayoutGrid, 0, true)}
      {groups.map((g, i) => card(g.product, pName(g.product), g.qty, g.codes.length, Shirt, i + 1))}
      {empty.map(c => <button key={c} type="button" className="w-cat none" onClick={() => onAdd({ product: c })}><span className="w-cat-top"><span className="w-cat-ic"><Shirt size={19} /></span><Plus size={17} className="w-cat-go" /></span><span className="w-cat-name">{en(c)}</span><b>0<small> pcs</small></b><small>Click to add stock</small></button>)}
      {onNew && <button type="button" className="w-cat new" onClick={onNew}><Plus size={24} /><span className="w-cat-name">New category</span></button>}
    </div>
  );
}

// The full page of one category, or of all products
const SORTS = { code: ['Sort: code', null], most: ['Sort: most pieces', (a, b) => b.qty - a.qty], least: ['Sort: fewest pieces', (a, b) => a.qty - b.qty] };
function CategoryPage({ w, metric, groups, product, startOnly = 'all', onOpen, onBack, onCode, onEdit, onEntry, children }) {
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(startOnly);
  const [sort, setSort] = useState('code');
  const { todayStr } = useERP();
  const m = METRICS[metric];
  const isStock = metric === 'stock';
  const s = normCode(q);
  const isLow = (r) => Object.entries(r.sizes).some(([k, v]) => k !== NO_SIZE && (v.received || v.adjusted || v.sold) && v.stock <= w.low);
  const codes = groups.filter(g => product === null || g.product === product).flatMap(g => g.codes.map(c => ({ ...c, product: g.product })))
    .filter(c => !s || c.code.includes(s) || normCode(pName(c.product)).includes(s))
    .filter(c => !isStock || only === 'all' || (only === 'low' ? isLow(c) : only === 'out' ? c.stock <= 0 : idleDays(c, todayStr) >= IDLE_LIMIT))
    .sort((a, b) => (SORTS[sort][1] ? SORTS[sort][1](a, b) : 0) || w.byCategory(a, b));
  const what = isStock ? 'received' : metric;
  return (
    <div className="w-catpage" style={{ '--k': CARD_LIGHT }}>
      <div className="w-catpage-head">
        <button type="button" className="w-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
        <div><span>{w.brand} • {m.label}</span><h2>{product === null ? 'All products' : pName(product)}</h2></div>
        <b><Count value={codes.reduce((a, c) => a + c.qty, 0)} /><small> pcs in {codesText(codes.length)}</small></b>
      </div>
      <div className="w-chips w-catnav">{[[null, 'All products'], ...groups.map(g => [g.product, pName(g.product)])].map(([k, l]) => <button key={l} type="button" aria-pressed={product === k} className={`x-chip ${product === k ? 'on' : ''}`} onClick={() => onOpen(k)}>{l}</button>)}</div>
      <Card>
        <div className="toolbar w-catbar">
          <div className="search-box"><Search size={15} /><input className="input" placeholder="Search a code…" value={q} onChange={e => setQ(e.target.value)} /></div>
          {isStock && <select className="input" style={{ width: 150 }} value={only} onChange={e => setOnly(e.target.value)} aria-label="Filter"><option value="all">All codes</option><option value="low">Low stock</option><option value="out">Finished</option><option value="idle">Not selling</option></select>}
          <select className="input" style={{ width: 180 }} value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by">{Object.entries(SORTS).map(([k, x]) => <option key={k} value={k}>{x[0]}</option>)}</select>
          <button type="button" className="btn btn-primary" onClick={() => onEntry(what, product && isStock ? { product } : undefined)}><Plus size={15} /> {ENTRY[what][0]}</button>
        </div>
        <CodeTable key={`${product}-${only}-${sort}-${s}`} w={w} metric={metric} codes={codes} showCategory={product === null} onCode={onCode} onEdit={onEdit} />
      </Card>
      {children}
    </div>
  );
}

function StockBoard({ w, all, go, seenDue, onSeen }) {
  const { getConfig, setConfig, workDate, todayStr, notify } = useERP();
  const [metric, setMetric] = useState('stock');
  const [period, setPeriod] = useState('all');
  const [page, setPage] = useState(undefined); // undefined: dashboard, null: all products, else one category
  const [q, setQ] = useState('');
  const [code, setCode] = useState(null);
  const [count, setCount] = useState(null);
  const [entry, setEntry] = useState(null);
  const [cats, setCats] = useState(false);
  const detail = useRef(null);
  const m = METRICS[metric];
  const moves = useMemo(() => w.moves.filter(x => period === 'all' || (period === 'day' ? x.date === workDate : String(x.date || '').slice(0, 7) === workDate.slice(0, 7))), [w.moves, period, workDate]);
  const live = w.rows.filter(r => r.base || r.stock || r.sold || r.shop || r.other || r.office || r.returned);
  const stock = live.reduce((a, r) => a + r.stock, 0);
  const base = live.reduce((a, r) => a + r.base, 0);
  const byHand = live.reduce((a, r) => a + r.byHand + r.adjusted, 0);
  const fromFactory = live.reduce((a, r) => a + r.received - r.byHand, 0);
  const out = live.reduce((a, r) => a + r.sold + r.shop + r.other + r.office - r.returned - r.due, 0);
  const worth = live.reduce((a, r) => a + Math.max(0, r.stock) * r.price, 0);
  const leftPct = base > 0 ? Math.max(0, Math.min(100, Math.floor((stock / base) * 100))) : 0;
  const sum = (k) => (k === 'stock' ? stock : moves.filter(x => METRICS[k].types.includes(x.type)).reduce((a, x) => a + (x.type === 'cancel' || x.type === 'officeBack' ? -1 : 1) * x.qty, 0));
  const due = w.rows.reduce((a, r) => a + r.due, 0);
  const toMake = w.rows.reduce((a, r) => a + sumSizes(r.toMake), 0);

  let groups;
  if (metric === 'stock') {
    const by = {};
    live.forEach(r => { const g = by[r.product] = by[r.product] || { product: r.product, qty: 0, codes: [] }; g.qty += r.stock; g.codes.push({ ...r, qty: r.stock }); });
    groups = Object.values(by).sort((a, b) => b.qty - a.qty);
  } else groups = groupMoves(moves, m.types);
  const s = normCode(q);
  const found = s ? groups.flatMap(g => g.codes.filter(c => c.code.includes(s) || normCode(pName(g.product)).includes(s)).map(c => ({ ...c, product: g.product }))).sort(w.byCategory) : [];
  const addEntry = (what, start) => setEntry({ what, start });
  const inStock = new Set(live.map(r => pName(r.product)));
  const empty = getConfig('fac_products', FAC_PRODUCTS).filter(c => !inStock.has(en(c)));
  const entries = moves.filter(x => m.types.includes(x.type));
  const places = Object.entries(entries.reduce((a, x) => { const k = en(x.place) || '—'; a[k] = (a[k] || 0) + (x.type === 'cancel' || x.type === 'officeBack' ? -1 : 1) * x.qty; return a; }, {})).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  const pick = (k) => {
    setMetric(k); setQ('');
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => detail.current && detail.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest' }));
  };
  const top = useRef(null);
  const [startOnly, setStartOnly] = useState('all');
  const idle = live.filter(r => idleDays(r, todayStr) >= IDLE_LIMIT);
  const openPage = (p, filter = 'all') => { setStartOnly(filter); setPage(p); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' })); };
  const overlays = (
    <>
      {code && <CodeModal code={code} w={w} onClose={() => setCode(null)} onCount={c => { setCode(null); setCount(c); }} onEntry={(k, st) => { setCode(null); addEntry(k, st); }} />}
      {entry && <EntryModal w={w} what={entry.what} start={entry.start} onClose={() => setEntry(null)} />}
      {cats && <CategoryModal used={new Set(BRANDS.flatMap(b => all.of(b).rows.map(r => r.product)))} onClose={() => setCats(false)} />}
      {count !== null && <CountModal key={count} w={w} initialCode={count} onClose={() => setCount(null)} />}
    </>
  );
  if (page !== undefined) {
    return (
      <div ref={top} className="w-anchor">
        <CategoryPage w={w} metric={metric} groups={groups} product={page} startOnly={startOnly} onOpen={p => openPage(p)} onBack={() => openPage(undefined)} onCode={setCode} onEdit={setCount} onEntry={addEntry}>
          {metric !== 'stock' && <MoveTable w={w} title={`${m.label} — every entry`} moves={entries.filter(x => page === null || x.product === page)} />}
        </CategoryPage>
        {overlays}
      </div>
    );
  }
  return (
    <div ref={top} className="w-anchor">
      {w.pending.length > 0 && <button type="button" className="w-waiting" onClick={() => go('receive')}><Truck size={18} /><span><b>{w.pending.length} {w.pending.length === 1 ? 'delivery' : 'deliveries'}</b> from the factory waiting — {pcs(w.pending.reduce((a, x) => a + num(x.qty), 0))}</span><em>Receive <ArrowRight size={15} /></em></button>}
      {idle.length > 0 && <button type="button" className="w-waiting idle" onClick={() => { pick('stock'); openPage(null, 'idle'); }}><AlertTriangle size={20} /><span><b>{codesText(idle.length)}</b> ({pcs(idle.reduce((a, r) => a + r.stock, 0))}) in stock with no sale for {IDLE_LIMIT} days or more</span><em>See them <ArrowRight size={15} /></em></button>}
      {due > seenDue && <button type="button" className="w-waiting make" onClick={() => { onSeen(due); go('requisition'); }}><FileText size={18} /><span><b>{pcs(due)}</b> are ordered but not in stock{toMake > 0 ? <> — <b>{pcs(toMake)}</b> not on a requisition yet</> : ', all on a requisition'}</span><em>Requisition <ArrowRight size={15} /></em></button>}

      <div className={`w-hero ${BRAND_LOOK[w.brand].cls}`}>
        <div className="w-hero-main">
          <span>{w.brand} — in warehouse now</span>
          <b><Count value={stock} /><small> pcs</small></b>
          <div className="w-meter"><i style={{ width: `${leftPct}%` }} /></div>
          <span>{leftPct}% of {pcs(base)} still here • {codesText(live.filter(r => r.stock > 0).length)}{worth > 0 ? ` • worth ${tk(worth)}` : ''}</span>
        </div>
        <div>
          <div className="w-pipe">
            {[[Factory, 'From factory', fromFactory], [Hand, 'Added by hand', byHand], [Warehouse, 'In stock', stock], [Send, 'Went out', out]].map(([Icon, l, v], i) => (
              <React.Fragment key={l}>{i === 1 ? <i className="w-plus">+</i> : i > 1 && <i className="w-wire" style={{ animationDelay: `${i * -0.4}s` }} />}<div><span className="w-node"><Icon size={18} /></span><b>{fmtNum(v)}</b><small>{l}</small></div></React.Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="w-cards-head"><span>Click a card to see its categories, codes and sizes</span>
        <div className="w-chips">{[['all', 'All time'], ['month', 'This month'], ['day', workDate]].map(([k, l]) => <button key={k} type="button" className={`x-chip ${period === k ? 'on' : ''}`} onClick={() => setPeriod(k)}>{l}</button>)}</div></div>
      <div className="w-cards">{Object.entries(METRICS).map(([k, x], i) => (
        <button key={k} type="button" aria-pressed={metric === k} className={`w-card ${metric === k ? 'on' : ''}`} style={{ '--k': CARD_LIGHT, animationDelay: `${i * 55}ms` }} onClick={() => pick(k)}>
          <span className="w-card-ic"><x.icon size={18} /></span><span className="w-card-l">{x.label}</span><b><Count value={sum(k)} /></b><small>{k === 'stock' ? 'pcs now' : k === 'received' ? 'pcs in total' : 'pcs'}</small>
        </button>
      ))}</div>


      <div ref={detail} className="w-detail" key={metric}>
        <Card>
          <SectionHead icon={m.icon} title={m.label} sub={metric === 'stock' ? 'Click a category to open its full list of codes and sizes' : `${m.about} • ${pcs(sum(metric))}`} right={
            <div className="toolbar">
              <button type="button" className="btn btn-primary" onClick={() => addEntry(metric === 'stock' ? 'received' : metric)}><Plus size={15} /> {ENTRY[metric === 'stock' ? 'received' : metric][0]}</button>
              {metric === 'stock' && <button type="button" className="btn btn-ghost" onClick={() => setCats(true)}><Plus size={15} /> Category</button>}
              <div className="search-box"><Search size={15} /><input className="input" placeholder="Search a code…" value={q} onChange={e => setQ(e.target.value)} /></div>
              {metric === 'stock' && <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCount('')}><Pencil size={14} /> Edit stock</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={async () => {
                  const v = window.prompt('Sizes, separated by commas:', w.baseSizes.join(', '));
                  if (v === null) return;
                  const list = [...new Set(v.split(',').map(normSize))].filter(x => x !== NO_SIZE);
                  if (list.length && await setConfig('wh_sizes', list) !== false) notify('Sizes saved ✓', 'ok');
                }}><Settings size={14} /> Sizes</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={async () => {
                  const v = window.prompt('Show a size as low when it has this many pieces or fewer:', String(getConfig('wh_low', 10)));
                  const x = v === null ? NaN : parseInt(toLatin(v), 10);
                  if (x >= 0 && await setConfig('wh_low', x) !== false) notify('Low-stock limit saved ✓', 'ok');
                }}><AlertTriangle size={14} /> Low: {w.low}</button>
              </>}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
                const cols = sortSizes(groups.flatMap(g => g.codes.flatMap(c => Object.keys(c.sizes))), w.baseSizes);
                downloadCsv(`${w.brand.replace(/\W+/g, '-')}-${metric}.csv`, ['Category', 'Code', ...cols.map(sizeLabel), 'Pieces', 'Regular price', 'Discount price'], groups.flatMap(g => g.codes.map(c => [pName(g.product), c.code, ...cols.map(x => (metric === 'stock' ? c.sizes[x]?.stock : c.sizes[x]) || 0), c.qty, w.byCode[c.code]?.regular || '', w.byCode[c.code]?.discount || ''])));
              }}><Download size={14} /> CSV</button>
            </div>} />
          {['shop', 'office', 'other', 'sold'].includes(metric) && places.length > 0 && <div className="w-places">{places.map(([k, v]) => <span key={k}>{k}<b>{fmtNum(v)}</b></span>)}</div>}
          {s ? <CodeTable key={s} w={w} metric={metric} codes={found} showCategory onCode={setCode} onEdit={setCount} />
            : <CategoryCards metric={metric} groups={groups} empty={metric === 'stock' ? empty : []} onOpen={openPage} onAdd={st => addEntry('received', st)} onNew={metric === 'stock' ? () => setCats(true) : null} />}
        </Card>
        {metric !== 'stock' && entries.length > 0 && <MoveTable w={w} title={`${m.label} — every entry`} moves={entries} />}
        {metric === 'received' && <StockReconcile w={w} />}
      </div>
      {metric === 'stock' && live.length > 0 && <div className="w-over"><InOutChart w={w} /><LowList w={w} rows={live} onCode={setCode} /><IdleList rows={live} today={todayStr} onCode={setCode} /></div>}
      {overlays}
    </div>
  );
}

// Factory sent vs warehouse received, per code
export function StockReconcile({ w }) {
  const rows = w.rows.filter(r => r.sent || r.received);
  const waiting = {};
  w.pending.forEach(s => { const k = normCode(s.code); waiting[k] = (waiting[k] || 0) + num(s.qty); });
  if (!rows.length) return null;
  return (
    <Card>
      <SectionHead icon={Factory} title={`Factory sent vs warehouse received — ${w.brand}`} sub="Shows any code where the two do not match"
        right={<button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadCsv('stock-reconcile.csv', ['Brand', 'Code', 'Product', 'Factory sent', 'Received', 'Waiting', 'Difference'], rows.map(r => [w.brand, r.code, pName(r.product), r.sent, r.received, waiting[r.code] || 0, r.diff + (waiting[r.code] || 0)]))}><Download size={14} /> CSV</button>} />
      <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead><tr><th>Code</th><th className="num">Factory sent</th><th className="num">Received</th><th>Match</th></tr></thead>
          <tbody>{rows.map(r => {
            const wait = waiting[r.code] || 0;
            const d = r.diff + wait; // pieces still on the way are not a mismatch
            return (
              <tr key={r.code}><td className="w-codecell">{r.code}<small>{pName(r.product)}</small></td><td className="num">{fmtNum(r.sent)}</td><td className="num">{fmtNum(r.received)}</td>
                <td><span className="w-badges">{d === 0 ? (!wait && <span className="badge green">Matched ✓</span>) : <span className="badge red">{d > 0 ? `${fmtNum(d)} extra` : `${fmtNum(-d)} short`}</span>}{wait > 0 && <span className="badge amber">{fmtNum(wait)} waiting</span>}</span></td></tr>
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
const BRAND_KEY = 'swerp_wh_brand';
export function WarehouseDesk() {
  const { workDate } = useERP();
  const all = useWarehouse();
  const [brand, setBrand] = useState(() => { try { const b = localStorage.getItem(BRAND_KEY); return BRANDS.includes(b) ? b : BRANDS[0]; } catch { return BRANDS[0]; } });
  const [tab, setTab] = useState('stock');
  const w = all.of(brand);
  const due = w.rows.reduce((a, r) => a + r.due, 0);
  // The red requisition notice goes away once it has been opened, and returns only when more has to be made
  const seenKey = `swerp_req_seen_${BRAND_LOOK[brand].mark}`;
  const [seen, setSeen] = useState({});
  const seenDue = seen[seenKey] ?? (() => { try { return num(localStorage.getItem(seenKey)); } catch { return 0; } })();
  const onSeen = (n) => { setSeen(x => ({ ...x, [seenKey]: n })); try { localStorage.setItem(seenKey, String(n)); } catch { /* private mode */ } };
  useEffect(() => { if (w.rows.length && (tab === 'requisition' ? due !== seenDue : due < seenDue)) onSeen(due); }); // eslint-disable-line
  const choose = (b) => { setBrand(b); try { localStorage.setItem(BRAND_KEY, b); } catch { /* private mode */ } };
  return (
    <div className="w-desk">
      <header className="w-title"><span><Warehouse size={26} /></span><h2>Warehouse</h2><p>Received goods add to stock, orders take them out, returns and cancelled orders put them back</p></header>
      <NoticeBoard />
      <AssignedInbox role="warehouse" />
      <BrandSwitch all={all} value={brand} onChange={choose} />
      <nav className="w-tabs" aria-label="Warehouse sections">{[
        { id: 'stock', color: '#0F766E', label: 'Dashboard', icon: Boxes },
        { id: 'receive', color: '#15803D', label: 'Receive', icon: PackageCheck, count: w.pending.length },
        { id: 'sale', color: '#1D4ED8', label: 'Orders', icon: ShoppingCart },
        { id: 'requisition', color: '#C8141C', label: 'Requisition', icon: FileText, count: w.rows.filter(r => sumSizes(r.toMake)).length || undefined },
        { id: 'return', color: '#6D28D9', label: 'Returns', icon: Undo2 },
        { id: 'shop', color: '#B45309', label: 'To shops', icon: Store },
        { id: 'office', color: '#BE185D', label: 'Head office', icon: Building2, count: w.atOffice.length || undefined },
        { id: 'other', color: '#475569', label: 'Others', icon: Gift },
        { id: 'history', color: '#0F2547', label: 'History', icon: ClipboardList },
      ].map(t => (
        <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} className={tab === t.id ? 'on' : ''} style={{ '--k': t.color }} onClick={() => setTab(t.id)}><t.icon size={19} /><span>{t.label}</span>{t.count ? <em>{t.count}</em> : null}</button>
      ))}</nav>
      {/* keyed by brand: a half-typed entry must never be saved to the other brand */}
      <div key={`${brand}-${tab}`} className="w-page">
        {tab === 'stock' && <StockBoard w={w} all={all} go={setTab} seenDue={seenDue} onSeen={onSeen} />}
        {tab === 'receive' && (
          <>
            <TabTotals w={w} types={['receive']} extra={['Waiting to receive', w.pending.reduce((a, x) => a + num(x.qty), 0)]} />
            <Card>
              <SectionHead icon={PackageCheck} title={`From the factory — ${brand}`} sub="If the count matches, one click receives it. If not, change the number and the factory sees the difference." />
              {w.pending.length === 0 ? <div className="x-empty">Everything has been received ✓</div> : w.pending.map(s => <ReceiveBox key={s._id} s={s} w={w} />)}
            </Card>
            <MoveTable w={w} title={`Received in ${workDate.slice(0, 7)}`} moves={w.moves.filter(m => m.type === 'receive' && String(m.date || '').slice(0, 7) === workDate.slice(0, 7))} empty="Nothing received this month" />
          </>
        )}
        {tab === 'sale' && <SaleTab w={w} />}
        {tab === 'requisition' && <RequisitionTab w={w} />}
        {tab === 'return' && <ReturnTab w={w} />}
        {TAKE[tab] && <TakeOutTab w={w} kind={tab} />}
        {tab === 'history' && <HistoryTab w={w} />}
      </div>
    </div>
  );
}

export const STOCK_CSS = `
  @keyframes w-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
  @keyframes w-flow { to { background-position: 18px 0; } }
  @keyframes w-nudge { 50% { transform: translateX(4px); } }
  .w-page { animation: w-rise .35s var(--ease) backwards; }
  .w-detail { animation: w-rise .35s var(--ease) backwards; scroll-margin: 90px; }
  .w-title { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 26px 20px 24px; margin-bottom: 18px; border-radius: 34px; background: linear-gradient(120deg, #D6E5FA 0%, #E6EFFC 50%, #D6E5FA 100%); border: 1.5px solid #B4CDF0; box-shadow: 0 16px 30px -24px rgba(47,95,168,.55); }
  .w-title span { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 50%; background: #3A6DB8; color: #fff; } .w-title h2 { margin: 12px 0 4px; font-size: 34px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; color: var(--text-strong); } .w-title p { margin: 0; text-align: center; font-size: 14px; color: #3F5573; }
  .w-brands { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
  .w-brand { --b: #D9757A; --ink: #3D090D; position: relative; display: flex; align-items: center; gap: 16px; text-align: left; font-family: inherit; cursor: pointer; color: var(--ink); border: 0; border-radius: 24px; padding: 18px 30px 18px 22px; background: linear-gradient(120deg, #F2A9AB, #E58A8E); box-shadow: 0 16px 30px -22px #C9666B; transition: transform .25s var(--ease), box-shadow .25s; }
  .w-brand.sr { --b: #4B515B; --ink: #fff; background: linear-gradient(120deg, #2E333B, #6B727D); box-shadow: 0 16px 30px -20px #2E333B; }
  .w-brand:hover { transform: translateY(-2px); } .w-brand.on { box-shadow: 0 0 0 3px #fff, 0 0 0 6px var(--b), 0 22px 36px -18px var(--b); }
  .w-mark { flex: none; display: grid; place-items: center; width: 60px; height: 60px; border-radius: 50%; background: #fff; color: #2E333B; font-weight: 800; font-family: var(--font-num); font-size: 18px; } .w-mark img { width: 72%; display: block; }
  .w-brand-name { flex: 1; min-width: 0; font-size: 20px; font-weight: 800; } .w-brand-name small { display: block; font-size: 13px; font-weight: 500; color: inherit; }
  .w-brand-qty { font-family: var(--font-num); font-size: 32px; font-weight: 800; font-variant-numeric: tabular-nums; } .w-brand-qty small { font-size: 13px; font-weight: 600; margin-left: 5px; }
  .w-tabs { display: flex; gap: 8px; padding: 8px; margin-bottom: 18px; border-radius: 20px; background: #E6EAF1; overflow-x: auto; scrollbar-width: thin; }
  .w-tabs button { flex: 1 0 auto; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; padding: 0 12px; font: inherit; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; border: 0; border-radius: 12px 24px; corner-shape: round bevel; background: transparent; color: #334155; transition: background .2s, color .2s, box-shadow .2s; }
  .w-tabs button svg { color: var(--k); flex: none; } .w-tabs button:hover { background: #fff; } .w-tabs button.on { background: var(--k); color: #fff; box-shadow: 0 14px 24px -14px var(--k); } .w-tabs button.on svg { color: #fff; }
  .w-tabs em { font-style: normal; font-size: 12.5px; font-family: var(--font-num); min-width: 22px; padding: 2px 7px; border-radius: 20px; background: var(--k); color: #fff; } .w-tabs button.on em { background: #fff; color: var(--k); }
  .w-hero.sr { --soft: #D5D9DF; background: linear-gradient(125deg, #23272D 0%, #3C424B 65%, #7A828E 135%); }
  .w-waiting.make { color: #fff; border: 0; padding: 18px 28px; font-size: 16px; border-radius: 18px; background: linear-gradient(120deg, #DC1A22, #B00F16); box-shadow: 0 18px 30px -20px #B00F16; }
  .w-cards { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 14px; margin-bottom: 22px; }
  .w-card { position: relative; display: grid; align-content: start; justify-items: start; text-align: left; font: inherit; cursor: pointer; padding: 18px 20px; border: 1.5px solid var(--border); border-radius: 22px; color: var(--text-strong); background: #fff; box-shadow: var(--shadow); animation: w-rise .45s var(--ease) backwards; transition: transform .25s var(--ease), box-shadow .25s, background .25s, color .25s, border-color .25s; }
  .w-card:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--k) 45%, #fff); }
  .w-card.on { transform: translateY(-4px); border-color: #6C9DEB; background: linear-gradient(160deg, #F1F6FF, #CFE1FC); box-shadow: 0 0 0 4px rgba(108,157,235,.28), 0 0 30px 2px rgba(108,157,235,.5); }
  .w-card-ic { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; background: #EDF1F7; color: #334155; transition: background .25s, color .25s; } .w-card.on .w-card-ic { background: var(--k); color: #fff; }
  .w-card-l { font-size: 14.5px; font-weight: 700; margin-top: 12px; } .w-card b { font-family: var(--font-num); font-size: 30px; line-height: 1.15; font-variant-numeric: tabular-nums; } .w-card > small { font-size: 12.5px; color: var(--muted); } .w-card.on > small { color: #3F5573; }
  .w-cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
  .w-cat { position: relative; display: flex; flex-direction: column; text-align: left; font: inherit; cursor: pointer; min-height: 176px; padding: 16px 18px; border: 1.5px solid color-mix(in srgb, var(--k) 24%, #fff); border-radius: 22px; background: linear-gradient(160deg, #fff 40%, color-mix(in srgb, var(--k) 9%, #fff)); color: var(--text-strong); animation: w-rise .4s var(--ease) backwards; transition: transform .25s var(--ease), box-shadow .25s, border-color .2s; }
  .w-cat:hover { transform: translateY(-4px); border-color: var(--k); box-shadow: 0 22px 34px -24px var(--k); } .w-cat-top { display: flex; justify-content: space-between; align-items: center; } .w-cat-ic { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; background: var(--k); color: #fff; } .w-cat-go { color: var(--k); transition: transform .2s; } .w-cat:hover .w-cat-go { transform: translateX(4px); }
  .w-cat-name { margin-top: 12px; font-size: 16.5px; font-weight: 800; } .w-cat b { font-family: var(--font-num); font-size: 27px; line-height: 1.2; font-variant-numeric: tabular-nums; } .w-cat small { font-size: 12.5px; font-weight: 500; color: var(--muted); } .w-cat-foot { height: 6px; margin: 8px 0 6px; border-radius: 6px; background: color-mix(in srgb, var(--k) 14%, #fff); overflow: hidden; } .w-cat-foot i { display: block; height: 100%; border-radius: 6px; background: var(--k); transition: width .7s var(--ease); }
  .w-cat.all { border-color: #6C9DEB; background: linear-gradient(160deg, #F1F6FF, #CFE1FC); } .w-cat.all small { color: #3F5573; } .w-cat.all .w-cat-foot { background: #fff; }
  .w-cat.none { background: #F8FAFC; border-color: var(--border); } .w-cat.none .w-cat-ic { background: #CBD3DE; color: #334155; } .w-cat.none b { color: #64748B; } .w-cat.new { align-items: center; justify-content: center; border-style: dashed; background: transparent; color: var(--k); }
  .w-anchor { scroll-margin-top: 90px; } .w-desk:has(.w-catpage) > :is(.w-title, .w-brands, .w-tabs) { display: none; }
  .w-catpage { animation: w-rise .35s var(--ease) backwards; } .w-catpage-head { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; padding: 18px 36px 18px 20px; margin-bottom: 14px; border-radius: 34px; color: #fff; background: linear-gradient(120deg, #2F5FA8, #4272B9); } .w-catpage-head > div { flex: 1; } .w-catpage-head h2 { margin: 0; font-size: 28px; line-height: 1.2; color: #fff; } .w-catpage-head > div span { font-size: 13.5px; } .w-catpage-head > b { font-family: var(--font-num); font-size: 34px; } .w-catpage-head > b small { font-size: 14px; font-weight: 600; }
  .w-back { display: flex; align-items: center; gap: 8px; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; padding: 13px 22px 13px 18px; border: 0; border-radius: 999px; background: #fff; color: var(--k); } .w-catnav { margin-bottom: 14px; } .w-catnav .x-chip.on { background: var(--k); border-color: var(--k); color: #fff; } .w-catbar { margin-bottom: 14px; } .w-catbar .search-box { flex: 1; min-width: 200px; } .w-catbar .search-box .input { width: 100%; }
  .w-full { max-height: 72vh; overflow: auto; } .w-full .erp-table th, .w-full .erp-table td { padding-left: 9px; padding-right: 9px; } .w-full .erp-table tr > :first-child { padding-left: 14px; } .w-full thead th { position: sticky; top: 0; z-index: 2; background: #F8FAFC; } .w-full tfoot td { position: sticky; bottom: 0; z-index: 2; background: #E9EEF5 !important; font-weight: 800; } .w-more { width: 100%; justify-content: center; margin-top: 10px; }
  .w-idle-tag { color: #A11919 !important; } .w-idle { border-color: #F0B4B4 !important; } .w-auto { display: flex; align-items: center; height: 42px; padding: 0 14px; border-radius: 10px; background: #EAF7EE; color: #14602F; font-weight: 800; font-size: 16px; font-family: var(--font-num); min-width: 110px; }
  .w-catrow td { background: #0F2547 !important; color: #fff !important; font-weight: 800; font-size: 14.5px; } .w-catrow span { float: right; font-family: var(--font-num); }
  .w-over { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(0, 1fr); gap: 16px; margin: 18px 0; align-items: stretch; animation: w-rise .45s var(--ease) backwards; } .w-over > .card { margin: 0; }
  .w-brand:focus-visible, .w-card:focus-visible, .w-cat:focus-visible, .w-tabs button:focus-visible, .w-back:focus-visible { outline: 3px solid #0F2547; outline-offset: 3px; } .w-tabs button:focus-visible { outline-offset: -3px; }
  .w-pick { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .w-pick button { --b: #C8141C; display: flex; align-items: center; gap: 10px; font: inherit; font-weight: 700; cursor: pointer; padding: 8px 16px 8px 8px; border-radius: 14px; border: 2px solid var(--border); background: #fff; color: var(--text-strong); }
  .w-pick button.sr { --b: #4B515B; } .w-pick .w-mark { border: 1px solid var(--border); }
  .w-pick button.on { border-color: var(--b); background: color-mix(in srgb, var(--b) 5%, #fff); }
  .w-pick .w-mark { width: 34px; height: 34px; border-radius: 10px; font-size: 13px; }
  .w-last { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 13px 18px; margin-bottom: 14px; border: 1px solid #B4CDF0; border-radius: 16px; background: #EDF4FE; color: #1E3A63; font-size: 14.5px; } .w-last svg { flex: none; } .w-last small { margin-left: auto; font-size: 13px; color: #3F5573; }
  .w-a4 { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 14px; margin-top: 10px; border-radius: 12px; background: #FFF6DC; color: #6B4700; font-size: 14px; } .w-a4.full { background: #EAF7EE; color: #14602F; }
  .w-waiting.idle { border-radius: 18px; padding: 14px 26px; }
  .w-waiting { width: 100%; display: flex; align-items: center; gap: 12px; font: inherit; font-size: 14px; text-align: left; cursor: pointer; background: #FFF8E6; border: 1px solid #F6D68B; color: #7A4A06; border-radius: 14px; padding: 12px 16px; margin-bottom: 14px; }
  .w-waiting span { flex: 1; } .w-waiting em { font-style: normal; font-weight: 700; display: flex; align-items: center; gap: 6px; } .w-waiting em svg { animation: w-nudge 1.4s ease-in-out infinite; }
  .w-hero { display: grid; grid-template-columns: minmax(240px, 1fr) minmax(0, 1.7fr); gap: 32px; align-items: center; margin-bottom: 16px; padding: 26px 36px; border-radius: 34px; color: #fff; --soft: #E3EDFB; background: linear-gradient(120deg, #2F5FA8 0%, #4272B9 100%); box-shadow: 0 24px 48px -28px rgba(10,24,48,.8); }
  .w-hero-main > span { font-size: 13.5px; color: var(--soft); }
  .w-hero-main > b { display: block; font-family: var(--font-num); font-size: 48px; line-height: 1.15; font-weight: 800; font-variant-numeric: tabular-nums; }
  .w-hero-main b small { font-size: 16px; font-weight: 600; color: var(--soft); }
  .w-meter { height: 8px; border-radius: 8px; background: rgba(255,255,255,.16); overflow: hidden; margin: 10px 0; }
  .w-meter i { display: block; height: 100%; border-radius: 8px; background: #4ADE80; transition: width .8s var(--ease); }
  .w-pipe { display: flex; align-items: flex-start; }
  .w-pipe > div { flex: none; width: 86px; text-align: center; display: flex; flex-direction: column; align-items: center; }
  .w-node { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.28); margin-bottom: 6px; }
  .w-pipe b { font-family: var(--font-num); font-size: 18px; font-variant-numeric: tabular-nums; } .w-pipe small { font-size: 12px; color: var(--soft); }
  .w-wire { flex: 1; min-width: 12px; height: 3px; margin-top: 20px; border-radius: 3px; background: repeating-linear-gradient(90deg, #4ADE80 0 9px, transparent 9px 18px); background-size: 18px 3px; animation: w-flow .9s linear infinite; }
  .w-cards-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin: 4px 2px 12px; font-size: 13px; color: var(--muted); }
  .w-chips { display: flex; gap: 8px; flex-wrap: wrap; }
  .w-legend { display: flex; gap: 16px; font-size: 13px; color: var(--text); } .w-legend span { display: flex; align-items: center; gap: 6px; } .w-legend i, .w-day em i { width: 10px; height: 10px; border-radius: 3px; }
  .w-legend .in, .w-plot .in { background: #1D4ED8; } .w-legend .out, .w-plot .out { background: #E07A1F; }
  .w-chart { display: grid; grid-template-columns: auto 1fr; gap: 10px; margin-top: 6px; }
  .w-axis { height: 170px; display: flex; flex-direction: column; justify-content: space-between; text-align: right; font-size: 12px; color: var(--muted); font-family: var(--font-num); } .w-axis span { line-height: 0; }
  .w-plot { display: flex; background: linear-gradient(#E7EBF0, #E7EBF0) 0 0 / 100% 1px no-repeat, linear-gradient(#E7EBF0, #E7EBF0) 0 85px / 100% 1px no-repeat, linear-gradient(#B9C4D1, #B9C4D1) 0 170px / 100% 1px no-repeat; }
  .w-day { flex: 1; min-width: 0; position: relative; padding: 0; border: 0; background: transparent; font: inherit; cursor: default; } .w-day:hover, .w-day:focus-visible { background: rgba(29,78,216,.06); outline: none; }
  .w-day > span { height: 170px; display: flex; align-items: flex-end; justify-content: center; gap: 2px; } .w-day > span i { width: 34%; max-width: 16px; border-radius: 4px 4px 0 0; transition: height .6s var(--ease); }
  .w-day small { display: block; height: 20px; margin-top: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; display: flex; justify-content: center; }
  .w-day em { position: absolute; z-index: 5; top: 8px; left: calc(100% + 4px); min-width: 108px; padding: 10px 12px; border-radius: 10px; background: #fff; border: 1px solid var(--border); box-shadow: 0 12px 28px -12px rgba(15,23,42,.35); font-style: normal; font-size: 12.5px; text-align: left; color: var(--text); pointer-events: none; } .w-day em.left { left: auto; right: calc(100% + 4px); }
  .w-day em span { display: flex; align-items: center; gap: 6px; margin-top: 4px; } .w-day em span b { margin-left: auto; font-family: var(--font-num); } .w-day em b { color: var(--text-strong); }
  .w-low { display: flex; flex-direction: column; max-height: 196px; overflow-y: auto; } .w-low button { display: grid; grid-template-columns: auto 1fr auto 74px; gap: 10px; align-items: center; font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; border: 0; border-bottom: 1px solid #EEF2F7; background: transparent; padding: 10px 4px; color: var(--text); } .w-low button:hover { background: #F4F8FF; }
  .w-low b { font-family: var(--font-num); color: var(--text-strong); } .w-low span { color: var(--muted); } .w-low i { font-style: normal; font-weight: 800; padding: 2px 9px; border-radius: 7px; background: #F1F5F9; color: var(--text-strong); font-size: 12.5px; } .w-low em { font-style: normal; font-weight: 700; text-align: right; color: #8A4B08; } .w-low em.out { color: var(--red); }
  .w-totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 16px; } .w-totals > div { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 12px 16px; color: var(--text-strong); } .w-totals span { display: block; font-size: 13px; color: var(--muted); } .w-totals span[aria-label] { display: inline; font-size: inherit; color: inherit; } .w-totals b { font-size: 24px; font-family: var(--font-num); font-variant-numeric: tabular-nums; } .w-totals small { margin-left: 5px; font-size: 12px; color: var(--muted); }
  .w-totals .last { background: #0F2547; border-color: #0F2547; color: #fff; } .w-totals .last > span, .w-totals .last small { color: #BFD0EA; }
  .w-office { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; } .w-office-item { border: 1px solid #EBCBDB; background: #FFF9FB; border-radius: 14px; padding: 14px 16px; }
  .w-office-top, .w-office-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; } .w-office-qty { font-family: var(--font-num); font-size: 16px; color: var(--text-strong); }
  .w-office-why { margin: 8px 0 12px; font-size: 13.5px; } .w-office-why b { color: var(--text-strong); } .w-office-why span { display: block; color: var(--muted); } .w-office-back { margin-top: 14px; }
  .w-rowacts { white-space: nowrap; text-align: right; } .w-rowacts button + button { margin-left: 6px; }
  .w-plus { flex: 1; text-align: center; font-style: normal; font-weight: 800; font-size: 20px; line-height: 42px; color: var(--soft); min-width: 12px; }
  .w-places { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .w-places span { font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 10px; background: #F1F5F9; color: var(--text); } .w-places b { margin-left: 8px; font-family: var(--font-num); color: var(--text-strong); }
  .w-chev { color: var(--muted); transition: transform .25s var(--ease); }
  .w-price s, .w-old { color: var(--muted); text-decoration: line-through; } .w-now, .w-price b { font-weight: 800; color: var(--text-strong); font-family: var(--font-num); } .w-worth { font-size: 14px; color: var(--muted); } .w-worth b { color: var(--text-strong); font-size: 17px; }
  .w-code-price { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 14px; margin-bottom: 12px; border: 1px solid var(--border); border-radius: 12px; } .w-code-price > div { display: flex; gap: 22px; font-size: 13.5px; color: var(--muted); } .w-code-price b { font-size: 16px; color: var(--text-strong); font-family: var(--font-num); }
  .w-label-top { display: flex; justify-content: space-between; gap: 20px; flex-wrap: wrap; margin-bottom: 16px; } .w-label-top > div { flex: 1; min-width: 220px; } .w-label-view { border: 1px solid var(--border-strong); border-radius: 6px; background: #fff; }
  .w-size.soft { border-color: #E3A73B; background: #FFFBEB; } .w-size.soft small { color: #8A4B08; font-weight: 700; } .w-due { display: block; font-size: 12px; color: var(--red); white-space: nowrap; } .w-red { color: var(--red); }
  .w-make { width: 62px; height: 38px; text-align: center; font: inherit; font-size: 15px; font-weight: 800; font-family: var(--font-num); border: 1px solid #D9E1EB; border-radius: 9px; background: #fff; color: var(--text-strong); } .w-make.on { border-color: #86B0FB; background: #F5F9FF; } .w-make:focus { outline: 3px solid rgba(59,130,246,.35); }
  .w-reqs { display: flex; flex-direction: column; gap: 10px; } .w-req { border: 1px solid var(--border); border-radius: 14px; overflow: hidden; } .w-req > .table-wrap { margin: 0 14px 14px; }
  .w-req-head { display: flex; align-items: center; gap: 12px; padding-right: 14px; } .w-req-head > button { flex: 1; min-width: 0; display: grid; grid-template-columns: 90px 130px 1fr auto 20px; gap: 16px; align-items: center; font: inherit; text-align: left; cursor: pointer; border: 0; background: transparent; padding: 13px 16px; color: var(--text); } .w-req-head > button:focus-visible { outline: 3px solid rgba(59,130,246,.5); outline-offset: -3px; }
  .w-req-head > button > b { font-size: 16px; font-family: var(--font-num); color: var(--text-strong); } .w-req-head small { display: block; font-size: 12px; font-weight: 500; color: var(--muted); } .w-req-head strong { text-align: right; font-family: var(--font-num); color: var(--text-strong); } .w-chev.up { transform: rotate(180deg); }
  .w-acts { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin-bottom: 12px; }
  .w-acts button { display: flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; padding: 11px 10px; border-radius: 12px; border: 1px solid #C9D8F6; background: #F5F9FF; color: var(--primary); } .w-acts button:hover { background: #E8F0FF; }
  .w-catlist { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-height: 380px; overflow-y: auto; } .w-catlist > div { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 46px; padding: 6px 12px; border: 1px solid var(--border); border-radius: 10px; font-size: 14px; }
  .w-none { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 34px 16px; text-align: center; color: var(--muted); font-size: 13.5px; } .w-none b { color: var(--text-strong); font-size: 15px; margin-top: 6px; }
  .w-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .w-inline:not(.w-line) { margin-bottom: 2px; }
  .w-muted { font-size: 12.5px; color: var(--muted); }
  .w-codecell { font-weight: 800; color: var(--text-strong) !important; font-family: var(--font-num); white-space: nowrap; }
  .w-codecell small, .w-sub { display: block; font-size: 12px; font-weight: 500; color: var(--muted); }
  .w-stock th:first-child, .w-stock td:first-child { position: sticky; left: 0; z-index: 1; background: #fff; }
  .w-stock thead th:first-child { z-index: 3; background: #F8FAFC; }
  .w-stock .w-c { text-align: center; padding-left: 6px; padding-right: 6px; }
  .w-row { cursor: pointer; } .w-row:hover td:first-child { background: #F4F8FF; }
  .w-row:focus-visible { outline: 3px solid rgba(59,130,246,.45); outline-offset: -3px; }
  .w-cell { display: inline-block; min-width: 46px; padding: 5px 8px; border-radius: 8px; background: #ECFDF3; color: #14602F; font-weight: 800; font-family: var(--font-num); }
  .w-cell.low { background: #FEF3C7; color: #8A4B08; } .w-cell.out { background: #FEE2E2; color: #A11919; } .w-cell.plain { background: #F1F5F9; color: var(--text-strong); } .w-cell.none { background: transparent; color: #94A3B8; }
  .w-total { font-size: 16px; font-weight: 800; color: var(--primary) !important; }
  .w-left { display: flex; align-items: center; gap: 8px; } .w-left > div { flex: 1; height: 7px; border-radius: 7px; background: #E8EDF4; overflow: hidden; }
  .w-left i { display: block; height: 100%; border-radius: 7px; background: #16A34A; } .w-left i.amber { background: #D97706; } .w-left i.red { background: #DC2626; }
  .w-left span { width: 40px; text-align: right; font-size: 12.5px; font-weight: 700; font-family: var(--font-num); }
  .w-line, .w-recv { border: 1px solid var(--border); background: var(--surface-sunken); border-radius: 14px; padding: 14px; margin-bottom: 12px; }
  .w-recv { background: #FFFCF3; border-color: #F6D68B; }
  .w-line-top { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; } .w-line-top .field { flex: 1 1 150px; max-width: 200px; }
  .w-line-info { flex: 1; min-width: 160px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; min-height: 40px; color: var(--muted); } .w-line-info b { color: var(--text-strong); font-family: var(--font-num); }
  .w-code { font-weight: 800; font-family: var(--font-num); }
  .w-code-big { font-size: 19px; font-family: var(--font-num); color: var(--text-strong); margin-right: 4px; }
  .w-recv-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; color: var(--text); margin-bottom: 12px; }
  .w-sizes { display: flex; flex-wrap: wrap; gap: 10px; }
  .w-size { width: 92px; border: 1px solid #D9E1EB; border-radius: 12px; background: #fff; padding: 8px 6px; text-align: center; display: flex; flex-direction: column; align-items: center; transition: border-color .15s, box-shadow .15s; }
  .w-size:focus-within { border-color: #3B82F6; box-shadow: 0 0 0 4px rgba(59,130,246,.15); }
  .w-size-name { font-size: 12.5px; font-weight: 800; color: #475569; }
  .w-size input { width: 100%; border: 0; outline: 0; background: transparent; text-align: center; font-size: 22px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); padding: 2px 0; }
  .w-size input::placeholder { color: #B6C2D1; } .w-size small { font-size: 12px; color: var(--muted); }
  .w-size.on { border-color: #86B0FB; background: #F5F9FF; }
  .w-size.bad { border-color: #F08A8A; background: #FFF6F6; } .w-size.bad small { color: var(--red); font-weight: 700; }
  .w-size.total { background: #0F2547; border-color: #0F2547; justify-content: center; } .w-size.total span, .w-size.total small { color: #BFD0EA; } .w-size.total b { color: #fff; font-size: 22px; font-family: var(--font-num); }
  .w-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 12px; align-items: end; }
  .w-two .input, .w-line-top .input, .w-foot .input { height: 42px; padding-top: 0; padding-bottom: 0; } .w-two .w-chips { min-height: 42px; align-items: center; }
  .w-foot { display: flex; gap: 12px; align-items: flex-end; margin-top: 14px; flex-wrap: wrap; } .w-foot.end { justify-content: flex-end; align-items: center; } .w-foot .btn:disabled { opacity: .45; cursor: not-allowed; }
  .w-alert { display: flex; gap: 8px; align-items: center; margin: 10px 0 14px; padding: 10px 12px; border-radius: 10px; background: var(--red-soft); border: 1px solid #F5C2C2; color: var(--red); font-size: 13px; font-weight: 600; } .w-alert svg { flex-shrink: 0; }
  .w-hint { margin: 10px 0; padding: 9px 12px; border-radius: 10px; background: #FFFBEB; border: 1px solid #FDE68A; color: #854D0E; font-size: 12.5px; font-weight: 600; } .w-hint.ok { background: #F0FDF4; border-color: #BBF7D0; color: #166534; }
  .w-badges { display: inline-flex; flex-wrap: wrap; gap: 4px; }
  .w-badges > span:not(.badge) { display: inline-flex; gap: 5px; font-size: 12px; font-weight: 800; font-family: var(--font-num); background: #F1F5F9; border-radius: 7px; padding: 2px 7px; color: var(--text-strong); } .w-badges i { font-style: normal; font-weight: 600; color: var(--muted); }
  .w-paste { font-family: ui-monospace, Consolas, monospace; font-size: 13px; line-height: 1.6; resize: vertical; }
  .w-file { position: relative; overflow: hidden; cursor: pointer; } .w-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } .w-file:focus-within { outline: 3px solid rgba(59,130,246,.45); outline-offset: 2px; }
  .w-sumline { display: flex; gap: 6px; flex-wrap: wrap; margin: 12px 0 8px; }
  .w-ledger { max-height: 300px; overflow-y: auto; } .w-ledger > div { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 2px; border-bottom: 1px solid #EEF2F7; font-size: 12.5px; } .w-grow { flex: 1; color: var(--muted); }
  @media (max-width: 1320px) { .w-cards { grid-template-columns: repeat(4, 1fr); } }
  @media (max-width: 1180px) { .w-over { grid-template-columns: minmax(0, 1fr); } .w-hero { grid-template-columns: 1fr; gap: 22px; } }
  @media (max-width: 700px) {
    .w-brands { gap: 10px; } .w-brand { flex-wrap: wrap; gap: 10px; padding: 14px 16px; border-radius: 24px; } .w-title, .w-catpage-head { border-radius: 26px; } .w-waiting.make { padding: 16px 20px; } .w-brand .w-mark { width: 38px; height: 38px; } .w-brand-name { font-size: 15.5px; flex-basis: 55%; } .w-brand-name small { font-size: 12px; } .w-brand-qty { width: 100%; font-size: 24px; } .w-title h2 { font-size: 27px; } .w-cats { grid-template-columns: 1fr 1fr; gap: 10px; } .w-cat { min-height: 150px; padding: 14px; } .w-catpage-head { gap: 12px; padding: 16px; } .w-catpage-head > b { width: 100%; }
    .w-cards { grid-template-columns: 1fr 1fr; } .w-hero { padding: 18px; } .w-hero-main > b { font-size: 40px; } .w-pipe > div { width: 64px; } .w-pipe b { font-size: 15px; }
    .w-day:nth-child(4n) small { visibility: hidden; }
    .w-req-head { flex-wrap: wrap; padding: 0 12px 12px 0; } .w-req-head > button { flex-basis: 100%; grid-template-columns: auto 1fr auto 20px; gap: 10px; } .w-req-head > button > .w-left { display: none; }
   
    .w-size { width: calc(33.33% - 7px); } .w-line-top .field { flex-basis: 100%; max-width: none; } .w-foot .btn { width: 100%; }
  }
  @media (prefers-reduced-motion: reduce) { .w-page, .w-detail, .w-over, .w-card, .w-brand, .w-card, }
`;
