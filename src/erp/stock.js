// Warehouse stock maths — no React here, so it can be tested on its own.
// Nothing stores a "current stock" number: stock is always worked out from the entries
//   received + returned (good) + cancelled orders + set by hand − sold − sent to shops − at head office − others
// so one wrong entry can be removed and every total corrects itself.

export const NO_SIZE = '—'; // pieces entered before sizes existed
export const DEFAULT_SIZES = ['M', 'L', 'XL', 'XXL'];
export const GOOD = 'ভালো';
export const DAMAGED = 'ড্যামেজ';


// Two shops, two separate stocks. Entries made before brands existed belong to the first one.
export const BRANDS = ["Swapon's World", 'Stone Rose'];
export const normBrand = (b) => (/stone|rose/i.test(b || '') ? BRANDS[1] : /swapon/i.test(b || '') ? BRANDS[0] : '');
export const brandOf = (rec) => normBrand(rec && rec.brand) || BRANDS[0];

// Categories are saved in Bangla for the factory pages; these are their English names
export const CATEGORY_EN = {
  'পাঞ্জাবি': 'Panjabi', 'ট্রাউজার': 'Trouser', 'পলো': 'Polo', 'শার্ট': 'Shirt', 'ট্র্যাকস্যুট': 'Tracksuit', 'জগার্স': 'Joggers', 'জ্যাকেট': 'Jacket',
  'টি-শার্ট': 'T-Shirt', 'সোয়েটশার্ট': 'Sweatshirt', 'হুডি': 'Hoodie', 'কামিজ': 'Kameez', 'ধুতি': 'Dhuti',
};
// "Mens Classic Bomber Jacket-26700J" → Jacket. The most telling word wins, so a polo shirt is a Polo, not a Shirt.
export function guessCategory(name, categories = Object.keys(CATEGORY_EN)) {
  const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z\u0980-\u09ff]/g, '').replace(/punjabi/g, 'panjabi').replace(/hoody/g, 'hoodie');
  const text = flat(name);
  const hits = categories.flatMap((c) => [c, CATEGORY_EN[c]].filter(Boolean).map(flat).flatMap((w) => [w, w.replace(/s$/, '')]).filter((w) => w.length > 2 && text.includes(w)).map((w) => [c, w === 'shirt' || w === 'শার্ট' ? 1 : w.length]));
  return hits.sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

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
export const sizeText = (o) => Object.entries(o || {}).filter(([, v]) => n(v)).map(([k, v]) => `${k === NO_SIZE ? 'No size' : k}-${v}`).join(', ');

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

export const COURIERS = ['SteadFast', 'Pathao', 'RedX', 'Paperfly', 'Sundarban', 'Hand delivery', 'Other'];
const COURIER_WORDS = [[/stead\s*-?fast|স্টেডফাস্ট/i, 'SteadFast'], [/pathao|পাঠাও/i, 'Pathao'], [/red\s*-?x/i, 'RedX'], [/paperfly/i, 'Paperfly'], [/sundarban|সুন্দরবন/i, 'Sundarban']];
export const normCourier = (v) => COURIER_WORDS.find(([re]) => re.test(String(v || '')))?.[1] || (/not selected|^-*$/i.test(String(v || '').trim()) ? '' : String(v).trim().slice(0, 40));

// type: [column it adds to, stock direction, column direction]
const EFFECT = {
  send: ['sent', 0, 1], receive: ['received', 1, 1], sale: ['sold', -1, 1], cancel: ['sold', 1, -1], return: ['returned', 1, 1],
  damaged: ['damaged', 0, 1], shop: ['shop', -1, 1], other: ['other', -1, 1], office: ['office', -1, 1], officeBack: ['office', 1, -1], adjust: ['adjusted', 1, 1],
};
const blank = () => ({ sent: 0, sorted: 0, received: 0, sold: 0, returned: 0, damaged: 0, shop: 0, other: 0, office: 0, over: 0, adjusted: 0, stock: 0 });

// What a piece really sells for: the discount price when there is one
export const sellPrice = (p) => (n(p.discount) > 0 ? n(p.discount) : n(p.regular));

//
// Orders may ask for more than there is. While counting, a size then goes below zero; at the end that
// shortage is shown as `due` (pieces that must be made) and the stock itself as zero. Pieces that come
// in later fill the shortage first.
export function buildStock({ sends = [], recv = [], sales = [], cancels = [], returns = [], disp = [], others = [], office = [], officeBack = [], adjust = [], items = [], requisitions = [] }) {
  const codes = {};
  const moves = [];
  const get = (code, product) => {
    const k = normCode(code) || '?';
    if (!codes[k]) codes[k] = { code: k, product: '', byHand: 0, since: '', lastSale: '', ...blank(), sizes: {}, shops: {} };
    if (product && !codes[k].product) codes[k].product = product;
    return codes[k];
  };
  // Requisitions given to the factory, oldest first; what is received is ticked off against them
  const reqs = [];
  const fillRequisitions = (code, size, qty) => {
    let rest = qty;
    reqs.forEach((q) => q.lines.filter((l) => l.code === code).forEach((l) => {
      (size === NO_SIZE ? Object.keys(l.left) : [size]).forEach((s) => {
        const take = Math.min(rest, n(l.left[s]));
        if (take > 0) { l.left[s] -= take; rest -= take; q.received += take; }
      });
    }));
  };
  const put = (type, rec, item, extra = {}) => {
    const sizes = item.sizes;
    const row = get(item.code, item.product);
    const [col, dir, colDir] = EFFECT[type];
    const had = row.stock > 0;
    const short = {};
    Object.entries(sizes).forEach(([s, v]) => {
      const c = row.sizes[s] = row.sizes[s] || blank();
      const before = c.stock;
      c[col] += colDir * v; c.stock += dir * v;
      row[col] += colDir * v; row.stock += dir * v;
      // Old stock has no sizes written. When a size runs out, the rest is taken from those pieces,
      // because a piece that leaves as an M was an M all along.
      const loose = row.sizes[NO_SIZE];
      if (dir < 0 && s !== NO_SIZE && loose && loose.stock > 0 && c.stock < 0) {
        const take = Math.min(v, -c.stock, loose.stock);
        c.stock += take; c.sorted += take; loose.stock -= take; loose.sorted -= take;
      }
      // ...and size-less pieces that come in cover the sizes that orders are waiting for
      if (dir > 0 && s === NO_SIZE) {
        Object.entries(row.sizes).forEach(([other, o]) => {
          if (other === NO_SIZE || o.stock >= 0 || c.stock <= 0) return;
          const take = Math.min(-o.stock, c.stock);
          o.stock += take; o.sorted += take; c.stock -= take; c.sorted -= take;
        });
      }
      // Only an order may ask for more than there is. Anything else stops at zero: if the goods it was
      // taken from are deleted later, it must not swallow the next delivery or look like an open order.
      const floor = Math.min(before, 0);
      if (type !== 'sale' && dir * v < 0 && c.stock < floor) {
        const lost = floor - c.stock;
        c.stock = floor; row.stock += lost; c.over += lost;
        if (type === 'adjust') { c[col] += lost; row[col] += lost; }
      }
      if (type === 'sale') { const gap = Math.max(0, -c.stock) - Math.max(0, -before); if (gap > 0) short[s] = gap; }
      if (type === 'receive') fillRequisitions(row.code, s, v);
      if (type === 'shop') row.shops[rec.shop || '—'] = (row.shops[rec.shop || '—'] || 0) + v;
    });
    if (!had && row.stock > 0) row.since = rec.date || ''; // on the shelf again from this day
    if (type === 'sale' && (rec.date || '') > row.lastSale) row.lastSale = rec.date;
    const move = { type, dir, short, id: rec._id, date: rec.date, code: row.code, product: item.product || row.product, sizes, qty: sumSizes(sizes), amount: n(rec.unitPrice) * sumSizes(sizes), by: rec.by, edited: rec.editedOn ? `${rec.editedBy || ''} ${rec.editedOn}`.trim() : '', ...extra };
    moves.push(move);
    return move;
  };
  const simple = {
    send: (r) => [r, 'qty', { note: r.note }], receive: (r) => [r, 'qtyReceived', { note: r.note, byHand: !!r.manual }], adjust: (r) => [r, 'qty', { note: r.note }],
    shop: (r) => [r, 'qty', { place: r.shop, note: [r.takenBy, r.remarks].filter(Boolean).join(' • ') }],
    other: (r) => [r, 'qty', { place: r.kind, note: [r.person, r.remarks].filter(Boolean).join(' • ') }],
    office: (r) => [r, 'qty', { place: r.purpose, note: [r.person, r.remarks].filter(Boolean).join(' • ') }],
  };

  // Everything is read in the order it was entered, because returns, cancels and size-less stock depend on what came before.
  // One invoice is only ever deducted once, even if it reaches the database twice; after a cancel it may be deducted again.
  const invoices = {};
  const returnedFrom = []; // each return with the order it belongs to
  const atOffice = {}; // every head office entry, with what has come back from it
  const left = (line) => Object.fromEntries(Object.entries(line.sizes).map(([s, v]) => [s, v - n(line.back[s])]).filter(([, v]) => v > 0));
  const giveBack = (line, sizes) => Object.entries(sizes).forEach(([s, v]) => { line.back[s] = n(line.back[s]) + v; });
  [...sends.map((r) => ['send', r]), ...recv.map((r) => ['receive', r]), ...adjust.map((r) => ['adjust', r]), ...disp.map((r) => ['shop', r]), ...others.map((r) => ['other', r]), ...office.map((r) => ['office', r]), ...officeBack.map((r) => ['officeBack', r]), ...requisitions.map((r) => ['requisition', r]),
    ...sales.map((r) => ['sale', r]), ...cancels.map((r) => ['cancel', r]), ...returns.map((r) => ['return', r])]
    .sort((a, b) => a[1]._id - b[1]._id).forEach(([kind, r]) => {
      if (kind === 'requisition') {
        const lines = (r.lines || []).map((l) => ({ code: normCode(l.code), product: l.product, sizes: cleanSizes(l.sizes), left: cleanSizes(l.sizes) }));
        reqs.push({ id: r._id, _created: r._created, no: r.no, date: r.date, by: r.by, note: r.note, lines, qty: lines.reduce((a, l) => a + sumSizes(l.sizes), 0), received: 0 });
        lines.forEach((l) => get(l.code, l.product));
      } else if (simple[kind]) {
        const [rec, qtyKey, extra] = simple[kind](r);
        // A count says what is on the shelf, so it is compared with the stock at that moment
        const sizes = kind === 'adjust' && r.set
          ? cleanSizes(Object.fromEntries(Object.entries(r.set).map(([s, v]) => [s, n(v) - Math.max(0, n(get(r.code, r.product).sizes[s]?.stock))])))
          : sizesOf(r, qtyKey);
        put(kind, rec, { code: r.code, product: r.product, sizes }, extra);
        if (extra.byHand) get(r.code).byHand += n(r.qtyReceived);
        if (kind === 'office') atOffice[r._id] = { id: r._id, date: r.date, purpose: r.purpose, person: r.person, remarks: r.remarks, code: normCode(r.code), product: r.product || get(r.code).product, sizes: sizesOf(r), back: {} };
      } else if (kind === 'officeBack') {
        const taken = atOffice[r.refId];
        if (!taken) return;
        const open = left(taken);
        const sizes = Object.fromEntries(Object.entries(sizesOf(r)).map(([x, v]) => [x, Math.min(v, n(open[x]))]).filter(([, v]) => v > 0));
        put('officeBack', r, { ...taken, sizes }, { place: taken.purpose, note: [taken.person, r.note].filter(Boolean).join(' • '), refId: r.refId });
        giveBack(taken, sizes);
      } else if (kind === 'sale') {
        (r.orders || []).forEach((o, orderNo) => {
          const inv = normInvoice(o.invoice);
          if (inv && invoices[inv] && !invoices[inv].cancelled) return;
          const rec = { invoice: inv, date: r.date, source: r.source, items: [], moves: [], cancelled: false };
          if (inv) invoices[inv] = rec;
          (o.items || []).forEach((it, itemNo) => {
            const item = { code: normCode(it.code), product: it.product, sizes: cleanSizes(it.sizes) };
            rec.items.push({ ...item, back: {} });
            rec.moves.push(put('sale', r, item, { invoice: inv, place: r.source, note: r.note, orderNo, itemNo, courier: normCourier(o.courier || r.courier), orderAmount: n(o.amount) }));
          });
        });
      } else if (kind === 'cancel') {
        (r.orders || []).forEach((o) => {
          const rec = invoices[normInvoice(o.invoice)];
          if (!rec || rec.cancelled) return;
          rec.cancelled = true;
          rec.moves.forEach((m) => { m.void = true; }); // no longer part of that day's orders
          rec.items.forEach((line) => { // only what has not come back already
            const sizes = left(line);
            if (sumSizes(sizes)) put('cancel', r, { ...line, sizes }, { invoice: rec.invoice, place: rec.source, note: r.note });
            giveBack(line, sizes);
          });
        });
      } else {
        const inv = normInvoice(r.invoice);
        const item = { code: r.code, product: r.product, sizes: sizesOf(r) };
        const back = put(r.condition === DAMAGED ? 'damaged' : 'return', r, item, { invoice: inv, note: r.note, courier: '' });
        if (inv && invoices[inv]) returnedFrom.push([back, invoices[inv]]);
        if (inv && invoices[inv]) {
          Object.entries(item.sizes).forEach(([s, v]) => {
            let rest = v;
            invoices[inv].items.filter((i) => i.code === normCode(r.code)).forEach((line) => {
              const take = Math.min(rest, n(line.sizes[s]) - n(line.back[s]));
              if (take > 0) { giveBack(line, { [s]: take }); rest -= take; }
            });
          });
        }
      }
    });

  // Prices are kept once per code; the newest entry counts
  const prices = {};
  [...items].sort((a, b) => a._id - b._id).forEach((i) => { prices[normCode(i.code)] = { itemId: i._id, regular: n(i.regular), discount: n(i.discount), history: i.history || [] }; if (i.product && codes[normCode(i.code)]) codes[normCode(i.code)].product = i.product; });
  const asked = {}; // still to come from the factory, by code and size
  reqs.forEach((q) => q.lines.forEach((l) => Object.entries(l.left).forEach(([s, v]) => { const k = `${l.code}|${s}`; asked[k] = n(asked[k]) + v; })));
  const rows = Object.values(codes).map((r) => {
    const toMake = {}; // waiting for and not on any requisition yet
    let due = 0;
    Object.entries(r.sizes).forEach(([s, c]) => {
      c.due = Math.max(0, -c.stock); c.stock = Math.max(0, c.stock); due += c.due;
      const open = c.due - n(asked[`${r.code}|${s}`]);
      if (open > 0) toMake[s] = open;
    });
    r.stock = Object.values(r.sizes).reduce((a, c) => a + c.stock, 0); r.due = due; r.toMake = toMake;
    const base = r.received + r.adjusted;
    const p = prices[r.code] || { itemId: null, regular: 0, discount: 0, history: [] };
    return { ...r, ...p, price: sellPrice(p), diff: r.received - r.byHand - r.sent, base, left: base > 0 ? Math.round((r.stock / base) * 100) : 0 };
  }).sort((a, b) => b.stock - a.stock || a.code.localeCompare(b.code));
  const byCode = Object.fromEntries(rows.map((r) => [r.code, r]));
  moves.forEach((m) => { m.product = byCode[m.code].product || m.product; });
  // Money: what the order really came to when that is known, otherwise the price on that day
  const priceOn = (code, date) => { const r = byCode[code]; const old = r.history.filter((h) => h.until > (date || '')).sort((a, b) => a.until.localeCompare(b.until))[0]; return old ? n(old.price) : r.price; };
  const orders = {};
  moves.forEach((m) => {
    m.value = m.type === 'shop' && m.amount ? m.amount : priceOn(m.code, m.date) * m.qty;
    if (m.type === 'sale' && m.orderAmount > 0) (orders[`${m.id}-${m.orderNo}`] = orders[`${m.id}-${m.orderNo}`] || []).push(m);
  });
  Object.values(orders).forEach((list) => {
    const priced = list.every((m) => m.value > 0);
    const all = list.reduce((a, m) => a + (priced ? m.value : m.qty), 0);
    list.forEach((m) => { m.value = all > 0 ? (m.orderAmount * (priced ? m.value : m.qty)) / all : 0; });
  });
  returnedFrom.forEach(([m, order]) => {
    const sold = order.moves.filter((x) => x.code === m.code);
    const qty = sold.reduce((a, x) => a + x.qty, 0);
    if (qty) m.value = (sold.reduce((a, x) => a + x.value, 0) / qty) * m.qty;
    m.courier = order.moves[0]?.courier || ''; m.place = order.source;
  });
  moves.sort((a, b) => b.id - a.id);
  return { rows, byCode, moves, invoices, requisitions: reqs.reverse(), atOffice: Object.values(atOffice).map((x) => ({ ...x, left: left(x) })).filter((x) => sumSizes(x.left)).sort((a, b) => b.id - a.id) };
}

// Splits every list by brand, then works out each brand's stock on its own
export function buildBrands(data) {
  return Object.fromEntries(BRANDS.map((b) => [b, buildStock(Object.fromEntries(Object.entries(data).map(([k, list]) => [k, list.filter((r) => brandOf(r) === b)])))]));
}

// Adds movements up into product → code → size. Cancelled orders are taken off the sales,
// and pieces that came back from the head office are taken off the head office.
// The orders of one day per code: what was asked for, what came from stock and what has to be made
export function dayOrders(moves, date) {
  const out = {};
  moves.filter((m) => m.type === 'sale' && !m.void && m.date === date).forEach((m) => {
    const r = out[m.code] = out[m.code] || { code: m.code, product: m.product, ordered: {}, make: {}, stock: {} };
    Object.entries(m.sizes).forEach(([s, v]) => { const gap = n(m.short[s]); r.ordered[s] = n(r.ordered[s]) + v; r.make[s] = n(r.make[s]) + gap; r.stock[s] = n(r.stock[s]) + v - gap; });
  });
  return Object.values(out).sort((a, b) => sumSizes(b.make) - sumSizes(a.make) || a.code.localeCompare(b.code));
}

export function groupMoves(moves, types) {
  const out = {};
  moves.forEach((m) => {
    if (!types.includes(m.type)) return;
    const sign = m.type === 'cancel' || m.type === 'officeBack' ? -1 : 1;
    const p = out[m.product || ''] = out[m.product || ''] || { product: m.product || '', qty: 0, codes: {} };
    const c = p.codes[m.code] = p.codes[m.code] || { code: m.code, qty: 0, sizes: {} };
    p.qty += sign * m.qty; c.qty += sign * m.qty;
    Object.entries(m.sizes).forEach(([s, v]) => { c.sizes[s] = (c.sizes[s] || 0) + sign * v; });
  });
  return Object.values(out).map((p) => ({ ...p, codes: Object.values(p.codes).filter((c) => c.qty).sort((a, b) => b.qty - a.qty) }))
    .filter((p) => p.codes.length).sort((a, b) => b.qty - a.qty);
}

// Pieces that can leave as this size: the ones marked with it, plus old pieces without a size
const looseOf = (byCode, code) => Math.max(0, n(byCode[normCode(code)]?.sizes?.[NO_SIZE]?.stock));
const ownOf = (byCode, code, size) => Math.max(0, n(byCode[normCode(code)]?.sizes?.[size]?.stock));
// Days since a code that is in stock was last sold, or since it came in if it was never sold
export const idleDays = (row, today) => {
  const from = [row.since, row.lastSale].filter(Boolean).sort().pop();
  return row.stock > 0 && from ? Math.max(0, Math.round((new Date(today) - new Date(from)) / 864e5)) : 0;
};

export const availOf = (byCode, code, size) => ownOf(byCode, code, size) + (size === NO_SIZE ? 0 : looseOf(byCode, code));

// Adds up lines of the same code, then lists every size that is asked for more than the code can give
export function shortages(byCode, items) {
  const need = {};
  items.forEach((it) => Object.entries(cleanSizes(it.sizes)).forEach(([s, v]) => {
    const c = need[normCode(it.code)] = need[normCode(it.code)] || {}; c[s] = (c[s] || 0) + v;
  }));
  return Object.entries(need).flatMap(([code, sizes]) => {
    const over = Object.entries(sizes).filter(([s, v]) => s !== NO_SIZE && v > ownOf(byCode, code, s));
    const borrowed = over.reduce((a, [s, v]) => a + v - ownOf(byCode, code, s), 0) + n(sizes[NO_SIZE]);
    let loose = looseOf(byCode, code);
    if (borrowed <= loose) return [];
    return (over.length ? over : [[NO_SIZE, sizes[NO_SIZE]]]).map(([size, want]) => {
      const lacking = want - ownOf(byCode, code, size);
      const gap = size === NO_SIZE ? lacking : lacking - Math.min(lacking, loose);
      loose = Math.max(0, loose - lacking);
      return { code, size, want, gap, have: availOf(byCode, code, size) };
    });
  });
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
  courier: /^(courier([ _-]?(name|company))?|কুরিয়ার)$/i,
};
export const CANCELLED = /cancel|trash|fail|void|reject|বাতিল|ক্যানসেল/i;
// An order leaves stock only once it is completed. Invoiced, shipped and delivered come after completed,
// so they count too, in case the completed step was never seen.
export const isFinal = (status) => /complet|invoic|ship|deliver|কমপ্লিট|সম্পন্ন/i.test(status) && !/incomplet|\bnot\b|undeliver/i.test(status);
export const RETURNED = /return|refund|রিটার্ন|ফেরত/i;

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
export function findCode(text, known) {
  const t = toLatin(text).replace(/[–—−]/g, '-').toUpperCase();
  for (const k of known) {
    const m = t.match(new RegExp(`(^|[^A-Z0-9])(${escRe(k)})(?![A-Z0-9])`));
    if (m) { const at = m.index + m[1].length; return { code: k, rest: `${t.slice(0, at)} ${t.slice(at + k.length)}` }; }
  }
  const g = t.match(/(^|[^A-Z0-9])(\d{2}-\d{2,5}[A-Z]?|\d{4,6}[A-Z]{0,2})(?![A-Z0-9])/);
  if (g) { const at = g.index + g[1].length; return { code: g[2], rest: `${t.slice(0, at)} ${t.slice(at + g[2].length)}` }; }
  return null;
}
// "40 x Bomber Jacket" → 40
export const leadQty = (text) => Number(toLatin(text).match(/^\s*(\d{1,4})\s*[x×]\s+\S/i)?.[1] || 0);

// "M 2 L 1", "M-2, L-1", "(XL) x 2", "M" → { M: 2, L: 1 }
export function findSizes(text, sizes, fallbackQty) {
  // "(S:XL)" means size XL, not one S and one XL
  const plain = toLatin(text).replace(/\bS(?:IZE)?\s*[:=]\s*([A-Z0-9]+)/gi, (all, x) => (sizes.includes(normSize(x)) ? ` ${x} ` : all));
  const toks = plain.toUpperCase().match(/[A-Z0-9]+/g) || [];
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

// The DokanAI order page copied as it is: every order starts with its number on a line of its own (SWS168971),
// then come the customer, "1 x Mens Premium Bomber Jacket-26392J (S:L)", the totals, the status and the notes.
const ORDER_ID = /^[A-Z]{2,4}\d{5,9}$/;
const STATUS_WORD = /^((order )?complete[d]?|processing|pending( payment)?|on[ -]?hold|cancell?ed|returned|refunded|failed|trash|invoiced|shipped|shipping|delivered|partial(ly)? (delivered|returned)|ready to ship|confirmed|new|draft|packed|packaging)$/i;
export function parseShopPage(text, codes, sizes) {
  const lines = String(text || '').split(/[\n\r\t]+/).map((l) => l.replace(/\u00a0/g, ' ').replace(/^"|"$/g, '').trim()).filter(Boolean);
  const starts = lines.flatMap((l, i) => (ORDER_ID.test(l) ? [i] : []));
  const blocks = starts.map((s, k) => lines.slice(s, starts[k + 1])).filter((b) => b.some((l) => /^total\s*:/i.test(l)));
  if (!blocks.length) return null;
  return blocks.map((b) => {
    const from = b.findIndex((l) => /^\d{1,4}\s*[x×]\s+\S/i.test(l));
    const to = b.findIndex((l) => /^total\s*:/i.test(l));
    const goods = from > 0 && to > from ? b.slice(from, to).join(' ').split(/(?=(?:^|\s)\d{1,4}\s*[x×]\s+[A-Z])/i).map((x) => x.trim()).filter(Boolean) : [];
    const words = [...new Set(b.slice(Math.max(to, 0) + 1).filter((l) => STATUS_WORD.test(l)).map((l) => l.toLowerCase()))];
    const status = words.length === 1 ? words[0] : '';
    const o = { invoice: normInvoice(b[0]), items: [], raw: [goods.join(', ') || b.join('  ')], problem: '', skip: false, cancel: false, wait: false };
    // The shop's name stands under the order number; orders of the other brand are left out
    const shop = b.slice(0, from > 0 ? from : 4).join(' ');
    o.brand = /stone\s*rose/i.test(shop) ? BRANDS[1] : /swapon/i.test(shop) ? BRANDS[0] : '';
    o.alias = b.slice(1, from > 0 ? from : 6).find((l) => /^\d{4,7}$/.test(l)) || ''; // the website's own order number
    const after = b.slice(Math.max(to, 0));
    const money = (re) => Number(toLatin(after.find((l) => re.test(l)) || '').replace(/,/g, '').match(/:\s*([\d.]+)/)?.[1] || 0);
    o.courier = after.map((l) => (COURIER_WORDS.some(([re]) => re.test(l)) && !/update|status/i.test(l) ? normCourier(l) : '')).find(Boolean) || '';
    o.amount = Math.max(0, money(/^total\s*:/i) - money(/^delivery\s*:/i)); // the goods only, without the delivery charge
    if (CANCELLED.test(status)) o.cancel = true;
    else if (RETURNED.test(status)) o.skip = true;
    else if (status && !isFinal(status)) o.wait = true;
    goods.forEach((g) => {
      const f = findCode(g, codes);
      const sz = f ? findSizes(f.rest.replace(/^\s*\d{1,4}\s*[X×]\s/, ' '), sizes, leadQty(g) || 1) : {};
      if (!f) o.problem = 'No product code found'; else if (!sumSizes(sz)) o.problem = o.problem || 'No size found';
      const same = f && o.items.find((y) => y.code === f.code);
      if (same) Object.entries(sz).forEach(([s, v]) => { same.sizes[s] = (same.sizes[s] || 0) + v; });
      else if (f) o.items.push({ code: f.code, sizes: sz, name: g });
    });
    if (!goods.length) o.problem = 'No product code found';
    if (!status) o.problem = 'The status could not be read';
    return o;
  });
}

export function parseOrders(text, { known = [], sizes = DEFAULT_SIZES }) {
  const codes = [...known].sort((a, b) => b.length - a.length);
  const page = parseShopPage(text, codes, sizes);
  if (page) return page;
  const rows = splitRows(text);
  if (!rows.length) return [];
  const map = {};
  rows[0].forEach((h, i) => Object.entries(HEAD).forEach(([k, re]) => { if (map[k] === undefined && re.test(h.trim())) map[k] = i; }));
  const headed = (map.code !== undefined || map.product !== undefined) && Object.keys(map).length >= 2;
  const orders = []; const at = {}; let last = '';

  (headed ? rows.slice(1) : rows).forEach((r, i) => {
    let invoice = ''; let items = []; let problem = ''; let status = '';
    const raw = r.filter(Boolean).join('  ');
    const courier = headed ? normCourier(map.courier === undefined ? '' : r[map.courier]) : COURIER_WORDS.find(([re]) => re.test(raw))?.[1] || '';
    if (headed) {
      const c = (k) => (map[k] === undefined ? '' : r[map[k]] || '');
      invoice = normInvoice(c('invoice')) || last;
      status = c('status');
      const qty = n(toLatin(c('qty')));
      const codeCell = c('code');
      const parts = codeCell ? [codeCell] : c('product').split(/[\n;|]|,(?=\s*\D*\d{2,})/);
      const coded = parts.map((p) => findCode(p, codes) || (codeCell && normCode(codeCell) ? { code: normCode(codeCell), rest: '' } : null)).filter(Boolean);
      items = coded.map((f) => {
        const each = (coded.length === 1 ? qty : 0) || leadQty(f.rest);
        let sz = c('size') ? findSizes(c('size'), sizes, each) : {};
        if (!sumSizes(sz)) sz = findSizes(`${f.rest} ${codeCell ? c('product').toUpperCase().replace(f.code, ' ') : ''}`, sizes, each);
        return { code: f.code, sizes: sz, name: c('product') || f.rest };
      });
    } else {
      const toks = toLatin(raw).trim().split(/\s+/);
      const firstIsCode = !!codes.includes(normCode(toks[0]));
      invoice = firstIsCode ? '' : normInvoice(toks[0]);
      const f = findCode(firstIsCode ? raw : toks.slice(1).join(' '), codes);
      if (f) items = [{ code: f.code, sizes: findSizes(f.rest, sizes, leadQty(f.rest)), name: f.rest }];
      status = raw;
    }
    if (invoice) last = invoice;
    if (!invoice) problem = 'No invoice number';
    else if (!items.length) problem = 'No product code found';
    else if (items.some((x) => !sumSizes(x.sizes))) problem = 'No size found';
    const key = invoice || `?${i}`;
    if (at[key] === undefined) { at[key] = orders.length; orders.push({ invoice, items: [], raw: [], problem: '', skip: false, cancel: false, wait: false }); }
    const o = orders[at[key]];
    o.courier = o.courier || courier;
    o.raw.push(raw);
    if (CANCELLED.test(status)) { o.cancel = true; return; }
    if (RETURNED.test(status)) { o.skip = true; return; }
    // A list with a status column is judged by it; lines typed by hand are meant to be deducted
    if (headed ? status && !isFinal(status) : /\b(processing|pending|on hold)\b/i.test(status)) o.wait = true;
    if (problem && !o.problem) o.problem = problem;
    items.forEach((x) => {
      const same = o.items.find((y) => y.code === x.code);
      if (same) Object.entries(x.sizes).forEach(([s, v]) => { same.sizes[s] = (same.sizes[s] || 0) + v; });
      else o.items.push(x);
    });
  });
  return orders;
}

// Says, in order, what will happen to each imported order. Orders beyond the stock are taken too:
// `make` is the part that has to be made.
export function checkOrders(orders, { byCode, invoices, brand }) {
  const taken = [];
  const gap = (items) => shortages(byCode, items).reduce((a, x) => a + x.gap, 0);
  return orders.map((x) => {
    // Already sent in by the website under its own number: the same order, not a new one
    const o = x.alias && !invoices[x.invoice] && invoices[x.alias] ? { ...x, invoice: x.alias } : x;
    if (o.brand && brand && o.brand !== brand) return { ...o, state: 'skip', why: `${o.brand} order — paste it on the ${o.brand} side` };
    const live = o.invoice && invoices[o.invoice] && !invoices[o.invoice].cancelled;
    if (o.cancel) return live ? { ...o, items: invoices[o.invoice].items, state: 'cancel', why: 'Cancelled — pieces go back to stock' } : { ...o, state: 'skip', why: 'Cancelled — was never deducted' };
    if (o.skip) return { ...o, state: 'skip', why: 'Returned — enter it in the Return tab' };
    if (o.wait) return { ...o, state: 'wait', why: 'Not completed yet, stock stays the same' };
    if (live) return { ...o, state: 'dup', why: 'Already deducted' };
    if (o.problem) return { ...o, state: 'bad', why: o.problem };
    const codes = o.items.map((i) => i.code);
    const same = taken.filter((i) => codes.includes(i.code));
    const make = gap([...same, ...o.items]) - gap(same);
    taken.push(...o.items);
    const fresh = codes.filter((c) => !byCode[c]);
    return make > 0 ? { ...o, state: 'make', make, why: `${make} pcs go to the requisition${fresh.length ? ` (${fresh.join(', ')}: new code)` : ''}` } : { ...o, state: 'ok', make: 0, why: 'In stock' };
  });
}
