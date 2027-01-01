// Revenue add-on: order ID, dress sizes sold, and a best-selling size report.
(() => {
  const SIZES = ['Newborn','0-3 M','3-6 M','6-9 M','9-12 M','12-18 M','18-24 M','2-3 Y','3-4 Y','4-5 Y','Free size'];
  const MODES = ['UPI','Bank transfer','Cash','COD (cash on delivery)','Direct','Other'];
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  const order = add('input', { id: 'orderId', maxLength: 40, placeholder: 'optional' });
  const orderL = add('label', {}, 'Order ID', order);
  const rows = add('div', {});
  const more = add('button', { type: 'button', className: 'sm', textContent: '+ Add another product' });
  const sizeL = add('div', {}, add('div', { className: 'mut', textContent: 'Product sold: name, size and pieces' }), rows, more);
  sizeL.style.flexBasis = '100%';
  const pay = add('select', {}, add('option', { value: '', textContent: 'Choose' }), ...MODES.map(m => add('option', { value: m, textContent: m })));
  const payL = add('label', {}, 'How the client paid', pay);
  const recv = add('select', {});
  const recvL = add('label', {}, 'Money received by (bank account)', recv);
  $('proofL').before(orderL, payL, recvL, sizeL);

  // "p0".."p3" are the partners; "company" is for the company account.
  const recvName = v => v === 'company' ? 'Company account' : /^p[0-3]$/.test(v) ? pname(Number(v[1])) + "'s account" : '';
  function fillRecv(value) {
    const v = value === undefined ? recv.value : value;
    recv.replaceChildren(add('option', { value: '', textContent: 'Choose' }),
      ...['p0', 'p1', 'p2', 'p3', 'company'].map(k => add('option', { value: k, textContent: recvName(k) })));
    recv.value = v;
  }
  // Cash and COD may not go to a bank, so the account is optional for them.
  const needBank = () => mode === 'revenue' && ['UPI', 'Bank transfer', 'Direct'].includes(pay.value);
  pay.onchange = () => { recv.required = needBank(); };

  function sizeRow(size, qty, dress) {
    const name = add('input', { type: 'text', maxLength: 60, placeholder: 'Product name', value: dress || '' });
    name.setAttribute('aria-label', 'Product name');
    name.setAttribute('list', 'dresses');
    name.style.gridColumn = '1 / -1';
    const sel = add('select', {}, add('option', { value: '', textContent: 'Choose size' }),
      ...SIZES.map(s => add('option', { value: s, textContent: s })));
    sel.value = size || '';
    sel.setAttribute('aria-label', 'Size');
    const num = add('input', { type: 'number', min: 1, max: 999, step: 1, value: qty || 1 });
    num.setAttribute('aria-label', 'Pieces');
    const del = add('button', { type: 'button', className: 'sm', textContent: '✕' });
    const row = add('div', {}, name, sel, num, del);
    row.style.cssText = 'display:grid;grid-template-columns:1fr 80px auto;gap:8px;margin:6px 0';
    del.onclick = () => { if (rows.children.length > 1) row.remove(); };
    rows.append(row);
    sync();
  }
  more.onclick = () => sizeRow();

  function sync() {
    const on = mode === 'revenue';
    for (const e of [orderL, payL, recvL, sizeL]) { e.hidden = !on; e.style.display = on ? '' : 'none'; }
    pay.disabled = recv.disabled = !on;
    pay.required = on;
    recv.required = needBank();
    for (const e of rows.querySelectorAll('select,input')) { e.disabled = !on; e.required = on && e.type !== 'text'; }
  }
  const clear = () => { order.value = ''; pay.value = ''; fillRecv(''); rows.replaceChildren(); sizeRow(); };
  const readSizes = () => [...rows.children].map(r => ({ size: r.querySelector('select').value, qty: Number(r.querySelector('input[type=number]').value),
    name: r.querySelector('input[type=text]').value.trim() }))
    .filter(s => s.size && s.qty > 0);
  const sizesOf = x => Array.isArray(x.sizes) ? x.sizes.filter(s => s && typeof s.size === 'string' && s.qty > 0) : [];
  const sizeText = x => sizesOf(x).map(s => (s.name ? s.name + ' ' : '') + s.size + ' × ' + s.qty).join(', ');

  // Money received, grouped by payment method or by account.
  function moneyBy(label) {
    const map = new Map();
    inRange().filter(x => x.type === 'revenue').forEach(x => map.set(label(x), (map.get(label(x)) || 0) + x.paise));
    return [...map].sort((a, b) => b[1] - a[1]);
  }
  const byMode = () => moneyBy(x => x.payMode || 'Not set');
  const byRecv = () => moneyBy(x => recvName(x.recv) || 'Not set');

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
  const modeList = add('div', {}), recvList = add('div', {});
  box.append(add('h2', { textContent: 'Money by payment method' }), modeList, add('h2', { textContent: 'Money received by account' }), recvList);
  $('stats').closest('section').append(box);

  // Best-selling dress names for the same dates.
  function dressTotals() {
    const map = new Map();
    inRange().filter(x => x.type === 'revenue').forEach(x => sizesOf(x).forEach(s => {
      if (!s.name) return;
      const k = s.name.toLowerCase(), v = map.get(k) || [s.name, 0];
      v[1] += s.qty;
      map.set(k, v);
    }));
    return [...map.values()].sort((a, b) => b[1] - a[1]);
  }
  const dressList = add('div', {});
  const names = add('datalist', { id: 'dresses' });
  box.append(add('h2', { textContent: 'Best-selling products' }), dressList, names);
  box.querySelectorAll('h2').forEach((h, i) => { if (i) h.style.marginTop = '14px'; });

  function report() {
    const d = dressTotals();
    dressList.replaceChildren(...(d.length ? d.map(([n, q], i) => add('div', { textContent: (i + 1) + '. ' + n + ': ' + q + ' pieces' }))
      : [add('div', { className: 'mut', textContent: 'No product names in this period.' })]));
    const used = new Map();
    items.forEach(x => sizesOf(x).forEach(s => { if (s.name) used.set(s.name.toLowerCase(), s.name); }));
    names.replaceChildren(...[...used.values()].map(v => add('option', { value: v })));
    for (const [target, list] of [[modeList, byMode()], [recvList, byRecv()]])
      target.replaceChildren(...(list.length ? list.map(([n, p]) => add('div', { textContent: n + ': ' + money(p) }))
        : [add('div', { className: 'mut', textContent: 'No revenue in this period.' })]));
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
    fillRecv();
    const list = inRange(), trs = $('list').children;
    list.forEach((x, i) => {
      if (x.type !== 'revenue' || !trs[i]) return;
      const cell = trs[i].children[2];
      if (x.orderId) cell.append(add('div', { className: 'mut', textContent: 'Order ' + x.orderId }));
      const paid = [x.payMode, recvName(x.recv)].filter(Boolean).join(' → ');
      if (paid) cell.append(add('div', { className: 'mut', textContent: 'Paid: ' + paid }));
      if (sizeText(x)) cell.append(add('div', { className: 'mut', textContent: 'Sold: ' + sizeText(x) }));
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
    pay.value = x.payMode || '';
    fillRecv(x.recv || '');
    recv.required = needBank();
    rows.replaceChildren();
    const s = sizesOf(x);
    if (s.length) s.forEach(v => sizeRow(v.size, v.qty, v.name)); else sizeRow();
  };
  reset = function () { baseReset(); clear(); labels(); };
  put = function (id, data) {
    if (data.type === 'revenue') data = { ...data, orderId: order.value.trim(), payMode: pay.value, recv: recv.value, sizes: readSizes() };
    return basePut(id, data);
  };
  csvText = function () {
    const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const out = [[], ['Best-selling sizes'], ['Size', 'Pieces'], ...sizeTotals(), [], ['Best-selling products'], ['Product', 'Pieces'], ...dressTotals(), [],
      ['Money by payment method'], ['Method', 'Amount (INR)'], ...byMode().map(([n, p]) => [n, (p / 100).toFixed(2)]), [],
      ['Money received by account'], ['Account', 'Amount (INR)'], ...byRecv().map(([n, p]) => [n, (p / 100).toFixed(2)]), [],
      ['Date', 'Order ID', 'Items', 'Paid by', 'Received by', 'Amount (INR)'],
      ...inRange().filter(x => x.type === 'revenue').map(x => [x.date, x.orderId || '', sizeText(x), x.payMode || '', recvName(x.recv), (x.paise / 100).toFixed(2)])];
    return baseCsv() + '\r\n' + out.map(r => r.map(q).join(',')).join('\r\n');
  };
  $('from').onchange = $('to').onchange = () => render();

  clear(); labels(); render();
})();

// Dashboard: total report on top, with graphs.
(() => {
  const add = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const sec = $('stats').closest('section');
  sec.querySelector('h2').textContent = '📊 Dashboard';
  document.querySelector('main section.card').before(sec);

  const key = add('div', 'font-size:13px;margin:14px 0 4px');
  key.append(add('span', 'color:#1f9d74;font-weight:700', '■ Revenue  '), add('span', 'color:#d9467a;font-weight:700', '■ Expense'));
  const bars = add('div', 'display:flex;align-items:flex-end;gap:10px;overflow-x:auto;padding:4px 2px');
  const info = add('div', 'font-size:13px;min-height:20px;margin-top:4px');
  info.className = 'mut';
  $('stats').after(key, bars, info);

  function chart() {
    const list = inRange().filter(x => x.type !== 'transfer');
    const dates = list.map(x => x.date).sort();
    const byDay = !dates.length || (new Date(dates[dates.length - 1]) - new Date(dates[0])) / 864e5 <= 31;
    const map = new Map();
    list.forEach(x => {
      const k = byDay ? x.date : x.date.slice(0, 7);
      const v = map.get(k) || [0, 0];
      v[x.type === 'revenue' ? 0 : 1] += x.paise;
      map.set(k, v);
    });
    const data = [...map].sort((a, b) => a[0].localeCompare(b[0])).slice(byDay ? -31 : -12);
    const max = Math.max(1, ...data.flatMap(d => d[1]));
    const label = k => new Date(k + (byDay ? '' : '-01') + 'T00:00:00').toLocaleDateString('en-IN', byDay ? { day: 'numeric', month: 'short' } : { month: 'short', year: '2-digit' });
    info.textContent = data.length ? 'Tap a bar to see the amounts.' : 'No revenue or expense in this period.';
    bars.replaceChildren(...data.map(([k, [rev, exp]]) => {
      const col = add('button', 'border:0;background:none;padding:0;border-radius:6px;flex:0 0 auto;min-width:46px');
      col.type = 'button';
      const text = label(k) + ': revenue ' + money(rev) + ', expense ' + money(exp);
      col.setAttribute('aria-label', text);
      col.onclick = () => { info.textContent = text; };
      const pair = add('div', 'display:flex;align-items:flex-end;justify-content:center;gap:3px;height:130px');
      [[rev, '#1f9d74'], [exp, '#d9467a']].forEach(([v, c]) => {
        const bar = add('div', 'width:16px;border-radius:5px 5px 0 0;background:' + c + ';height:' + (v ? Math.max(3, Math.round(v / max * 130)) : 0) + 'px');
        bar.className = 'gbar';
        pair.append(bar);
      });
      col.append(pair, add('div', 'font-size:11px;white-space:nowrap', label(k)));
      return col;
    }));
  }

  function sizeBars() {
    const tables = sec.querySelectorAll('table');
    const rows = [...tables[tables.length - 1].tBodies[0].rows];
    const top = Math.max(1, ...rows.map(r => Number(r.cells[1].textContent)));
    rows.forEach(r => {
      const bar = add('div', 'height:9px;border-radius:6px;margin-top:3px;background:linear-gradient(90deg,#a82a6b,#ff9cc0);width:' + Number(r.cells[1].textContent) / top * 100 + '%');
      bar.className = 'gline';
      r.cells[0].style.width = '70%';
      r.cells[0].append(bar);
    });
  }

  const style = add('style', null, '.gbar{animation:grow .7s ease-out;transform-origin:bottom}.gline{animation:widen .7s ease-out;transform-origin:left}@keyframes grow{from{transform:scaleY(0)}}@keyframes widen{from{transform:scaleX(0)}}@media(prefers-reduced-motion:reduce){.gbar,.gline{animation:none}}');
  document.head.append(style);

  const baseRender = render;
  render = function () { baseRender(); chart(); sizeBars(); };
  render();
})();

// Dark / light button. Until someone taps it, the site follows the device setting.
(() => {
  const dark = [];
  const find = rules => [...rules].forEach(r => {
    if (r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) dark.push([r, r.media.mediaText]);
    else if (r.cssRules) find(r.cssRules);
  });
  [...document.styleSheets].forEach(s => { try { find(s.cssRules); } catch (_) {} });

  const device = matchMedia('(prefers-color-scheme: dark)');
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (_) {}

  const btn = Object.assign(document.createElement('button'), { type: 'button', id: 'theme' });
  btn.style.cssText = 'position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:21;padding:10px 14px;font-weight:600;box-shadow:0 4px 14px #0004';
  document.body.append(btn);
  document.body.style.paddingBottom = '72px';

  function show() {
    const on = saved ? saved === 'dark' : device.matches;
    dark.forEach(([r, original]) => { r.media.mediaText = saved ? (on ? 'all' : 'not all') : original; });
    document.documentElement.style.colorScheme = on ? 'dark' : 'light';
    btn.textContent = on ? '☀️ Light' : '🌙 Dark';
    btn.setAttribute('aria-label', 'Switch to ' + (on ? 'light' : 'dark') + ' colours');
  }
  btn.onclick = () => {
    saved = btn.textContent.includes('Dark') ? 'dark' : 'light';
    try { localStorage.setItem('theme', saved); } catch (_) {}
    show();
  };
  device.addEventListener('change', show);
  show();
})();

// Graph animations: bars rise one by one with a bounce, then shine. They replay when scrolled into view.
(() => {
  const sec = $('stats').closest('section');
  const bars = $('stats').nextElementSibling.nextElementSibling;
  const table = [...sec.querySelectorAll('table')].pop();
  const css = document.createElement('style');
  css.textContent = `
    .gbar,.gline{animation:none}
    .gplay .gbar{background-image:linear-gradient(transparent 30%,#fff9 50%,transparent 70%)!important;background-size:100% 300%;
      animation:rise .9s cubic-bezier(.34,1.56,.64,1) var(--d) backwards,shine 2.6s linear calc(var(--d) + .9s) infinite}
    .gline{position:relative;overflow:hidden}
    .gplay .gline{animation:widen 1s cubic-bezier(.34,1.4,.64,1) var(--d) backwards}
    .gplay .gline::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fffb,transparent);transform:translateX(-100%);animation:sweep 2.4s ease-in-out calc(var(--d) + 1s) infinite}
    .gplay button>div:last-child{animation:pop .5s ease-out var(--d) backwards}
    button:hover>div>.gbar{filter:brightness(1.15)}
    button:active>div{transform:scale(1.12);transform-origin:bottom}
    button>div{transition:transform .2s}
    @keyframes rise{from{transform:scaleY(0)}}
    @keyframes shine{from{background-position:0 100%}to{background-position:0 0}}
    @keyframes sweep{60%,100%{transform:translateX(100%)}}
    @keyframes pop{from{opacity:0;transform:translateY(8px)}}
    @media(prefers-reduced-motion:reduce){.gplay .gbar,.gplay .gline,.gplay .gline::after,.gplay button>div:last-child{animation:none}}`;
  document.head.append(css);

  function stagger() {
    [...bars.children].forEach((col, i) => col.style.setProperty('--d', Math.min(i * 0.08, 1.2) + 's'));
    [...table.tBodies[0].rows].forEach((r, i) => r.style.setProperty('--d', i * 0.12 + 's'));
  }
  const seen = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('gplay', e.isIntersecting)));
  seen.observe(bars);
  seen.observe(table);

  const baseRender = render;
  render = function () { baseRender(); stagger(); };
  render();
})();

// "Edit expense names" belongs to Add expense only.
(() => {
  const box = $('nf').closest('details');
  const show = () => { box.hidden = mode !== 'expense'; };
  const baseMode = setMode;
  setMode = function (m) { baseMode(m); show(); };
  show();
})();
