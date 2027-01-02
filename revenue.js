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

// Assets: things the business owns. Filled from expenses marked "asset", plus items added by hand.
(() => {
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const isExpense = t => t === 'invest' || t === 'direct';

  // "Is it an asset?" in Add expense.
  const isAsset = add('select', {}, add('option', { value: 'no', textContent: 'No' }), add('option', { value: 'yes', textContent: 'Yes, add to Assets' }));
  const isAssetL = add('label', {}, 'Is it an asset?', isAsset);
  $('proofL').before(isAssetL);
  const showChoice = () => { const on = mode === 'expense'; isAssetL.hidden = !on; isAssetL.style.display = on ? '' : 'none'; };

  // Items added by hand are kept together in one record.
  let manual = [], loaded = false, watching = false, editId = null;
  const okItem = a => a && typeof a.id === 'string' && typeof a.name === 'string' && Number.isSafeInteger(a.paise) && typeof a.date === 'string';
  const clean = list => Array.isArray(list) ? list.filter(okItem) : [];

  const name = add('input', { maxLength: 60, required: true, placeholder: 'e.g. Sewing machine' });
  const value = add('input', { type: 'number', min: 0.01, max: 100000000000, step: 0.01, required: true, inputMode: 'decimal' });
  const date = add('input', { type: 'date', required: true, value: iso(new Date()) });
  const note = add('input', { maxLength: 200, placeholder: 'optional' });
  const saveBtn = add('button', { className: 'pri', textContent: 'Add asset' });
  const cancel = add('button', { type: 'button', textContent: 'Cancel', hidden: true });
  const form = add('form', { id: 'af', className: 'row' }, add('label', {}, 'Item name', name), add('label', {}, 'Value (₹)', value),
    add('label', {}, 'Date', date), add('label', {}, 'Note', note), saveBtn, cancel);
  const msg = add('div', { className: 'mut' });
  msg.setAttribute('role', 'status');
  const total = add('div', {});
  total.style.cssText = 'font-size:20px;font-weight:700;margin:12px 0 6px';
  const body = add('tbody', {});
  const head = add('thead', {}, add('tr', {}, add('th', { textContent: 'Item' }), add('th', { className: 'num', textContent: 'Value' }), add('th', {})));
  const card = add('section', { className: 'card', id: 'assetsCard' }, add('h2', { textContent: '📦 Assets' }),
    add('div', { className: 'mut', textContent: 'Things the business owns (all dates). Items added here by hand do not change expense or profit totals.' }),
    form, msg, total, add('div', { className: 'wrap' }, add('table', {}, head, body)));
  $('f').closest('section').after(card);

  const fromExpenses = () => items.filter(x => isExpense(x.type) && x.asset === true)
    .map(x => ({ name: x.note ? x.cat + ' (' + x.note + ')' : x.cat, paise: x.paise, date: x.date, entry: x }));
  const all = () => [...fromExpenses(), ...manual].sort((a, b) => b.date.localeCompare(a.date));
  const sum = () => all().reduce((t, a) => t + a.paise, 0);

  async function store(next) {
    if (db) await db.doc('settings/assets').set({ list: next });
    else localStorage.setItem('acctassets', JSON.stringify(next));
    manual = next;
    render();
  }
  function clearForm() { editId = null; name.value = value.value = note.value = ''; date.value = iso(new Date()); saveBtn.textContent = 'Add asset'; cancel.hidden = true; }
  cancel.onclick = () => { clearForm(); msg.textContent = ''; };
  form.onsubmit = async ev => {
    ev.preventDefault();
    const paise = Math.round(Number(value.value) * 100), text = name.value.trim();
    if (!ready || !loaded || !text || !(paise > 0)) { msg.textContent = 'Enter the item name and value. If you did, wait a moment and try again.'; return; }
    const item = { id: editId || newId(), name: text, paise, date: date.value, note: note.value.trim() };
    saveBtn.disabled = true;
    try { await store([...manual.filter(a => a.id !== item.id), item]); clearForm(); msg.textContent = 'Saved.'; }
    catch (_) { msg.textContent = 'Could not save. Please try again.'; }
    saveBtn.disabled = false;
  };

  function row(a) {
    const what = add('td', {}, a.name, add('div', { className: 'mut', textContent: a.date + ' · ' + (a.entry ? 'from expense' : 'added by hand') + (!a.entry && a.note ? ' · ' + a.note : '') }));
    const act = add('td', {});
    const editBtn = add('button', { type: 'button', className: 'sm', textContent: 'Edit' });
    editBtn.onclick = () => {
      if (a.entry) { edit(a.entry); return; }
      editId = a.id; name.value = a.name; value.value = a.paise / 100; date.value = a.date; note.value = a.note || '';
      saveBtn.textContent = 'Update asset'; cancel.hidden = false; form.scrollIntoView({ block: 'center' });
    };
    act.append(editBtn);
    if (!a.entry && (!db || window.isAdmin)) {
      const del = add('button', { type: 'button', className: 'sm', textContent: 'Remove' });
      del.onclick = async () => {
        if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Confirm remove?'; return; }
        try { await store(manual.filter(x => x.id !== a.id)); if (editId === a.id) clearForm(); msg.textContent = 'Removed.'; }
        catch (_) { msg.textContent = 'Could not remove.'; }
      };
      act.append(' ', del);
    }
    return add('tr', {}, what, add('td', { className: 'num', textContent: money(a.paise) }), act);
  }

  function load() {
    if (watching || !ready) return;
    watching = true;
    if (!db) {
      try { manual = clean(JSON.parse(localStorage.getItem('acctassets'))); } catch (_) {}
      loaded = true;
      return;
    }
    db.doc('settings/assets').onSnapshot(s => { manual = clean(s.exists ? s.data().list : []); loaded = true; render(); },
      () => { msg.textContent = 'Could not load assets. Reload to try again.'; });
  }

  function draw() {
    load();
    const list = all();
    total.textContent = 'Total asset value: ' + money(sum());
    body.replaceChildren(...(list.length ? list.map(row) : [add('tr', {}, add('td', { className: 'mut', colSpan: 3, textContent: 'No assets yet.' }))]));
    const stat = add('div', { className: 'stat' }, add('span', { className: 'mut', textContent: 'Total assets (all dates)' }), add('b', { textContent: money(sum()) }));
    $('stats').append(stat);
  }

  const baseRender = render, baseMode = setMode, baseEdit = edit, baseReset = reset, basePut = put, baseCsv = csvText;
  render = function () {
    baseRender();
    const list = inRange(), trs = $('list').children;
    list.forEach((x, i) => { if (isExpense(x.type) && x.asset === true && trs[i]) trs[i].children[2].append(add('div', { className: 'mut', textContent: '📦 Asset' })); });
    draw();
  };
  setMode = function (m) { baseMode(m); showChoice(); };
  edit = function (x) { baseEdit(x); isAsset.value = x.asset === true ? 'yes' : 'no'; };
  reset = function () { baseReset(); isAsset.value = 'no'; };
  put = function (id, data) {
    // "busy" means an expense name is being renamed: keep what the entry already has.
    if (isExpense(data.type) && !busy) data = { ...data, asset: isAsset.value === 'yes' };
    return basePut(id, data);
  };
  csvText = function () {
    const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const out = [[], ['Assets (all dates)'], ['Date', 'Item', 'Value (INR)', 'Source'],
      ...all().map(a => [a.date, a.name, (a.paise / 100).toFixed(2), a.entry ? 'From expense' : 'Added by hand']), ['', 'Total', (sum() / 100).toFixed(2), '']];
    return baseCsv() + '\r\n' + out.map(r => r.map(q).join(',')).join('\r\n');
  };

  window.assetList = all;
  showChoice(); render();
})();

// One page per section, with tabs at the top.
(() => {
  const pages = [['dash', '📊 Dashboard', $('stats').closest('section')], ['add', '➕ Add entry', $('f').closest('section')],
    ['assets', '📦 Assets', $('assetsCard')], ['partners', '🤝 Partners', $('ptab').closest('section')], ['entries', '🧾 Entries', $('list').closest('section')]];
  const nav = document.createElement('nav');
  nav.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;position:sticky;top:0;z-index:5;padding:8px 0;background:var(--bg)';
  const buttons = pages.map(([key, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.page = key;
    b.style.cssText = 'flex:1 1 auto;padding:8px 12px';
    b.onclick = () => open(key);
    nav.append(b);
    return b;
  });
  pages[0][2].parentNode.insertBefore(nav, $('where').nextSibling);
  function open(key) {
    if (!pages.some(p => p[0] === key)) key = 'dash';
    pages.forEach(([k, , sec], i) => { sec.hidden = k !== key; buttons[i].className = k === key ? 'pri' : ''; buttons[i].setAttribute('aria-current', k === key ? 'page' : 'false'); });
    try { sessionStorage.setItem('page', key); } catch (_) {}
  }
  const baseEdit = edit;
  edit = function (x) { open('add'); baseEdit(x); };
  let saved = null;
  try { saved = sessionStorage.getItem('page'); } catch (_) {}
  open(saved);
})();

// Excel download with a separate sheet for each section.
(() => {
  const enc = new TextEncoder();
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  // An .xlsx file is a zip of XML files. Files are stored without compression.
  function zip(files) {
    const parts = [], dir = [];
    let offset = 0;
    const head = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); let p = 0; for (const [n, x] of fields) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return new Uint8Array(v.buffer); };
    for (const [path, text] of files) {
      const name = enc.encode(path), data = enc.encode(text), sum = crc(data);
      const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, sum], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
      parts.push(head(30, [[4, 0x04034b50], ...common]), name, data);
      dir.push(head(46, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
      offset += 30 + name.length + data.length;
    }
    const length = dir.reduce((n, a) => n + a.length, 0);
    return new Blob([...parts, ...dir, head(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, length], [4, offset], [2, 0]])],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rupees = paise => paise / 100;
  const H = (...cells) => ({ bold: true, cells });
  // Text is written as text, so nothing typed by a user can run as a formula.
  const sheetXml = rows => '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="10" width="18" customWidth="1"/></cols><sheetData>' +
    rows.map(r => '<row>' + (r.cells || r).map(v => typeof v === 'number' ? '<c' + (Number.isInteger(v) && r.count ? '' : ' s="2"') + '><v>' + v + '</v></c>'
      : '<c t="inlineStr"' + (r.bold ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xml(v) + '</t></is></c>').join('') + '</row>').join('') + '</sheetData></worksheet>';

  function workbook(sheets) {
    const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const rels = list => '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      list.map(([t, target], i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/' + t + '" Target="' + target + '"/>').join('') + '</Relationships>';
    return zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + type + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + type + 'styles+xml"/>' +
        sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + type + 'worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets>' +
        sheets.map(([name], i) => '<sheet name="' + xml(name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', rels([...sheets.map((_, i) => ['worksheet', 'worksheets/sheet' + (i + 1) + '.xml']), ['styles', 'styles.xml']])],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="' + main + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ...sheets.map(([, rows], i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(rows)])
    ]);
  }

  function sheets() {
    const list = inRange(), revenue = list.filter(x => x.type === 'revenue'), expense = list.filter(x => x.type === 'invest' || x.type === 'direct');
    const lines = x => Array.isArray(x.sizes) ? x.sizes.filter(s => s && s.qty > 0) : [];
    const account = v => v === 'company' ? 'Company account' : /^p[0-3]$/.test(v) ? pname(Number(v[1])) + "'s account" : '';
    const group = (pairs) => { const m = new Map(); pairs.forEach(([k, n]) => m.set(k, (m.get(k) || 0) + n)); return [...m].sort((a, b) => b[1] - a[1]); };
    const pieces = key => group(revenue.flatMap(x => lines(x).filter(s => s[key]).map(s => [s[key], s.qty]))).map(([k, n]) => ({ count: true, cells: [k, n] }));
    const moneyRows = label => group(revenue.map(x => [label(x), x.paise])).map(([k, p]) => [k, rupees(p)]);
    const s = split(), assets = window.assetList();
    const period = ($('from').value || 'start') + ' to ' + ($('to').value || 'today');
    return [
      ['Dashboard', [H('Cutiemoo Accounts report', period), [], ...totals(list).map(([n, v]) => [n, rupees(v)]), ['Total assets (all dates)', rupees(assets.reduce((t, a) => t + a.paise, 0))],
        [], H('Best-selling sizes', 'Pieces'), ...pieces('size'), [], H('Best-selling products', 'Pieces'), ...pieces('name'),
        [], H('Money by payment method', 'Amount (INR)'), ...moneyRows(x => x.payMode || 'Not set'), [], H('Money received by account', 'Amount (INR)'), ...moneyRows(x => account(x.recv) || 'Not set')]],
      ['Expense', [H('Date', 'Type', 'Name', 'Paid by', 'Amount (INR)', 'Asset', 'Note', 'Proof'),
        ...expense.map(x => [x.date, NAMES[x.type], x.cat || '', isP(x.by) ? pname(x.by) : '', rupees(x.paise), x.asset === true ? 'Yes' : 'No', x.note || '', hasProof(x) ? 'Yes' : 'No'])]],
      ['Revenue', [H('Date', 'Sale name', 'Order ID', 'Products', 'Payment method', 'Received by', 'Amount (INR)', 'Note', 'Proof'),
        ...revenue.map(x => [x.date, x.cat || '', x.orderId || '', lines(x).map(i => (i.name ? i.name + ' ' : '') + i.size + ' x ' + i.qty).join(', '), x.payMode || '', account(x.recv), rupees(x.paise), x.note || '', hasProof(x) ? 'Yes' : 'No'])]],
      ['Assets', [H('Date', 'Item', 'Value (INR)', 'Source'), ...assets.map(a => [a.date, a.name, rupees(a.paise), a.entry ? 'From expense' : 'Added by hand'])]],
      ['Partners', [H('Partner (all dates)', 'Put in', 'Fair share', 'Difference'), ...s.rows.map(r => [r.name, rupees(r.paid), rupees(r.fair), rupees(r.diff)]),
        [], H('Payment needed: from', 'To', 'Amount (INR)'), ...s.pays.map(p => [pname(p.from), pname(p.to), rupees(p.paise)]),
        [], H('Payments made: date', 'From', 'To', 'Amount (INR)'), ...items.filter(x => x.type === 'transfer').map(x => [x.date, pname(x.by), pname(x.to), rupees(x.paise)])]]
    ];
  }

  $('csv').textContent = 'Download Excel report';
  $('csv').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(workbook(sheets()));
    a.download = 'cutiemoo-accounts-report.xlsx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
})();

// Entries: revenue, expense and partner payments are kept apart, each with its own colour.
(() => {
  const css = document.createElement('style');
  css.textContent = `
    #list tr.k-revenue{background:#1f9d7424;border-left:6px solid #1f9d74}
    #list tr.k-expense{background:#d9467a14;border-left:6px solid #d9467a}
    #list tr.k-transfer{background:#7a7a9a18;border-left:6px solid #8a86b0}
    #list tr.k-revenue td:nth-child(2),#list tr.k-revenue td:nth-child(4){color:#159365;font-weight:700}
    #list tr.k-expense td:nth-child(2),#list tr.k-expense td:nth-child(4){color:#d13b6f;font-weight:700}
    #list tr.k-revenue td:nth-child(4)::before{content:'+ '}
    #list tr.k-expense td:nth-child(4)::before{content:'− '}
    #list tr.grp{display:table-row;border:0;padding:0;margin:0;background:none;animation:none}
    #list tr.grp td{display:table-cell;color:#fff;font-weight:700;font-size:15px;padding:10px 12px}
    #list tr.g-revenue td{background:#157a59}
    #list tr.g-expense td{background:#b82e66}
    #list tr.g-transfer td{background:#5f5a86}
    @media(max-width:600px){#list tr.grp{display:block;margin:18px 0 8px}#list tr.grp:first-child{margin-top:0}#list tr.grp td{display:block;border-radius:12px}}`;
  document.head.append(css);

  const groups = [['revenue', '💰 Revenue', x => x.type === 'revenue'], ['expense', '🧾 Expense', x => x.type === 'invest' || x.type === 'direct'],
    ['transfer', '🤝 Partner payments', x => x.type === 'transfer']];
  function regroup() {
    const list = inRange(), body = $('list'), rows = [...body.children];
    if (!list.length) return;
    const out = [];
    for (const [key, title, match] of groups) {
      const mine = list.map((x, i) => [x, rows[i]]).filter(([x, tr]) => tr && match(x));
      if (!mine.length) continue;
      const head = document.createElement('tr'), cell = document.createElement('td');
      head.className = 'grp g-' + key;
      cell.colSpan = 5;
      cell.textContent = title + ' (' + mine.length + '): ' + money(mine.reduce((t, [x]) => t + x.paise, 0));
      head.append(cell);
      out.push(head, ...mine.map(([, tr]) => { tr.className = 'k-' + key; return tr; }));
    }
    body.replaceChildren(...out);
  }
  const baseRender = render;
  render = function () { baseRender(); regroup(); };
  render();
})();

// Activity log: records each visit; only the admin gets a page that shows it.
(() => {
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  // Calls the database with the signed-in person's own session.
  async function api(path, options = {}) {
    const key = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k));
    const token = JSON.parse(localStorage.getItem(key)).access_token;
    const r = await fetch(window.SUPABASE_URL + '/rest/v1/' + path, { ...options,
      headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } });
    if (!r.ok) throw new Error(r.status);
    return r.status === 204 ? null : r.json();
  }

  function setup() {
    const nav = document.querySelector('nav');
    const tab = add('button', { type: 'button', textContent: '📜 Activity' });
    tab.style.cssText = 'flex:1 1 auto;padding:8px 12px';
    const body = add('tbody', {}), msg = add('div', { className: 'mut' });
    const refresh = add('button', { type: 'button', className: 'sm', textContent: 'Refresh' });
    const card = add('section', { className: 'card', id: 'activityCard', hidden: true }, add('h2', { textContent: '📜 Activity log' }),
      add('div', { className: 'mut', textContent: 'Only the admin can see this. It shows the latest 200 visits and changes.' }), refresh, msg,
      add('div', { className: 'wrap' }, add('table', {}, add('thead', {}, add('tr', {}, add('th', { textContent: 'When' }), add('th', { textContent: 'Who' }), add('th', { textContent: 'What' }))), body)));
    document.querySelector('main section.card').parentNode.insertBefore(card, $('out').closest('p'));
    nav.append(tab);

    async function load() {
      msg.textContent = 'Loading…';
      try {
        const rows = await api('activity?select=at,email,action,detail&order=id.desc&limit=200');
        body.replaceChildren(...rows.map(x => add('tr', {},
          add('td', { textContent: new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }),
          add('td', { textContent: x.email.split('@')[0] }),
          add('td', {}, x.action, add('div', { className: 'mut', textContent: x.detail })))));
        msg.textContent = rows.length ? '' : 'Nothing recorded yet.';
      } catch (_) { msg.textContent = 'Could not load the activity log. Refresh the page and try again.'; }
    }
    refresh.onclick = load;
    nav.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b !== tab) { card.hidden = true; tab.className = ''; return; }
      document.querySelectorAll('main section.card').forEach(s => { s.hidden = s !== card; });
      nav.querySelectorAll('button').forEach(x => { x.className = x === tab ? 'pri' : ''; });
      load();
    });
  }

  let started = false;
  function start() {
    if (started || !db || !ready) return;
    started = true;
    api('rpc/log_visit', { method: 'POST', body: '{}' }).catch(() => {});
    if (window.isAdmin) setup();
  }
  const baseRender = render;
  render = function () { baseRender(); start(); };
  start();
})();

// Entries page: pick Revenue, Expense, Payments or Net, then the period. Each shows only its own total.
(() => {
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const sec = $('list').closest('section');
  sec.id = 'entriesCard';
  const css = document.createElement('style');
  css.textContent = `
    #entriesCard[data-kind=revenue]{background:linear-gradient(180deg,#1fbf8a45,#1fbf8a14);border-color:#1f9d74}
    #entriesCard[data-kind=expense]{background:linear-gradient(180deg,#ff5f9540,#ff5f9512);border-color:#d9467a}
    #entriesCard[data-kind=transfer]{background:linear-gradient(180deg,#8f7cf040,#8f7cf012);border-color:#7d6bd8}
    #entriesCard[data-kind=net]{background:linear-gradient(180deg,#ffb84d45,#ffb84d14);border-color:#d98a1f}
    #entriesCard[data-kind=net] .wrap{display:none}
    #entriesCard>h2{font-size:20px}
    #kinds,#periods{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
    #kinds button{flex:1 1 130px;border:2px solid var(--c);color:var(--ink);background:var(--card);border-radius:16px;padding:12px;font-weight:700}
    #kinds button[aria-pressed=true]{background:var(--c);color:#fff;box-shadow:0 6px 16px #0003}
    #periods button{flex:1}
    #periodTotal>div{background:var(--card);border:2px solid var(--line);border-radius:16px;padding:10px;text-align:center;margin-bottom:10px}
    #periodTotal b{display:block;font-size:24px}
    #list tr.grp{display:none!important}
    #list tr.k-revenue,#list tr.k-expense,#list tr.k-transfer{background-color:var(--card);background-image:linear-gradient(90deg,var(--tint),transparent)}
    #list tr.k-revenue{--tint:#1fbf8a30}#list tr.k-expense{--tint:#ff5f952b}#list tr.k-transfer{--tint:#8f7cf02b}
    #list tr.none td{padding:14px;text-align:center}`;
  document.head.append(css);

  const kinds = { revenue: ['💰 Revenue', '#157a59', x => x.type === 'revenue'], expense: ['🧾 Expense', '#b82e66', x => x.type === 'invest' || x.type === 'direct'],
    transfer: ['🤝 Payments', '#6453b5', x => x.type === 'transfer'], net: ['📈 Net revenue', '#9a5b00', () => false] };
  let chosen = 'revenue';
  const button = (text, click) => { const b = add('button', { type: 'button', textContent: text }); b.onclick = click; return b; };
  const bar = add('div', { id: 'kinds' }, ...Object.entries(kinds).map(([key, [title, colour]]) => {
    const b = button(title, () => { chosen = key; render(); });
    b.dataset.kind = key; b.style.setProperty('--c', colour);
    return b;
  }));

  const week = d => { const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return [iso(s), iso(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6))]; };
  const month = d => [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  const day = s => new Date(s + 'T00:00:00');
  const short = s => day(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  function pick(range) { $('from').value = range ? range[0] : ''; $('to').value = range ? range[1] : ''; render(); }
  // Which period do the chosen dates match?
  function period() {
    const a = $('from').value, b = $('to').value;
    if (!a && !b) return 'all';
    for (const [name, range] of [['week', week], ['month', month]]) if (a && range(day(a)).join() === [a, b].join()) return name;
    return 'custom';
  }

  const views = [['week', button('Weekly', () => pick(week(new Date())))], ['month', button('Monthly', () => pick(month(new Date())))], ['all', button('All', () => pick(null))]];
  const periods = add('div', { id: 'periods' }, ...views.map(v => v[1]));

  // Dates chosen by hand.
  const from = add('input', { type: 'date' }), to = add('input', { type: 'date' });
  from.onchange = to.onchange = () => pick([from.value, to.value]);
  const dates = add('div', { className: 'row' }, add('label', {}, 'From', from), add('label', {}, 'To', to));
  dates.style.marginBottom = '10px';

  function move(step) {
    const k = period(), d = day($('from').value);
    pick(k === 'week' ? week(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * step)) : month(new Date(d.getFullYear(), d.getMonth() + step, 1)));
  }
  const prev = button('◀', () => move(-1)), next = button('▶', () => move(1));
  prev.setAttribute('aria-label', 'Earlier'); next.setAttribute('aria-label', 'Later');
  const label = add('b', {});
  label.style.cssText = 'flex:1;text-align:center';
  const stepper = add('div', {}, prev, label, next);
  stepper.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:10px';

  const total = add('div', { id: 'periodTotal' });
  sec.querySelector('h2').after(bar, periods, dates, stepper, total);

  const box = (title, paise, colour) => {
    const amount = add('b', { textContent: money(paise) });
    amount.style.color = colour;
    return add('div', {}, add('span', { className: 'mut', textContent: title }), amount);
  };
  const sum = (list, key) => list.filter(kinds[key][2]).reduce((t, x) => t + x.paise, 0);

  function show() {
    const k = period(), a = $('from').value, b = $('to').value, list = inRange();
    sec.dataset.kind = chosen;
    [...bar.children].forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.kind === chosen)));
    views.forEach(([name, btn]) => { btn.className = name === k ? 'pri' : ''; btn.setAttribute('aria-pressed', String(name === k)); });
    from.value = a; to.value = b;
    prev.hidden = next.hidden = !(k === 'week' || k === 'month');
    label.textContent = k === 'all' ? 'All time' : k === 'month' ? day(a).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
      : (a ? short(a) : 'Start') + ' – ' + (b ? short(b) : 'today');

    if (chosen === 'net') {
      const revenue = sum(list, 'revenue'), expense = sum(list, 'expense');
      total.replaceChildren(box('Total revenue', revenue, '#159365'), box('Total expense', expense, '#d13b6f'),
        box('Net revenue (revenue − expense)', revenue - expense, revenue < expense ? '#d13b6f' : '#159365'));
    } else {
      const count = list.filter(kinds[chosen][2]).length;
      const title = { revenue: 'Total revenue', expense: 'Total expense', transfer: 'Total payments' }[chosen];
      total.replaceChildren(box(title + ' (' + count + (count === 1 ? ' entry)' : ' entries)'), sum(list, chosen), { revenue: '#159365', expense: '#d13b6f', transfer: '#6453b5' }[chosen]));
    }

    const body = $('list');
    let shown = 0;
    [...body.children].forEach(tr => {
      const on = tr.classList.contains('k-' + chosen);
      tr.hidden = !on;
      if (on) shown++;
    });
    if (!shown) {
      const td = add('td', { className: 'mut', colSpan: 5, textContent: 'No ' + (chosen === 'transfer' ? 'partner payments' : chosen) + ' in these dates.' });
      body.replaceChildren(...[...body.children].filter(r => r.className && r.className !== 'none'), add('tr', { className: 'none' }, td));
    }
  }
  const baseRender = render;
  render = function () { baseRender(); show(); };
  render();
})();

// Entries > Expense: filter by expense type (Meta ads, SIM recharge, Shoot, …).
(() => {
  const PRESETS = ['Meta ads', 'SIM recharge', 'Shoot'];
  const isExpense = x => x.type === 'invest' || x.type === 'direct';
  // Each expense goes in the first group whose words are in its name or note, so the group totals add up.
  const GROUPS = [
    ['📣 Meta ads', /\b(meta ads?|boost|instagram)\b/i],
    ['📱 SIM recharge', /\bsim\b/i],
    ['📸 Shoot', /\b(shoot|photo)/i],
    ['📦 Packaging', /\b(packaging|box|cover|seal|tag|card|hanger)/i],
    ['🚚 Shipping & travel', /\b(shiprocket|cargo|porter|courier|delivery|petrol|transport|uber)/i],
    ['🏠 Rent', /\b(rent|flat)\b/i],
    ['👗 Stock purchase', /\b(china|althaf purchase)/i],
    ['🖨️ Brochure & print', /\b(brochure|print)/i],
    ['🎉 Launch', /\b(launch|inauguration)/i],
    ['🌐 Website', /\b(website|domain)\b/i],
  ];
  const OTHER = '🧩 Other';
  const titlesAll = [...GROUPS.map(g => g[0]), OTHER];
  // A group picked when adding wins; older expenses are sorted by the words in them.
  const groupOf = x => titlesAll.includes(x.group) ? x.group : (GROUPS.find(g => g[1].test((x.cat || '') + ' ' + (x.note || ''))) || [OTHER])[0];
  window.expenseGroups = titlesAll;
  // Names are compared ignoring capitals, so "meta ads" and "Meta Ads" are one name.
  const key = x => (x.cat || '').trim().toLowerCase();

  let group = '', name = '', noProof = false;
  const box = el('div', null);
  box.id = 'expFilter';
  box.style.marginBottom = '10px';
  $('periodTotal').before(box);

  const css = el('style', '#expFilter .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:8px}' +
    '#expFilter .tiles button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;border-radius:14px;padding:10px 12px;font-size:13px;text-align:left}' +
    '#expFilter .tiles button b{font-size:16px}#expFilter .tiles button:first-child{grid-column:1/-1;align-items:center}' +
    '#expFilter label{margin-top:10px}#expFilter select{width:100%}');
  document.head.append(css);

  function show() {
    const on = $('entriesCard').dataset.kind === 'expense';
    box.hidden = !on;
    if (!on) return;
    const list = inRange().filter(isExpense), total = l => l.reduce((t, x) => t + x.paise, 0);
    const inGroup = g => list.filter(x => !g || groupOf(x) === g);
    // Groups with nothing in these dates are left out, except the selected one.
    const titles = ['', ...[...GROUPS.map(g => g[0]), OTHER].filter(g => g === group || inGroup(g).length)];
    const tiles = el('div', null, 'tiles');
    tiles.append(...titles.map(g => {
      const b = el('button', null, g === group ? 'on' : '');
      b.type = 'button';
      b.dataset.group = g;
      b.setAttribute('aria-pressed', String(g === group));
      b.append(el('span', g || 'All expenses'), el('b', money(total(inGroup(g)))));
      b.onclick = () => { group = g; name = ''; render(); };
      return b;
    }));

    // One exact expense name, from the selected group.
    const names = new Map(inGroup(group).map(x => [key(x), (x.cat || '').trim()]));
    if (name && !names.has(name)) name = '';
    const select = el('select');
    const options = [['', 'All names'], ...[...names].sort((a, b) => a[1].localeCompare(b[1]))];
    select.append(...options.map(([value, text]) => { const o = el('option', text); o.value = value; return o; }));
    select.value = name;
    select.onchange = () => { name = select.value; render(); };
    const label = el('label', 'Expense name');
    label.append(select);
    const missing = inGroup(group).filter(x => !hasProof(x)).length;
    const proof = el('button', (noProof ? '✓ ' : '') + '📎 No proof (' + missing + ')', 'sm' + (noProof ? ' on' : ''));
    proof.type = 'button';
    proof.id = 'noProof';
    proof.style.marginTop = '8px';
    proof.setAttribute('aria-pressed', String(noProof));
    proof.onclick = () => { noProof = !noProof; render(); };
    box.replaceChildren(tiles, label, proof);
    if (!group && !name && !noProof) return;

    // Expense rows are in the same order as the expenses in the chosen dates.
    const matches = x => (!group || groupOf(x) === group) && (!name || key(x) === name) && (!noProof || !hasProof(x));
    const found = list.filter(matches), rows = [...$('list').querySelectorAll('tr.k-expense')];
    rows.forEach((tr, i) => { tr.hidden = !list[i] || !matches(list[i]); });
    const title = [name ? names.get(name) : group, noProof ? 'No proof' : ''].filter(Boolean).join(' · ');
    const amount = el('b', money(total(found)));
    amount.style.color = '#d13b6f';
    const card = el('div');
    card.append(el('span', title + ' (' + found.length + (found.length === 1 ? ' entry)' : ' entries)'), 'mut'), amount);
    $('periodTotal').replaceChildren(card);
    if (list.length && !found.length) {
      const tr = el('tr', null, 'none'), td = el('td', 'No ' + title + ' expense in these dates.', 'mut');
      td.colSpan = 5;
      tr.append(td);
      $('list').append(tr);
    }
  }

  // The same three types are also quick buttons in Add expense.
  const baseChips = chips;
  chips = function () {
    baseChips();
    if (mode !== 'expense') return;
    PRESETS.filter(p => !enames.some(n => same(n, p))).forEach(p => {
      const b = el('button', p, 'sm' + ($('cat').value === p ? ' on' : ''));
      b.type = 'button';
      b.onclick = () => { $('cat').value = p; chips(); };
      $('chips').append(b);
    });
  };

  const baseRender = render;
  render = function () { baseRender(); show(); };
  render();
})();

// Only the admin (Yaseen) can edit. The database enforces this; here the edit controls are hidden from the others.
(() => {
  const css = document.createElement('style');
  css.textContent = 'body.viewer #list button,body.viewer #af,body.viewer #assetsCard tbody button,' +
    'body.viewer details:has(#nf),body.viewer details:has(#pf){display:none!important}';
  document.head.append(css);
  const check = () => document.body.classList.toggle('viewer', !!db && !window.isAdmin);
  const baseRender = render;
  render = function () { baseRender(); check(); };
  check();
})();

// Add expense: split one bill equally between the partners who paid.
(() => {
  const tick = el('input');
  tick.type = 'checkbox';
  tick.id = 'split';
  const main = el('label');
  main.id = 'splitL';
  main.style.cssText = 'flex-basis:100%;flex-direction:row;align-items:center;gap:8px';
  tick.style.width = 'auto';
  main.append(tick, 'Split this bill between partners');
  const who = el('div');
  who.id = 'splitWho';
  who.style.cssText = 'flex-basis:100%;display:flex;flex-wrap:wrap;gap:12px';
  const info = el('div', null, 'mut');
  info.id = 'splitInfo';
  info.style.flexBasis = '100%';
  $('proofL').before(main, who, info);

  const picks = [0, 1, 2, 3].map(i => {
    const box = el('input'), name = el('span'), label = el('label');
    box.type = 'checkbox';
    box.checked = true;
    box.value = i;
    box.style.width = 'auto';
    label.style.cssText = 'flex:0 0 auto;flex-direction:row;align-items:center;gap:6px';
    label.append(box, name);
    who.append(label);
    box.onchange = () => sync();
    return { box, name };
  });

  const allowed = () => mode === 'expense' && $('kind').value === 'invest' && !editing;
  const splitting = () => allowed() && tick.checked;
  const chosen = () => picks.filter(p => p.box.checked).map(p => Number(p.box.value));
  // Any left-over paise go one each to the first partners, so the shares add up to the bill.
  const shares = (total, n) => Array.from({ length: n }, (_, k) => Math.floor(total / n) + (k < total % n ? 1 : 0));
  const show = (e, on) => { e.hidden = !on; e.style.display = on ? (e === info ? 'block' : 'flex') : 'none'; };

  function sync() {
    const on = splitting();
    show(main, allowed());
    show(who, on);
    show(info, on);
    picks.forEach((p, i) => { p.name.textContent = pname(i); });
    $('amt').parentElement.firstChild.textContent = on ? 'Total bill (₹)' : 'Amount (₹)';
    const byOn = mode === 'transfer' || (mode === 'expense' && $('kind').value === 'invest' && !on);
    $('byL').hidden = !byOn;
    $('byL').style.display = byOn ? '' : 'none';
    $('by').required = byOn;
    if (!on) return;
    const list = chosen(), total = Math.round(Number($('amt').value) * 100);
    info.textContent = !list.length ? 'Tick the partners who paid.'
      : total >= list.length ? shares(total, list.length).map((p, k) => pname(list[k]) + ' ' + money(p)).join(' · ')
      : 'Enter the total bill to see each share.';
  }
  const clear = () => { tick.checked = false; picks.forEach(p => { p.box.checked = true; }); };
  tick.onchange = sync;
  $('amt').addEventListener('input', sync);

  // Shares already saved from this form, so pressing Save again does not add them twice.
  let done = new Set(), doneFor = '';
  const single = $('f').onsubmit;
  $('f').onsubmit = async ev => {
    if (!splitting()) return single(ev);
    ev.preventDefault();
    const total = Math.round(Number($('amt').value) * 100), cat = $('cat').value.trim(), list = chosen();
    if (!ready || !cat || list.length < 2 || !(total >= list.length)) { say('Enter the total bill and expense name, and tick at least two partners.', 1); return; }
    const form = [$('date').value, total, cat, list.join()].join('|');
    if (form !== doneFor) { done = new Set(); doneFor = form; }
    const amounts = shares(total, list.length), file = assets && $('proof').files[0];
    const note = $('note').value.trim();
    $('save').disabled = true;
    let added = null;
    try {
      for (let k = 0; k < list.length; k++) {
        if (done.has(list[k])) continue;
        const data = { type: 'invest', date: $('date').value, paise: amounts[k], cat, note, by: list[k] };
        // Each share keeps its own copy of the proof, so deleting one share leaves the others' proof.
        if (file) { say('Uploading proof…'); const u = await assets.upload(file); added = u.id; data.proof = u.id; data.proofType = u.contentType; }
        await put(newId(), data);
        added = null;
        done.add(list[k]);
      }
      done = new Set();
      doneFor = '';
      reset();
      say('Saved ' + list.length + ' shares of ' + money(total) + '.');
    } catch (_) {
      if (added) dropProof(added);
      const saved = list.filter(i => done.has(i)).map(pname);
      say((saved.length ? 'Saved only for ' + saved.join(', ') + '. Press Save again to add the rest.' : 'Could not save. Your entry is still in the form.'), 1);
    }
    $('save').disabled = false;
  };

  const baseRender = render, baseMode = setMode, baseReset = reset;
  render = function () { baseRender(); sync(); };
  setMode = function (m) { baseMode(m); sync(); };
  reset = function () { baseReset(); clear(); sync(); };
  sync();
})();

// Add expense: choose the expense group.
(() => {
  const pick = el('select');
  pick.id = 'expGroup';
  pick.append(...['', ...window.expenseGroups].map(g => { const o = el('option', g || 'Automatic (from the name)'); o.value = g; return o; }));
  const label = el('label', 'Expense group');
  label.id = 'groupL';
  label.append(pick);
  $('catL').before(label);
  const isExpense = t => t === 'invest' || t === 'direct';
  const sync = () => { const on = mode === 'expense'; label.hidden = !on; label.style.display = on ? '' : 'none'; };
  const baseMode = setMode, baseEdit = edit, baseReset = reset, basePut = put;
  setMode = function (m) { baseMode(m); sync(); };
  edit = function (x) { baseEdit(x); pick.value = window.expenseGroups.includes(x.group) ? x.group : ''; };
  reset = function () { baseReset(); pick.value = ''; };
  put = function (id, data) {
    // While an expense name is being renamed, the saved group stays as it is.
    if (isExpense(data.type) && !busy) {
      const { group, ...rest } = data;
      data = pick.value ? { ...rest, group: pick.value } : rest;
    }
    return basePut(id, data);
  };
  sync();
})();

// Stock book: dresses bought or removed, minus dresses sold, gives what is left.
(() => {
  const SIZES = ['Newborn', '0-3 M', '3-6 M', '6-9 M', '9-12 M', '12-18 M', '18-24 M', '2-3 Y', '3-4 Y', '4-5 Y', 'Free size'];
  const LOW = 2;
  const field = (text, input) => { const l = el('label', text); l.append(input); return l; };
  const input = props => Object.assign(el('input'), props);
  const select = values => { const s = el('select'); s.append(...values.map(([v, t]) => { const o = el('option', t); o.value = v; return o; })); return s; };

  const kind = select([['in', 'Stock added'], ['out', 'Removed (damaged, gift, return)']]);
  const name = input({ maxLength: 60, required: true, placeholder: 'Product name' });
  name.setAttribute('list', 'dresses');
  const size = select([['', 'Choose size'], ...SIZES.map(s => [s, s])]);
  size.required = true;
  const qty = input({ type: 'number', min: 1, max: 100000, step: 1, required: true, inputMode: 'numeric' });
  const cost = input({ type: 'number', min: 0, max: 10000000, step: 0.01, required: true, inputMode: 'decimal' });
  const date = input({ type: 'date', required: true, value: iso(new Date()) });
  const save = el('button', 'Save stock', 'pri');
  const form = el('form', null, 'row');
  form.id = 'stockForm';
  const stop = el('button', 'Cancel');
  stop.type = 'button';
  stop.hidden = true;
  let editId = null;
  const finishEdit = () => { editId = null; save.textContent = 'Save stock'; stop.hidden = true; };
  const clearFields = () => { name.value = ''; cost.value = ''; qty.value = ''; size.value = ''; kind.value = 'in'; date.value = iso(new Date()); cost.required = true; cost.parentElement.hidden = false; };
  stop.onclick = () => { finishEdit(); clearFields(); msg.textContent = ''; };
  form.append(field('What happened', kind), field('Product name', name), field('Size', size), field('Pieces', qty), field('Purchase rate per piece (₹)', cost), field('Date', date), save, stop);
  const msg = el('div', null, 'mut');
  msg.setAttribute('role', 'status');
  const summary = el('div', null, 'stats');
  const search = input({ type: 'search', placeholder: 'Search product or size' });
  const table = (heads) => { const t = el('table'), h = el('thead'), r = el('tr'), b = el('tbody'); r.append(...heads.map((x, i) => el('th', x, i > 1 ? 'num' : ''))); h.append(r); t.append(h, b); const w = el('div', null, 'wrap'); w.append(t); return { w, b }; };
  const left = table(['Product', 'Size', 'In', 'Sold', 'Left', 'Purchase rate', 'Profit']);
  left.b.id = 'stockLeft';
  const log = table(['Date', 'Product', 'Pieces', '']);
  const history = el('details');
  history.append(el('summary', 'Stock history'), log.w);
  const unlisted = el('div', null, 'mut');
  const download = el('button', 'Download stock list (CSV)');
  download.type = 'button';
  const card = el('section', null, 'card');
  card.id = 'stockCard';
  card.hidden = true;
  card.append(el('h2', '👗 Stock book'), el('div', 'Add the dresses you have. Sales from the first stock date are taken off automatically.', 'mut'), form, msg, summary, search, left.w, unlisted, history, download);
  document.querySelector('main section.card').parentNode.insertBefore(card, $('out').closest('p'));

  const nav = document.querySelector('nav');
  const tab = el('button', '👗 Stock');
  tab.type = 'button';
  tab.style.cssText = 'flex:1 1 auto;padding:8px 12px';
  nav.append(tab);
  nav.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    card.hidden = b !== tab;
    if (b !== tab) { tab.className = ''; if (b.dataset.page === 'dash') load(); return; }
    document.querySelectorAll('main section.card').forEach(s => { s.hidden = s !== card; });
    nav.querySelectorAll('button').forEach(x => { x.className = x === tab ? 'pri' : ''; });
    load();
  });

  // Each stock record is saved on its own, so partners can add without editing anything.
  let records = [], loaded = false, rows = [];
  const okay = r => r && typeof r.name === 'string' && SIZES.includes(r.size) && Number.isSafeInteger(r.qty) && typeof r.date === 'string';
  async function api(path, options = {}) {
    const key = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k));
    const token = JSON.parse(localStorage.getItem(key)).access_token;
    const r = await fetch(window.SUPABASE_URL + '/rest/v1/' + path, { ...options,
      headers: { apikey: window.SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'return=representation' } });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  const local = () => JSON.parse(localStorage.getItem('acctstock') || '[]');
  async function load() {
    try {
      let all = [];
      if (!db) all = local();
      else for (let from = 0; ; from += 1000) {
        const page = await api('docs?select=path,data&path=like.stock/*&order=path&limit=1000&offset=' + from);
        all.push(...page.map(r => ({ ...r.data, id: r.path.slice(6) })));
        if (page.length < 1000) break;
      }
      records = all.filter(okay);
      loaded = true;
      draw();
    } catch (_) { msg.textContent = 'Could not load the stock. Open the Stock tab again.'; }
  }

  const keyOf = (n, s) => n.trim().toLowerCase() + '|' + s;
  // Profit of one sale: the money received minus the purchase rate of the dresses in it.
  // With several dresses, the profit is shared between them according to what each cost.
  function profitOf(sizes, paise, map) {
    const list = (Array.isArray(sizes) ? sizes : []).filter(s => s && s.qty > 0);
    if (!list.length || !(paise > 0)) return null;
    const missing = [], parts = [];
    list.forEach(s => {
      const key = keyOf(s.name || '', s.size), t = map.get(key);
      if (!s.name || !t || !t.costed) missing.push((s.name || 'unnamed dress') + ' ' + s.size);
      else parts.push({ key, cost: Math.round(t.cost / t.costed * s.qty) });
    });
    if (missing.length) return { missing, parts: [] };
    const bought = parts.reduce((t, p) => t + p.cost, 0), profit = paise - bought;
    let left = profit;
    parts.forEach((p, i) => { p.profit = i === parts.length - 1 ? left : Math.round(profit * p.cost / bought); left -= p.profit; });
    return { missing, parts, cost: bought, profit };
  }
  const costMap = () => {
    const map = new Map();
    records.forEach(r => {
      if (!(r.qty > 0 && r.cost > 0)) return;
      const k = keyOf(r.name, r.size), t = map.get(k) || { cost: 0, costed: 0 };
      t.cost += r.cost * r.qty; t.costed += r.qty; map.set(k, t);
    });
    return map;
  };
  const profitText = sale => sale.missing.length ? 'Profit: add the purchase rate in Stock for ' + sale.missing.join(', ')
    : 'Purchase cost ' + money(sale.cost) + ' · Profit ' + money(sale.profit);

  // Add revenue: show the profit while the sale is typed in.
  const preview = el('div');
  preview.id = 'saleProfit';
  preview.style.cssText = 'flex-basis:100%;font-weight:700';
  $('proofL').before(preview);
  function showPreview() {
    const sizes = [...$('f').querySelectorAll('[aria-label="Product name"]')].map(n => ({ name: n.value.trim(),
      size: n.parentElement.querySelector('select').value, qty: Number(n.parentElement.querySelector('input[type=number]').value) }))
      .filter(x => x.size);
    const sale = mode === 'revenue' && loaded ? profitOf(sizes, Math.round(Number($('amt').value) * 100), costMap()) : null;
    preview.hidden = !sale;
    preview.textContent = sale ? profitText(sale) : '';
    preview.style.color = sale && !sale.missing.length ? (sale.profit < 0 ? '#d92d20' : '#159365') : 'var(--mut)';
  }
  $('f').addEventListener('input', showPreview);
  $('f').addEventListener('change', showPreview);

  // Entries, dashboard and product suggestions.
  function showProfits() {
    const map = costMap(), sales = inRange().filter(x => x.type === 'revenue');
    const rows = [...$('list').querySelectorAll('tr.k-revenue')];
    $('list').querySelectorAll('.profitLine').forEach(d => d.remove());
    let profit = 0, unknown = 0;
    sales.forEach((x, i) => {
      const sale = profitOf(x.sizes, x.paise, map);
      if (!sale) return;
      if (sale.missing.length) unknown++; else profit += sale.profit;
      if (rows[i]) rows[i].children[2].append(el('div', profitText(sale), 'mut profitLine'));
    });
    const d = el('div', null, 'stat');
    d.append(el('span', 'Profit on dresses sold' + (unknown ? ' (' + unknown + ' sale' + (unknown === 1 ? '' : 's') + ' without purchase rate)' : ''), 'mut'), el('b', money(profit), profit < 0 ? 'bad' : ''));
    dashBoxes.append(d);
    const names = $('dresses'), have = new Set([...names.children].map(o => o.value.toLowerCase()));
    records.forEach(r => { if (!have.has(r.name.toLowerCase())) { have.add(r.name.toLowerCase()); const o = el('option'); o.value = r.name; names.append(o); } });
  }

  function totals() {
    const map = new Map();
    records.forEach(r => {
      const k = keyOf(r.name, r.size);
      const t = map.get(k) || { name: r.name, size: r.size, in: 0, sold: 0, from: r.date, cost: 0, costed: 0 };
      t.in += r.qty;
      if (r.date < t.from) t.from = r.date;
      if (r.qty > 0 && r.cost > 0) { t.cost += r.cost * r.qty; t.costed += r.qty; }
      map.set(k, t);
    });
    const missing = new Map();
    items.filter(x => x.type === 'revenue' && Array.isArray(x.sizes)).forEach(x => x.sizes.forEach(s => {
      if (!s || !s.name || !(s.qty > 0)) return;
      const t = map.get(keyOf(s.name, s.size));
      if (!t) missing.set(s.name + ' ' + s.size, (missing.get(s.name + ' ' + s.size) || 0) + s.qty);
      else if (x.date >= t.from) t.sold += s.qty;
    }));
    // Profit for each dress, from the sales where every purchase rate is known.
    items.filter(x => x.type === 'revenue').forEach(x => {
      const sale = profitOf(x.sizes, x.paise, map);
      if (!sale || sale.missing.length) return;
      sale.parts.forEach(p => {
        const t = map.get(p.key);
        if (x.date >= t.from) { t.profit = (t.profit || 0) + p.profit; t.sales = (t.sales || 0) + 1; }
      });
    });
    const list = [...map.values()].map(t => ({ ...t, left: t.in - t.sold, value: t.costed ? Math.round(t.cost / t.costed * Math.max(0, t.in - t.sold)) : 0 }));
    list.sort((a, b) => a.name.localeCompare(b.name) || SIZES.indexOf(a.size) - SIZES.indexOf(b.size));
    return { list, missing };
  }

  function draw() {
    if (!loaded) return;
    const { list, missing } = totals();
    rows = list;
    const stat = (title, value) => { const d = el('div', null, 'stat'); d.append(el('span', title, 'mut'), el('b', value)); return d; };
    summary.replaceChildren(stat('Pieces in stock', String(list.reduce((t, r) => t + Math.max(0, r.left), 0))),
      stat('Running low (' + LOW + ' or less)', String(list.filter(r => r.left > 0 && r.left <= LOW).length)),
      stat('Out of stock', String(list.filter(r => r.left <= 0).length)),
      stat('Stock value (at cost)', money(list.reduce((t, r) => t + r.value, 0))));
    // The same two totals on the Dashboard. They are today's stock, whatever dates are chosen there.
    dashBoxes.replaceChildren(stat('Stock pieces (today)', String(list.reduce((t, r) => t + Math.max(0, r.left), 0))),
      stat('Stock amount (at cost)', money(list.reduce((t, r) => t + r.value, 0))));
    // Warn on the Dashboard about dresses that are finished or almost finished.
    const low = list.filter(r => r.left <= LOW).sort((a, b) => a.left - b.left);
    lowBox.hidden = !low.length;
    lowBox.replaceChildren(el('b', '⚠️ Low stock: buy again soon'),
      ...low.slice(0, 10).map(r => el('div', r.name + ' ' + r.size + ': ' + (r.left <= 0 ? 'finished' : 'only ' + r.left + ' left'))));
    if (low.length > 10) lowBox.append(el('div', 'and ' + (low.length - 10) + ' more in the Stock tab', 'mut'));
    showProfits();
    showPreview();
    const find = search.value.trim().toLowerCase();
    const shown = list.filter(r => (r.name + ' ' + r.size).toLowerCase().includes(find));
    left.b.replaceChildren(...shown.map(r => {
      const tr = el('tr'), last = el('td', r.left + (r.left <= 0 ? ' · Out' : r.left <= LOW ? ' · Low' : ''), 'num' + (r.left <= LOW ? ' bad' : ''));
      tr.append(el('td', r.name), el('td', r.size), el('td', String(r.in), 'num'), el('td', String(r.sold), 'num'), last,
        el('td', r.costed ? money(Math.round(r.cost / r.costed)) : '–', 'num'), el('td', r.sales ? money(r.profit) : '–', 'num' + (r.profit < 0 ? ' bad' : '')));
      return tr;
    }));
    if (!shown.length) { const tr = el('tr'), td = el('td', list.length ? 'Nothing matches.' : 'No stock added yet.', 'mut'); td.colSpan = 7; tr.append(td); left.b.append(tr); }
    unlisted.textContent = missing.size ? 'Sold but not in the stock book: ' + [...missing].map(([k, n]) => k + ' × ' + n).join(', ') : '';
    log.b.replaceChildren(...[...records].sort((a, b) => b.date.localeCompare(a.date)).map(r => {
      const tr = el('tr'), act = el('td');
      if (!db || window.isAdmin) {
        const del = el('button', 'Delete', 'sm');
        del.type = 'button';
        del.onclick = async () => {
          if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Sure?'; return; }
          try {
            if (db) { if (!(await api('docs?path=eq.stock/' + encodeURIComponent(r.id), { method: 'DELETE' })).length) throw new Error(); }
            else localStorage.setItem('acctstock', JSON.stringify(local().filter(x => x.id !== r.id)));
            msg.textContent = 'Deleted.';
            await load();
          } catch (_) { msg.textContent = 'Could not delete.'; }
        };
        // Only the admin can change a saved stock record; the database allows no one else.
        const change = el('button', 'Edit', 'sm');
        change.type = 'button';
        change.onclick = () => {
          editId = r.id;
          kind.value = r.qty < 0 ? 'out' : 'in';
          kind.onchange();
          name.value = r.name;
          size.value = r.size;
          qty.value = Math.abs(r.qty);
          cost.value = r.cost ? r.cost / 100 : '';
          date.value = r.date;
          save.textContent = 'Update stock';
          stop.hidden = false;
          msg.textContent = 'Editing ' + r.name + ' ' + r.size + '.';
          form.scrollIntoView({ block: 'center' });
        };
        act.append(change, ' ', del);
      }
      tr.append(el('td', r.date), el('td', r.name + ' · ' + r.size), el('td', (r.qty > 0 ? '+' : '') + r.qty, 'num'), act);
      return tr;
    }));
  }
  search.oninput = draw;
  // Removed pieces have no purchase rate to enter.
  kind.onchange = () => { const on = kind.value === 'in'; cost.required = on; cost.parentElement.hidden = !on; };

  form.onsubmit = async ev => {
    ev.preventDefault();
    const n = Number(qty.value), product = name.value.trim();
    if (!ready || !product || !size.value || !Number.isInteger(n) || n < 1) { msg.textContent = 'Enter the product name, size and pieces.'; return; }
    const id = editId || newId();
    const data = { name: product, size: size.value, qty: kind.value === 'out' ? -n : n, date: date.value };
    if (kind.value === 'in' && !(Number(cost.value) > 0)) { msg.textContent = 'Enter the purchase rate for one piece.'; return; }
    if (kind.value === 'in' && Number(cost.value) > 0) data.cost = Math.round(Number(cost.value) * 100);
    save.disabled = true;
    try {
      if (editId) {
        if (db) { if (!(await api('docs?path=eq.stock/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ data }) })).length) throw new Error(); }
        else localStorage.setItem('acctstock', JSON.stringify(local().map(x => x.id === id ? { ...data, id } : x)));
        finishEdit();
      }
      else if (db) await api('docs', { method: 'POST', body: JSON.stringify({ path: 'stock/' + id, data }) });
      else localStorage.setItem('acctstock', JSON.stringify([...local(), { ...data, id }]));
      clearFields();
      msg.textContent = 'Saved ' + n + ' × ' + product + ' ' + data.size + '.';
      await load();
    } catch (_) { msg.textContent = 'Could not save. Please try again.'; }
    save.disabled = false;
  };

  download.onclick = () => {
    const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const out = [['Product', 'Size', 'In', 'Sold', 'Left', 'Value at cost (INR)', 'Purchase rate (INR)', 'Profit (INR)'], ...rows.map(r => [r.name, r.size, r.in, r.sold, r.left, (r.value / 100).toFixed(2), r.costed ? (r.cost / r.costed / 100).toFixed(2) : '', r.sales ? (r.profit / 100).toFixed(2) : ''])];
    const a = el('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = 'cutiemoo-stock.csv';
    a.click();
  };

  // Stock has its own section on the Dashboard, under the money totals, so the two are not mixed.
  const dashBoxes = el('div', null, 'stats');
  const dashStock = el('div');
  dashStock.id = 'dashStock';
  dashStock.style.cssText = 'margin:16px 0;padding:12px;border:1px dashed var(--line);border-radius:12px;background:var(--bg)';
  const lowBox = el('div');
  lowBox.id = 'lowStock';
  lowBox.hidden = true;
  lowBox.style.cssText = 'border:1px solid #d98a1f;border-radius:12px;padding:10px 12px;margin-top:10px;font-size:13px';
  dashStock.append(el('h2', '👗 Stock'), dashBoxes, lowBox);
  $('stats').after(dashStock);

  // Load the stock once after sign-in, so the Dashboard has it without opening the Stock page.
  let asked = false;
  const start = () => { if (!asked && ready) { asked = true; load(); } };
  const baseRender = render;
  render = function () { baseRender(); start(); draw(); };
  start();
})();

// Monthly backup reminder on the Dashboard.
(() => {
  const note = el('div');
  note.id = 'backupNote';
  note.style.cssText = 'border:1px solid #d98a1f;border-radius:12px;padding:10px 12px;margin-bottom:10px;font-size:13px';
  const button = el('button', 'Download now', 'sm');
  button.type = 'button';
  button.style.marginLeft = '8px';
  button.onclick = () => $('csv').click();
  note.append(el('span', '💾 Backup due: download your Excel report once a month.'), button);
  $('stats').before(note);
  const last = () => { try { return Number(localStorage.getItem('acctbackup')) || 0; } catch (_) { return 0; } };
  const check = () => { note.hidden = !ready || Date.now() - last() < 30 * 864e5; };
  $('csv').addEventListener('click', () => { try { localStorage.setItem('acctbackup', String(Date.now())); } catch (_) {} check(); });
  const baseRender = render;
  render = function () { baseRender(); check(); };
  check();
})();

// Customers and orders: who bought, and where each order is. Saved on the sale itself.
(() => {
  const STATUS = ['New order', 'Packed', 'Shipped', 'Delivered', 'Returned'];
  const COD = 'COD (cash on delivery)';
  const field = (text, input) => { const l = el('label', text); l.append(input); return l; };
  const input = props => Object.assign(el('input'), props);
  const select = values => { const s = el('select'); s.append(...values.map(([v, t]) => { const o = el('option', t); o.value = v; return o; })); return s; };

  // Extra boxes in Add revenue.
  const cust = input({ maxLength: 60, placeholder: 'optional', autocomplete: 'off' });
  cust.id = 'custName';
  const phone = input({ type: 'tel', maxLength: 20, placeholder: 'optional', autocomplete: 'off' });
  phone.id = 'custPhone';
  const place = input({ maxLength: 60, placeholder: 'optional', autocomplete: 'off' });
  place.id = 'custPlace';
  const pin = input({ maxLength: 6, pattern: '[0-9]{6}', title: '6 digits', inputMode: 'numeric', placeholder: 'optional', autocomplete: 'off' });
  pin.id = 'custPin';
  const where = x => [x.place, x.pin].filter(Boolean).join(' - ');
  const status = select([['', 'Not set'], ...STATUS.map(s => [s, s])]);
  status.id = 'orderStatus';
  const cod = select([['no', 'Not received yet'], ['yes', 'Received']]);
  cod.id = 'codPaid';
  const labels = [field('Customer name', cust), field('Customer phone', phone), field('Place', place), field('PIN code', pin), field('Order status', status), field('COD money', cod)];
  $('proofL').before(...labels);
  const pay = [...$('f').querySelectorAll('label')].find(l => l.firstChild.textContent === 'How the client paid').querySelector('select');
  function sync() {
    labels.forEach((l, i) => {
      const on = mode === 'revenue' && (i < labels.length - 1 || pay.value === COD);
      l.hidden = !on;
      l.style.display = on ? '' : 'none';
    });
  }
  pay.addEventListener('change', sync);
  const clear = () => { cust.value = ''; phone.value = ''; place.value = ''; pin.value = ''; status.value = 'New order'; cod.value = 'no'; };

  const baseMode = setMode, baseEdit = edit, baseReset = reset, basePut = put, baseRender = render;
  setMode = function (m) { baseMode(m); sync(); };
  edit = function (x) {
    baseEdit(x);
    cust.value = x.cust || '';
    phone.value = x.phone || '';
    place.value = x.place || '';
    pin.value = x.pin || '';
    status.value = STATUS.includes(x.status) ? x.status : '';
    cod.value = x.codPaid === false ? 'no' : 'yes';
    sync();
  };
  reset = function () { baseReset(); clear(); sync(); };
  put = function (id, data) {
    if (data.type === 'revenue') {
      data = { ...data, cust: cust.value.trim(), phone: phone.value.trim(), place: place.value.trim(), pin: pin.value.trim(), status: status.value };
      if (data.payMode === COD || pay.value === COD) data.codPaid = cod.value === 'yes';
    }
    return basePut(id, data);
  };

  // The Customers page.
  const table = heads => { const t = el('table'), h = el('thead'), r = el('tr'), b = el('tbody'); r.append(...heads.map(x => el('th', x))); h.append(r); t.append(h, b); const w = el('div', null, 'wrap'); w.append(t); return { w, b }; };
  const summary = el('div', null, 'stats');
  const filter = select([['all', 'All orders'], ['open', 'Not delivered yet'], ['cod', 'COD money pending']]);
  filter.id = 'orderFilter';
  const search = input({ type: 'search', placeholder: 'Search name, phone, place or product' });
  search.id = 'custSearch';
  const bar = el('div', null, 'row');
  bar.append(field('Show', filter), field('Search', search));
  const orders = table(['Customer', 'Order', 'Status']);
  orders.b.id = 'orderRows';
  const people = table(['Customer', 'Orders', 'Total bought']);
  people.b.id = 'custRows';
  const msg = el('div', null, 'mut');
  msg.setAttribute('role', 'status');
  const card = el('section', null, 'card');
  card.id = 'custCard';
  const css = el('style', '#custCard td{vertical-align:top;white-space:normal;padding-left:4px;padding-right:4px}#custCard th{padding-left:4px;padding-right:4px}#custCard td select{width:116px;padding-left:6px;padding-right:2px}');
  document.head.append(css);
  card.hidden = true;
  card.append(el('h2', '👥 Customers and orders'), el('div', 'Add the customer name and phone while adding a sale.', 'mut'), summary, bar, msg,
    el('h2', 'Orders'), orders.w, el('h2', 'Customers'), people.w);
  document.querySelector('main section.card').parentNode.insertBefore(card, $('out').closest('p'));

  const nav = document.querySelector('nav');
  const tab = el('button', '👥 Orders');
  tab.type = 'button';
  tab.style.cssText = 'flex:1 1 auto;padding:8px 12px';
  nav.append(tab);
  nav.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    card.hidden = b !== tab;
    if (b !== tab) { tab.className = ''; return; }
    document.querySelectorAll('main section.card').forEach(s => { s.hidden = s !== card; });
    nav.querySelectorAll('button').forEach(x => { x.className = x === tab ? 'pri' : ''; });
    draw();
  });

  const isOpen = x => ['New order', 'Packed', 'Shipped'].includes(x.status);
  const codDue = x => x.payMode === COD && x.codPaid === false && x.status !== 'Returned';
  const products = x => (Array.isArray(x.sizes) ? x.sizes : []).map(s => (s.name ? s.name + ' ' : '') + s.size + ' × ' + s.qty).join(', ');
  const digits = p => String(p || '').replace(/\D/g, '').slice(-10);

  // Only the admin can change a saved sale, the same rule as Edit.
  async function change(id, patch) {
    const old = items.find(x => x.id === id);
    if (!old) return;
    const { id: _, ...data } = { ...old, ...patch };
    msg.textContent = 'Saving…';
    try {
      if (db) await db.doc('entries/' + id).set(data);
      else { items = items.map(x => x.id === id ? { id, ...data } : x); localStorage.setItem('acctbook', JSON.stringify(items)); }
      msg.textContent = 'Saved.';
      render();
    } catch (_) { msg.textContent = 'Could not save.'; draw(); }
  }

  const stat = (label, value) => { const d = el('div', null, 'stat'); d.append(el('span', label), el('b', value)); return d; };
  function draw() {
    const sales = items.filter(x => x.type === 'revenue').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const due = sales.filter(codDue);
    summary.replaceChildren(stat('Not delivered yet', String(sales.filter(isOpen).length)),
      stat('COD money pending', money(due.reduce((n, x) => n + x.paise, 0))));
    const q = search.value.trim().toLowerCase();
    const match = x => !q || [x.cust, x.phone, x.place, x.pin, products(x), x.orderId].join(' ').toLowerCase().includes(q);
    const admin = !db || window.isAdmin;
    const shown = sales.filter(x => (filter.value === 'open' ? isOpen(x) : filter.value === 'cod' ? codDue(x) : true) && match(x));
    orders.b.replaceChildren(...shown.map(x => {
      const who = el('td', x.cust || 'No name');
      if (x.phone) who.append(el('div', x.phone, 'mut'));
      if (where(x)) who.append(el('div', where(x), 'mut'));
      who.append(el('div', x.date, 'mut'));
      const what = el('td', products(x) || x.cat);
      what.append(el('div', money(x.paise)));
      if (x.orderId) what.append(el('div', 'Order ' + x.orderId, 'mut'));
      const state = el('td');
      if (admin) {
        const s = select([['', 'Not set'], ...STATUS.map(v => [v, v])]);
        s.value = STATUS.includes(x.status) ? x.status : '';
        s.setAttribute('aria-label', 'Order status');
        s.onchange = () => change(x.id, { status: s.value });
        state.append(s);
      } else state.append(el('div', x.status || 'Not set'));
      if (codDue(x)) {
        state.append(el('div', 'COD money pending', 'mut'));
        if (admin) {
          const got = el('button', 'COD received', 'sm');
          got.type = 'button';
          got.onclick = () => change(x.id, { codPaid: true });
          state.append(got);
        }
      }
      const bill = el('button', '🧾 Bill', 'sm');
      bill.type = 'button';
      bill.style.marginTop = '6px';
      bill.onclick = () => showBill(x);
      state.append(el('div'), bill);
      const tr = el('tr');
      tr.append(who, what, state);
      return tr;
    }));
    if (!shown.length) { const td = el('td', 'No orders here.', 'mut'); td.colSpan = 3; const tr = el('tr'); tr.append(td); orders.b.append(tr); }

    // One row for each customer, found by phone number, or by name when there is no phone.
    const map = new Map();
    sales.forEach(x => {
      const key = digits(x.phone) || String(x.cust || '').trim().toLowerCase();
      if (!key) return;
      const c = map.get(key) || { name: '', phone: '', where: '', count: 0, total: 0, last: x.date, text: '' };
      c.name = c.name || x.cust || '';
      c.phone = c.phone || x.phone || '';
      c.where = c.where || where(x);
      if (x.status !== 'Returned') { c.count++; c.total += x.paise; }
      c.text += ' ' + [x.cust, x.phone, x.place, x.pin, products(x), x.orderId].join(' ').toLowerCase();
      map.set(key, c);
    });
    const list = [...map.values()].filter(c => !q || c.text.includes(q)).sort((a, b) => b.total - a.total);
    people.b.replaceChildren(...list.map(c => {
      const who = el('td', c.name || 'No name');
      if (digits(c.phone)) { const line = el('div'), a = el('a', c.phone); a.href = 'tel:' + c.phone.replace(/[^\d+]/g, ''); line.append(a); who.append(line); }
      if (c.where) who.append(el('div', c.where, 'mut'));
      const count = el('td', String(c.count));
      count.append(el('div', 'last ' + c.last, 'mut'));
      const tr = el('tr');
      tr.append(who, count, el('td', money(c.total)));
      return tr;
    }));
    if (!list.length) { const td = el('td', 'No customers yet.', 'mut'); td.colSpan = 3; const tr = el('tr'); tr.append(td); people.b.append(tr); }
  }
  // A bill for one order, to print or save as PDF. The sale keeps one total, so there are no prices per piece.
  const sheet = el('div');
  sheet.id = 'billView';
  sheet.hidden = true;
  const billCss = el('style', '#billView{position:fixed;inset:0;z-index:100;overflow:auto;background:rgba(0,0,0,.55);padding:16px}#billView[hidden]{display:none}' +
    '#billPaper{max-width:520px;margin:0 auto;background:#fff;color:#111;border-radius:10px;padding:24px;font-size:14px}#billPaper *{color:#111!important;background:transparent!important}' +
    '#billPaper table{width:100%;border-collapse:collapse;margin:14px 0}#billPaper th,#billPaper td{border-bottom:1px solid #ccc;padding:7px 4px;text-align:left;white-space:normal}' +
    '#billPaper .end{text-align:right}#billActions{max-width:520px;margin:10px auto;display:flex;gap:8px}#billActions button{flex:1}' +
    '@media print{body>*:not(#billView){display:none!important}#billView{position:static;background:#fff;padding:0;overflow:visible}#billActions{display:none}body{background:#fff!important;padding:0!important}}');
  document.head.append(billCss);
  const paper = el('div');
  paper.id = 'billPaper';
  const print = el('button', 'Print / Save as PDF', 'pri');
  print.type = 'button';
  print.onclick = () => window.print();
  const close = el('button', 'Close');
  close.type = 'button';
  close.onclick = () => { sheet.hidden = true; };
  const actions = el('div');
  actions.id = 'billActions';
  actions.append(print, close);
  sheet.append(paper, actions);
  document.body.append(sheet);

  function showBill(x) {
    const number = x.orderId || 'CM-' + String(x.date).replace(/-/g, '') + '-' + String(x.id).slice(-4).toUpperCase();
    const lines = Array.isArray(x.sizes) && x.sizes.length ? x.sizes : [{ name: x.cat, size: '', qty: 1 }];
    const t = el('table'), head = el('tr'), body = el('tbody'), top = el('thead');
    head.append(el('th', 'Item'), el('th', 'Size'), el('th', 'Pieces', 'end'));
    top.append(head);
    lines.forEach(s => { const r = el('tr'); r.append(el('td', s.name || 'Dress'), el('td', s.size || '–'), el('td', String(s.qty), 'end')); body.append(r); });
    t.append(top, body);
    const total = el('h2', 'Total: ' + money(x.paise));
    total.style.textAlign = 'right';
    const paid = codDue(x) ? 'Cash on delivery: to be paid' : x.payMode === COD ? 'Cash on delivery: paid' : x.payMode ? 'Paid by ' + x.payMode : '';
    paper.replaceChildren(el('h2', '🎀 Cutiemoo'), el('div', 'Bill no: ' + number), el('div', 'Date: ' + String(x.date).split('-').reverse().join('-')),
      el('p', 'Bill to: ' + [x.cust || 'Customer', x.phone, x.place, x.pin].filter(Boolean).join(', ')), t, total);
    if (paid) paper.append(el('div', paid));
    paper.append(el('p', 'Thank you for shopping with Cutiemoo!'));
    sheet.hidden = false;
    sheet.scrollTop = 0;
  }

  filter.onchange = draw;
  search.oninput = draw;
  render = function () { baseRender(); draw(); };
  clear(); sync(); draw();
})();
