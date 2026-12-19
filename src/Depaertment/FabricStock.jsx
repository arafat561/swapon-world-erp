import React, { useState, useMemo } from 'react';
import { Layers, Calculator, Package, AlertTriangle, Plus, Trash2, Search, Download, Pencil, Check, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { dateOfISO, num, money } from '../constants/erpData';
import { Card, CardHeader, PageHeader, StatCard, Field } from '../components/UI';

const LOW_RATIO = 0.2; // অবশিষ্ট ২০% বা কম হলে "কম স্টক"

const remainingOf = (f) => num(f.total_quantity) - num(f.used_quantity);
const valueOf = (f) => num(f.total_price ?? num(f.total_quantity) * num(f.unit_price));
const stockState = (f) => {
  const total = num(f.total_quantity);
  const rem = remainingOf(f);
  if (rem <= 0) return { key: 'out', label: 'স্টক শেষ', badge: 'red' };
  if (total > 0 && rem / total <= LOW_RATIO) return { key: 'low', label: 'কম স্টক', badge: 'amber' };
  return { key: 'ok', label: 'পর্যাপ্ত', badge: 'green' };
};

export default function FabricStock({
  deptObj, fabricList, setFabricList, selectedHistoryDate, notify
}) {
  const [fabricForm, setFabricForm] = useState({
    product_category: 'Panjabi', fabric_name: '', fabric_color: '', fabric_design: '',
    total_quantity: '', unit_price: '', used_quantity: '', shortage_quantity: '0'
  });
  const [selectedFabricIds, setSelectedFabricIds] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [allDates, setAllDates] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editUsed, setEditUsed] = useState('');
  const [editShort, setEditShort] = useState('');

  const matchesSelectedDate = (d) => allDates || !selectedHistoryDate || d === selectedHistoryDate;

  const dateFiltered = useMemo(
    () => fabricList.filter(f => matchesSelectedDate(dateOfISO(f.created_at))),
    [fabricList, selectedHistoryDate, allDates]
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(fabricList.map(f => f.product_category).filter(Boolean)))],
    [fabricList]
  );

  const filteredFabricList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dateFiltered.filter(f =>
      (catFilter === 'All' || f.product_category === catFilter) &&
      (stateFilter === 'All' || stockState(f).key === stateFilter) &&
      (!q || [f.fabric_name, f.fabric_color, f.fabric_design].some(v => (v || '').toLowerCase().includes(q)))
    );
  }, [dateFiltered, search, catFilter, stateFilter]);

  const fabricTotalValue = filteredFabricList.reduce((a, f) => a + valueOf(f), 0);
  const fabricTotalQty = filteredFabricList.reduce((a, f) => a + num(f.total_quantity), 0);
  const fabricTotalUsed = filteredFabricList.reduce((a, f) => a + num(f.used_quantity), 0);
  const fabricTotalShort = filteredFabricList.reduce((a, f) => a + num(f.shortage_quantity), 0);
  const lowCount = filteredFabricList.filter(f => stockState(f).key !== 'ok').length;

  const catSummary = useMemo(() => {
    const map = {};
    dateFiltered.forEach(f => {
      const k = f.product_category || 'অন্যান্য';
      if (!map[k]) map[k] = { lots: 0, total: 0, used: 0, value: 0, short: 0 };
      map[k].lots += 1;
      map[k].total += num(f.total_quantity);
      map[k].used += num(f.used_quantity);
      map[k].value += valueOf(f);
      map[k].short += num(f.shortage_quantity);
    });
    return Object.entries(map);
  }, [dateFiltered]);

  const selectedInView = filteredFabricList.filter(f => selectedFabricIds.includes(f.id)).map(f => f.id);
  const allFabricSelected = filteredFabricList.length > 0 && selectedInView.length === filteredFabricList.length;

  const deleteFabricByIds = async (ids) => {
    if (!ids || ids.length === 0) return;
    if (!window.confirm(`${ids.length} টি স্টক এন্ট্রি স্থায়ীভাবে ডিলিট করতে চান?`)) return;
    const { error } = await supabase.from('fabric_stock').delete().in('id', ids);
    if (!error) {
      setFabricList(prev => prev.filter(f => !ids.includes(f.id)));
      setSelectedFabricIds(prev => prev.filter(id => !ids.includes(id)));
      notify('স্টক এন্ট্রি ডিলিট হয়েছে ✓', 'ok');
    } else notify('ডিলিট করা যায়নি!');
  };

  const toggleFabricSelect = (id) =>
    setSelectedFabricIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const startEdit = (f) => {
    setEditId(f.id);
    setEditUsed(String(f.used_quantity ?? 0));
    setEditShort(String(f.shortage_quantity ?? 0));
  };

  const saveEdit = async (f) => {
    const used = num(editUsed);
    const short = num(editShort);
    if (used > num(f.total_quantity)) {
      notify('ব্যবহৃত পরিমাণ মোট পরিমাণের চেয়ে বেশি হতে পারে না!');
      return;
    }
    const { data, error } = await supabase
      .from('fabric_stock')
      .update({ used_quantity: used, shortage_quantity: short })
      .eq('id', f.id)
      .select();
    if (!error && data && data[0]) {
      setFabricList(prev => prev.map(x => (x.id === f.id ? data[0] : x)));
      setEditId(null);
      notify('স্টক আপডেট হয়েছে ✓', 'ok');
    } else notify('আপডেট করা যায়নি!');
  };

  const exportCSV = () => {
    const head = ['তারিখ', 'ক্যাটাগরি', 'কাপড়ের নাম', 'কালার', 'ডিজাইন', 'মোট পরিমাণ', 'দর', 'মোট মূল্য', 'ব্যবহৃত', 'অবশিষ্ট', 'ঘাটতি', 'অবস্থা'];
    const rows = filteredFabricList.map(f => [
      dateOfISO(f.created_at), f.product_category, f.fabric_name, f.fabric_color, f.fabric_design,
      f.total_quantity, f.unit_price, valueOf(f), f.used_quantity, remainingOf(f), f.shortage_quantity, stockState(f).label
    ]);
    const csv = [head, ...rows]
      .map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fabric-stock-${selectedHistoryDate || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formTotal = num(fabricForm.total_quantity) * num(fabricForm.unit_price);
  const formRemaining = num(fabricForm.total_quantity) - num(fabricForm.used_quantity);

  return (
    <div>
      <PageHeader icon={deptObj.icon} title={deptObj.name} subtitle={deptObj.title} />

      <div className="grid-kpi">
        <StatCard tone="blue" icon={Layers} label={allDates ? 'সব তারিখের লট' : 'নির্বাচিত তারিখের লট'} value={`${filteredFabricList.length} টি`} sub={`মোট পরিমাণ: ${fabricTotalQty.toLocaleString()}`} />
        <StatCard tone="green" icon={Calculator} label="মোট ক্রয়মূল্য" value={money(fabricTotalValue)} />
        <StatCard tone="indigo" icon={Package} label="ব্যবহৃত কাপড়" value={fabricTotalUsed.toLocaleString()} sub={`অবশিষ্ট: ${(fabricTotalQty - fabricTotalUsed).toLocaleString()}`} />
        <StatCard tone="red" icon={AlertTriangle} label="মোট ঘাটতি" value={fabricTotalShort.toLocaleString()} sub={`কম/শেষ স্টক লট: ${lowCount} টি`} subHighlight={lowCount > 0} />
      </div>

      {/* ক্যাটাগরি-ওয়াইজ সামারি */}
      <Card>
        <CardHeader title="📊 ক্যাটাগরি-ওয়াইজ কাপড়ের সামারি" subtitle="কোন ক্যাটাগরির কাপড় কতটা কেনা হয়েছে ও কতটা ব্যবহার হয়েছে" />
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>ক্যাটাগরি</th><th className="num">লট</th><th className="num">মোট পরিমাণ</th>
                <th className="num">ব্যবহৃত</th><th className="num">অবশিষ্ট</th><th className="num">মোট মূল্য</th>
                <th className="num">ঘাটতি</th><th style={{ width: 180 }}>ব্যবহারের হার</th>
              </tr>
            </thead>
            <tbody>
              {catSummary.length === 0 ? (
                <tr><td colSpan={8} className="empty">কোনো ডেটা নেই।</td></tr>
              ) : catSummary.map(([cat, m]) => {
                const usePct = m.total > 0 ? Math.min(100, Math.round((m.used / m.total) * 100)) : 0;
                return (
                  <tr key={cat}>
                    <td style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{cat}</td>
                    <td className="num">{m.lots}</td>
                    <td className="num">{m.total.toLocaleString()}</td>
                    <td className="num">{m.used.toLocaleString()}</td>
                    <td className="num" style={{ fontWeight: 700, color: 'var(--primary)' }}>{(m.total - m.used).toLocaleString()}</td>
                    <td className="num" style={{ fontWeight: 700, color: 'var(--green)' }}>{money(m.value)}</td>
                    <td className="num" style={{ color: m.short > 0 ? 'var(--red)' : 'var(--muted)', fontWeight: 600 }}>{m.short || '-'}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1, height: 8, borderRadius: 99, background: 'rgba(100,116,139,.18)', overflow: 'hidden' }}>
                          <div style={{ width: `${usePct}%`, height: '100%', background: usePct >= 80 ? 'var(--red)' : 'var(--primary)' }} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700, width: 38, textAlign: 'right' }}>{usePct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="🧵 নতুন কাপড়ের স্টক এন্ট্রি ফর্ম" subtitle="* চিহ্নিত ঘরগুলো আবশ্যক" />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!fabricForm.fabric_name) return;
            if (num(fabricForm.used_quantity) > num(fabricForm.total_quantity)) {
              notify('ব্যবহৃত পরিমাণ মোট পরিমাণের চেয়ে বেশি হতে পারে না!');
              return;
            }
            const payload = {
              product_category: fabricForm.product_category,
              fabric_name: fabricForm.fabric_name,
              fabric_color: fabricForm.fabric_color,
              fabric_design: fabricForm.fabric_design,
              total_quantity: num(fabricForm.total_quantity),
              unit_price: num(fabricForm.unit_price),
              used_quantity: num(fabricForm.used_quantity),
              shortage_quantity: num(fabricForm.shortage_quantity)
            };
            const { data, error } = await supabase.from('fabric_stock').insert([payload]).select();
            if (!error && data) {
              setFabricList(prev => [data[0], ...prev]);
              setFabricForm({ ...fabricForm, fabric_name: '', fabric_color: '', fabric_design: '', total_quantity: '', unit_price: '', used_quantity: '', shortage_quantity: '0' });
              notify('স্টক সেভ হয়েছে ✓', 'ok');
            } else notify('স্টক সেভ হয়নি!');
          }}
          className="form-grid"
        >
          <Field label="১. পণ্যের ক্যাটাগরি">
            <input type="text" list="fabric-cats" className="input" value={fabricForm.product_category} onChange={e => setFabricForm({ ...fabricForm, product_category: e.target.value })} />
            <datalist id="fabric-cats">
              {Array.from(new Set(['Panjabi', 'Shirt', 'Pant', 'T-Shirt', 'Polo', ...categories.filter(c => c !== 'All')])).map(c => <option key={c} value={c} />)}
            </datalist>
          </Field>
          <Field label="২. কাপড়ের নাম *"><input type="text" required className="input" placeholder="যেমন: কটন / সিল্ক" value={fabricForm.fabric_name} onChange={e => setFabricForm({ ...fabricForm, fabric_name: e.target.value })} /></Field>
          <Field label="৩. কাপড়ের কালার"><input type="text" className="input" placeholder="যেমন: মেরুন / নেভি ব্লু" value={fabricForm.fabric_color} onChange={e => setFabricForm({ ...fabricForm, fabric_color: e.target.value })} /></Field>
          <Field label="৪. কাপড়ের ডিজাইন"><input type="text" className="input" placeholder="যেমন: প্রিন্ট / সলিড" value={fabricForm.fabric_design} onChange={e => setFabricForm({ ...fabricForm, fabric_design: e.target.value })} /></Field>
          <Field label="৫. কাপড়ের পরিমাণ (মিটার/গজ) *"><input type="number" min="0" required className="input" value={fabricForm.total_quantity} onChange={e => setFabricForm({ ...fabricForm, total_quantity: e.target.value })} /></Field>
          <Field label="৬. প্রতি মিটারের ক্রয়মূল্য (৳) *"><input type="number" min="0" required className="input" value={fabricForm.unit_price} onChange={e => setFabricForm({ ...fabricForm, unit_price: e.target.value })} /></Field>
          <Field label="৮. ব্যবহৃত কাপড়ের পরিমাণ"><input type="number" min="0" className="input" value={fabricForm.used_quantity} onChange={e => setFabricForm({ ...fabricForm, used_quantity: e.target.value })} /></Field>
          <Field label="১০. কাপড়ের ঘাটতি"><input type="number" min="0" className="input" value={fabricForm.shortage_quantity} onChange={e => setFabricForm({ ...fabricForm, shortage_quantity: e.target.value })} /></Field>

          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 18, flexWrap: 'wrap', fontWeight: 700, fontSize: 13.5 }}>
            <span>৭. মোট মূল্য: <span style={{ color: 'var(--green)' }}>{money(formTotal)}</span></span>
            <span>৯. অবশিষ্ট: <span style={{ color: formRemaining < 0 ? 'var(--red)' : 'var(--primary)' }}>{formRemaining.toLocaleString()}</span></span>
            {formRemaining < 0 && <span style={{ color: 'var(--red)' }}>⚠ ব্যবহৃত পরিমাণ মোটের চেয়ে বেশি!</span>}
          </div>

          <button type="submit" className="btn btn-primary"><Plus size={15} /> স্টক সেভ করুন</button>
        </form>
      </Card>

      <Card>
        <CardHeader
          title={`কাপড়ের স্টক ও হিসাব তালিকা (${allDates ? 'All Dates' : (selectedHistoryDate || 'All Dates')})`}
          subtitle={`${filteredFabricList.length} টি লট`}
          right={
            <button type="button" className="btn btn-sm" onClick={exportCSV}>
              <Download size={14} /> Excel/CSV এক্সপোর্ট
            </button>
          }
        />

        {/* ফিল্টার বার */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
            <input className="input" style={{ width: 230, paddingLeft: 30 }} placeholder="কাপড়ের নাম / কালার / ডিজাইন..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input" style={{ width: 170 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
            {categories.map(c => <option key={c} value={c}>{c === 'All' ? 'সব ক্যাটাগরি' : c}</option>)}
          </select>
          <select className="input" style={{ width: 150 }} value={stateFilter} onChange={e => setStateFilter(e.target.value)}>
            <option value="All">সব অবস্থা</option>
            <option value="ok">পর্যাপ্ত</option>
            <option value="low">কম স্টক</option>
            <option value="out">স্টক শেষ</option>
          </select>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" className="chk" checked={allDates} onChange={e => setAllDates(e.target.checked)} />
            সব তারিখের স্টক দেখান
          </label>
        </div>

        {selectedInView.length > 0 && (
          <div className="sel-bar">
            <span>✓ {selectedInView.length} টি এন্ট্রি নির্বাচিত</span>
            <span style={{ display: 'inline-flex', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedFabricIds([])}>সিলেকশন বাতিল</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteFabricByIds(selectedInView)}>
                <Trash2 size={13} /> নির্বাচিত ডিলিট করুন
              </button>
            </span>
          </div>
        )}

        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th style={{ width: 44 }}>
                  <input type="checkbox" className="chk" checked={allFabricSelected}
                    onChange={() => setSelectedFabricIds(allFabricSelected ? [] : filteredFabricList.map(f => f.id))} />
                </th>
                <th>তারিখ</th><th>ক্যাটাগরি</th><th>কাপড়ের নাম</th><th>কালার / ডিজাইন</th>
                <th className="num">মোট পরিমাণ</th><th className="num">দর (৳)</th><th className="num">৭. মোট মূল্য</th>
                <th className="num">ব্যবহৃত</th><th className="num">৯. অবশিষ্ট</th><th className="num">ঘাটতি</th>
                <th>অবস্থা</th>
                <th className="ta-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filteredFabricList.length === 0 ? (
                <tr><td colSpan={13} className="empty">কোনো কাপড়ের স্টক এন্ট্রি পাওয়া যায়নি।</td></tr>
              ) : filteredFabricList.map(f => {
                const st = stockState(f);
                const editing = editId === f.id;
                return (
                  <tr key={f.id} className={selectedFabricIds.includes(f.id) ? 'rowsel' : ''}>
                    <td><input type="checkbox" className="chk" checked={selectedFabricIds.includes(f.id)} onChange={() => toggleFabricSelect(f.id)} /></td>
                    <td style={{ color: 'var(--muted)', fontSize: 12.5, fontWeight: 600 }}>{dateOfISO(f.created_at)}</td>
                    <td>{f.product_category}</td>
                    <td style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{f.fabric_name}</td>
                    <td>{f.fabric_color} {f.fabric_design ? `(${f.fabric_design})` : ''}</td>
                    <td className="num">{f.total_quantity}</td>
                    <td className="num">{money(f.unit_price)}</td>
                    <td className="num" style={{ fontWeight: 700, color: 'var(--green)' }}>{money(valueOf(f))}</td>
                    <td className="num">
                      {editing
                        ? <input type="number" min="0" className="input" style={{ width: 80, textAlign: 'right', padding: '4px 8px' }} value={editUsed} onChange={e => setEditUsed(e.target.value)} />
                        : f.used_quantity}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {editing ? (num(f.total_quantity) - num(editUsed)) : remainingOf(f)}
                    </td>
                    <td className="num" style={{ color: num(f.shortage_quantity) > 0 ? 'var(--red)' : 'var(--muted)', fontWeight: 600 }}>
                      {editing
                        ? <input type="number" min="0" className="input" style={{ width: 80, textAlign: 'right', padding: '4px 8px' }} value={editShort} onChange={e => setEditShort(e.target.value)} />
                        : f.shortage_quantity}
                    </td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                    <td className="ta-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {editing ? (
                          <>
                            <button className="btn btn-sm btn-done on" title="সেভ" onClick={() => saveEdit(f)}><Check size={14} /></button>
                            <button className="btn btn-sm" title="বাতিল" onClick={() => setEditId(null)}><X size={14} /></button>
                          </>
                        ) : (
                          <button className="btn btn-sm" title="ব্যবহার/ঘাটতি এডিট" onClick={() => startEdit(f)}><Pencil size={14} /></button>
                        )}
                        <button className="btn-icon-del" onClick={() => deleteFabricByIds([f.id])}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {filteredFabricList.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={5}>মোট</td>
                  <td className="num">{fabricTotalQty.toLocaleString()}</td>
                  <td />
                  <td className="num">{money(fabricTotalValue)}</td>
                  <td className="num">{fabricTotalUsed.toLocaleString()}</td>
                  <td className="num">{(fabricTotalQty - fabricTotalUsed).toLocaleString()}</td>
                  <td className="num">{fabricTotalShort.toLocaleString()}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </div>
  );
}