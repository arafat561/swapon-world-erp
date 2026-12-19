// Warehouse stock maths — no React here, so it can be tested on its own.
// Nothing stores a "current stock" number: stock is always worked out from the entries
//   received + returned (good) + count corrections − sold − sent to shops
// so one wrong entry can be removed and every total corrects itself.

export const NO_SIZE = '—'; // pieces entered before sizes existed
export const DEFAULT_SIZES = ['M', 'L', 'XL', 'XXL'];
export const GOOD = 'ভালো';
export const DAMAGED = 'ড্যামেজ';

const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const BN = '০১২৩৪৫৬৭৮৯';
export const toLatin = (s) => String(s ?? '').replace(/[০-৯]/g, (d) => BN.indexOf(d));
export const normCode = (c) => toLatin(c).replace(/[–—−]/g, '-').replace(/\s+/g, '').toUpperCase();
export const normInvoice = (c) => toLatin(c).replace(/^#/, '').replace(/\s+/g, '').toUpperCase();
export const normSize = (s) => {
  const x = toLatin(s).trim().toUpperCase().replace(/\s+/g, '');
  if (x === '' || x === '-' || x === NO_SIZE) return NO_SIZE;
  if (x === '2XL' || x === 'DOUBLEXL' || x === 'DXL') return 'XXL';
  if (x === 'XXXL' || x === 'TRIPLEXL') return '3XL';
  if (x === 'XXXXL') return '4XL';
  return { MEDIUM: 'M', LARGE: 'L', SMALL: 'S' }[x] || x;
};
export const sumSizes = (o) => Object.values(o || {}).reduce((a, v) => a + n(v), 0);
export const cleanSizes = (o) => {
  const out = {};
  Object.entries(o || {}).forEach(([k, v]) => { if (n(v) !== 0) { const s = normSize(k); out[s] = (out[s] || 0) + n(v); } });
  return out;
};
const sizesOf = (rec, qtyKey = 'qty') => {
  if (rec.sizes && typeof rec.sizes === 'object') return cleanSizes(rec.sizes);
  return n(rec[qtyKey]) ? { [NO_SIZE]: n(rec[qtyKey]) } : {};
};
export const sizeText = (o) => Object.entries(o || {}).filter(([, v]) => n(v)).map(([k, v]) => `${k === NO_SIZE ? 'সাইজ ছাড়া' : k}-${v}`).join(', ');

const ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];
export const sortSizes = (list, preferred = []) => {
  const rank = (s) => {
    if (s === NO_SIZE) return 9999;
    const p = preferred.indexOf(s); if (p >= 0) return p;
    const o = ORDER.indexOf(s); if (o >= 0) return 100 + o;
    return /^\d+$/.test(s) ? 200 + Number(s) : 1000;
  };
  return [...new Set(list)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
};

// Which entry type changes which column, and in which direction the stock moves
const EFFECT = { receive: ['received', 1], sale: ['sold', -1], return: ['returned', 1], damaged: ['damaged', 0], shop: ['shop', -1], adjust: ['adjusted', 1], send: ['sent', 0] };

export function buildStock({ sends = [], recv = [], sales = [], returns = [], disp = [], adjust = [] }) {
  const codes = {};
  const moves = [];
  const get = (code, product) => {
    const k = normCode(code) || '?';
    if (!codes[k]) codes[k] = { code: k, product: '', sent: 0, received: 0, sold: 0, returned: 0, damaged: 0, shop: 0, adjusted: 0, stock: 0, sizes: {}, shops: {} };
    if (product && !codes[k].product) codes[k].product = product;
    return codes[k];
  };
  const put = (type, rec, item, extra = {}) => {
    const sizes = item.sizes;
    const row = get(item.code, item.product);
    const [col, dir] = EFFECT[type];
    Object.entries(sizes).forEach(([s, v]) => {
      const c = row.sizes[s] = row.sizes[s] || { sent: 0, received: 0, sold: 0, returned: 0, damaged: 0, shop: 0, adjusted: 0, stock: 0 };
      c[col] += v; c.stock += dir * v;
      row[col] += v; row.stock += dir * v;
      if (type === 'shop') row.shops[rec.shop || '—'] = (row.shops[rec.shop || '—'] || 0) + v;
    });
    moves.push({ type, dir, id: rec._id, col: rec._col, created: rec._created, date: rec.date, code: row.code, product: item.product || row.product, sizes, qty: sumSizes(sizes), by: rec.by, ...extra });
  };
  const byId = (a, b) => a._id - b._id;

  [...sends].sort(byId).forEach((r) => put('send', r, { code: r.code, product: r.product, sizes: sizesOf(r) }, { note: r.note }));
  [...recv].sort(byId).forEach((r) => put('receive', r, { code: r.code, product: r.product, sizes: sizesOf(r, 'qtyReceived') }, { note: r.note }));
  [...adjust].sort(byId).forEach((r) => put('adjust', r, { code: r.code, product: r.product, sizes: sizesOf(r) }, { note: r.note }));

  // one invoice is only ever deducted once, even if it reaches the database twice
  const invoices = {};
  [...sales].sort(byId).forEach((r) => (r.orders || []).forEach((o) => {
    const inv = normInvoice(o.invoice);
    if (inv && invoices[inv]) return;
    const rec = { invoice: inv, date: r.date, id: r._id, source: r.source, items: [] };
    if (inv) invoices[inv] = rec;
    (o.items || []).forEach((it) => {
      const item = { code: normCode(it.code), product: it.product, sizes: cleanSizes(it.sizes) };
      rec.items.push({ ...item, back: {} });
      put('sale', r, item, { invoice: inv, source: r.source, note: r.note });
    });
  }));

  [...returns].sort(byId).forEach((r) => {
    const inv = normInvoice(r.invoice);
    const item = { code: r.code, product: r.product, sizes: sizesOf(r) };
    put(r.condition === DAMAGED ? 'damaged' : 'return', r, item, { invoice: inv, note: r.note });
    if (inv && invoices[inv]) {
      Object.entries(item.sizes).forEach(([s, v]) => {
        let left = v;
        invoices[inv].items.filter((i) => i.code === normCode(r.code)).forEach((line) => {
          const take = Math.min(left, n(line.sizes[s]) - n(line.back[s]));
          if (take > 0) { line.back[s] = n(line.back[s]) + take; left -= take; }
        });
      });
    }
  });
  [...disp].sort(byId).forEach((r) => put('shop', r, { code: r.code, product: r.product, sizes: sizesOf(r) }, { shop: r.shop, note: [r.takenBy, r.remarks].filter(Boolean).join(' • ') }));

  const rows = Object.values(codes).map((r) => {
    const base = r.received + r.adjusted;
    return { ...r, diff: r.received - r.sent, base, left: base > 0 ? Math.round((r.stock / base) * 100) : 0 };
  }).sort((a, b) => b.stock - a.stock || a.code.localeCompare(b.code));
  const byCode = Object.fromEntries(rows.map((r) => [r.code, r]));
  moves.sort((a, b) => b.id - a.id);
  return { rows, byCode, moves, invoices };
}

export const availOf = (byCode, code, size) => n(byCode[normCode(code)]?.sizes?.[size]?.stock);

// Adds up lines of the same code, then lists every size that is asked for more than it has
export function shortages(byCode, items) {
  const need = {};
  items.forEach((it) => Object.entries(cleanSizes(it.sizes)).forEach(([s, v]) => {
    const k = `${normCode(it.code)}|${s}`; need[k] = (need[k] || 0) + v;
  }));
  return Object.entries(need).map(([k, want]) => {
    const i = k.lastIndexOf('|'); const code = k.slice(0, i); const size = k.slice(i + 1);
    return { code, size, want, have: availOf(byCode, code, size) };
  }).filter((x) => x.want > x.have);
}

// =========================================================================
// PASTE / CSV IMPORT — rows copied out of the shop software or Excel
// =========================================================================
const HEAD = {
  invoice: /^(#|inv(oice)?([ _-]?(no|id|number|#))?\.?|order([ _-]?(no|id|number|#))?\.?|ইনভয়েস.*|অর্ডার( ?(নং|নম্বর|আইডি))?)$/i,
  code: /^((product|item|design|style)[ _-]?)?(code|sku)$|^(model|কোড|প্রোডাক্ট কোড)$/i,
  product: /^(products?|items?|(product|item)[ _-]?(name|details?|title)|description|প্রোডাক্ট|পণ্য)$/i,
  size: /^(sizes?|variants?|variation|সাইজ)$/i,
  qty: /^(qty|quantity|pcs|pieces?|পিস|পরিমাণ)\.?$/i,
  status: /^((order|delivery)[ _-]?)?status$|^স্ট্যাটাস$/i,
};
const SKIP = /cancel|return|refund|fail|trash|বাতিল|ক্যানসেল|রিটার্ন/i;

export function splitRows(text) {
  const t = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const first = t.split('\n').find((l) => l.trim()) || '';
  const delim = first.includes('\t') ? '\t' : first.includes(',') ? ',' : first.includes(';') ? ';' : null;
  if (!delim) return t.split('\n').map((l) => [l.trim()]).filter((r) => r[0]);
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"' && cell.trim() === '') { q = true; cell = ''; } else if (ch === delim) { row.push(cell.trim()); cell = ''; } else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  row.push(cell.trim()); rows.push(row);
  return rows.filter((r) => r.some((c) => c));
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findCode(text, known) {
  const t = toLatin(text).replace(/[–—−]/g, '-').toUpperCase();
  for (const k of known) {
    const m = t.match(new RegExp(`(^|[^A-Z0-9])(${escRe(k)})(?![A-Z0-9])`));
    if (m) { const at = m.index + m[1].length; return { code: k, rest: `${t.slice(0, at)} ${t.slice(at + k.length)}` }; }
  }
  const g = t.match(/(^|[^A-Z0-9])(\d{2}-\d{2,5}[A-Z]?)(?![A-Z0-9])/);
  if (g) { const at = g.index + g[1].length; return { code: g[2], rest: `${t.slice(0, at)} ${t.slice(at + g[2].length)}` }; }
  return null;
}
// "M 2 L 1", "M-2, L-1", "(XL) x 2", "M" → { M: 2, L: 1 }
function findSizes(text, sizes, fallbackQty) {
  const toks = toLatin(text).toUpperCase().match(/[A-Z0-9]+/g) || [];
  const out = {};
  for (let i = 0; i < toks.length; i++) {
    const s = normSize(toks[i]);
    if (!sizes.includes(s)) continue;
    let j = i + 1;
    if (/^(X|QTY|PCS)$/.test(toks[j] || '')) j++;
    const glued = (toks[j] || '').match(/^X?(\d{1,4})(PCS)?$/);
    if (glued && !sizes.includes(normSize(toks[j]))) { out[s] = (out[s] || 0) + Number(glued[1]); i = j; } else out[s] = (out[s] || 0) + (fallbackQty || 1);
  }
  return out;
}

export function parseOrders(text, { known = [], sizes = DEFAULT_SIZES }) {
  const codes = [...known].sort((a, b) => b.length - a.length);
  const rows = splitRows(text);
  if (!rows.length) return [];
  const map = {};
  rows[0].forEach((h, i) => Object.entries(HEAD).forEach(([k, re]) => { if (map[k] === undefined && re.test(h.trim())) map[k] = i; }));
  const headed = (map.code !== undefined || map.product !== undefined) && Object.keys(map).length >= 2;
  const orders = []; const at = {}; let last = '';

  (headed ? rows.slice(1) : rows).forEach((r, i) => {
    let invoice = ''; let items = []; let problem = ''; let skip = false;
    const raw = r.filter(Boolean).join('  ');
    if (headed) {
      const c = (k) => (map[k] === undefined ? '' : r[map[k]] || '');
      invoice = normInvoice(c('invoice')) || last;
      skip = SKIP.test(c('status'));
      const qty = n(toLatin(c('qty')));
      const codeCell = c('code');
      const parts = codeCell ? [codeCell] : c('product').split(/[\n;|]|,(?=\s*\D*\d{2,})/);
      const coded = parts.map((p) => findCode(p, codes) || (codeCell && normCode(codeCell) ? { code: normCode(codeCell), rest: '' } : null)).filter(Boolean);
      items = coded.map((f) => {
        let sz = c('size') ? findSizes(c('size'), sizes, coded.length === 1 ? qty : 0) : {};
        if (!sumSizes(sz)) sz = findSizes(`${f.rest} ${codeCell ? c('product').toUpperCase().replace(f.code, ' ') : ''}`, sizes, coded.length === 1 ? qty : 0);
        return { code: f.code, sizes: sz };
      });
    } else {
      const toks = toLatin(raw).trim().split(/\s+/);
      const firstIsCode = !!codes.includes(normCode(toks[0]));
      invoice = firstIsCode ? '' : normInvoice(toks[0]);
      const f = findCode(firstIsCode ? raw : toks.slice(1).join(' '), codes);
      if (f) items = [{ code: f.code, sizes: findSizes(f.rest, sizes, 0) }];
      skip = SKIP.test(raw);
    }
    if (invoice) last = invoice;
    if (!invoice) problem = 'ইনভয়েস নম্বর নেই';
    else if (!items.length) problem = 'কোড পাওয়া যায়নি';
    else if (items.some((x) => !sumSizes(x.sizes))) problem = 'সাইজ পাওয়া যায়নি';
    const key = invoice || `?${i}`;
    if (at[key] === undefined) { at[key] = orders.length; orders.push({ invoice, items: [], raw: [], problem: '', skip: false }); }
    const o = orders[at[key]];
    o.raw.push(raw);
    if (skip) { o.skip = true; return; }
    if (problem && !o.problem) o.problem = problem;
    items.forEach((x) => {
      const same = o.items.find((y) => y.code === x.code);
      if (same) Object.entries(x.sizes).forEach(([s, v]) => { same.sizes[s] = (same.sizes[s] || 0) + v; });
      else o.items.push(x);
    });
  });
  return orders;
}

// Decides, in order, which imported orders can be deducted right now
export function checkOrders(orders, { byCode, invoices }) {
  const used = {};
  return orders.map((o) => {
    if (o.skip) return { ...o, state: 'skip', why: 'ক্যানসেল / রিটার্ন অর্ডার' };
    if (o.invoice && invoices[o.invoice]) return { ...o, state: 'dup', why: 'আগেই মাইনাস হয়েছে' };
    if (o.problem) return { ...o, state: 'bad', why: o.problem };
    const unknown = o.items.find((i) => !byCode[i.code]);
    if (unknown) return { ...o, state: 'bad', why: `কোড ${unknown.code} স্টকে নেই` };
    for (const i of o.items) {
      for (const [s, v] of Object.entries(i.sizes)) {
        const have = availOf(byCode, i.code, s) - (used[`${i.code}|${s}`] || 0);
        if (v > have) return { ...o, state: 'short', why: `${i.code} ${s}: চাই ${v}, আছে ${Math.max(0, have)}` };
      }
    }
    o.items.forEach((i) => Object.entries(i.sizes).forEach(([s, v]) => { used[`${i.code}|${s}`] = (used[`${i.code}|${s}`] || 0) + v; }));
    return { ...o, state: 'ok', why: 'ঠিক আছে' };
  });
}
