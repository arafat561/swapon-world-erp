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
  a4: { name: 'A4 page, 30 labels', w: 64, h: 33 },
};

// label: { brand, product, code, size, regular, discount }
export function labelHtml(l, width) {
  const barcode = l.size ? `${l.code}-${l.size}` : l.code;
  const sale = l.discount > 0 && l.discount < l.regular;
  const price = sale ? `<s>${esc(taka(l.regular))}</s><b>${esc(taka(l.discount))}</b>` : l.regular > 0 ? `<b>${esc(taka(l.regular))}</b>` : '';
  return `<div class="label"><div class="top"><span>${esc(l.brand)}</span><span>${esc(l.product)}</span></div><div class="bar">${barcodeSvg(barcode, width)}</div><div class="code">${esc(l.code)}${l.size ? `<i>${esc(l.size)}</i>` : ''}</div><div class="price">${price}</div></div>`;
}

export function labelsPage(labels, paper) {
  const p = PAPERS[paper];
  const sheet = paper === 'a4';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Labels</title><style>
    @page { size: ${sheet ? 'A4' : `${p.w}mm ${p.h}mm`}; margin: ${sheet ? '8mm 9mm' : '0'}; }
    * { box-sizing: border-box; margin: 0; } body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; }
    .label { width: ${p.w}mm; height: ${sheet ? p.h : p.h - 0.2}mm; padding: 1.8mm 0; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; ${sheet ? 'outline: .1mm dashed #bbb; break-inside: avoid;' : 'break-after: page;'} }
    .label:last-child { break-after: auto; }
    .top { padding: 0 2mm; display: flex; justify-content: space-between; gap: 2mm; font-size: 7.5pt; font-weight: 700; white-space: nowrap; }
    .bar { height: ${p.h > 31 ? 11 : 10}mm; } .bar svg { height: 100%; display: block; }
    .code { display: flex; justify-content: center; align-items: center; gap: 2mm; font-size: 10pt; font-weight: 700; } .code i { font-style: normal; border: .35mm solid #000; border-radius: .8mm; padding: 0 1.4mm; }
    .price { display: flex; justify-content: center; align-items: baseline; gap: 2.5mm; font-size: 12pt; min-height: 5mm; } .price s { font-size: 8.5pt; }
    ${sheet ? 'body { display: grid; grid-template-columns: repeat(3, 64mm); }' : ''}
  </style></head><body>${labels.map((l) => labelHtml(l, p.w)).join('')}</body></html>`;
}

export function printLabels(labels, paper) {
  document.getElementById('label-print')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'label-print';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  frame.onload = () => { if (!frame.contentDocument?.querySelector('.label')) return; frame.contentWindow.focus(); frame.contentWindow.print(); };
  frame.srcdoc = labelsPage(labels, paper);
  document.body.appendChild(frame);
}
