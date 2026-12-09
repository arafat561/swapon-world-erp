import { num, cleanNo, isDoneStatus, parseTask, localDateStr } from './core.jsx';
import { FOLLOWUP_DEFS } from './defs.js';

// Production rows: category_name may carry a design code as "Panjabi Embroidery#EP-101"
export const parseProd = (row) => {
  const [c, code] = String(row.category_name || '').split('#');
  return { ...row, cat: cleanNo(c).trim(), code: (code || '').trim(), qty: num(row.quantity), date: row.production_date };
};

export const prodSum = (rows) => rows.reduce((a, r) => a + num(r.quantity), 0);

export const salesRows = (getRecords) => getRecords('cc_sales');
export const sumBy = (rows, key) => rows.reduce((a, r) => a + num(r[key]), 0);

export const salesSummary = (rows) => ({
  amount: sumBy(rows, 'amount'),
  orders: sumBy(rows, 'orders'),
  confirmed: sumBy(rows, 'confirmed'),
  cancelled: sumBy(rows, 'cancelled'),
  returned: sumBy(rows, 'returned'),
});

export const groupSum = (rows, key, valKey) => {
  const m = {};
  rows.forEach(r => { const k = r[key] || '—'; m[k] = (m[k] || 0) + num(r[valKey]); });
  return Object.entries(m).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

// Follow-up completion % for a department on a date
export const followupProgress = (deptId, getConfig, getRecords, date) => {
  const def = FOLLOWUP_DEFS[deptId];
  if (!def) return null;
  const steps = getConfig(def.key, def.defaults).map(x => (typeof x === 'string' ? x : x.name));
  const logs = getRecords('followup').filter(r => r.scope === def.scope && r.date === date);
  const done = steps.filter(s => logs.some(l => l.step === s)).length;
  return { done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : 0 };
};

export const deptTaskStats = (tasks, deptId, date) => {
  const today = localDateStr();
  const list = tasks.map(parseTask).filter(t => t.role === deptId && (t.date === date || (t.from && !isDoneStatus(t.status) && t.date <= date)));
  const done = list.filter(t => isDoneStatus(t.status)).length;
  const overdue = list.filter(t => !isDoneStatus(t.status) && t.due && t.due < today).length;
  const assigned = list.filter(t => t.from && !isDoneStatus(t.status)).length;
  return { total: list.length, done, open: list.length - done, overdue, assigned };
};

export const accountsTotals = (rows) => {
  const income = rows.filter(r => r.type === 'Income').reduce((a, r) => a + num(r.amount), 0);
  const expense = rows.filter(r => r.type === 'Expense').reduce((a, r) => a + num(r.amount), 0);
  return { income, expense, net: income - expense };
};
