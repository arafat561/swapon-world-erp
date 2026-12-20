// Price labels with a barcode, drawn and printed in the browser.
// The barcode only carries the code and size (20152-M); stock never depends on scanning it.

// Code 128: bar and space widths of symbols 0–105
const BARS = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'.split(' ');
const START_B = 104;
const STOP = '2331112';

// Widths of all bars and spaces for a text of plain keyboard characters (code set B)
export function code128(text) {
  const values = [...String(text)].map((ch) => ch.charCodeAt(0) - 32);
  if (!values.length || values.some((v) => v < 0 || v > 94)) return null;
  const check = values.reduce((a, v, i) => a + v * (i + 1), START_B) % 103;
  return [START_B, ...values, check].map((v) => BARS[v]).join('') + STOP;
}

// As an SVG for a label this wide. Label printers draw 8 dots per mm, so every bar is a whole number of
// dots wide; otherwise thin bars get rounded unevenly and long codes cannot be scanned.
const DOT = 0.125;
export function barcodeSvg(text, labelWidth) {
  const widths = code128(text);
  if (!widths) return '';
  let x = 0; let bars = '';
  [...widths].forEach((d, i) => { const n = Number(d); if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${n}" height="10"/>`; x += n; });
  const room = labelWidth - 3;
  const dots = Math.floor(room / x / DOT);
  const width = dots >= 2 ? dots * DOT * x : room;
  const left = Math.round((labelWidth - width) / 2 / DOT) * DOT;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} 10" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000" style="width:${width}mm;margin-left:${left}mm" role="img" aria-label="Barcode ${esc(text)}">${bars}</svg>`;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const taka = (n) => `Tk ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const PAPERS = {
  '50x30': { name: 'Label 50 × 30 mm', w: 50, h: 30 },
  '40x30': { name: 'Label 40 × 30 mm', w: 40, h: 30 },
  a4: { name: 'A4 page, 30 labels', w: 70, h: 29.69, inside: 60 }, // 3 × 10, the full page
};

// label: { brand, product, code, size, regular, discount }
export function labelHtml(l, width) {
  const barcode = l.size ? `${l.code}-${l.size}` : l.code;
  const sale = l.discount > 0 && l.discount < l.regular;
  const price = sale ? `<s>${esc(taka(l.regular))}</s><b>${esc(taka(l.discount))}</b>` : l.regular > 0 ? `<b>${esc(taka(l.regular))}</b>` : '';
  return `<div class="label"><div class="brand">${esc(l.brand)}</div><div class="bar">${barcodeSvg(barcode, width)}</div><div class="code">${esc(l.code)}${l.size ? `<i>${esc(l.size)}</i>` : ''}</div><div class="style">${esc(l.product)}</div><div class="price">${price}</div></div>`;
}

export const A4_LABELS = 30;
export function labelsPage(labels, paper) {
  const p = PAPERS[paper];
  const sheet = paper === 'a4';
  const html = labels.map((l) => labelHtml(l, p.inside || p.w));
  // Every A4 page is its own block of 30, so a page never holds more or fewer
  const body = sheet ? Array.from({ length: Math.ceil(html.length / A4_LABELS) }, (_, i) => `<section>${html.slice(i * A4_LABELS, (i + 1) * A4_LABELS).join('')}</section>`).join('') : html.join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Labels</title><style>
    @page { size: ${sheet ? 'A4' : `${p.w}mm ${p.h}mm`}; margin: 0; }
    * { box-sizing: border-box; margin: 0; } body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; }
    .label { width: ${p.w}mm; height: ${sheet ? p.h : p.h - 0.2}mm; padding: ${sheet ? '1.6mm 5mm' : '1.4mm 0'}; display: flex; flex-direction: column; justify-content: space-between; text-align: center; line-height: 1.1; overflow: hidden; ${sheet ? 'outline: .1mm dashed #bbb; break-inside: avoid;' : 'break-after: page;'} }
    ${sheet ? '.label:nth-child(-n+3) { padding: 4.6mm 5mm .4mm; } .label:nth-child(n+28) { padding: .4mm 5mm 4.6mm; } .label:nth-child(-n+3) .bar, .label:nth-child(n+28) .bar { height: 7.4mm; } /* printers leave the paper edge blank */' : ''}
    .label:last-child { break-after: auto; }
    .brand { font-size: 10.5pt; font-weight: 700; letter-spacing: .2mm; white-space: nowrap; } .style { font-size: 8.5pt; font-weight: 700; white-space: nowrap; overflow: hidden; }
    .bar { height: ${p.h > 31 ? 10.5 : 8.5}mm; } .bar svg { height: 100%; display: block; }
    .code { display: flex; justify-content: center; align-items: center; gap: 2mm; font-size: 10pt; font-weight: 700; } .code i { font-style: normal; border: .35mm solid #000; border-radius: .8mm; padding: 0 1.4mm; }
    .price { display: flex; justify-content: center; align-items: baseline; gap: 2.5mm; font-size: 11pt; } .price s { font-size: 8.5pt; }
    ${sheet ? 'section { display: grid; grid-template-columns: repeat(3, 70mm); align-content: start; height: 296.9mm; overflow: hidden; break-after: page; } section:last-child { break-after: auto; }' : ''}
  </style></head><body>${body}</body></html>`;
}

// Prints a page without leaving the ERP
export function printPage(html) {
  document.getElementById('erp-print')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'erp-print';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  frame.onload = () => { if (!frame.contentDocument?.body.childElementCount) return; frame.contentWindow.focus(); frame.contentWindow.print(); };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}

// req: { brand, logo, no, date, when, includes, by, note, sizes: ['M', …], lines: [{ code, style, sizes, total }] }
// One line per code, lines already in category order: all Panjabi first, then all Jackets, each with its own total.
export function requisitionPage(req) {
  const total = (s) => req.lines.reduce((a, l) => a + (Number(l.sizes[s]) || 0), 0);
  const all = req.lines.reduce((a, l) => a + l.total, 0);
  const groups = [];
  req.lines.forEach((l) => { const g = groups[groups.length - 1]; if (g && g.style === l.style) g.lines.push(l); else groups.push({ style: l.style, lines: [l] }); });
  let sl = 0;
  const sum = (lines, s) => lines.reduce((a, l) => a + (Number(l.sizes[s]) || 0), 0);
  const cell = (v) => `<td class="n">${v ? Number(v).toLocaleString('en-IN') : ''}</td>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Requisition ${esc(req.no)} ${esc(req.brand)} ${esc(req.date)}</title><style>
    @page { size: A4; margin: 14mm 12mm; } * { box-sizing: border-box; margin: 0; } body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 11pt; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: .6mm solid #000; padding-bottom: 3mm; margin-bottom: 5mm; } h1 { font-size: 19pt; } h2 { font-size: 12pt; font-weight: 400; margin-top: 1mm; }
    .meta { text-align: right; line-height: 1.5; } table { width: 100%; border-collapse: collapse; } th, td { border: .25mm solid #000; padding: 2mm 2.4mm; text-align: left; } th { background: #eee; } thead { display: table-header-group; } tr { break-inside: avoid; }
    .n { text-align: center; width: 16mm; } .t { font-weight: 700; } .c { font-weight: 700; font-size: 12pt; } tfoot { display: table-row-group; } tfoot td { font-weight: 700; background: #ddd; font-size: 12pt; } .g td { font-weight: 700; font-size: 12.5pt; background: #111; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; break-after: avoid; } .sub td { font-weight: 700; background: #f2f2f2; } .note { margin-top: 4mm; }
    .sign { display: flex; justify-content: space-between; margin-top: 24mm; break-inside: avoid; } .sign div { width: 48mm; border-top: .25mm solid #000; padding-top: 1.5mm; text-align: center; font-size: 10pt; }
  </style></head><body><header><div>${req.logo ? `<img src="${esc(req.logo)}" alt="${esc(req.brand)}" style="height:19mm;display:block;margin-bottom:2mm">` : `<h1>${esc(req.brand)}</h1>`}<h2>Factory requisition</h2>${req.includes ? `<p style="margin-top:1.5mm;font-size:9.5pt">All requisitions of the day: ${esc(req.includes)}</p>` : ''}</div><div class="meta">No: <b>${esc(req.no)}</b><br>${req.when ? `Made: <b>${esc(req.when)}</b>` : `Date: <b>${esc(req.date)}</b>`}<br>Total: <b>${all.toLocaleString('en-IN')} pcs</b></div></header>
  <table><thead><tr><th class="n">SL</th><th>Code</th><th>Style</th>${req.sizes.map((s) => `<th class="n">${esc(s)}</th>`).join('')}<th class="n">Total</th></tr></thead>
  ${groups.map((g) => `<tbody><tr class="g"><td colspan="${4 + req.sizes.length}">${esc(g.style)}</td></tr>${g.lines.map((l) => `<tr><td class="n">${++sl}</td><td class="c">${esc(l.code)}</td><td>${esc(l.style)}</td>${req.sizes.map((s) => cell(l.sizes[s])).join('')}<td class="n t">${l.total.toLocaleString('en-IN')}</td></tr>`).join('')}${groups.length > 1 ? `<tr class="sub"><td colspan="3">${esc(g.style)} total</td>${req.sizes.map((s) => cell(sum(g.lines, s))).join('')}<td class="n">${g.lines.reduce((a, l) => a + l.total, 0).toLocaleString('en-IN')}</td></tr>` : ''}</tbody>`).join('')}
  <tfoot><tr><td colspan="3">Total, ${req.lines.length} ${req.lines.length === 1 ? 'code' : 'codes'}</td>${req.sizes.map((s) => cell(total(s))).join('')}<td class="n">${all.toLocaleString('en-IN')}</td></tr></tfoot></table>
  ${req.note ? `<p class="note">Note: ${esc(req.note)}</p>` : ''}<div class="sign"><div>Prepared by${req.by ? `<br>${esc(req.by)}` : ''}</div><div>Approved by</div><div>Received by factory</div></div></body></html>`;
}
