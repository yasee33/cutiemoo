// Revenue add-on: order ID, dress sizes sold, and a best-selling size report.
(() => {
  const SIZES = ['Newborn','0-3 M','3-6 M','6-9 M','9-12 M','12-18 M','18-24 M','2-3 Y','3-4 Y','4-5 Y'];
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  const order = add('input', { id: 'orderId', maxLength: 40, placeholder: 'optional' });
  const orderL = add('label', {}, 'Order ID', order);
  const rows = add('div', {});
  const more = add('button', { type: 'button', className: 'sm', textContent: '+ Add another size' });
  const sizeL = add('div', {}, add('div', { className: 'mut', textContent: 'Dress size sold and pieces' }), rows, more);
  sizeL.style.flexBasis = '100%';
  $('proofL').before(orderL, sizeL);

  function sizeRow(size, qty) {
    const sel = add('select', {}, add('option', { value: '', textContent: 'Choose size' }),
      ...SIZES.map(s => add('option', { value: s, textContent: s })));
    sel.value = size || '';
    sel.setAttribute('aria-label', 'Dress size');
    const num = add('input', { type: 'number', min: 1, max: 999, step: 1, value: qty || 1 });
    num.setAttribute('aria-label', 'Pieces');
    const del = add('button', { type: 'button', className: 'sm', textContent: '✕' });
    const row = add('div', {}, sel, num, del);
    row.style.cssText = 'display:grid;grid-template-columns:1fr 80px auto;gap:8px;margin:6px 0';
    del.onclick = () => { if (rows.children.length > 1) row.remove(); };
    rows.append(row);
    sync();
  }
  more.onclick = () => sizeRow();

  function sync() {
    const on = mode === 'revenue';
    for (const e of [orderL, sizeL]) { e.hidden = !on; e.style.display = on ? '' : 'none'; }
    for (const e of rows.querySelectorAll('select,input')) { e.disabled = !on; e.required = on; }
  }
  const clear = () => { order.value = ''; rows.replaceChildren(); sizeRow(); };
  const readSizes = () => [...rows.children].map(r => ({ size: r.querySelector('select').value, qty: Number(r.querySelector('input').value) }))
    .filter(s => s.size && s.qty > 0);
  const sizesOf = x => Array.isArray(x.sizes) ? x.sizes.filter(s => s && typeof s.size === 'string' && s.qty > 0) : [];
  const sizeText = x => sizesOf(x).map(s => s.size + ' × ' + s.qty).join(', ');

  // Best-selling sizes for the dates chosen in the report.
  function sizeTotals() {
    const map = new Map();
    inRange().filter(x => x.type === 'revenue').forEach(x => sizesOf(x).forEach(s => map.set(s.size, (map.get(s.size) || 0) + s.qty)));
    return [...map].sort((a, b) => b[1] - a[1]);
  }

  const best = add('div', {});
  best.style.cssText = 'font-weight:700;margin-bottom:6px';
  const body = add('tbody', {});
  const head = add('thead', {}, add('tr', {}, add('th', { textContent: 'Size' }), add('th', { className: 'num', textContent: 'Pieces sold' })));
  const box = add('div', {}, add('h2', { textContent: 'Best-selling sizes' }), best, add('table', {}, head, body));
  box.style.marginTop = '14px';
  $('stats').closest('section').append(box);

  function report() {
    const t = sizeTotals();
    const top = t.length ? t.filter(s => s[1] === t[0][1]).map(s => s[0]).join(', ') : '';
    best.textContent = t.length ? '🏆 Most sold: ' + top + ' (' + t[0][1] + ' pieces)' : 'No sizes sold in this period.';
    body.replaceChildren(...t.map(([s, n]) => add('tr', {}, add('td', { textContent: s }), add('td', { className: 'num', textContent: n }))));
  }

  const week = add('button', { type: 'button', textContent: 'This week' });
  $('month').before(week);
  week.onclick = () => {
    const n = new Date(), start = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (n.getDay() + 6) % 7);
    $('from').value = iso(start);
    $('to').value = iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    render();
  };

  const baseRender = render, baseMode = setMode, baseEdit = edit, baseReset = reset, basePut = put, baseCsv = csvText;
  render = function () {
    baseRender();
    const list = inRange(), trs = $('list').children;
    list.forEach((x, i) => {
      if (x.type !== 'revenue' || !trs[i]) return;
      const cell = trs[i].children[2];
      if (x.orderId) cell.append(add('div', { className: 'mut', textContent: 'Order ' + x.orderId }));
      if (sizeText(x)) cell.append(add('div', { className: 'mut', textContent: 'Size ' + sizeText(x) }));
    });
    report();
  };
  function labels() {
    const rev = mode === 'revenue';
    $('catL').firstChild.textContent = rev ? 'Sale name' : 'Expense name';
    $('proofL').firstChild.textContent = rev ? '📎 Revenue proof: payment screenshot (optional)' : '📎 Expense proof: screenshot or bill (optional)';
    if (rev && !$('cat').value) $('cat').value = 'Sales';
  }
  setMode = function (m) {
    if (m !== mode && $('cat').value === 'Sales') $('cat').value = '';
    baseMode(m); labels(); sync();
  };
  edit = function (x) {
    baseEdit(x);
    order.value = x.orderId || '';
    rows.replaceChildren();
    const s = sizesOf(x);
    if (s.length) s.forEach(v => sizeRow(v.size, v.qty)); else sizeRow();
  };
  reset = function () { baseReset(); clear(); labels(); };
  put = function (id, data) {
    if (data.type === 'revenue') data = { ...data, orderId: order.value.trim(), sizes: readSizes() };
    return basePut(id, data);
  };
  csvText = function () {
    const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const out = [[], ['Best-selling sizes'], ['Size', 'Pieces'], ...sizeTotals(), [], ['Date', 'Order ID', 'Sizes', 'Amount (INR)'],
      ...inRange().filter(x => x.type === 'revenue').map(x => [x.date, x.orderId || '', sizeText(x), (x.paise / 100).toFixed(2)])];
    return baseCsv() + '\r\n' + out.map(r => r.map(q).join(',')).join('\r\n');
  };
  $('from').onchange = $('to').onchange = () => render();

  clear(); labels(); render();
})();
