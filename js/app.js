/* 苰韻小金庫：主程式（畫面、記一筆、明細、待買、結算、基金、設定、寵物狀態） */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const CFG = window.HY_CONFIG || {};
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = n => Math.round(Math.abs(n)).toLocaleString('en-US');
const money = n => (n < 0 ? '−$' : '$') + fmt(n);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => Money.localDay(Date.now());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const WD = '日一二三四五六';
const shortDate = d => { const x = new Date(d + 'T00:00:00'); return (x.getMonth() + 1) + '/' + x.getDate() + '（' + WD[x.getDay()] + '）'; };
const ymOf = d => String(d).slice(0, 7);
const ymAdd = (m, k) => { const [y, mo] = m.split('-').map(Number); const x = new Date(y, mo - 1 + k, 1); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); };
const ymLabel = m => { const [y, mo] = m.split('-'); return y + ' 年 ' + (+mo) + ' 月'; };
const AV = { h: 'assets/husband-square.jpg', w: 'assets/wife-square.jpg' };
const coinIcon = () => '<svg viewBox="0 0 24 24"><use href="#i-coin"/></svg>';
const heartIcon = () => '<svg viewBox="0 0 24 24"><use href="#i-heart"/></svg>';
const okIcon = () => '<svg viewBox="0 0 24 24" fill="none" stroke="#9FE0AE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* ───────── 分類 ───────── */
const C = (id, n, bg, fg, ic) => ({ id, n, bg, fg, ic });
const BASE_CATS = [
  C('food', '餐飲', '#FFE8D6', '#E8834F', '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M9 8.5c0-1.6 1.4-1.6 1.4-3.2M13.6 8.5c0-1.6 1.4-1.6 1.4-3.2"/>'),
  C('daily', '日用品', '#E3F1FB', '#4F8FC9', '<path d="M7 9h10l-1.2 11H8.2z"/><path d="M9.5 9V7a2.5 2.5 0 0 1 5 0v2"/>'),
  C('transport', '交通', '#E8F5E6', '#4E9D5B', '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 11h14M8.5 20v-3M15.5 20v-3"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>'),
  C('rent', '房租押金', '#FFF1D6', '#D3901F', '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>'),
  C('furniture', '家具', '#EEE8FA', '#8467C4', '<path d="M5.5 11V8.5A2.5 2.5 0 0 1 8 6h8a2.5 2.5 0 0 1 2.5 2.5V11"/><path d="M3.5 12.5a2 2 0 0 1 4 0V14h9v-1.5a2 2 0 0 1 4 0V18h-17z"/>'),
  C('appliance', '家電', '#E6EEF7', '#5A7CA8', '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M6 10h12M9 6v1.6M9 13v2.4"/>'),
  C('moving', '搬家裝修', '#F6ECE2', '#A8784A', '<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/>'),
  C('utility', '水電瓦斯', '#FFF7CC', '#C9A100', '<path d="M13 3L6 13.5h5L10 21l7-10.5h-5z"/>'),
  C('fun', '娛樂', '#FDE6EE', '#D4587D', '<path d="M7.5 9h9a4 4 0 0 1 4 4v.5a2.8 2.8 0 0 1-5 1.7L14 14h-4l-1.5 1.2a2.8 2.8 0 0 1-5-1.7V13a4 4 0 0 1 4-4z"/><path d="M8 11v3M6.5 12.5h3"/>'),
  C('family', '孝親', '#FFE9EE', '#E0607F', '<path d="M12 19.5s-7-4.3-7-9.4a3.9 3.9 0 0 1 7-2.3 3.9 3.9 0 0 1 7 2.3c0 5.1-7 9.4-7 9.4z"/>'),
  C('medical', '醫療', '#E4F4F2', '#3E9C90', '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  C('gift', '紅包禮金', '#FDE3DE', '#D2493A', '<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M6 8.5c2.5 2.2 9.5 2.2 12 0"/><circle cx="12" cy="11.5" r="1.8"/>'),
  C('fee', '手續費', '#EFEDE8', '#7D7466', '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M7 14.5h3"/>'),
  C('other', '其他', '#F0EBE5', '#8E7A6B', '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>')
];
const SRCS = [
  C('薪水', '薪水', '#E6F3E6', '#4E9D5B', '<rect x="3.5" y="6.5" width="17" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>'),
  C('獎金', '獎金', '#FFF3D6', '#D3901F', '<path d="M12 3.5l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.2l-5 2.7 1-5.6-4.1-3.9 5.6-.7z"/>'),
  C('紅包禮金', '紅包禮金', '#FDE3DE', '#D2493A', '<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M6 8.5c2.5 2.2 9.5 2.2 12 0"/><circle cx="12" cy="11.5" r="1.8"/>'),
  C('其他', '其他', '#F0EBE5', '#8E7A6B', '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>')
];
const CATS = BASE_CATS.slice(), CAT = {};
const CUSTOM_IC = '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>';
const CUSTOM_COLORS = [['#FFE8D6', '#E8834F'], ['#E3F1FB', '#4F8FC9'], ['#E8F5E6', '#4E9D5B'], ['#EEE8FA', '#8467C4'], ['#FDE6EE', '#D4587D'], ['#FFF7CC', '#C9A100'], ['#E4F4F2', '#3E9C90']];
/* 分類：預設 14 個＋自己新增的，可以改名、排序（存在 settings.cats） */
function applyCats() {
  const cfg = (S && S.cats) || {}, names = cfg.names || {}, order = cfg.order || [];
  const list = BASE_CATS.map(c => Object.assign({}, c, { n: names[c.id] || c.n }))
    .concat((cfg.custom || []).filter(c => !c.deleted).map(c => C(c.id, names[c.id] || c.n, CUSTOM_COLORS[c.color || 0][0], CUSTOM_COLORS[c.color || 0][1], CUSTOM_IC)));
  list.sort((a, b) => { const ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  const oth = list.find(c => c.id === 'other');   // 「其他」永遠放最後
  CATS.length = 0; list.filter(c => c.id !== 'other').forEach(c => CATS.push(c)); if (oth) CATS.push(oth);
  Object.keys(CAT).forEach(k => delete CAT[k]); CATS.forEach(c => CAT[c.id] = c);
  (cfg.custom || []).forEach(c => { if (!CAT[c.id]) CAT[c.id] = C(c.id, c.n, '#F0EBE5', '#8E7A6B', CUSTOM_IC); });   // 刪掉的分類，舊帳還看得到名字
  Object.keys(CAT).forEach(k => Game.CATNAME[k] = CAT[k].n);
}
BASE_CATS.forEach(c => CAT[c.id] = c);
const TYPE_IC = {
  income: C('income', '存款', '#E6F3E6', '#3F9A5B', '<path d="M5 11.5a7 6 0 0 1 13.2-2.4H20v4.4l-2 .8-1.2 3.7h-2.3l-.4-1.4h-4.2l-.4 1.4H7.2L6 14.6a6.6 6.6 0 0 1-1-3.1z"/><path d="M10 7.2h4"/>'),
  refund: C('refund', '退款', '#E5F0FB', '#4F7FB8', '<path d="M9 7L4.5 11.5 9 16"/><path d="M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-2"/>'),
  repay: C('repay', '還錢', '#FFF1D6', '#C27B1E', '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>'),
  cash: C('cash', '領現金', '#E8F5E6', '#4E9D5B', '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
  adjust: C('adjust', '對帳校正', '#F1EAFB', '#8467C4', '<path d="M12 4v16M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>')
};
const PETS = [['abyssinian', '阿比西尼亞貓'], ['cat', '橘貓'], ['munchkin-cream', '曼赤肯'], ['munchkin-graywhite', '曼赤肯'], ['munchkin-calico', '曼赤肯'],
  ['shiba', '柴犬'], ['bordercollie', '邊境牧羊犬'], ['hamster', '倉鼠'], ['djungarian', '三線鼠'], ['cockatiel', '玄鳳鸚鵡'], ['budgie', '虎皮鸚鵡']];
const PETLABEL = {}; PETS.forEach(p => PETLABEL[p[0]] = p[1]);

/* ───────── 狀態 ───────── */
let me = 'h', S = null, MAN = null;
const other = () => me === 'h' ? 'w' : 'h';
const recs = () => Store.all('rec', true);
const live = () => Store.all('rec');
function N(p) {
  if (!p) return '';
  if (p === 'h') return (S && S.names && S.names.h) || '苰栯';
  if (p === 'w') return (S && S.names && S.names.w) || '韻雯';
  if (p === 'fund') return (S && S.fundName) || '基金';
  if (p === 'other') return '其他人';
  if (p === 'shared') return '共同';
  if (String(p).indexOf('o:') === 0) return p.slice(2);
  return p;
}
const avatar = (p, cls) => (p === 'h' || p === 'w') ? `<img src="${AV[p]}" alt="${esc(N(p))}"${cls ? ` class="${cls}"` : ''}>` : `<span class="av${cls ? ' ' + cls : ''}">${esc(N(p).slice(0, 1))}</span>`;
const ownerLabel = o => o === 'shared' ? '共同開銷' : N(o) + '的';

/* ───────── toast（可以復原） ───────── */
let toastT;
window.toast = function (html, opt) {
  opt = opt || {};
  const t = $('#toast');
  t.innerHTML = html + (opt.undo ? '<button class="undo">復原</button>' : '');
  if (opt.undo) t.querySelector('.undo').onclick = () => { t.classList.remove('show'); opt.undo(); };
  t.classList.add('show'); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), opt.ms || (opt.undo ? 5000 : 2400));
};
const toast = window.toast;

/* ───────── 對話框 ───────── */
let modalRes = null;
function dialog(html) {
  return new Promise(res => {
    if (modalRes) modalRes({ v: null, vals: {} });
    modalRes = res;
    $('#mbox').innerHTML = html; $('#modal').classList.add('on');
    const f = $('#mbox').querySelector('input:not([type=checkbox]),select');
    if (f && f.dataset.focus !== 'no') setTimeout(() => { try { f.focus(); if (f.select) f.select(); } catch (e) { } }, 60);
  });
}
function closeModal(v) {
  const vals = {};
  $$('#mbox [name]').forEach(i => vals[i.name] = i.type === 'checkbox' ? i.checked : i.value);
  $('#modal').classList.remove('on');
  const r = modalRes; modalRes = null; if (r) r({ v, vals });
}
$('#mbox').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) closeModal(b.dataset.v); });
$('#mbox').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const p = $('#mbox .primary'); if (p) closeModal(p.dataset.v); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(null); });
const btns = (...b) => `<div class="btns">${b.map(([l, v, c]) => `<button data-v="${v}" class="${c || ''}">${l}</button>`).join('')}</div>`;
async function confirmBox(title, body, yes, danger) {
  const r = await dialog(`<h3>${title}</h3>${body ? `<p>${body}</p>` : ''}${btns(['取消', ''], [yes || '確定', 'ok', danger ? 'danger' : 'primary'])}`);
  return r.v === 'ok';
}
const toInt = s => { const n = Math.round(+String(s || '').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };

/* ───────── 底部面板（記一筆、通用面板）：彈簧、往下拉關閉 ───────── */
const calcS = new Spring(0, { damping: .86, response: .36 });
const panelS = new Spring(0, { damping: .86, response: .36 });
const project = (v, d = .998) => (v / 1000) * d / (1 - d);
function dragClose(head, sheet, spring, close) {
  let drag = null;
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button,input')) return;
    head.setPointerCapture(e.pointerId);
    drag = { y0: e.clientY, h: sheet.offsetHeight, hist: [[e.clientY, performance.now()]] }; spring.vel = 0;
  });
  head.addEventListener('pointermove', e => {
    if (!drag) return; const dy = e.clientY - drag.y0, over = dy < 0 ? -Math.sqrt(-dy) * 2 : dy;
    spring.snap(1 - over / drag.h); drag.hist.push([e.clientY, performance.now()]); if (drag.hist.length > 5) drag.hist.shift();
  });
  const end = () => {
    if (!drag) return; const h = drag.hist, a = h[0], b = h[h.length - 1], dt = (b[1] - a[1]) / 1000 || 1, v = (b[0] - a[0]) / dt;
    const dy = (1 - spring.v) * drag.h, endY = dy + project(v), vel = -v / drag.h, H = drag.h; drag = null;
    if (endY > H * .35) close(vel); else spring.to(1, vel);
  };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
}
function sheetLoop() {
  let last = performance.now();
  const f = now => {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    calcS.step(dt); panelS.step(dt);
    const cs = $('#calcSheet'), ps = $('#panel');
    cs.style.transform = `translateY(${((1 - calcS.v) * (cs.offsetHeight + 30)).toFixed(1)}px)`;
    ps.style.transform = `translateY(${((1 - panelS.v) * (ps.offsetHeight + 30)).toFixed(1)}px)`;
    const k = clamp(Math.max(calcS.v, panelS.v), 0, 1), sc = $('#scrim');
    sc.style.opacity = (k * .32).toFixed(3); sc.style.pointerEvents = (calcS.t > 0 || panelS.t > 0) ? 'auto' : 'none';
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
$('#scrim').addEventListener('click', () => { if (calcS.t > 0) closeCalc(); else if (panelS.t > 0) closePanel(); });

/* ───────── 記一筆 ───────── */
let F = null;
function blankForm(type) {
  return { id: null, type: type || 'expense', cat: null, expr: '', payer: type === 'income' ? me : 'fund', owner: 'shared', date: today(), note: '', noteOpen: false,
    big: false, refundOf: null, forMonth: ymOf(today()), settleOn: true, wishId: null, prev: null, photos: [], off: 0, newId: Store.uid() };
}
const isOp = c => '+−×÷'.includes(c);
function evaluate(s) {
  const t = s.match(/\d+|[+−×÷]/g) || []; if (t.length && isOp(t[t.length - 1])) t.pop(); if (!t.length) return 0;
  const arr = []; let cur = +t[0];
  for (let i = 1; i < t.length; i += 2) { const op = t[i], n = +t[i + 1]; if (op === '×') cur *= n; else if (op === '÷') cur = n ? cur / n : cur; else { arr.push(cur, op); cur = n; } }
  arr.push(cur); let r = arr[0]; for (let j = 1; j < arr.length; j += 2) r = arr[j] === '+' ? r + arr[j + 1] : r - arr[j + 1];
  return Math.round(r);
}
function buildKeys() {
  const K = [['7'], ['8'], ['9'], ['÷', 'op'], ['4'], ['5'], ['6'], ['×', 'op'], ['1'], ['2'], ['3'], ['−', 'op'], ['C', 'fn'], ['0'], ['⌫', 'fn'], ['+', 'op']];
  $('#keys').innerHTML = K.map(([k, c]) => `<button class="k ${c || ''}" data-k="${k}">${k === '⌫' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 5h10a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H9l-6-7z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>' : k === 'C' ? '清除' : k}</button>`).join('');
}
function key(k) {
  if (/\d/.test(k)) { const m = F.expr.match(/(\d+)$/); if (m && m[1] === '0') F.expr = F.expr.slice(0, -1); if ((F.expr.match(/(\d+)$/) || ['', ''])[1].length < 9) F.expr += k; }
  else if (k === 'C') F.expr = '';
  else if (k === '⌫') F.expr = F.expr.slice(0, -1);
  else { if (!F.expr) return; if (isOp(F.expr.slice(-1))) F.expr = F.expr.slice(0, -1); F.expr += k; }
  refreshAmt();
}
/* 計算機：平常收起來，點金額才跳出來 */
let KP = false;
function keypad(on) {
  KP = !!on; $('#keypad').classList.toggle('on', KP); $('#calcSheet').classList.toggle('kp', KP);
  if (KP) $('#noteIn').blur();
  if (F) refreshAmt();
}
function refreshAmt() {
  const v = evaluate(F.expr);
  $('#amt').textContent = fmt(v);
  $('#amtTip').textContent = KP ? '' : v > 0 ? '點一下修改' : '點這裡輸入';
  $('#kDone').textContent = !F.cat && F.type !== 'refund' ? (v > 0 ? `好，$${fmt(v)}　接著選${F.type === 'income' ? '來源' : '分類'}` : '好') : v > 0 ? `好，$${fmt(v)}` : '好';
  $('#expr').textContent = /[+−×÷]/.test(F.expr) ? F.expr.replace(/([+−×÷])/g, ' $1 ').replace(/\d+/g, d => fmt(+d)) : '';
  const sb = $('#saveBtn');
  if (F.type !== 'refund' && !F.cat) { sb.disabled = true; sb.textContent = F.type === 'income' ? '先選來源' : '先選分類'; }
  else if (v <= 0) { sb.disabled = true; sb.textContent = '輸入金額'; }
  else if (F.type === 'refund' && F.refundOf && v > (+(Store.get(F.refundOf) || {}).amount || 0)) { sb.disabled = true; sb.textContent = '退款不能比原本多'; }
  else { sb.disabled = false; sb.textContent = `存檔 · $${fmt(v)}`; }
  renderDepHint(); renderPayHint();
}
function payerCycle() {
  if (F.type === 'income') return ['h', 'w', 'other'];
  const others = [...new Set(live().map(r => r.payer).concat(live().map(r => r.to)).filter(p => p && String(p).indexOf('o:') === 0))];
  return ['fund', me, other()].concat(others).concat(['+']);
}
function chip(id, k, label, pic) {
  return `<button class="pchip" data-chip="${id}">${pic || ''}<span class="k">${k}</span>${esc(label)}</button>`;
}
const dotPic = (c, svg) => `<span class="dot" style="--c:${c}"><svg viewBox="0 0 24 24">${svg}</svg></span>`;
const payerPic = p => p === 'fund' ? dotPic('#F4B948', '<use href="#i-coin"/>') : (p === 'h' || p === 'w') ? `<img src="${AV[p]}" alt="">` : dotPic('#F1E6DA', '<circle cx="12" cy="9" r="3.5" fill="none" stroke="#8E7A6B" stroke-width="2.2"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0" fill="none" stroke="#8E7A6B" stroke-width="2.2"/>');
const calIc = '<svg viewBox="0 0 24 24" fill="none" stroke="#8E7A6B" stroke-width="2" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>';
const NOTE_PH = {
  food: '吃什麼？例如：午餐 牛肉麵', daily: '買了什麼？例如：衛生紙、洗衣精', transport: '去哪裡？例如：高鐵回高雄',
  rent: '例如：12 月房租', furniture: '買了什麼？例如：IKEA 書櫃', appliance: '買了什麼？例如：洗衣機',
  moving: '例如：搬家公司、油漆', utility: '例如：11 月電費', fun: '做什麼？例如：看電影', family: '例如：給爸媽的紅包',
  medical: '例如：感冒看診', gift: '給誰？例如：同事結婚紅包', fee: '例如：跨行轉帳手續費', other: '這筆是什麼？'
};
const notePh = () => F.type === 'income' ? '備註（可不填），例如：11 月薪水' : F.type === 'refund' ? '為什麼退？例如：尺寸不合退貨'
  : (NOTE_PH[F.cat] || '這筆是什麼？') + '（可不填）';
const penIc = '<svg viewBox="0 0 24 24" fill="none" stroke="#8E7A6B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19l1-4L16 5l3 3L9 18z"/></svg>';
function renderCalc() {
  const t = F.type;
  $$('#typeSeg button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  $('#typeSeg').style.visibility = (F.id || t === 'refund') ? 'hidden' : '';
  $('#calcTitle').textContent = t === 'refund' ? '記退款' : F.id ? '修改' : '記一筆';
  const list = t === 'income' ? SRCS : CATS;
  $('#cats').style.display = t === 'refund' ? 'none' : '';
  $('#cats').style.gridTemplateColumns = t === 'income' ? 'repeat(4,minmax(0,1fr))' : '';
  $('#cats').innerHTML = list.map(c => `<button class="cat${F.cat === c.id ? ' sel' : ''}" data-c="${esc(c.id)}"><span class="ic" style="--bg:${c.bg};--fg:${c.fg}"><svg viewBox="0 0 24 24">${c.ic}</svg></span>${c.n}</button>`).join('');
  let ch = '';
  const dl = F.date === today() ? '今天' : shortDate(F.date);
  renderPayRow();
  if (t === 'expense') {
    if (F.owner === 'shared') ch += `<button class="pchip${F.big ? ' on' : ''}" data-chip="big"><span class="k">一次性大筆</span>${F.big ? '是' : '否'}</button>`;
  } else if (t === 'income') {
    ch += chip('payer', '誰存的', N(F.payer), payerPic(F.payer));
    if (F.payer !== 'other') ch += chip('month', '算哪個月', (+F.forMonth.slice(5)) + ' 月', '');
  } else {
    ch += chip('payer', '退到哪', N(F.payer), payerPic(F.payer));
  }
  ch += chip('date', '日期', dl, `<span class="dot" style="--c:#fff">${calIc}</span>`);
  if (t === 'expense' && F.off > 0) ch += `<button class="pchip on" data-chip="off"><span class="k">折扣</span>省 $${fmt(F.off)}</button>`;
  if (t === 'expense' && (F.photos || []).length) ch += `<button class="pchip on" data-chip="photos"><span class="k">收據</span>${F.photos.length} 張</button>`;
  $('#chips').innerHTML = ch;
  $('#noteIn').placeholder = notePh();
  if ($('#noteIn').value !== F.note) $('#noteIn').value = F.note;
  // 常用（新增支出時才顯示）
  let q = '';
  if (!F.id && t === 'expense') {
    const mine = live().filter(r => r.type === 'expense' && r.by === me && !r.seed).sort((a, b) => b.createdAt - a.createdAt);
    if (mine.length) q += `<button class="qchip" data-q="last">複製上一筆</button>`;
    quickList().forEach((x, i) => q += `<button class="qchip" data-q="${i}">${esc(x.label)}</button>`);
  }
  $('#quick').innerHTML = q; $('#quick').style.display = q ? '' : 'none';
  // 修改時：誰記的
  const meta = $('#recMeta');
  if (F.id) {
    const o = Store.get(F.id);
    meta.textContent = `${N(o.by)} ${shortDate(Money.localDay(o.createdAt))}記的` + (o.updatedBy && o.updatedBy !== o.by && o.version > 1 ? `・${N(o.updatedBy)}改過` : '');
    meta.classList.add('on');
  } else if (t === 'refund') {
    const o = Store.get(F.refundOf);
    meta.textContent = o ? `原本：${(CAT[o.cat] || {}).n || ''} ${o.note || ''} $${fmt(o.amount)}（${shortDate(o.date)}）` : '';
    meta.classList.toggle('on', !!o);
  } else meta.classList.remove('on');
  $('#delBtn').classList.toggle('on', !!F.id);
  $('#moreBtn').classList.toggle('on', t === 'expense');
  refreshAmt();
}
/* 誰付錢（基金付／誰先墊）、算誰的開銷：直接選，下面用一句話說之後會怎麼算 */
function renderPayRow() {
  const box = $('#payRow');
  if (!F || F.type !== 'expense') { box.innerHTML = ''; box.style.display = 'none'; return; }
  box.style.display = '';
  const isOther = String(F.payer).indexOf('o:') === 0;
  const pays = [['fund', '🏦 基金付'], [me, N(me) + '先墊'], [other(), N(other()) + '先墊'], [isOther ? F.payer : '+', isOther ? N(F.payer) + '先墊' : '其他人…']];
  const owns = [['shared', '共同'], [me, N(me) + '個人'], [other(), N(other()) + '個人']];
  box.innerHTML = `<div class="seg3"><span class="lbl">錢誰付</span>${pays.map(([v, l]) => `<button data-pay2="${esc(v)}" class="${F.payer === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    <div class="seg3"><span class="lbl">算誰的</span>${owns.map(([v, l]) => `<button data-own="${v}" class="${F.owner === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    <p class="payhint" id="payHint"></p>`;
  renderPayHint();
}
function renderPayHint() {
  const h = $('#payHint'); if (!h || !F) return;
  const v = evaluate(F.expr), a = v > 0 ? ' $' + fmt(v) : '', p = F.payer, o = F.owner, P = N(p), O = N(o);
  const isPerson = x => x === 'h' || x === 'w';
  let s;
  if (p === 'fund') s = o === 'shared' ? '從<b>基金（郵局）</b>直接付，是兩個人共同的開銷。' : `<b>基金先幫${esc(O)}付</b>，${esc(O)}之後要還基金${a}。`;
  else if (o === 'shared') s = `<b>${esc(P)}先墊錢</b>，之後基金要還${esc(P)}${a}（結算會記著，存款時也可以直接抵掉）。`;
  else if (p === o) s = `${esc(P)}用自己的錢買自己的東西，只記在${esc(P)}的個人開銷，<b>不影響基金</b>。`;
  else if (isPerson(p) && isPerson(o)) s = `${esc(P)}幫${esc(O)}付，記在${esc(O)}的個人開銷；你們兩個之間的錢 App 不記。`;
  else s = `${esc(P)}幫${esc(O)}付，記在${esc(O)}的個人開銷；跟${esc(P)}之間的錢 App 不記。`;
  h.innerHTML = s;
  h.className = 'payhint ph-' + (p === 'fund' && o === 'shared' ? 'fund' : p !== 'fund' && o === 'shared' ? 'adv' : p === 'fund' ? 'loan' : 'self');
}
$('#payRow').addEventListener('click', async e => {
  const b = e.target.closest('[data-pay2],[data-own]'); if (!b || !F) return;
  if (b.dataset.own) { F.owner = b.dataset.own; if (F.owner !== 'shared') F.big = false; }
  else {
    let v = b.dataset.pay2;
    if (v === '+') {
      const others = [...new Set(live().map(r => r.payer).concat(live().map(r => r.to)).filter(p => p && String(p).indexOf('o:') === 0))];
      const x = await dialog(`<h3>其他人先墊</h3><p>例如爸媽先幫忙付，基金之後要還他們。</p>${others.map(o => `<button class="btn" data-v="${esc(o)}">${esc(N(o))}</button>`).join('')}<input name="nm" placeholder="或輸入名字，例如 爸媽" maxlength="10">${btns(['取消', ''], ['好', 'ok', 'primary'])}`);
      if (x.v && x.v.indexOf('o:') === 0) v = x.v;
      else { const nm = (x.vals.nm || '').trim().replace(/^o:/, ''); if (x.v !== 'ok' || !nm) return; v = 'o:' + nm; }
    }
    F.payer = v;
  }
  renderCalc();
});
function quickList() {
  const since = Date.now() - 60 * 864e5, cnt = {};
  live().forEach(r => {
    if (r.type !== 'expense' || r.by !== me || r.seed || r.createdAt < since || r.group) return;
    const k = [r.cat, r.note || '', r.amount, r.payer, r.owner].join('|');
    cnt[k] = cnt[k] || { n: 0, r }; cnt[k].n++;
  });
  return Object.values(cnt).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3)
    .map(x => ({ r: x.r, label: (x.r.note || CAT[x.r.cat].n) + ' $' + fmt(x.r.amount) }));
}
function renderDepHint() {
  const h = $('#depHint');
  if (F.type !== 'income' || F.payer === 'other') { h.classList.remove('on'); return; }
  const L = Money.ledger(recs().filter(r => r.id !== F.id)), debt = Math.max(0, L.debts[F.payer] || 0);
  const dep = Money.deposit(recs().filter(r => r.id !== F.id), S, F.payer, F.forMonth, L.debts);
  let s = '';
  if (debt > 0) s += `基金還欠${esc(N(F.payer))} <b>$${fmt(debt)}</b>。<label><input type="checkbox" id="settleCk"${F.settleOn ? ' checked' : ''}>這次順便抵掉，算進存款目標</label>`;
  if (dep.target > 0) {
    const v = evaluate(F.expr), now = dep.done + v + (debt > 0 && F.settleOn ? debt : 0);
    s += `<div style="margin-top:4px">${(+F.forMonth.slice(5))} 月目標 $${fmt(dep.target)}，` + (dep.done >= dep.target ? '已經達標了，多存的也很棒！' : now >= dep.target ? '這筆存好就達標了！' : `存完這筆還差 $${fmt(dep.target - now)}`) + '</div>';
  }
  h.innerHTML = s; h.classList.toggle('on', !!s);
  const ck = $('#settleCk'); if (ck) ck.onchange = () => { F.settleOn = ck.checked; renderDepHint(); };
}

function openCalc(form) {
  if (Room.isZoomed()) Room.exitZoom();
  if (panelS.t > 0) closePanel();
  F = form || blankForm();
  if (!form) {
    try {
      const d = JSON.parse(localStorage.getItem('hy_draft') || 'null');
      if (d && Date.now() - d.at < 6 * 3600e3) { F = Object.assign(blankForm(), d.f); setTimeout(() => toast(penIcW() + '接著上次還沒記完的'), 300); }
    } catch (e) { }
  }
  renderCalc(); calcS.to(1);
  keypad(false);   // 計算機平常收著，點金額才跳出來
}
const penIcW = () => '<svg viewBox="0 0 24 24" fill="none" stroke="#FFE3A3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19l1-4L16 5l3 3L9 18z"/></svg>';
function closeCalc(vel, saved) {
  if (F && !saved && !F.id && F.type !== 'refund' && (F.expr || F.note)) localStorage.setItem('hy_draft', JSON.stringify({ at: Date.now(), f: Object.assign({}, F, { wishId: null }) }));
  else localStorage.removeItem('hy_draft');
  calcS.to(0, vel); $('#noteIn').blur(); keypad(false);
}
function editRec(r) {
  if (r.type === 'expense' || r.type === 'income' || r.type === 'refund') {
    openCalc(Object.assign(blankForm(r.type), {
      id: r.id, type: r.type, cat: r.type === 'income' ? (r.src || '其他') : r.cat, expr: String(r.amount), payer: r.type === 'refund' ? r.to : r.payer,
      owner: r.owner || 'shared', date: r.date, note: r.note || '', big: !!r.big, refundOf: r.refundOf || null,
      forMonth: r.forMonth || ymOf(r.date), settleOn: !!r.settle, photos: (r.photos || []).slice(), off: +r.off || 0, prev: Object.assign({}, r)
    }));
    localStorage.removeItem('hy_draft');
  } else otherRecDialog(r);
}
async function otherRecDialog(r) {
  const ic = TYPE_IC[r.type];
  const title = r.type === 'repay' ? (r.dir === 'out' ? `基金還${N(r.who)}` : `${N(r.who)}還基金`) : r.type === 'cash' ? `領現金給${N(r.who)}` : '對帳校正';
  const x = await dialog(`<h3>${title}</h3><p>${shortDate(r.date)}・$${fmt(r.amount)}${r.note ? '<br>' + esc(r.note) : ''}</p><p>${N(r.by)}記的</p>${btns(['關閉', ''], ['刪除', 'del', 'danger'])}`);
  if (x.v === 'del') { Store.remove(r.id); toast(okIcon() + `刪掉了：${ic.n} $${fmt(r.amount)}`, { undo: () => Store.restore(r.id) }); }
}

$('#typeSeg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || F.id) return;
  const keep = F.expr; F = blankForm(b.dataset.t); F.expr = keep; renderCalc();
});
$('#cats').addEventListener('click', e => { const b = e.target.closest('.cat'); if (!b) return; F.cat = b.dataset.c; $$('#cats .cat').forEach(c => c.classList.toggle('sel', c === b)); $('#noteIn').placeholder = notePh(); refreshAmt(); });
$('#keys').addEventListener('click', e => { const b = e.target.closest('.k'); if (b) key(b.dataset.k); });
$('#amtBtn').addEventListener('click', () => keypad(!KP));
$('#kDone').addEventListener('click', () => keypad(false));
// 計算機開著時，點其他地方就收起來（那一下照常有作用）
$('#calcSheet').addEventListener('pointerdown', e => { if (KP && !e.target.closest('#keypad,#amtBtn,#calcHead')) keypad(false); }, true);
$('#noteIn').addEventListener('focus', () => { if (KP) keypad(false); });
$('#noteIn').addEventListener('input', e => { F.note = e.target.value; });
$('#calcClose').addEventListener('click', () => closeCalc());
$('#quick').addEventListener('click', e => {
  const b = e.target.closest('.qchip'); if (!b) return;
  let r;
  if (b.dataset.q === 'last') r = live().filter(x => x.type === 'expense' && x.by === me && !x.seed).sort((a, b) => b.createdAt - a.createdAt)[0];
  else r = quickList()[+b.dataset.q].r;
  if (!r) return;
  Object.assign(F, { cat: r.cat, expr: String(r.amount), payer: r.payer, owner: r.owner, note: r.note || '', big: !!r.big });
  renderCalc();
});
$('#chips').addEventListener('click', async e => {
  const b = e.target.closest('.pchip'); if (!b) return;
  const c = b.dataset.chip;
  if (c === 'payer') {
    const cyc = F.type === 'refund' ? ['fund', 'h', 'w'].concat(String(F.payer).indexOf('o:') === 0 ? [F.payer] : []) : payerCycle();
    let i = cyc.indexOf(F.payer), nx = cyc[(i + 1) % cyc.length];
    if (nx === '+') {
      const x = await dialog(`<h3>其他人付的</h3><p>例如爸媽先幫忙付，基金之後要還他們。</p><input name="nm" placeholder="名字，例如 爸媽" maxlength="10">${btns(['取消', ''], ['好', 'ok', 'primary'])}`);
      const nm = (x.vals.nm || '').trim().replace(/^o:/, '');
      nx = x.v === 'ok' && nm ? 'o:' + nm : 'fund';
    }
    F.payer = nx;
  } else if (c === 'owner') {
    const cyc = ['shared', me, other()]; F.owner = cyc[(cyc.indexOf(F.owner) + 1) % 3]; if (F.owner !== 'shared') F.big = false;
  } else if (c === 'big') F.big = !F.big;
  else if (c === 'month') { const m0 = ymOf(F.date), m1 = ymAdd(m0, -1); F.forMonth = F.forMonth === m0 ? m1 : m0; }
  else if (c === 'photos') { await photoDialog(); }
  else if (c === 'off') { await offDialog(); }
  else if (c === 'date') {
    const x = await dialog(`<h3>哪一天？</h3><input type="date" name="d" value="${F.date}" max="${today()}" data-focus="no">${btns(['取消', ''], ['今天', 'today'], ['好', 'ok', 'primary'])}`);
    if (x.v === 'today') F.date = today(); else if (x.v === 'ok' && /^\d{4}-\d\d-\d\d$/.test(x.vals.d)) F.date = x.vals.d;
    if (F.type === 'income') F.forMonth = ymOf(F.date);
  }
  renderCalc();
});
$('#delBtn').addEventListener('click', async () => {
  const o = Store.get(F.id); if (!o) return;
  const kids = o.type === 'expense' ? live().filter(r => r.type === 'refund' && r.refundOf === o.id) : [];
  const gone = new Set([o.id].concat(kids.map(k => k.id))), L0 = Money.ledger(recs()), L1 = Money.ledger(recs().filter(r => !gone.has(r.id)));
  const warn = Object.keys(Object.assign({}, L0.debts, L1.debts)).filter(p => (L1.debts[p] || 0) < 0 && (L1.debts[p] || 0) < (L0.debts[p] || 0))
    .map(p => `刪掉後，<b>${esc(N(p))}</b> 會變成欠基金 $${fmt(-(L1.debts[p] || 0))}（基金已經把這筆還給${esc(N(p))}了）。`).join('<br>');
  if (!await confirmBox('刪除這筆？', `${shortDate(o.date)} $${fmt(o.amount)} ${esc(o.note || '')}` + (kids.length ? `<br>連同它的 ${kids.length} 筆退款也會一起刪除。` : '') + (warn ? '<br>' + warn : '') + '<br>刪除後 5 秒內可以復原。', '刪除', true)) return;
  Store.remove(o.id); kids.forEach(k => Store.remove(k.id));
  closeCalc(0, true);
  toast(okIcon() + '刪掉了', { undo: () => { Store.restore(o.id); kids.forEach(k => Store.restore(k.id)); } });
});
$('#moreBtn').addEventListener('click', async () => {
  const opts = [[F.off > 0 ? '修改折扣' : '有折扣', 'off']].concat(F.id ? [['記一筆退款', 'refund'], ['複製成新的一筆', 'copy']] : [['拆成好幾筆（同一張發票）', 'split']]).concat(F.type === 'expense' && Sync.online() && (F.photos || []).length < 3 ? [['加收據照片（最多 3 張）', 'photo']] : []);
  const x = await dialog(`<h3>更多</h3>${opts.map(([l, v]) => `<button class="btn" data-v="${v}">${l}</button>`).join('')}${btns(['關閉', ''])}`);
  if (x.v === 'refund') {
    const o = Store.get(F.id);
    openCalc(Object.assign(blankForm('refund'), { type: 'refund', refundOf: o.id, payer: o.payer, note: '' }));
    localStorage.removeItem('hy_draft');
  } else if (x.v === 'copy') {
    const keep = Object.assign({}, F); F = Object.assign(blankForm(), { cat: keep.cat, expr: keep.expr, payer: keep.payer, owner: keep.owner, note: keep.note, big: keep.big }); renderCalc();
  } else if (x.v === 'split') splitDialog();
  else if (x.v === 'photo') addPhoto();
  else if (x.v === 'off') offDialog();
});
/* 折扣：記帳金額一律是實際付的錢，另外記下折了多少 */
async function offDialog() {
  const v = evaluate(F.expr);
  if (v <= 0) { toast('先輸入金額，再加折扣'); return; }
  const x = await dialog(`<h3>折扣</h3><p>記帳的金額會是<b>實際付的錢</b>，折了多少另外記下來。</p><input name="off" inputmode="numeric" placeholder="折了多少，例如 200" value="${F.off || ''}">` +
    `<button class="btn primary" data-v="orig">$${fmt(v)} 是原價，幫我扣掉</button><button class="btn" data-v="paid">$${fmt(v)} 已經是折扣後的錢</button>` +
    btns(['取消', ''], ...(F.off > 0 ? [['不算折扣', 'none', 'danger']] : [])));
  if (!x.v) return;
  if (x.v === 'none') { F.off = 0; renderCalc(); return; }
  const off = toInt(x.vals.off);
  if (off <= 0) { toast('折了多少要大於 0'); return; }
  if (x.v === 'orig') {
    if (off >= v) { toast('折扣不能比原價多'); return; }
    F.expr = String(v - off);
  }
  F.off = off; renderCalc();
  toast(`原價 $${fmt(evaluate(F.expr) + off)}，折扣 $${fmt(off)}，記 $${fmt(evaluate(F.expr))}`);
}
async function splitDialog() {
  const total = evaluate(F.expr);
  if (!F.cat || total <= 0) { toast('先選分類、輸入總金額，再拆'); return; }
  let rows = [{ amt: total, cat: F.cat, owner: F.owner }, { amt: 0, cat: F.cat, owner: F.owner === 'shared' ? me : 'shared' }];
  const ownerOpts = ['shared', 'h', 'w'];
  for (; ;) {
    const html = `<h3>拆帳・總共 $${fmt(total)}</h3><p>同一張發票裡，有共同也有個人的東西時用。</p>` +
      rows.map((r, i) => `<div class="splitrow"><input name="a${i}" inputmode="numeric" value="${r.amt || ''}" placeholder="金額"><select name="c${i}">${CATS.map(c => `<option value="${c.id}"${c.id === r.cat ? ' selected' : ''}>${c.n}</option>`).join('')}</select><select name="o${i}">${ownerOpts.map(o => `<option value="${o}"${o === r.owner ? ' selected' : ''}>${o === 'shared' ? '共同' : N(o)}</option>`).join('')}</select><button data-v="x${i}" aria-label="移除">✕</button></div>`).join('') +
      `<button class="btn" data-v="add">＋ 再加一行</button>` + btns(['取消', ''], ['拆好了', 'ok', 'primary']);
    const x = await dialog(html);
    rows = rows.map((r, i) => ({ amt: toInt(x.vals['a' + i]), cat: x.vals['c' + i] || r.cat, owner: x.vals['o' + i] || r.owner }));
    if (!x.v) return;
    if (x.v === 'add') { const used = rows.reduce((s, r) => s + r.amt, 0); rows.push({ amt: Math.max(0, total - used), cat: F.cat, owner: 'shared' }); continue; }
    if (x.v[0] === 'x') { rows.splice(+x.v.slice(1), 1); if (rows.length < 1) return; continue; }
    rows = rows.filter(r => r.amt > 0);
    const sum = rows.reduce((s, r) => s + r.amt, 0);
    if (sum !== total) { toast(`加起來是 $${fmt(sum)}，跟總金額 $${fmt(total)} 不一樣`); continue; }
    if (rows.length < 2) { toast('至少要拆成兩筆'); continue; }
    const g = Store.uid(), before = Game.balance(recs());
    const made = rows.map(r => Store.put({ kind: 'rec', type: 'expense', amount: r.amt, cat: r.cat, owner: r.owner, payer: F.payer, big: r.owner === 'shared' && F.big, date: F.date, note: F.note.trim(), group: g }));
    afterSave(`拆成 ${made.length} 筆 $${fmt(total)}`, before, () => made.forEach(d => Store.remove(d.id)));
    return;
  }
}
$('#saveBtn').addEventListener('click', save);
async function save() {
  const amt = evaluate(F.expr); if (amt <= 0) return;
  let f;
  const note = (F.note || '').trim();
  if (F.type === 'expense') f = { kind: 'rec', type: 'expense', amount: amt, cat: F.cat, payer: F.payer, owner: F.owner, big: F.owner === 'shared' && !!F.big, date: F.date, note, photos: (F.photos || []).slice(0, 3), off: F.off > 0 ? F.off : 0 };
  else if (F.type === 'income') {
    const L = Money.ledger(recs().filter(r => r.id !== F.id)), debt = F.payer === 'other' ? 0 : Math.max(0, L.debts[F.payer] || 0);
    f = { kind: 'rec', type: 'income', amount: amt, payer: F.payer, src: F.cat, settle: debt > 0 && F.settleOn ? debt : 0, forMonth: F.payer === 'other' ? '' : F.forMonth, date: F.date, note };
  } else f = { kind: 'rec', type: 'refund', amount: amt, refundOf: F.refundOf, to: F.payer, date: F.date, note };
  // 重複提醒
  if (!F.id) {
    const dup = live().find(r => r.type === f.type && +r.amount === amt && r.date === f.date && (r.cat || r.src) === (f.cat || f.src) && (r.note || '') === note);
    if (dup && !await confirmBox('好像記過了？', `${N(dup.by)} ${shortDate(dup.date)} 已經記了一筆一樣的 $${fmt(amt)}${note ? '（' + esc(note) + '）' : ''}。還要再記一次嗎？`, '再記一次')) return;
  }
  // 改了對方記的帳、而且牽涉到某人的個人開銷 → 請對方確認
  let proposal = false;
  if (F.id && F.type === 'expense') {
    const o = Store.get(F.id);
    if (o.by !== me && o.owner !== f.owner && (o.owner === o.by || f.owner === o.by)) { f.ownerProposal = f.owner; f.proposedBy = me; f.owner = o.owner; f.big = o.big; proposal = true; }
  }
  // 補記的日期比上次對帳早：問是不是那次找不到的差額，是的話自動調整校正
  let adjFix = null;
  if (!F.id) {
    const eff = f.type === 'expense' ? (f.payer === 'fund' ? -amt : 0) : f.type === 'income' ? amt : (f.to === 'fund' ? amt : 0);
    const adj = live().filter(r => r.type === 'adjust').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)[0];
    if (eff && adj && f.date < adj.date && Math.sign(adj.amount) === Math.sign(eff) && Math.abs(eff) <= Math.abs(adj.amount)) {
      if (await confirmBox('這筆是上次對帳的差額嗎？', `${shortDate(adj.date)} 對帳時記了一筆校正 ${money(adj.amount)}。如果這筆就是那時候找不到的帳，我會把校正改成 ${money(adj.amount - eff)}，郵局應有才不會重複算。`, '是，調整校正')) adjFix = { id: adj.id, old: adj.amount, amount: adj.amount - eff };
    }
  }
  const before = Game.balance(recs());
  let d, undo;
  if (adjFix) { if (adjFix.amount === 0) Store.remove(adjFix.id); else Store.put({ id: adjFix.id, amount: adjFix.amount }); }
  if (F.id) {
    const prev = F.prev; d = Store.put(Object.assign({ id: F.id }, f));
    undo = () => { const p = Object.assign({}, prev); delete p.version; delete p.updatedAt; delete p.updatedBy; Store.put(p); };
  } else {
    if (F.newId && !Store.get(F.newId)) f.id = F.newId;
    d = Store.put(f); const wid = F.wishId;
    if (wid) Store.put({ id: wid, done: true, doneRec: d.id, claim: '', doneAt: Date.now() });
    undo = () => { Store.remove(d.id); if (wid) Store.put({ id: wid, done: false, doneRec: '' }); if (adjFix) Store.put({ id: adjFix.id, amount: adjFix.old, deleted: false }); };
  }
  const label = F.type === 'income' ? '存款' : F.type === 'refund' ? '退款' : CAT[F.cat].n;
  afterSave((F.id ? '改好了！' : '記好了！') + `${label} $${fmt(amt)}` + (proposal ? `，已請${N(Store.get(F.id).by)}確認歸屬` : ''), before, undo);
}
function afterSave(msg, before, undo) {
  localStorage.removeItem('hy_draft');
  const r = $('#saveBtn').getBoundingClientRect();
  closeCalc(0, true);
  const gained = Game.balance(recs()) - before;
  if (gained > 0) flyCoins(r.left + r.width / 2, r.top + r.height / 2, Math.min(5, Math.ceil(gained / 4)), () => { Room.pulseCoin(); });
  setTimeout(() => Room.celebrate(), 260);
  setTimeout(() => toast(coinIcon() + esc(msg) + (gained > 0 ? `　金幣 +${gained}` : ''), { undo }), 180);
}
function flyCoins(x0, y0, n, done) {
  const ph = $('#phone').getBoundingClientRect(), t = $('#coinChip svg').getBoundingClientRect();
  const sx = x0 - ph.left, sy = y0 - ph.top, ex = t.left + t.width / 2 - ph.left, ey = t.top + t.height / 2 - ph.top;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div'); el.className = 'coinfly'; el.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><use href="#i-coin"/></svg>';
    $('#phone').appendChild(el);
    const ox = Math.random() * 60 - 30, cx = (sx + ex) / 2 + ox + 40, cy = Math.min(sy, ey) - (80 + Math.random() * 60), start = performance.now() + i * 90, dur = RM ? 300 : 720;
    const step = now => {
      let k = (now - start) / dur; if (k < 0) { el.style.transform = `translate(${sx}px,${sy}px) scale(0)`; return requestAnimationFrame(step); }
      k = Math.min(1, k); const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, u = 1 - e;
      const x = u * u * sx + 2 * u * e * cx + e * e * ex, y = u * u * sy + 2 * u * e * cy + e * e * ey, sc = k < .15 ? k / .15 : 1 - .35 * e;
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${(k * 540).toFixed(0)}deg)`;
      if (k < 1) requestAnimationFrame(step); else { el.remove(); if (i === n - 1) done(); }
    };
    requestAnimationFrame(step);
  }
}

/* ───────── 通用面板 ───────── */
let panelKind = '';
function openPanel(kind) {
  if (kind === 'budget' || kind === 'shop') practice(kind);
  if (Room.isZoomed()) Room.exitZoom();
  panelKind = kind; renderPanel(); $('#panelBody').scrollTop = 0; panelS.to(1);
}
function closePanel(vel) { panelS.to(0, vel); panelKind = ''; }
$('#panelClose').addEventListener('click', () => closePanel());
function renderPanel() {
  if (!panelKind) return;
  const fnc = { settle: panelSettle, fund: panelFund, settings: panelSettings, budget: panelBudget, tasks: panelTasks, shop: panelShop, event: panelEvent, gacha: panelGacha, pets: panelPets, badges: panelBadges, diary: panelDiary, cats: panelCats }[panelKind];
  if (fnc) fnc();
}

/* 結算 */
function panelSettle() {
  $('#panelTitle').textContent = '結算';
  const L = Money.ledger(recs()), ks = Object.keys(L.debts);
  let h = '<div class="group"><h3>基金和大家之間</h3>';
  if (!ks.length) h += '<p class="note2" style="padding-top:8px">都結清了，沒有人先墊錢。</p>';
  ks.sort((a, b) => (a === me ? -1 : 0) - (b === me ? -1 : 0)).forEach(p => {
    const v = L.debts[p];
    h += `<div class="dbt">${avatar(p)}<div class="tx">${v > 0 ? `基金欠 ${esc(N(p))}` : `${esc(N(p))} 先欠基金`}<br><b class="num">$${fmt(v)}</b></div><button class="pill" data-pay="${esc(p)}">${v > 0 ? '已還' : '已收到'}</button></div>`;
  });
  h += '</div><p class="note2">基金欠你們的錢，也可以在存款時直接抵掉，不用另外轉帳。</p>';
  h += `<div class="group"><h3>領現金</h3><p class="note2" style="padding-top:6px">從郵局領錢出來用，先記在那個人身上，之後拿收據記支出、或把沒用完的存回去。</p><button class="btn" data-cash="1">＋ 記一筆領現金</button></div>`;
  const hist = live().filter(r => r.type === 'repay' || r.type === 'cash').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 8);
  if (hist.length) h += `<div class="group"><h3>最近</h3>${hist.map(r => `<button class="btn" data-rec="${r.id}">${shortDate(r.date)}　${r.type === 'cash' ? '領現金給' + esc(N(r.who)) : r.dir === 'out' ? '基金還' + esc(N(r.who)) : esc(N(r.who)) + '還基金'}<span style="float:right" class="num">$${fmt(r.amount)}</span></button>`).join('')}</div>`;
  $('#panelBody').innerHTML = h;
}
async function payDialog(p) {
  const L = Money.ledger(recs()), v = L.debts[p] || 0; if (!v) return;
  const out = v > 0;
  const x = await dialog(`<h3>${out ? `基金還 ${esc(N(p))}` : `${esc(N(p))} 還基金`}</h3><p>${out ? '從郵局轉給' + esc(N(p)) : esc(N(p)) + '把錢存回郵局'}，金額可以只還一部分。</p><input name="a" inputmode="numeric" value="${Math.abs(v)}"><input type="date" name="d" value="${today()}" data-focus="no">${btns(['取消', ''], ['確認已還款', 'ok', 'primary'])}`);
  if (x.v !== 'ok') return;
  const a = toInt(x.vals.a); if (a <= 0) return;
  if (a > Math.abs(v) && !await confirmBox('比欠的還多', `欠 $${fmt(Math.abs(v))}，你填了 $${fmt(a)}。確定嗎？`)) return;
  const d = Store.put({ kind: 'rec', type: 'repay', amount: a, who: p, dir: out ? 'out' : 'in', date: x.vals.d || today(), note: '' });
  toast(okIcon() + `記好了：${out ? '基金還' + N(p) : N(p) + '還基金'} $${fmt(a)}`, { undo: () => Store.remove(d.id) });
}
async function cashDialog() {
  const x = await dialog(`<h3>領現金</h3><p>從郵局領出來、交給誰保管？</p><input name="a" inputmode="numeric" placeholder="金額"><select name="w" data-focus="no"><option value="${me}">${esc(N(me))}</option><option value="${other()}">${esc(N(other()))}</option></select><input type="date" name="d" value="${today()}" data-focus="no">${btns(['取消', ''], ['記下來', 'ok', 'primary'])}`);
  if (x.v !== 'ok') return; const a = toInt(x.vals.a); if (a <= 0) return;
  const d = Store.put({ kind: 'rec', type: 'cash', amount: a, who: x.vals.w, date: x.vals.d || today(), note: '' });
  toast(okIcon() + `記好了：領現金 $${fmt(a)}`, { undo: () => Store.remove(d.id) });
}
$('#panelBody').addEventListener('click', async e => {
  if (gameClick(e)) return;
  const t = e.target.closest('[data-pay],[data-cash],[data-rec],[data-act2],.toggle');
  if (!t) return;
  if (t.dataset.pay) payDialog(t.dataset.pay);
  else if (t.dataset.cash) cashDialog();
  else if (t.dataset.rec) { const r = Store.get(t.dataset.rec); if (r) { closePanel(); editRec(r); } }
  else if (t.dataset.act2) settingsAction(t.dataset.act2, t);
  else if (t.classList.contains('toggle')) settingsAction(t.dataset.tg, t);
});

/* 基金 */
function panelFund() {
  $('#panelTitle').textContent = '基金';
  const R = recs(), L = Money.ledger(R), rw = Money.runway(R, today(), L.usable), m = ymOf(today()), big = Money.dailyShared(R, m).big;
  let h = `<div class="group"><h3>現在</h3><div class="field"><span>基金可以用<small>郵局應有，扣掉基金欠大家的</small></span><b class="num" style="font-size:20px">${money(L.usable)}</b></div>
    <div class="field"><span>郵局應有</span><b class="num">${money(L.bank)}</b></div>
    <div class="field"><span>基金欠大家<small>${Object.keys(L.debts).filter(k => L.debts[k] > 0).map(k => esc(N(k)) + ' $' + fmt(L.debts[k])).join('、') || '沒有'}</small></span><b class="num">${money(L.owed)}</b></div>`;
  if (rw) h += `<p class="note2" style="padding-top:8px">照近 ${rw.basedOn} 個月的日常共同開銷（平均每月 $${fmt(rw.avg)}），基金還夠用約 <b>${rw.months >= 10 ? Math.round(rw.months) : rw.months.toFixed(1)}</b> 個月。一次性大筆不算在平均裡。</p>`;
  else h += `<p class="note2" style="padding-top:8px">用滿一個月後，這裡會告訴你們基金還夠用幾個月。</p>`;
  if (big) h += `<p class="note2">這個月的一次性大筆：$${fmt(big)}</p>`;
  h += `</div><div class="group"><h3>對帳</h3><p class="note2" style="padding-top:6px">看一下郵局存摺或網銀的餘額，填進來。如果跟 App 不一樣，可以記一筆校正。</p>
    <div class="field"><span>郵局存摺現在是</span><input type="number" inputmode="numeric" id="bankIn" placeholder="${L.bank}"></div><button class="btn" data-act2="reconcile">開始對帳</button></div>`;
  const deps = ['h', 'w'].map(p => [p, Money.deposit(R, S, p, m, L.debts)]).filter(x => x[1].target);
  if (deps.length) h += '<div class="group"><h3>這個月的存款</h3>' + deps.map(([p, dp]) => `<div class="dbt">${avatar(p)}<div class="tx">${esc(N(p))}　已存 <b class="num" style="font-size:15px">$${fmt(dp.done)}</b> / $${fmt(dp.target)}</div>${dp.reached ? '<span class="pill ghost">達標</span>' : ''}</div>`).join('') + '</div>';
  $('#panelBody').innerHTML = h;
}
async function reconcile() {
  const L = Money.ledger(recs()), v = $('#bankIn').value.trim();
  if (v === '') { toast('先填存摺上的金額'); return; }
  const bank = toInt(v), diff = bank - L.bank;
  if (diff === 0) { Store.put({ id: 'settings', lastReconcile: ymOf(today()) }); toast(okIcon() + '對得上，太棒了！'); renderPanel(); return; }
  const x = await dialog(`<h3>差了 $${fmt(diff)}</h3><p>存摺 $${fmt(bank)}，App 算的是 $${fmt(L.bank)}（${diff > 0 ? '存摺比較多' : '存摺比較少'}）。</p><p>可能有一筆忘了記，例如利息、手續費、或某筆支出。找不到的話，可以記一筆校正，讓 App 跟存摺一樣。</p>${btns(['我再找找', ''], ['記一筆校正', 'ok', 'primary'])}`);
  if (x.v !== 'ok') return;
  const d = Store.put({ kind: 'rec', type: 'adjust', amount: diff, bank, date: today(), note: diff > 0 ? '對帳：存摺比較多' : '對帳：存摺比較少' });
  Store.put({ id: 'settings', lastReconcile: ymOf(today()) });
  toast(okIcon() + '校正好了，跟存摺一樣了', { undo: () => Store.remove(d.id) });
}

/* 本月預算 */
function panelBudget() {
  $('#panelTitle').textContent = '本月預算';
  const m = ymOf(today()), B = Money.budget(recs(), S, today());
  let h = `<div class="group"><h3>${ymLabel(m)}</h3>
    <div class="field"><span>預算<small>只算日常共同開銷，一次性大筆另外算</small></span><input type="number" inputmode="numeric" id="budIn" value="${B.budget || ''}" placeholder="例如 40000"></div>
    <div class="field"><span>已用</span><b class="num">$${fmt(B.used)}（${B.pct}%）</b></div>
    <div class="field"><span>${B.left >= 0 ? '本月可用' : '已超出'}</span><b class="num">$${fmt(B.left)}</b></div>
    <div class="field"><span>每天可用<small>這個月還有 ${B.daysLeft} 天</small></span><b class="num">$${fmt(B.perDay)}</b></div>
    <div class="field"><span>一次性大筆</span><b class="num">$${fmt(B.big)}</b></div></div>
    <p class="note2">這裡改的是「這個月」的預算。之後每個月的預設，在設定裡改。</p>`;
  const byCat = {};
  live().forEach(r => { if (r.type === 'expense' && r.owner === 'shared' && !r.big && ymOf(r.date) === m) byCat[r.cat] = (byCat[r.cat] || 0) + +r.amount; else if (r.type === 'refund' && ymOf(r.date) === m) { const o = Store.get(r.refundOf); if (o && o.owner === 'shared' && !o.big) byCat[o.cat] = (byCat[o.cat] || 0) - r.amount; } });
  const ks = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]);
  const cb = S.catBudgets || {}, withB = CATS.filter(c => cb[c.id] || byCat[c.id]).sort((a, b) => (byCat[b.id] || 0) - (byCat[a.id] || 0));
  if (withB.length) h += `<div class="group"><h3>各分類</h3>${withB.map(c => { const u = byCat[c.id] || 0, b = cb[c.id] || 0, pc = b ? Math.round(u / b * 100) : 0;
    return `<div class="cbudget"><div class="cl"><span>${esc(c.n)}</span><span class="num">$${fmt(u)}${b ? ` / $${fmt(b)}` : ''}</span></div>${b ? `<div class="ctrack${pc > 100 ? ' over' : pc >= 80 ? ' warn' : ''}"><i style="width:${Math.min(100, pc)}%"></i></div><small class="${pc > 100 ? 'over' : pc >= 80 ? 'warn' : ''}">${pc > 100 ? `已超出 $${fmt(u - b)}・已用 ${pc}%` : `已用 ${pc}%`}</small>` : ''}</div>`; }).join('')}</div>`;
  h += `<div class="group"><h3>分類預算</h3><p class="note2" style="padding-top:6px">可以只設幾個重要的，沒設的只算在每月預算裡。統計頁有依實際花費的建議。</p>${CATS.map(c => `<div class="field"><span>${esc(c.n)}</span><input type="number" inputmode="numeric" data-cb="${c.id}" value="${cb[c.id] || ''}" placeholder="不設"></div>`).join('')}</div>`;
  $('#panelBody').innerHTML = h;
  $$('#panelBody [data-cb]').forEach(inp => inp.onchange = () => { const o = Object.assign({}, Store.settings().catBudgets || {}), v = toInt(inp.value); if (v > 0) o[inp.dataset.cb] = v; else delete o[inp.dataset.cb]; Store.put({ id: 'settings', catBudgets: o }); toast(okIcon() + '分類預算改好了'); });
  $('#budIn').onchange = e => { const v = toInt(e.target.value); const bs = Object.assign({}, Store.settings().budgets || {}); bs[m] = v; Store.put({ id: 'settings', budgets: bs }); toast(okIcon() + '這個月的預算改好了'); };
}

/* 設定 */
function panelSettings() {
  $('#panelTitle').textContent = '設定';
  const local = !Sync.online();
  const vac = !!(S.vacation && S.vacation.on), mail = !(S.mail && S.mail[me] === false);
  let h = `<div class="group"><h3>我們</h3>
    <div class="field">${avatar('h')}<span>名字</span><input type="text" data-set="names.h" value="${esc(N('h'))}" maxlength="8"></div>
    <div class="field">${avatar('w')}<span>名字</span><input type="text" data-set="names.w" value="${esc(N('w'))}" maxlength="8"></div></div>
  <div class="group"><h3>基金</h3>
    <div class="field"><span>基金的名字<small>例如：結婚基金、成家基金</small></span><input type="text" data-set="fundName" value="${esc(N('fund'))}" maxlength="8"></div>
    ${(S.funds || []).length ? `<p class="note2" style="padding-top:6px">以前的基金：${(S.funds || []).map(f => `${esc(f.name)}（${f.from}～${f.to}）`).join('、')}</p>` : ''}
    <button class="btn" data-act2="archive">封存這個基金、開一個新的</button></div>
  <div class="group"><h3>錢</h3>
    <div class="field"><span>每月預算<small>日常共同開銷，之後每個月的預設</small></span><input type="number" inputmode="numeric" data-set="budget" value="${S.budget || ''}"></div>
    <div class="field"><span>${esc(N('h'))} 每月存<small>存款目標</small></span><input type="number" inputmode="numeric" data-set="targets.h" value="${(S.targets || {}).h || ''}"></div>
    <div class="field"><span>${esc(N('w'))} 每月存<small>存款目標</small></span><input type="number" inputmode="numeric" data-set="targets.w" value="${(S.targets || {}).w || ''}"></div>
    <div class="field"><span>每月 15 號提醒信<small>還沒存到目標時寄 Gmail 給${esc(N(me))}</small></span><button class="toggle${mail ? ' on' : ''}" data-tg="mail" aria-label="提醒信"></button></div></div>
  <div class="group"><h3>寵物</h3>
    <div class="field"><span>名字</span><input type="text" data-set="pet.name" value="${esc((S.pet || {}).name || '')}" maxlength="8"></div>
    <div class="field"><span>我們幾點睡<small>晚上 7 點到這個時間，房間開燈；過了就熄燈，寵物回窩睡覺</small></span><input type="time" data-set="bedtime" value="${esc(S.bedtime || '23:30')}"></div>
    <button class="btn" data-play="pets">所有寵物、領養、圖鑑</button>
    <div class="field"><span>休假模式<small>出國、回娘家時打開，寵物的狀態先暫停（最多 14 天）</small></span><button class="toggle${vac ? ' on' : ''}" data-tg="vacation" aria-label="休假模式"></button></div></div>
  <div class="group"><h3>分類</h3><button class="btn" data-play="cats">新增、改名、排序分類</button></div>
  <div class="group"><h3>資料</h3>
    <button class="btn" data-act2="sync">同步狀態</button>
    ${local ? '' : '<button class="btn" data-act2="devices">登入的手機（可以登出其他手機）</button>'}
    <button class="btn" data-act2="export">匯出備份（JSON 檔）</button>
    ${local ? `<button class="btn" data-act2="switch">切換成 ${esc(N(other()))}（試用模式）</button>` : ''}
    <button class="btn warn" data-act2="logout">登出這支手機</button></div>
  <p class="note2">苰韻小金庫 ${CFG.VERSION || ''}${local ? '・試用模式：資料只存在這支手機' : ''}</p>`;
  $('#panelBody').innerHTML = h;
  $$('#panelBody [data-set]').forEach(inp => inp.onchange = () => {
    const path = inp.dataset.set.split('.'), v = inp.type === 'number' ? toInt(inp.value) : inp.value.trim();
    if (inp.type === 'time' && !v) { inp.value = S.bedtime || '23:30'; return; }
    if (inp.type !== 'number' && !v) { inp.value = path[0] === 'pet' ? S.pet.name : path[0] === 'fundName' ? N('fund') : N(path[1]); return; }
    const patch = {};
    if (path.length === 1) patch[path[0]] = v;
    else { patch[path[0]] = Object.assign({}, Store.settings()[path[0]] || {}); patch[path[0]][path[1]] = v; }
    Store.put(Object.assign({ id: 'settings' }, patch));
    toast(okIcon() + '改好了');
  });
}
async function archiveFund() {
  const L = Money.ledger(recs());
  const x = await dialog(`<h3>封存${esc(N('fund'))}</h3><p>以前的紀錄都會留著，明細和統計還看得到。郵局裡的錢（應有 $${fmt(L.bank)}）和大家之間的欠款，會一起帶到新的基金；寵物、金幣、房間都不變。</p><input name="n" placeholder="新基金的名字，例如 買房基金" maxlength="8">${btns(['取消', ''], ['封存並開新的', 'ok', 'primary'])}`);
  const nm = (x.vals.n || '').trim(); if (x.v !== 'ok' || !nm) return;
  const s0 = Store.settings(), funds = (s0.funds || []).concat([{ name: N('fund'), from: s0.fundStart || s0.start, to: today() }]);
  Store.put({ id: 'settings', funds, fundName: nm, fundStart: today() });
  toast(okIcon() + `「${esc(nm)}」開始了！`); renderPanel();
}
async function settingsAction(a, el) {
  if (a === 'archive') return archiveFund();
  if (a === 'reconcile') return reconcile();
  if (a === 'mail') {
    const on = !el.classList.contains('on'); const m = Object.assign({}, Store.settings().mail || {}); m[me] = on;
    Store.put({ id: 'settings', mail: m }); el.classList.toggle('on', on);
    if (Sync.online()) Sync.prefs({ mail: on }).catch(() => { });
    return;
  }
  if (a === 'vacation') {
    const on = !el.classList.contains('on');
    if (!on && S.vacation && S.vacation.at) Game.addEv(null, { t: 'vac', from: S.vacation.at, to: Date.now(), coins: 0 });
    Store.put({ id: 'settings', vacation: on ? { on: true, since: today(), at: Date.now(), stats: petStats(true) } : { on: false } });
    el.classList.toggle('on', on); toast(on ? heartIcon() + `${S.pet.name}會乖乖等你們回來` : heartIcon() + `歡迎回來！${S.pet.name}好想你們`);
    return;
  }
  if (a === 'export') {
    const blob = new Blob([Store.exportAll()], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = u; l.download = '小金庫備份-' + today() + '.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000);
    return;
  }
  if (a === 'sync') return syncDialog();
  if (a === 'switch') { await Sync.loginLocal(other()); location.reload(); return; }
  if (a === 'logout') {
    const n = Store.dirtyDocs().length;
    if (!await confirmBox('登出這支手機？', n && Sync.online() ? `還有 ${n} 筆還沒同步上去，登出後會留在這支手機，下次登入再傳。` : '資料還會留在這支手機。', '登出', true)) return;
    await Sync.logout(); location.reload(); return;
  }
  if (a === 'devices') {
    let j; try { j = await Sync.devices(); } catch (e) { toast('現在連不上，等一下再試'); return; }
    const list = (j.devices || []);
    const x = await dialog(`<h3>登入的手機</h3>${list.map(d => `<div class="dbt">${avatar(d.person)}<div class="tx">${esc(d.device || '手機')}${d.current ? '（這支）' : ''}<br><small>${d.last ? '最後同步 ' + new Date(d.last).toLocaleString('zh-TW') : ''}</small></div>${d.current ? '' : `<button class="pill ghost" data-v="r:${esc(d.id)}">登出</button>`}</div>`).join('') || '<p>只有這支</p>'}${btns(['關閉', ''])}`);
    if (x.v && x.v.indexOf('r:') === 0) { try { await Sync.revoke(x.v.slice(2)); toast(okIcon() + '那支手機已登出'); } catch (e) { toast('現在連不上，等一下再試'); } }
  }
}
async function syncDialog() {
  const local = !Sync.online(), n = Store.dirtyDocs().length, ls = Store.meta('lastSync');
  const st = { ok: '都同步好了', busy: '同步中…', pending: '有資料等著上傳', err: '剛剛連不上，會自動再試', offline: '沒有網路，有網路時會自動同步', auth: '要重新登入', idle: '' }[Sync.state()] || '';
  const x = await dialog(`<h3>${local ? '試用模式' : '同步'}</h3>${local ? '<p>資料只存在這支手機。設定好 Google 後端後，兩支手機就會自動同步。</p>' : `<p>${st}</p><p>還沒上傳：${n} 筆<br>上次同步：${ls ? new Date(ls).toLocaleString('zh-TW') : '還沒有'}</p>`}${btns(['關閉', ''], ...(local ? [] : [['現在同步', 'ok', 'primary']]))}`);
  if (x.v === 'ok') Sync.run();
  if (Sync.state() === 'auth') { await Sync.logout(); location.reload(); }
}

/* ───────── 首頁 ───────── */
function renderTop() {
  const B = Money.budget(recs(), S, today()), chipEl = $('#budgetChip');
  chipEl.classList.remove('warn', 'over'); $('#budSub').classList.remove('warn', 'over');
  if (!B.budget) { chipEl.querySelector('.lbl').textContent = '本月預算'; $('#budLeft').textContent = '還沒設定'; $('#budSub').textContent = ''; }
  else if (B.left >= 0) {
    chipEl.querySelector('.lbl').textContent = `本月可用・每天 $${fmt(B.perDay)}`; $('#budLeft').textContent = '$' + fmt(B.left);
    $('#budSub').textContent = `已用 ${B.pct}%`;
    if (B.pct >= 80) { chipEl.classList.add('warn'); $('#budSub').classList.add('warn'); }
  } else {
    chipEl.querySelector('.lbl').textContent = '本月預算'; $('#budLeft').textContent = '已超出 $' + fmt(-B.left);
    $('#budSub').textContent = `已用 ${B.pct}%`; chipEl.classList.add('over'); $('#budSub').classList.add('over');
  }
  setCoins(Game.balance(recs()));
  $('#avH').classList.toggle('me', me === 'h'); $('#avW').classList.toggle('me', me === 'w');
}
let coinShown = null;
function setCoins(v) {
  if (coinShown === null) { coinShown = v; $('#coinNum').textContent = fmt(v); return; }
  const from = coinShown, t0 = performance.now(); coinShown = v; if (from === v) return;
  const run = now => { const k = clamp((now - t0) / 600, 0, 1); $('#coinNum').textContent = fmt(Math.round(lerp(from, v, 1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(run); };
  setTimeout(() => requestAnimationFrame(run), 700);
}
function renderCards() {
  const R = recs(), L = Money.ledger(R), rw = Money.runway(R, today(), L.usable), td = today(), day = +td.slice(8), m = ymOf(td);
  let h = `<button class="card fund" data-card="fund"><h3>${esc(N('fund'))}可用</h3><b class="num">${money(L.usable)}</b><small>郵局應有 $${fmt(L.bank)}${rw ? `<br>還夠用約 ${rw.months >= 10 ? Math.round(rw.months) : rw.months.toFixed(1)} 個月` : ''}</small></button>`;
  const ks = Object.keys(L.debts).sort((a, b) => Math.abs(L.debts[b]) - Math.abs(L.debts[a]));
  h += `<button class="card settle" data-card="settle"><h3>結算</h3>` + (ks.length ? ks.slice(0, 3).map(p => `<div class="row2">${p === 'h' || p === 'w' ? `<img src="${AV[p]}" alt="">` : ''}<span>${L.debts[p] > 0 ? '基金欠' + esc(N(p)) : esc(N(p)) + '欠基金'}</span><b class="num${L.debts[p] < 0 ? ' neg' : ''}">$${fmt(L.debts[p])}</b></div>`).join('') : '<small>都結清了</small>') + `</button>`;
  const wide = [];
  // 待確認的歸屬
  live().filter(r => r.ownerProposal && r.proposedBy !== me && r.by === me).slice(0, 1).forEach(r =>
    wide.push(`<button class="card wide soft" data-prop="${r.id}"><div class="tx"><b>${esc(N(r.proposedBy))}</b>覺得「${esc(r.note || (CAT[r.cat] || CAT.other).n)}」$${fmt(r.amount)} 應該算<b>${r.ownerProposal === 'shared' ? '共同開銷' : esc(N(r.ownerProposal)) + '個人'}</b></div><span class="go">看看</span></button>`));
  // 15 號後的存款提醒
  if (day >= 15 && !(S.vacation && S.vacation.on)) {
    const dp = Money.deposit(R, S, me, m, L.debts);
    if (dp.target && !dp.reached && dp.need > 0) wide.push(`<button class="card wide" data-card="deposit"><div class="tx">這個月還要存 <b>$${fmt(dp.need)}</b> 就達標${dp.debt > 0 ? `<br><small>基金欠你的 $${fmt(dp.debt)} 存款時可以直接抵掉</small>` : ''}</div><span class="go">記存款</span></button>`);
  }
  // 月初對帳
  if (day <= 7 && S.lastReconcile !== m && S.start && S.start.slice(0, 7) !== m) wide.push(`<button class="card wide" data-card="fund"><div class="tx"><b>月初對帳</b><br><small>看一下郵局存摺，跟 App 對一下</small></div><span class="go">對帳</span></button>`);
  gameCards(wide, R, td, day, m);
  if (S.vacation && S.vacation.on) wide.push(`<button class="card wide soft" data-card="settings"><div class="tx">休假模式中，${esc(S.pet.name)}的狀態先暫停</div><span class="go">結束休假</span></button>`);
  h += wide.slice(0, 3).join('');
  $('#cards').innerHTML = h;
}
$('#cards').addEventListener('click', async e => {
  if (gameClick(e)) return;
  const c = e.target.closest('[data-card],[data-prop]'); if (!c) return;
  if (c.dataset.prop) return proposalDialog(Store.get(c.dataset.prop));
  const k = c.dataset.card;
  if (k === 'deposit') openCalc(Object.assign(blankForm('income'), { cat: '薪水' }));
  else openPanel(k);
});
async function proposalDialog(r) {
  if (!r) return;
  const x = await dialog(`<h3>這筆算誰的？</h3><p>${shortDate(r.date)}　${esc(r.note || (CAT[r.cat] || CAT.other).n)}　$${fmt(r.amount)}</p><p>你記成「${ownerLabel(r.owner)}」，${esc(N(r.proposedBy))}覺得應該是「${r.ownerProposal === 'shared' ? '共同開銷' : esc(N(r.ownerProposal)) + '個人的'}」。</p>${btns(['維持原本', 'no'], ['同意', 'ok', 'primary'])}`);
  if (x.v === 'ok') Store.put({ id: r.id, owner: r.ownerProposal, big: r.ownerProposal === 'shared' ? r.big : false, ownerProposal: null, proposedBy: null });
  else if (x.v === 'no') Store.put({ id: r.id, ownerProposal: null, proposedBy: null });
}
$('#budgetChip').addEventListener('click', () => openPanel('budget'));
$('#settingsBtn').addEventListener('click', () => openPanel('settings'));
$('#meBtn').addEventListener('click', syncDialog);
$('#plusBtn').addEventListener('click', () => openCalc());

/* ───────── 寵物狀態與解鎖 ───────── */
function bedMin() { const [h, m] = (S.bedtime || '23:30').split(':').map(Number); return h * 60 + m; }
let FEEDST = null;
function feedState() { FEEDST = Game.fullness(recs(), S, Date.now(), bedMin()); return FEEDST; }
function petStats(raw) {
  const F = feedState(), fullV = Math.round(F.v);
  if (!raw && S.vacation && S.vacation.on && S.vacation.stats) return Object.assign({}, S.vacation.stats, { full: fullV, tier: F.tier });
  const R = recs(), td = today(), d0 = new Date(td + 'T00:00:00');
  const since = d0.getTime() - 2 * 864e5, seen = {};
  let ev = 0;
  live().forEach(r => { if ((r.type === 'expense' || r.type === 'income' || r.type === 'refund') && !r.seed && r.createdAt >= since) { const k = r.group || r.id; if (!seen[k]) { seen[k] = 1; ev++; } } });
  const snacks = Store.all('ev').filter(e => e.t === 'snack' && e.createdAt >= d0.getTime()).reduce((s, e) => s + ((Game.ITEMS[e.item] || {}).food || 0), 0);
  const full = fullV;
  const B = Money.budget(R, S, td), last = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), elapsed = d0.getDate() / last * 100;
  let mood = B.budget ? clamp(Math.round(100 - Math.max(0, B.pct - elapsed) * 1.5), 15, 100) : 80;
  if (B.budget && B.pct > 100) mood = Math.min(mood, 35);
  if (Room.toys() > 0) mood = Math.min(100, mood + 5 * Math.min(2, Room.toys()));
  if (F.tier >= 1) mood = Math.max(mood, 80);   // 吃飽了心情不會往下掉
  const m = ymOf(td), L = Money.ledger(R);
  let tg = 0, dn = 0;
  ['h', 'w'].forEach(p => { const dp = Money.deposit(R, S, p, m, L.debts); tg += dp.target; dn += Math.min(dp.done, dp.target); });
  const prog = tg ? dn / tg : 1;
  const hp = Math.round(d0.getDate() < 15 ? 60 + 40 * prog : 30 + 70 * prog);
  return { full, mood, hp, tier: F.tier };
}
const TIERS = [null, { ic: '😋', n: '精神很好', b: '記帳金幣 +10%' }, { ic: '🌟', n: '吃得超飽', b: '記帳金幣 +20%・親密度每天 +5' }];
function fullHint(v) { return v >= 150 ? '吃得超飽' : v >= 100 ? '吃撐了' : v >= 80 ? '飽飽的' : v >= 30 ? '有點餓' : '很餓'; }
let lastPours = -1;
function renderFeed(st) {
  const F = FEEDST, v = st.full;
  $('#bar-full').style.setProperty('--v', Math.min(100, v) / 100);
  $('#bar-full2').style.setProperty('--v', Math.max(0, v - 100) / 100);
  $('#v-full').textContent = v + '%';
  const t = TIERS[st.tier], now = Date.now(), slot = Game.mealSlot(now);
  let btn, sub;
  if (slot) {
    const fb = Game.fedBy(today(), slot.id);
    const mine = fb[me], oth = fb[other()];
    sub = `${slot.n}時間・${esc(N('h'))} ${fb.h ? '✓' : '還沒餵'}・${esc(N('w'))} ${fb.w ? '✓' : '還沒餵'}`;
    btn = mine ? `<button class="mealbtn done" data-meal="1">這餐餵過了</button>` : `<button class="mealbtn" data-meal="1">🍚 餵${slot.n}</button>`;
    if (mine && !oth) sub += `・換${esc(N(other()))}來餵`;
  } else {
    const nx = Game.nextMeal(now);
    sub = `下一餐：${nx.tomorrow ? '明天' : ''}${nx.m.n} ${nx.m.from}:00`;
    btn = `<button class="mealbtn off" data-meal="1">🍚 餵飯</button>`;
  }
  $('#mealRow').innerHTML = `<div class="mtx"><b>${t ? `${t.ic} ${t.n}` : v < 30 ? '🥺 肚子好餓' : '🍽️ ' + fullHint(v)}</b><small>${t ? t.b + '・' : v < 30 ? '該餵飯或記帳了・' : ''}${sub}</small></div>${btn}`;
  // 碗：倒進飼料、寵物過去吃
  Room.setBowl(Game.bowlLevel(F, now));
  if (lastPours >= 0 && F.pours.length > lastPours) Room.eatAtBowl();
  lastPours = F.pours.length;
  const got = Game.feedRewards(F, recs());
  if (got > 0) Room.pulseCoin();
}
function feedMeal() {
  const st = petStats(), r = Game.feedMeal(me, Date.now(), st.full);
  if (r.err === 'time') { toast(`還沒到吃飯時間，下一餐是${r.next.tomorrow ? '明天' : ''}${r.next.m.n} ${r.next.m.from}:00`); return; }
  if (r.err === 'done') { const ob = Game.fedBy(today(), r.m.id)[other()]; toast(ob ? `這餐你們兩個都餵過了，等下一餐` : `這餐你餵過了，換${esc(N(other()))}來餵`); return; }
  if (r.err === 'full') { toast(`${esc(curPet().name)}肚子撐了，等等再餵`); return; }
  practice('meal');
  toast(`🍚 ${esc(N(me))} 餵了${r.m.n}，飽足 +${Game.FEED.meal}%`);
  renderPet();
}
function renderPet() {
  if (!S || !S.pet) return;
  const R = recs(), td = today(), act = Money.activity(R, td), st = petStats(), P = curPet(), stg = Game.stage(P, td);
  ['mood', 'hp'].forEach(k => { $('#bar-' + k).style.setProperty('--v', st[k] / 100); $('#v-' + k).textContent = st[k]; });
  renderFeed(st);
  const coins = Money.coins(R).total, lv = 1 + Math.floor(Math.sqrt(coins / 100));
  const days = Math.max(1, Math.round((new Date(td) - new Date(P.born || td)) / 864e5) + 1);
  $('#petName').textContent = P.name; $('#petLv').textContent = 'Lv.' + lv;
  $('#petSub').innerHTML = `${esc(Game.labelOf(P.species))}・${P.evo ? esc(Game.EVO[P.evo].n) : stg.n}・陪你們第 ${days} 天<span class="feed">今天 ${esc(N('h'))} 記 ${act.today.h} 次・${esc(N('w'))} ${act.today.w} 次${act.streak > 1 ? `・連續 ${act.streak} 天` : ''}</span>`;
  $('#intNum').textContent = act.totalDays * 5 + Game.playDays() * 5 + Game.superDayCount() * 5 + Math.min(50, Math.floor(coins / 20));
  const nm = P.name, L = {};
  // 摸摸、抱抱：兩人累積記帳次數達到就永久解鎖
  if (act.total < 3) L.pet = `兩人再記 ${3 - act.total} 筆（累積），就能摸摸${nm}`;
  if (act.total < 8) L.hug = `兩人再記 ${8 - act.total} 筆（累積），就能抱抱${nm}`;
  if (!act.today.h || !act.today.w) L.play = `等${N(!act.today.h ? 'h' : 'w')}今天也記一筆，就能一起玩`;
  if (act.streak < 3) L.walk = `再連續記帳 ${3 - act.streak} 天，就能帶${nm}出門散步`;
  // 洗澡打扮：近 7 天日常共同開銷沒有超過每日預算 ×7
  const bud = (S.budgets && S.budgets[ymOf(td)]) || S.budget || 0, d0 = new Date(td + 'T00:00:00');
  const perDay = bud / new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const from = Money.localDay(d0.getTime() - 6 * 864e5);
  let wk = 0; live().forEach(r => { if (r.type === 'expense' && r.owner === 'shared' && !r.big && r.date >= from && r.date <= td) wk += +r.amount; });
  if (!bud || wk > perDay * 7 || act.totalDays < 1) L.dress = bud ? `這 7 天沒超支，就能幫${nm}洗澡打扮` : '設定每月預算後，7 天沒超支就能洗澡打扮';
  const inv = Game.inventory(), sn = ['sn_cookie', 'sn_fish', 'sn_paste'].reduce((s, k) => s + Math.max(0, inv[k] || 0), 0);
  L.snackHint = sn ? `還有 ${sn} 份零食` : '吃飽飽';
  Room.setLocks(L);
  Room.setLow(!(S.vacation && S.vacation.on) && (st.full < 30 || st.mood < 40 || st.hp < 40));
}

/* ───────── 明細 ───────── */
let LM = ymOf(today()), LF = 'all', LQ = '';
const FILTERS = [['all', '全部'], ['shared', '共同'], ['mine', '我的個人'], ['fund', '基金付的'], ['adv', '有人墊'], ['big', '一次性大筆'], ['income', '存款'], ['move', '還錢・領現金']];
function renderList() {
  $('#mTitle').textContent = ymLabel(LM);
  $('#filters').innerHTML = FILTERS.map(([k, n]) => `<button class="fchip${LF === k ? ' on' : ''}" data-f="${k}">${n}</button>`).join('');
  const all = live(), byId = {}; all.forEach(r => byId[r.id] = r);
  const inM = all.filter(r => ymOf(r.date) === LM);
  const hidden = r => (r.type === 'expense' && r.owner === other()) || (r.type === 'refund' && byId[r.refundOf] && byId[r.refundOf].owner === other());
  // 摘要
  let shared = 0, dep = 0, mine = 0, priv = 0;
  inM.forEach(r => {
    const o = r.type === 'refund' ? byId[r.refundOf] : r, sgn = r.type === 'refund' ? -1 : 1;
    if ((r.type === 'expense' || r.type === 'refund') && o) { if (o.owner === 'shared') shared += sgn * r.amount; else if (o.owner === me) mine += sgn * r.amount; else if (o.owner === other()) priv += sgn * r.amount; }
    if (r.type === 'income') dep += +r.amount;
  });
  $('#mSum').innerHTML = `<div><span>共同支出</span><b class="num">$${fmt(shared)}</b></div><div><span>存進基金</span><b class="num">$${fmt(dep)}</b></div><div><span>我的個人</span><b class="num">$${fmt(mine)}</b></div>`;
  $('#mPrivate').innerHTML = priv ? `<div class="private">${avatar(other())}${esc(N(other()))}的個人開銷<b class="num">$${fmt(priv)}</b></div>` : '';
  const q = LQ.trim().toLowerCase();
  const list = inM.filter(r => !hidden(r)).filter(r => {
    const o = r.type === 'refund' ? byId[r.refundOf] || {} : r;
    switch (LF) {
      case 'shared': if (!((r.type === 'expense' || r.type === 'refund') && o.owner === 'shared')) return false; break;
      case 'mine': if (!((r.type === 'expense' || r.type === 'refund') && o.owner === me)) return false; break;
      case 'fund': if (!(r.type === 'expense' && r.payer === 'fund')) return false; break;
      case 'adv': if (!(r.type === 'expense' && r.payer !== 'fund' && r.owner === 'shared')) return false; break;
      case 'big': if (!(r.type === 'expense' && r.big)) return false; break;
      case 'income': if (r.type !== 'income') return false; break;
      case 'move': if (!(r.type === 'repay' || r.type === 'cash' || r.type === 'adjust')) return false; break;
    }
    if (!q) return true;
    const hay = [r.note, r.amount, (CAT[r.cat] || {}).n, r.src, N(r.payer), N(r.by), r.ownerProposal ? '待確認' : '', +r.off > 0 ? '折扣' : ''].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  if (!list.length) { $('#mList').innerHTML = `<div class="empty">${q || LF !== 'all' ? '找不到符合的紀錄' : '這個月還沒有紀錄<br>按下面的＋記第一筆吧'}</div>`; return; }
  const days = {}; list.forEach(r => (days[r.date] = days[r.date] || []).push(r));
  $('#mList').innerHTML = Object.keys(days).map(d => {
    const dsum = days[d].reduce((s, r) => s + (r.type === 'expense' && r.owner === 'shared' ? +r.amount : 0), 0);
    return `<div class="day"><h4><span>${shortDate(d)}</span><span>${dsum ? '共同 $' + fmt(dsum) : ''}</span></h4><div class="rows">${days[d].map(r => recRow(r, byId)).join('')}</div></div>`;
  }).join('') + '<div style="height:20px"></div>';
}
function recRow(r, byId) {
  let ic, title, sub = '', amt = '$' + fmt(r.amount), cls = '';
  if (r.type === 'expense') {
    ic = CAT[r.cat] || CAT.other; title = r.note || ic.n;
    const pay = r.payer === 'fund' ? '基金付' : r.payer === r.owner ? N(r.payer) + '自己付' : N(r.payer) + '先墊';
    sub = `${r.note && !r.priv ? ic.n + '・' : ''}${pay}・${r.owner === 'shared' ? '共同' : N(r.owner) + '個人'}`;
    if (r.payer !== 'fund' && r.owner === 'shared') sub += `<span class="tag2 adv">基金要還${esc(N(r.payer))}</span>`;
    if (r.payer === 'fund' && r.owner !== 'shared') sub += `<span class="tag2 loan">${esc(N(r.owner))}要還基金</span>`;
    if (r.big) sub += '<span class="tag2 big">大筆</span>';
    if (r.group) sub += '<span class="tag2 mine">拆帳</span>';
    if (+r.off > 0) sub += `<span class="tag2 off">折扣 $${fmt(r.off)}・原價 $${fmt(+r.amount + +r.off)}</span>`;
    if (r.ownerProposal) sub += '<span class="tag2 loan">待確認</span>';
    const rf = live().filter(x => x.type === 'refund' && x.refundOf === r.id).reduce((s, x) => s + +x.amount, 0);
    if (rf) sub += `<span class="tag2 adv">退 $${fmt(rf)}</span>`;
  } else if (r.type === 'income') {
    ic = TYPE_IC.income; title = (r.payer === 'other' ? (r.note || r.src || '存款') : `${N(r.payer)}存款`); amt = '+$' + fmt(r.amount); cls = 'in';
    sub = [r.src, r.payer !== 'other' && r.note ? r.note : '', r.settle ? `抵掉欠款 $${fmt(r.settle)}` : '', r.forMonth && r.forMonth !== ymOf(r.date) ? `算 ${+r.forMonth.slice(5)} 月` : ''].filter(Boolean).join('・');
  } else if (r.type === 'refund') {
    const o = byId[r.refundOf]; ic = TYPE_IC.refund; title = '退款' + (o ? '：' + (o.note || (CAT[o.cat] || CAT.other).n) : ''); amt = '+$' + fmt(r.amount); cls = 'in';
    sub = `退到${N(r.to)}${r.note ? '・' + r.note : ''}`;
  } else if (r.type === 'repay') { ic = TYPE_IC.repay; title = r.dir === 'out' ? `基金還${N(r.who)}` : `${N(r.who)}還基金`; sub = r.note || ''; cls = 'muted'; }
  else if (r.type === 'cash') { ic = TYPE_IC.cash; title = `領現金給${N(r.who)}`; sub = r.note || ''; cls = 'muted'; }
  else { ic = TYPE_IC.adjust; title = '對帳校正'; amt = (r.amount < 0 ? '−$' : '+$') + fmt(r.amount); sub = r.note || ''; cls = 'muted'; }
  const who = r.by === 'h' || r.by === 'w' ? `<img src="${AV[r.by]}" alt="">` : '';
  return `<button class="rec" data-id="${r.id}"><span class="ic" style="--bg:${ic.bg};--fg:${ic.fg}"><svg viewBox="0 0 24 24">${ic.ic}</svg>${who}</span><span class="t"><b>${esc(title)}</b><small>${sub.replace(/^([^<]*)/, m => esc(m))}</small></span><span class="a num ${cls}">${amt}</span></button>`;
}
$('#mPrev').addEventListener('click', () => { LM = ymAdd(LM, -1); renderList(); });
$('#mNext').addEventListener('click', () => { LM = ymAdd(LM, 1); renderList(); });
$('#filters').addEventListener('click', e => { const b = e.target.closest('.fchip'); if (b) { LF = b.dataset.f; renderList(); } });
$('#q').addEventListener('input', e => { LQ = e.target.value; renderList(); if (LQ.trim()) practice('search'); });
$('#mList').addEventListener('click', e => { const b = e.target.closest('.rec'); if (b) { const r = Store.get(b.dataset.id); if (r) editRec(r); } });

/* ───────── 待買清單 ───────── */
function renderWish() {
  const ws = Store.all('wish');
  const open = ws.filter(w => !w.done).sort((a, b) => a.createdAt - b.createdAt);
  const done = ws.filter(w => w.done && Date.now() - (w.doneAt || w.updatedAt) < 30 * 864e5).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const row = w => {
    const cl = w.claim ? (w.claim === me ? '<button class="claim mine" data-claim="' + w.id + '">我去買</button>' : `<span class="claim">${esc(N(w.claim))}去買</span>`) : `<button class="claim" data-claim="${w.id}" style="background:#F3EBDD;color:var(--ink2)">我去買</button>`;
    return `<div class="wish${w.done ? ' done' : ''}"><button class="chk" data-done="${w.id}" aria-label="買到了"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
      <button class="nm" data-edit="${w.id}" style="text-align:left">${esc(w.name)}<small>${(CAT[w.cat] || CAT.other).n}・${esc(N(w.by))}加的</small></button>${w.qty > 1 ? `<span class="qty">×${w.qty}</span>` : ''}${w.done ? '' : cl}</div>`;
  };
  $('#wishList').innerHTML = (open.map(row).join('') || '<div class="empty" style="padding:24px">都買齊了！</div>') + (done.length ? done.map(row).join('') : '');
}
function addWish() {
  const v = $('#wishIn').value.trim(); if (!v) return;
  const m = v.match(/^(.*?)\s*[x×*＊]\s*(\d+)$/), name = (m ? m[1] : v).trim(), qty = m ? +m[2] : 1;
  const guess = /椅|桌|櫃|床|架子|沙發|燈/.test(name) ? 'furniture' : /爐|機|冰箱|電視|吹風|鍋/.test(name) ? 'appliance' : 'daily';
  Store.put({ kind: 'wish', name, qty, cat: guess, claim: '', done: false });
  $('#wishIn').value = ''; toast(okIcon() + `加進待買：${name}`);
}
$('#wishAdd').addEventListener('click', addWish);
$('#wishIn').addEventListener('keydown', e => { if (e.key === 'Enter') addWish(); });
$('#wishList').addEventListener('click', async e => {
  const c = e.target.closest('[data-claim],[data-done],[data-edit]'); if (!c) return;
  if (c.dataset.claim) { const w = Store.get(c.dataset.claim); Store.put({ id: w.id, claim: w.claim === me ? '' : me }); if (w.claim !== me) toast(okIcon() + `${N(other())}會看到你要去買${w.name}`); return; }
  if (c.dataset.done) {
    const w = Store.get(c.dataset.done);
    if (w.done) { Store.put({ id: w.id, done: false }); return; }
    openCalc(Object.assign(blankForm('expense'), { cat: w.cat || 'daily', note: w.name + (w.qty > 1 ? ' ×' + w.qty : ''), payer: 'fund', wishId: w.id, noteOpen: true }));
    localStorage.removeItem('hy_draft');
    return;
  }
  if (c.dataset.edit) {
    const w = Store.get(c.dataset.edit);
    const x = await dialog(`<h3>待買</h3><input name="n" value="${esc(w.name)}" maxlength="40"><div class="row"><input name="q" type="number" inputmode="numeric" value="${w.qty || 1}" min="1" data-focus="no" style="flex:1"><select name="c" data-focus="no" style="flex:2">${CATS.map(k => `<option value="${k.id}"${k.id === w.cat ? ' selected' : ''}>${k.n}</option>`).join('')}</select></div>${btns(['刪除', 'del', 'danger'], ['取消', ''], ['好', 'ok', 'primary'])}`);
    if (x.v === 'ok') Store.put({ id: w.id, name: (x.vals.n || w.name).trim() || w.name, qty: Math.max(1, toInt(x.vals.q) || 1), cat: x.vals.c });
    else if (x.v === 'del') { Store.remove(w.id); toast(okIcon() + '刪掉了', { undo: () => Store.restore(w.id) }); }
  }
});

/* ───────── 遊戲：寵物清單、房間、任務、商店、扭蛋、徽章、日記、佈置 ───────── */
const GI = Game.ITEMS;
let ROOM = localStorage.getItem('hy_room') || 'main', DECOR_ON = false, roomKey = '';
const savedNow = () => Money.savedSince(recs(), S.start || '0000');
const roomsOpen = () => Game.roomsOpen(savedNow());
function petList() {
  const td = today();
  return Game.activePets(S).map(p => ({ id: p.id, species: p.species, name: p.name, wear: p.wear || '', evoWear: p.evo ? Game.EVO[p.evo].wear : '', scale: Game.stage(p, td).scale }));
}
function curPet() { const ps = Game.pets(S), id = Room.current && Room.current(); return ps.find(p => p.id === id) || ps[0]; }
const petImg = sp => { const e = MAN && (MAN[sp + '/sit-open'] || MAN[sp + '/sit-front']); return e ? 'assets/sprites/' + e.a : ''; };
const coinsNow = () => Game.balance(recs());

/* 每次重畫時：房間、寵物、節日、回娘家、成就、進化 */
let achBusy = false;
const practice = k => Game.practice(k, me, today());
function gameTick() {
  Game.markLogin(me, today());
  if (!roomsOpen().some(r => r.id === ROOM)) ROOM = 'main';
  const d = Store.get('room-' + ROOM), k = ROOM + ':' + (d ? d.version : 0);
  if (!DECOR_ON && k !== roomKey) { roomKey = k; Room.setLayout(Game.layout(ROOM)); }
  Room.setRoomArt((Game.ROOMS.find(r => r.id === ROOM) || Game.ROOMS[0]).art, Game.geomOf(ROOM));
  if (Store.get('ach-streak100') && Game.hasArt('monster') && !Game.pets(S).some(p => p.species === 'monster')) { Game.adopt('monster', '金庫小怪獸', 'gacha'); setTimeout(() => { Room.celebrate(true); toast('👾 金庫小怪獸出現了！牠搬進你們家了', { ms: 4000 }); }, 1200); }
  Game.pets(S).forEach(p => Game.decideEvo(p, recs(), S, today()));
  Room.setPets(petList()); Room.setBedtime(S.bedtime || '23:30');
  const fe = Game.festival(today(), S); Room.setFestival(fe ? fe.decor : '');
  if (fe && localStorage.getItem('hy_fest') !== today()) { localStorage.setItem('hy_fest', today()); setTimeout(() => { Room.celebrate(true); toast(heartIcon() + esc(fe.msg), { ms: 4000 }); }, 900); }
  const aw = Game.awayState(recs(), S, Date.now()); Room.setAway(aw.away);
  const evNow = Game.currentEvent(today()), eb = $('#playbar .evbtn');
  if (eb) {
    eb.style.display = evNow ? '' : 'none';
    if (evNow) { const st = Game.eventStamps(evNow, recs(), today()), left = st.prac.filter(x => !x[me]).length; eb.querySelector('.evic').textContent = evNow.ic; const bd = eb.querySelector('.bdg'); bd.textContent = left || ''; bd.style.display = left ? '' : 'none'; }
    if (evNow && !localStorage.getItem('hy_tour_' + evNow.id) && !tourOn && VIEW === 'room' && !DECOR_ON && panelS.t === 0 && calcS.t === 0) setTimeout(() => startTour(evNow), 1200);
  }
  const pb = $('#playbar'); if (pb) { const T = Game.tasks(recs(), today()), n = T.daily.concat(T.weekly).filter(t => t.done && !t.claimed).length + (T.ticketReady ? 1 : 0); const b = pb.querySelector('[data-play="tasks"] .bdg'); b.textContent = n || ''; b.style.display = n ? '' : 'none'; }
  const evGot = Game.checkEvent(recs(), today());
  evGot.forEach((k, i) => setTimeout(() => { toast(`🎁 活動限定：拿到「${esc(GI[k].n)}」！${GI[k].t === 'wear' ? '到寵物換裝' : '到佈置放進房間'}`, { ms: 3800 }); Room.celebrate(true); }, 600 + i * 4000));
  if (!achBusy) { achBusy = true; setTimeout(() => { achBusy = false; const got = Game.checkAch(recs(), S); got.forEach((a, i) => setTimeout(() => { toast(`${a.ic} 拿到徽章「${esc(a.n)}」　金幣 +${a.coins}`, { ms: 3200 }); Room.pulseCoin(); }, i * 3400)); }, 1500); }
}

/* 首頁卡片：零消費打卡、上個月回顧、花太多提醒、回娘家、節日 */
function gameCards(wide, R, td, day, m) {
  const ev = Game.currentEvent(td);
  if (ev) {
    const st = Game.eventStamps(ev, R, td), nx = ev.rewards.find(r => st.total < r[0]);
    const left = st.prac.filter(x => !x[me]);
    wide.unshift(`<button class="card wide event" data-play="event"><div class="tx"><b>${ev.ic} ${esc(ev.n)}</b>・已集 <b class="num">${st.total}</b> 章<br><small>${left.length ? `你還有 ${left.length} 個練習沒做：${left.slice(0, 2).map(x => esc(x.n)).join('、')}${left.length > 2 ? '…' : ''}` : nx ? `再 ${nx[0] - st.total} 章拿「${esc(GI[nx[1]].n)}」` : '限定獎勵全部拿到了！'}</small></div><span class="go">${left.length ? '去練習' : '看進度'}</span></button>`);
  }
  const aw = Game.awayState(R, S, Date.now());
  if (aw.away) wide.unshift(`<button class="card wide soft" data-play="away"><div class="tx"><b>${esc(S.pet.name)}回娘家了</b><br><small>兩人加起來再記 ${aw.need} 筆，牠就會回來</small></div><span class="go">記一筆</span></button>`);
  const z = Game.zeroState(R, me, td, new Date().getHours());
  if (z.can) wide.push(`<button class="card wide" data-play="zero"><div class="tx"><b>今天零消費？</b><br><small>今天都沒花錢的話，打個卡拿 ${Game.ZERO_COINS} 金幣</small></div><span class="go">打卡</span></button>`);
  const pm = ymAdd(m, -1);
  if (day <= 7 && S.start && S.start.slice(0, 7) <= pm && !localStorage.getItem('hy_rev_' + pm)) {
    const rv = Stats.review(R, S, pm);
    wide.push(`<button class="card wide" data-play="review"><div class="tx"><b>${+pm.slice(5)} 月回顧</b><br><small>共同開銷 $${fmt(rv.shared)}${rv.budget ? (rv.shared <= rv.budget ? '，沒超過預算' : `，超過預算 $${fmt(rv.shared - rv.budget)}`) : ''}${rv.top ? `・最多是${esc((CAT[rv.top] || CAT.other).n)}` : ''}</small></div><span class="go">看看</span></button>`);
  }
  Stats.anomalies(R, m).filter(a => !localStorage.getItem('hy_an_' + m + a.cat)).slice(0, 1).forEach(a =>
    wide.push(`<button class="card wide soft" data-play="anom" data-cat="${esc(a.cat)}"><div class="tx">這個月<b>${esc((CAT[a.cat] || CAT.other).n)}</b>比平常多花 ${a.pct}%<br><small>近幾個月平均 $${fmt(a.avg)}，這個月 $${fmt(a.cur)}</small></div><span class="go">知道了</span></button>`));
}

/* 所有 data-play 的按鈕都在這裡處理 */
function goPractice(id) {
  closePanel();
  setTimeout(() => {
    if (id === 'exp' || id === 'note') { setView('room'); openCalc(); if (id === 'note') setTimeout(() => toast(penIcW() + '選分類、輸入金額，再在備註寫這筆是做什麼的'), 500); }
    else if (id === 'dep') { setView('room'); openCalc(Object.assign(blankForm('income'), { cat: '薪水' })); }
    else if (id === 'wish') { setView('wish'); setTimeout(() => $('#wishIn').focus(), 300); }
    else if (id === 'search') { setView('list'); setTimeout(() => { $('#q').focus(); toast('在搜尋框打一個字試試看，例如「午餐」'); }, 300); }
    else if (id === 'stats') setView('stats');
    else if (id === 'budget') { setView('room'); openPanel('budget'); }
    else if (id === 'pet') { setView('room'); Room.zoomPet(); setTimeout(() => toast(heartIcon() + '按下面的「摸摸」，或用手指在牠身上滑一滑'), 700); }
    else if (id === 'wear') { setView('room'); wardrobe(curPet()); }
    else if (id === 'decor') { startDecor(); toast('點一件家具，按住拖到別的地方'); }
    else if (id === 'task') openPanel('tasks');
    else if (id === 'shop') openPanel('shop');
  }, 350);
}
function gameClick(e) {
  const go = e.target.closest('[data-go],[data-tour]');
  if (go) { if (go.dataset.go) goPractice(go.dataset.go); else { closePanel(); const ev = Game.currentEvent(today()); setTimeout(() => startTour(ev), 400); } return true; }
  const b = e.target.closest('[data-play],[data-claim2],[data-buy],[data-wear],[data-pet],[data-adopt],[data-dex],[data-diary],[data-cat2],[data-shoptab],[data-spin]');
  if (!b) return false;
  const pl = b.dataset.play;
  if (pl) {
    if (pl === 'zero') { Game.zeroCheckin(me, today()); toast(`🐷 零消費打卡！金幣 +${Game.ZERO_COINS}<br><small>今天之後如果又記了支出，打卡會自動取消</small>`, { ms: 3500 }); Room.celebrate(); Room.pulseCoin(); return true; }
    if (pl === 'review') { const pm = ymAdd(ymOf(today()), -1); localStorage.setItem('hy_rev_' + pm, '1'); reviewDialog(pm); renderCards(); return true; }
    if (pl === 'anom') { localStorage.setItem('hy_an_' + ymOf(today()) + b.dataset.cat, '1'); renderCards(); return true; }
    if (pl === 'away') { openCalc(); return true; }
    if (pl === 'decor') { startDecor(); return true; }
    if (pl === 'room') { roomDialog(); return true; }
    openPanel(pl); return true;
  }
  if (b.dataset.claim2) {
    const T = Game.tasks(recs(), today());
    if (b.dataset.claim2 === 'ticket') { if (T.ticketReady) { Game.addEv(T.ticketId, { t: 'ticket', week: T.week, coins: 0 }); toast('🎟️ 這週任務全部完成，拿到一張扭蛋券！'); Room.celebrate(true); } renderPanel(); return true; }
    const t = T.daily.concat(T.weekly).find(x => x.id === b.dataset.claim2);
    if (t && Game.claim(t)) { practice('task'); toast(coinIcon() + `任務完成！金幣 +${t.coins}` + (t.gift ? `，還拿到${esc(GI[t.gift].n)}` : '')); Room.pulseCoin(); Room.celebrate(); }
    renderPanel(); return true;
  }
  if (b.dataset.shoptab) { SHOPTAB = b.dataset.shoptab; renderPanel(); return true; }
  if (b.dataset.buy) { buyDialog(b.dataset.buy); return true; }
  if (b.dataset.spin) { spin(b.dataset.spin === 'ticket'); return true; }
  if (b.dataset.pet) { petDialog(b.dataset.pet); return true; }
  if (b.dataset.adopt) { adoptDialog(); return true; }
  if (b.dataset.dex) { toast(b.dataset.dex); return true; }
  if (b.dataset.diary) { diaryImage(b.dataset.diary); return true; }
  if (b.dataset.cat2) { catAction(b.dataset.cat2); return true; }
  if (b.dataset.wear) { return true; }
  return false;
}
$('#playbar').addEventListener('click', e => { gameClick(e); });
$('#mealRow').addEventListener('click', e => { if (e.target.closest('[data-meal]')) feedMeal(); });
$('#petMore').addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (!b) return; const k = b.dataset.pm; if (k === 'wear') wardrobe(curPet()); else openPanel(k); });

/* 零食：有買零食就用掉一份 */
function onPetAct(id, pid) {
  if (id === 'pet') practice('pet');
  if (id === 'hug' || id === 'play' || id === 'walk') {
    const b = Game.petBuff(id, today());
    if (b) setTimeout(() => { toast((b.item ? '🎁 ' : heartIcon()) + esc(b.msg), { ms: 3200 }); Room.pulseCoin(); }, id === 'walk' ? 2600 : 900);
    return;
  }
  if (id !== 'snack') return;
  const inv = Game.inventory(), sn = ['sn_cookie', 'sn_fish', 'sn_paste'].find(k => (inv[k] || 0) > 0);
  if (!sn) return true;
  Game.addEv(null, { t: 'snack', item: sn, pet: pid, coins: 0 });
  Room.feed(pid, GI[sn].n);
  return false;
}

/* 上個月回顧 */
async function reviewDialog(pm) {
  const rv = Stats.review(recs(), S, pm), sg = Stats.suggestions(recs(), ymOf(today()));
  let h = `<h3>${+pm.slice(5)} 月回顧</h3><p>日常共同開銷 <b>$${fmt(rv.shared)}</b>${rv.budget ? `（預算 $${fmt(rv.budget)}，${rv.shared <= rv.budget ? '沒有超過，很棒！' : `多了 $${fmt(rv.shared - rv.budget)}`}）` : ''}${rv.big ? `<br>一次性大筆 $${fmt(rv.big)}` : ''}${rv.top ? `<br>花最多的是${esc((CAT[rv.top] || CAT.other).n)}（$${fmt(rv.topAmt)}）` : ''}</p>`;
  h += `<p>存款：${esc(N('h'))} $${fmt(rv.dep.h)}・${esc(N('w'))} $${fmt(rv.dep.w)}</p>`;
  if (sg.list.length) h += `<p>建議預算（近 ${sg.n} 個月平均）：<br>${sg.list.slice(0, 5).map(x => `${esc((CAT[x.cat] || CAT.other).n)} $${fmt(x.sug)}`).join('、')}</p>`;
  const x = await dialog(h + btns(['關閉', ''], ['看統計', 'ok', 'primary']));
  if (x.v === 'ok') setView('stats');
}

/* ───────── 任務 ───────── */
function taskRow(t) {
  const pc = Math.round(t.v / t.goal * 100);
  return `<div class="task${t.claimed ? ' got' : ''}"><div class="tx"><b>${esc(t.n)}</b><div class="ctrack"><i style="width:${pc}%"></i></div><small>${t.v} / ${t.goal}${t.gift ? `・送${esc(GI[t.gift].n)}` : ''}</small></div>${t.claimed ? '<span class="pill ghost">已領</span>' : t.done ? `<button class="pill" data-claim2="${t.id}">領 ${t.coins}</button>` : `<span class="coinamt">${coinIcon()}${t.coins}</span>`}</div>`;
}
function panelTasks() {
  $('#panelTitle').textContent = '任務';
  const T = Game.tasks(recs(), today()), z = Game.zeroState(recs(), me, today(), new Date().getHours());
  let h = `<div class="group"><h3>今天<small>　半夜 12 點換新</small></h3>${T.daily.map(taskRow).join('')}</div>`;
  h += `<div class="group"><h3>這週<small>　週一換新・兩個都完成送一張扭蛋券</small></h3>${T.weekly.map(taskRow).join('')}`;
  h += T.ticketGot ? '<p class="note2">這週的扭蛋券已經領了 🎟️</p>' : T.ticketReady ? '<button class="btn primary" data-claim2="ticket">🎟️ 領扭蛋券</button>' : '';
  h += `</div><div class="group"><h3>零消費打卡</h3><p class="note2" style="padding-top:6px">晚上 8 點以後，今天都沒花錢就可以打卡（每人各自打）。之後又記了今天的支出，打卡會自動取消。</p>${z.done ? '<p class="note2">今天已經打卡了 🐷</p>' : z.canceled ? '<p class="note2">今天有記支出，打卡取消了</p>' : z.can ? `<button class="btn primary" data-play="zero">打卡（+${Game.ZERO_COINS} 金幣）</button>` : '<p class="note2">晚上 8 點後再來</p>'}</div>`;
  h += `<button class="btn" data-play="badges">徽章牆</button>`;
  $('#panelBody').innerHTML = h;
}

/* ───────── 商店 ───────── */
/* ───────── 新手教學（活動開始第一次打開時自動出現，可以跳過、可以重看） ───────── */
let tourOn = false, tourI = 0, tourSteps = [];
function tourStepsFor(ev) {
  const nm = ev ? ev.n : '小金庫';
  return [
    { t: `${ev ? ev.ic + ' ' : ''}${esc(nm)}開始了！`, d: ev ? '這次活動不用金幣：每天打開 App、把每個功能玩過一次就能集章，換限定的服飾和家具。我帶你們看一圈，大概 1 分鐘。' : '帶你看一圈 App 的每個地方，大概 1 分鐘。', first: true },
    { el: '#plusBtn', t: '記一筆', d: '花錢、存錢都從這裡記。記的時候在備註寫上用途，之後看明細才知道錢花去哪。' },
    { el: '#budgetChip', t: '本月可用', d: '這個月的日常共同開銷還能花多少、每天大概能花多少。點開可以設分類預算。' },
    { el: '#nav [data-view="list"]', t: '明細', d: '每一筆帳都在這裡，可以換月份、用上面的搜尋找某一筆，點一筆可以修改。' },
    { el: '#nav [data-view="wish"]', t: '待買清單', d: '要買的東西先記在這，誰要去買按「我去買」；買到了點左邊的圓圈，會直接打開記一筆。' },
    { el: '#nav [data-view="stats"]', t: '統計', d: '每個月花在哪裡、跟上個月比、兩人各自存了多少，都在這裡。' },
    { el: '#playbar', t: '遊戲的按鈕', d: '任務、商店、扭蛋、佈置房間、所有寵物都在左上角。記帳拿到的金幣可以在商店買家具。' },
    { el: '#room', t: '寵物的房間', d: '點寵物可以摸摸、抱抱、餵零食、換裝；點地板牠會走過去；兩指撐開可以放大看房間。' },
    { el: ev ? '#playbar .evbtn' : '#settingsBtn', t: ev ? '活動進度' : '設定', d: ev ? '這裡看集了幾個章、還有哪些練習沒做，每一項都有「去做」直接帶你過去。數字是你還差幾個。' : '名字、預算、分類都在這裡改。', last: true }
  ];
}
function startTour(ev) {
  if (tourOn) return;
  if (Room.isZoomed()) Room.exitZoom(); if (panelS.t > 0) closePanel(); if (calcS.t > 0) closeCalc(); if (VIEW !== 'room') setView('room');
  tourSteps = tourStepsFor(ev); tourI = 0; tourOn = true; tourEv = ev;
  $('#tour').classList.add('on'); showTourStep();
}
let tourEv = null;
function endTour() {
  tourOn = false; $('#tour').classList.remove('on');
  if (tourEv) localStorage.setItem('hy_tour_' + tourEv.id, '1');
}
function showTourStep() {
  const s = tourSteps[tourI], hole = $('#tourHole'), bub = $('#tourBubble'), ph = $('#phone').getBoundingClientRect();
  const el = s.el && $(s.el), vis = el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
  if (vis) {
    const r = el.getBoundingClientRect(), pad = 6;
    Object.assign(hole.style, { display: 'block', left: (r.left - ph.left - pad) + 'px', top: (r.top - ph.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    const below = r.top - ph.top < ph.height * .55;
    bub.style.top = below ? (r.bottom - ph.top + 14) + 'px' : ''; bub.style.bottom = below ? '' : (ph.bottom - r.top + 14) + 'px';
    bub.classList.remove('center');
  } else {
    hole.style.display = 'none'; bub.style.top = ''; bub.style.bottom = ''; bub.classList.add('center');
  }
  bub.innerHTML = `<small>${tourI + 1} / ${tourSteps.length}</small><h3>${s.t}</h3><p>${s.d}</p><div class="tbtns"><button data-tb="skip" class="skip">跳過教學</button>${tourI > 0 ? '<button data-tb="prev">上一步</button>' : ''}<button data-tb="next" class="primary">${s.last ? '完成' : s.first ? '開始' : '下一步'}</button></div>`;
}
$('#tour').addEventListener('click', e => {
  const b = e.target.closest('[data-tb]'); if (!b) return;
  const a = b.dataset.tb;
  if (a === 'skip') { endTour(); toast('之後可以在活動畫面「再看一次新手教學」'); return; }
  if (a === 'prev') { tourI = Math.max(0, tourI - 1); showTourStep(); return; }
  if (tourI >= tourSteps.length - 1) { endTour(); if (tourEv) toast(`${tourEv.ic} 開始集章吧！左上角「活動」看還有哪些練習`); return; }
  tourI++; showTourStep();
});

/* ───────── 活動（集章卡） ───────── */
function panelEvent() {
  const td = today(), ev = Game.currentEvent(td);
  if (!ev) { const nx = Game.nextEvent(td); $('#panelTitle').textContent = '活動'; $('#panelBody').innerHTML = `<div class="empty">現在沒有活動。${nx ? `<br>下一個是「${esc(nx.n)}」，${+nx.from.slice(5, 7)}/${+nx.from.slice(8)} 開始。` : ''}</div>`; return; }
  const st = Game.eventStamps(ev, recs(), td), t = st.today, inv = Game.inventory();
  $('#panelTitle').textContent = ev.ic + ' ' + ev.n;
  const mark = (ok, p) => `<span class="pk${ok ? ' on' : ''}">${avatar(p)}</span>`;
  let h = `<p class="note2" style="padding-top:4px">${+ev.from.slice(5, 7)}/${+ev.from.slice(8)}～${+ev.to.slice(5, 7)}/${+ev.to.slice(8)}・這次活動是為了一起養成每天打開 App 的習慣、把每個功能都玩過一次。不用金幣，拿到的東西只有活動期間拿得到，拿到就永遠是你們的。</p>`;
  h += `<div class="group"><h3>每天登入</h3>
    <div class="task"><div class="tx"><b>今天打開 App</b><small>有人打開 1 章，兩個人都打開再 1 章</small></div>${mark(t && t.h, 'h')}${mark(t && t.w, 'w')}</div></div>`;
  const mine = st.prac.filter(x => x[me]).length, order = st.prac.slice().sort((a, b) => (a[me] ? 1 : 0) - (b[me] ? 1 : 0));
  h += `<div class="group"><h3>操作練習・你做完 ${mine} / ${st.prac.length}<small>　每人做完一個 1 章，還沒做的排在前面</small></h3>${order.map(x => `<div class="task${x[me] ? ' got' : ''}"><div class="tx"><b>${esc(x.n)}</b><small>${esc(x.how)}</small></div>${x[me] ? '' : `<button class="pill" data-go="${x.id}">去做</button>`}${mark(x.h, 'h')}${mark(x.w, 'w')}</div>`).join('')}</div>
    <button class="btn" data-tour="1">再看一次新手教學</button>`;
  h += `<div class="group"><h3>獎勵・已集 ${st.total} 章</h3><div class="evtrack">${ev.rewards.map(([n, k]) => { const got = st.total >= n; return `<div class="evr${got ? ' got' : ''}"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(GI[k].n)}</b><small>${got ? '已拿到' : n + ' 章'}</small></div>`; }).join('')}</div></div>`;
  h += `<div class="group"><h3>登入集章卡</h3><div class="stamps">${st.days.map(d => `<div class="sd${d.date === td ? ' today' : ''}"><small>${+d.date.slice(8)}</small><span>${'●'.repeat(d.n)}${'○'.repeat(2 - d.n)}</span></div>`).join('')}</div></div>`;
  $('#panelBody').innerHTML = h;
}
let SHOPTAB = 'furn';
function panelShop() {
  $('#panelTitle').textContent = '商店';
  const inv = Game.inventory(), bal = coinsNow();
  const keys = Object.keys(GI).filter(k => Game.shopTab(k) === SHOPTAB && (SHOPTAB !== 'event' || GI[k].art || GI[k].t === 'wear'));
  if (SHOPTAB === 'event') {
    const inv0 = Game.inventory(), ev = Game.currentEvent(today()) || Game.nextEvent(today());
    $('#panelBody').innerHTML = `<div class="filters">${Game.SHOP_TABS.map(([k, n]) => `<button class="fchip${SHOPTAB === k ? ' on' : ''}" data-shoptab="${k}">${n}</button>`).join('')}</div>
      <p class="note2" style="padding-top:6px">活動限定的東西不用金幣，活動期間集章就拿得到${ev ? `（${esc(ev.n)}：${+ev.from.slice(5, 7)}/${+ev.from.slice(8)} 開始）` : ''}。</p>
      <div class="shopgrid">${keys.map(k => `<button class="sitem${(inv0[k] || 0) > 0 ? ' owned' : ''}" data-play="event"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(GI[k].n)}</b><small>${(inv0[k] || 0) > 0 ? '已擁有' : GI[k].limited === 'xmas' ? '聖誕節活動' : '過年活動'}</small></button>`).join('')}</div>`;
    return;
  }
  let h = `<div class="shopbar"><span class="coinamt big">${coinIcon()}<b class="num">${fmt(bal)}</b></span><span class="note2">金幣只從遊戲裡拿，跟真的錢無關</span></div>`;
  h += `<div class="filters">${Game.SHOP_TABS.map(([k, n]) => `<button class="fchip${SHOPTAB === k ? ' on' : ''}" data-shoptab="${k}">${n}</button>`).join('')}</div>`;
  h += `<div class="shopgrid">${keys.map(k => { const it = GI[k], n = inv[k] || 0, one = it.t === 'wear' || it.t === 'wallp' || it.t === 'floorp';
    return `<button class="sitem${one && n ? ' owned' : ''}" data-buy="${k}"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(it.n)}</b><span class="coinamt">${one && n ? '已擁有' : coinIcon() + it.price}</span>${!one && n ? `<small>有 ${n} 個</small>` : ''}</button>`; }).join('')}</div>`;
  h += `<p class="note2">買來的家具和裝飾，按房間左上角的「佈置」放進房間。零食在寵物特寫按「零食」餵。</p>`;
  $('#panelBody').innerHTML = h;
}
async function buyDialog(k) {
  const it = GI[k], bal = coinsNow(), one = it.t === 'wear' || it.t === 'wallp' || it.t === 'floorp';
  if (one && Game.owns(k)) { if (it.t === 'wear') wardrobe(curPet()); else toast('已經有了，到佈置裡換上'); return; }
  if (bal < it.price) { toast(`金幣不夠，還差 ${it.price - bal}。記帳、做任務都能拿金幣`); return; }
  const x = await dialog(`<div class="buypic">${Game.itemIcon(k)}</div><h3>${esc(it.n)}</h3><p>${coinIcon()} ${it.price} 金幣（現在有 ${fmt(bal)}）</p>${btns(['再想想', ''], ['買', 'ok', 'primary'])}`);
  if (x.v !== 'ok') return;
  Game.buy(k); Room.pulseCoin(); toast(okIcon() + `買了${it.n}！`);
  if (it.t === 'wear') { const p = curPet(); if (await confirmBox(`現在幫${esc(p.name)}戴上？`, '', '戴上')) { Game.savePet(p, { wear: k }); } }
  else if (it.t === 'snack') { }
  else if (await confirmBox('現在放進房間？', '會打開佈置模式，可以拖到喜歡的位置。', '去佈置')) { closePanel(); startDecor(k); return; }
  renderPanel();
}

/* ───────── 扭蛋 ───────── */
function panelGacha() {
  $('#panelTitle').textContent = '扭蛋';
  const bal = coinsNow(), tk = Game.tickets();
  let h = `<div class="gacha"><div class="gball">🎰</div><div class="shopbar"><span class="coinamt big">${coinIcon()}<b class="num">${fmt(bal)}</b></span><span class="coinamt big">🎟️ <b class="num">${tk}</b></span></div>
    <button class="btn primary" data-spin="coins"${bal < Game.GACHA_COST ? ' disabled' : ''}>轉一次（${Game.GACHA_COST} 金幣）</button>
    ${tk ? '<button class="btn" data-spin="ticket">用扭蛋券轉一次</button>' : '<p class="note2">一週的任務全部完成，會送一張免費扭蛋券。</p>'}</div>`;
  h += `<div class="group"><h3>機率</h3>${Game.ODDS.map(([k, p, n]) => `<div class="field"><span>${n}</span><b class="num">${p}%</b></div>`).join('')}<p class="note2" style="padding-top:6px">重複的配件或壁紙地板會換成金幣；稀有寵物都收集到了會換 300 金幣。完全不用真的錢。</p></div>`;
  $('#panelBody').innerHTML = h;
}
async function spin(useTicket) {
  if (!useTicket && coinsNow() < Game.GACHA_COST) { toast('金幣不夠'); return; }
  if (useTicket && !Game.tickets()) return;
  const pr = Game.gacha(S, useTicket);
  Room.pulseCoin();
  let pic = '', name = '';
  if (pr.type === 'pet') { pic = `<img src="${petImg(pr.key)}" alt="">`; name = `稀有寵物：${Game.labelOf(pr.key)}！`; Room.celebrate(true); }
  else if (pr.type === 'item') { pic = Game.itemIcon(pr.key); name = GI[pr.key].n; }
  else { pic = `<svg viewBox="0 0 24 24"><use href="#i-coin"/></svg>`; name = pr.dup ? `重複了，換成 ${pr.coins} 金幣` : `${pr.coins} 金幣`; }
  await dialog(`<div class="buypic pop">${pic}</div><h3>${esc(name)}</h3>${pr.type === 'pet' ? `<p>已經加進寵物清單，可以在「寵物」裡幫牠取名字、帶進房間。</p>` : pr.type === 'item' && GI[pr.key].t !== 'wear' ? '<p>到「佈置」把它放進房間吧。</p>' : ''}${btns(['好', 'ok', 'primary'])}`);
  renderPanel();
}

/* ───────── 寵物、領養、圖鑑、換裝 ───────── */
function panelPets() {
  $('#panelTitle').textContent = '寵物';
  const ps = Game.pets(S), td = today(), sl = Game.adoptSlots(recs(), S), act = ps.filter(p => p.active).length;
  let h = `<div class="group"><h3>我們家的寵物<small>　房間裡最多 3 隻</small></h3>${ps.map(p => { const st = Game.stage(p, td);
    return `<button class="petrow" data-pet="${p.id}"><img src="${petImg(p.species)}" alt=""><div class="tx"><b>${esc(p.name)}</b><small>${esc(Game.labelOf(p.species))}・${p.evo ? esc(Game.EVO[p.evo].n) : st.n}${st.next ? `（再 ${st.next} 天長大）` : ''}</small></div><span class="pill ${p.active ? '' : 'ghost'}">${p.active ? '在房間' : '在圖鑑'}</span></button>`; }).join('')}</div>`;
  const pct = Math.min(100, Math.round((sl.saved % 50000) / 500));
  h += `<div class="group"><h3>領養</h3><p class="note2" style="padding-top:6px">開始用 App 之後兩人每多存 $50,000，就可以領養一隻（長輩給的不算）。</p>
    <div class="ctrack"><i style="width:${pct}%"></i></div><p class="note2">已存 $${fmt(sl.saved)}，下一隻在 $${fmt(sl.next)}</p>
    ${sl.left > 0 ? `<button class="btn primary" data-adopt="1">領養一隻（還可以領 ${sl.left} 隻）</button>` : ''}</div>`;
  const owned = {}; ps.forEach(p => owned[p.species] = 1);
  h += `<div class="group"><h3>圖鑑</h3><div class="dex">${Game.SPECIES.map(([sp, n]) => `<button class="dx${owned[sp] ? '' : ' no'}" data-dex="${owned[sp] ? esc(n) : '還沒遇到，扭蛋或領養就有機會'}"><img src="${petImg(sp)}" alt=""><small>${owned[sp] ? esc(n) : '？？？'}</small></button>`).join('')}${Game.rareReady().concat(Game.hasArt('monster') ? [['monster', '金庫小怪獸']] : []).map(([sp, n]) => `<button class="dx${owned[sp] ? '' : ' no'} rare" data-dex="${owned[sp] ? esc(n) : sp === 'monster' ? '連續記帳 100 天就會出現' : '稀有品種，扭蛋才拿得到'}"><img src="${petImg(sp)}" alt=""><small>${owned[sp] ? esc(n) : '稀有'}</small></button>`).join('')}${Game.future().map(n => `<button class="dx soon" data-dex="${esc(n)}還在畫，之後會加進來"><span>？</span><small>即將登場</small></button>`).join('')}</div></div>`;
  $('#panelBody').innerHTML = h;
}
async function petDialog(id) {
  const p = Game.pets(S).find(x => x.id === id); if (!p) return;
  const act = Game.pets(S).filter(x => x.active).length;
  const x = await dialog(`<div class="buypic"><img src="${petImg(p.species)}" alt=""></div><h3>${esc(p.name)}</h3><input name="nm" value="${esc(p.name)}" maxlength="8" data-focus="no">
    ${btns(['關閉', ''], ['換裝', 'wear'], ...(p.main ? [] : [[p.active ? '先放圖鑑' : '帶進房間', 'act']]), ['改名字', 'ok', 'primary'])}`);
  if (x.v === 'ok') { const nm = (x.vals.nm || '').trim(); if (nm) { Game.savePet(p, { name: nm }); toast(okIcon() + '改好了'); } }
  if (x.v === 'wear') wardrobe(p);
  if (x.v === 'act') { if (!p.active && act >= 3) { toast('房間裡已經有 3 隻了，先讓一隻去圖鑑休息'); return; } Game.savePet(p, { active: !p.active }); }
}
async function adoptDialog() {
  let pick = 'cat';
  const x = await dialog(`<h3>領養一隻</h3><div class="petgrid small">${Game.SPECIES.map(([sp, n]) => `<label class="petopt"><input type="radio" name="sp" value="${sp}"${sp === pick ? ' checked' : ''}><img src="${petImg(sp)}" alt="">${esc(n.replace(/（.*/, ''))}</label>`).join('')}</div><input name="nm" placeholder="幫牠取個名字" maxlength="8" data-focus="no">${btns(['取消', ''], ['就是牠了', 'ok', 'primary'])}`);
  if (x.v !== 'ok') return;
  const sp = ($('#mbox input[name=sp]:checked') || {}).value || x.vals.sp || pick;
  const chosen = [...document.querySelectorAll('#mbox input[name=sp]')].find(i => i.checked);
  const species = chosen ? chosen.value : sp, nm = (x.vals.nm || '').trim() || Game.labelOf(species);
  Game.adopt(species, nm, 'adopt'); toast(heartIcon() + `歡迎${esc(nm)}加入！`); Room.celebrate(true);
}
async function wardrobe(p) {
  const inv = Game.inventory(), ws = Object.keys(GI).filter(k => GI[k].t === 'wear' && !GI[k].evo && (inv[k] || 0) > 0);
  if (!ws.length) { toast('還沒有穿戴的東西，商店有賣領巾、蝴蝶結、小帽子'); return; }
  const x = await dialog(`<h3>幫${esc(p.name)}換裝</h3><div class="shopgrid">${ws.map(k => `<button class="sitem${p.wear === k ? ' owned' : ''}" data-v="${k}"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(GI[k].n)}</b></button>`).join('')}<button class="sitem" data-v="none"><span class="pic">✕</span><b>不戴</b></button></div>${p.evo ? `<p class="note2">${esc(Game.EVO[p.evo].n)}的${esc(GI[Game.EVO[p.evo].wear].n)}會一直戴著。</p>` : ''}${btns(['關閉', ''])}`);
  if (!x.v) return;
  Game.savePet(p, { wear: x.v === 'none' ? '' : x.v }); practice('wear'); toast(heartIcon() + `${p.name}換好了！`);
}

/* ───────── 徽章牆 ───────── */
function panelBadges() {
  $('#panelTitle').textContent = '徽章牆';
  const bs = Game.badges(), n = bs.filter(b => b.got).length;
  $('#panelBody').innerHTML = `<p class="note2">拿到 ${n} / ${bs.length} 個</p><div class="badges">${bs.map(b => `<div class="bd${b.got ? '' : ' no'}"><span>${b.ic}</span><b>${esc(b.n)}</b><small>${esc(b.d)}</small>${b.got ? `<em>${new Date(b.at).getMonth() + 1}/${new Date(b.at).getDate()}</em>` : `<em>${coinIcon()}${b.coins}</em>`}</div>`).join('')}</div>`;
}

/* ───────── 寵物日記 ───────── */
function diaryMonths() {
  const out = [], td = today(), start = (S.start || td).slice(0, 7), last = new Date(+td.slice(0, 4), +td.slice(5, 7), 0).getDate();
  let m = start; const end = +td.slice(8) === last ? ymOf(td) : ymAdd(ymOf(td), -1);
  while (m <= end) { out.push(m); m = ymAdd(m, 1); }
  return out.reverse();
}
function panelDiary() {
  const p = curPet();
  $('#panelTitle').textContent = p.name + '的日記本';
  const ms = diaryMonths();
  if (!ms.length) { $('#panelBody').innerHTML = `<div class="empty">${esc(p.name)}會在每個月的最後一天寫日記。<br>到時候再來看看吧！</div>`; return; }
  $('#panelBody').innerHTML = ms.map(m => { const d = Game.diary(recs(), S, m, p.name); return `<div class="group diary"><h3>${ymLabel(m)}</h3>${d.lines.map(l => `<p>${esc(l)}</p>`).join('')}<button class="pill ghost" data-diary="${m}">存成圖片</button></div>`; }).join('');
}
async function diaryImage(m) {
  const p = curPet(), d = Game.diary(recs(), S, m, p.name), W = 1080, pad = 80, c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = '44px sans-serif';
  const wrap = t => { const out = []; let line = ''; for (const ch of t) { if (x.measureText(line + ch).width > W - pad * 2) { out.push(line); line = ch; } else line += ch; } if (line) out.push(line); return out; };
  const lines = []; d.lines.forEach(l => { wrap(l).forEach(z => lines.push(z)); lines.push(''); });
  c.width = W; c.height = 420 + lines.length * 64;
  x.fillStyle = '#FBF3E4'; x.fillRect(0, 0, W, c.height);
  x.fillStyle = '#F4B948'; x.fillRect(0, 0, W, 16);
  const im = new Image(); im.src = petImg(p.species);
  await new Promise(r => { im.onload = r; im.onerror = r; });
  if (im.naturalWidth) x.drawImage(im, W - pad - 180, 60, 180, 180 * im.naturalHeight / im.naturalWidth);
  x.fillStyle = '#4A3B33'; x.font = 'bold 64px sans-serif'; x.fillText(p.name + '的日記', pad, 140);
  x.fillStyle = '#8E7A6B'; x.font = '40px sans-serif'; x.fillText(ymLabel(m), pad, 200);
  x.fillStyle = '#4A3B33'; x.font = '44px sans-serif';
  lines.forEach((l, i) => x.fillText(l, pad, 320 + i * 64));
  x.fillStyle = '#BBA998'; x.font = '32px sans-serif'; x.fillText('苰韻小金庫', pad, c.height - 50);
  c.toBlob(async blob => {
    const file = new File([blob], p.name + '的日記-' + m + '.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { return; }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  }, 'image/png');
}

/* ───────── 分類管理 ───────── */
function panelCats() {
  $('#panelTitle').textContent = '分類';
  const cfg = S.cats || {}, isCustom = id => (cfg.custom || []).some(c => c.id === id);
  $('#panelBody').innerHTML = `<div class="group"><h3>改名、排序<small>　改名不影響以前的帳</small></h3>${CATS.map((c, i) => `<div class="field catrow"><span class="ic" style="--bg:${c.bg};--fg:${c.fg}"><svg viewBox="0 0 24 24">${c.ic}</svg></span><input type="text" data-cn="${c.id}" value="${esc(c.n)}" maxlength="8">${c.id === 'other' ? '' : `<button class="rbtn" data-cat2="up:${c.id}" aria-label="往上"${i === 0 ? ' disabled' : ''}>↑</button><button class="rbtn" data-cat2="down:${c.id}" aria-label="往下"${i >= CATS.length - 2 ? ' disabled' : ''}>↓</button>`}${isCustom(c.id) ? `<button class="rbtn" data-cat2="del:${c.id}" aria-label="刪除">✕</button>` : ''}</div>`).join('')}</div>
    <button class="btn primary" data-cat2="add">＋ 新增分類</button>`;
  $$('#panelBody [data-cn]').forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (!v) { inp.value = CAT[inp.dataset.cn].n; return; } const c = Object.assign({}, Store.settings().cats || {}); c.names = Object.assign({}, c.names || {}); c.names[inp.dataset.cn] = v; Store.put({ id: 'settings', cats: c }); toast(okIcon() + '改好了'); });
}
async function catAction(a) {
  const c = JSON.parse(JSON.stringify(Store.settings().cats || {}));
  c.order = CATS.map(x => x.id); c.custom = c.custom || [];
  c.custom.forEach(x => { if (!x.deleted && c.order.indexOf(x.id) < 0) c.order.splice(c.order.length - 1, 0, x.id); });
  if (a === 'add') {
    const x = await dialog(`<h3>新增分類</h3><input name="n" placeholder="例如 寵物用品" maxlength="8"><div class="colors">${CUSTOM_COLORS.map((cc, i) => `<label><input type="radio" name="c" value="${i}"${i === 0 ? ' checked' : ''}><i style="background:${cc[1]}"></i></label>`).join('')}</div>${btns(['取消', ''], ['新增', 'ok', 'primary'])}`);
    if (x.v !== 'ok' || !(x.vals.n || '').trim()) return;
    const ci = [...document.querySelectorAll('#mbox input[name=c]')].findIndex(i => i.checked);
    const id = 'c_' + Store.uid().slice(-6);
    c.custom.push({ id, n: x.vals.n.trim(), color: Math.max(0, ci) }); c.order.splice(c.order.length - 1, 0, id);
    Store.put({ id: 'settings', cats: c }); toast(okIcon() + '新增好了'); setTimeout(renderPanel, 50); return;
  }
  const [op, id] = a.split(':'), i = c.order.indexOf(id);
  if (op === 'up' && i > 0) { c.order.splice(i, 1); c.order.splice(i - 1, 0, id); }
  if (op === 'down' && i < c.order.length - 2) { c.order.splice(i, 1); c.order.splice(i + 1, 0, id); }
  if (op === 'del') { if (!await confirmBox('刪除這個分類？', '以前記在這個分類的帳不會被刪，名字還看得到。', '刪除', true)) return; c.custom = c.custom.map(x => x.id === id ? Object.assign({}, x, { deleted: true }) : x); }
  Store.put({ id: 'settings', cats: c }); setTimeout(renderPanel, 50);
}

/* ───────── 佈置模式 ───────── */
let decorL = null, saveT = 0;
function startDecor(placeKey) {
  if (VIEW !== 'room') setView('room');
  DECOR_ON = true; decorL = Game.layout(ROOM); Room.setLayout(decorL); Room.setDecor(true);
  $('#decorBar').classList.add('on'); $('#cards').style.visibility = 'hidden'; $('#playbar').style.visibility = 'hidden';
  renderDecorBar(null);
  if (placeKey) placeItem(placeKey);
}
function endDecor() {
  if (!DECOR_ON) return;
  saveDecor(true); DECOR_ON = false; Room.setDecor(false); roomKey = '';
  $('#decorBar').classList.remove('on'); $('#cards').style.visibility = ''; $('#playbar').style.visibility = '';
  renderAll();
}
function saveDecor(now) {
  clearTimeout(saveT);
  const go = () => { decorL = Room.layout(); Game.saveLayout(ROOM, decorL); };
  if (now) go(); else saveT = setTimeout(go, 600);
}
function onDecorSel(x, how) { if (how === 'moved') { saveDecor(); practice('decor'); } renderDecorBar(x); }
function renderDecorBar(x) {
  const rooms = roomsOpen(), rn = (rooms.find(r => r.id === ROOM) || rooms[0]).n;
  $('#decorBar').innerHTML = x ? `<div class="dtitle"><b>${esc(GI[x.k].n)}</b><small>拖曳移動</small></div><button data-dc="rot">${GI[x.k].t === 'wall' ? '換一面牆' : '旋轉'}</button><button data-dc="stow">收回</button><button data-dc="done" class="primary">完成</button>`
    : `<div class="dtitle"><b>佈置${rooms.length > 1 ? '・' + esc(rn) : ''}</b><small>點家具可以移動、旋轉、收回</small></div><button data-dc="add">放東西</button>${rooms.length > 1 ? '<button data-dc="room">換房間</button>' : ''}<button data-dc="done" class="primary">完成</button>`;
}
$('#decorBar').addEventListener('click', async e => {
  const b = e.target.closest('[data-dc]'); if (!b) return; const a = b.dataset.dc, l = Room.layout(), u = Room.selected(), x = l.items.find(i => i.u === u);
  if (a === 'done') { endDecor(); toast(okIcon() + '佈置好了'); return; }
  if (a === 'rot' && x) { const it = GI[x.k]; if (it.t === 'wall') { x.wall = x.wall === 'L' ? 'R' : 'L'; } else x.r = ((x.r || 0) + 1) % (it.dirs ? 4 : 2); Room.preview(l); Room.select(u); saveDecor(); return; }
  if (a === 'stow' && x) { l.items = l.items.filter(i => i.u !== u); Room.preview(l); Room.select(null); saveDecor(); renderDecorBar(null); toast(okIcon() + `${GI[x.k].n}收進倉庫了`); return; }
  if (a === 'add') return trayDialog();
  if (a === 'room') { saveDecor(true); await roomDialog(); decorL = Game.layout(ROOM); Room.setLayout(decorL); Room.setDecor(true); renderDecorBar(null); }
});
async function trayDialog() {
  const inv = Game.inventory(), placed = Game.placedCount(roomsOpen()), l = Room.layout();
  const free = Object.keys(inv).filter(k => { const t = GI[k].t; return (t === 'furn' || t === 'flat' || t === 'wall') && inv[k] - (placed[k] || 0) > 0; });
  const papers = Object.keys(inv).filter(k => (GI[k].t === 'wallp' || GI[k].t === 'floorp') && inv[k] > 0);
  const x = await dialog(`<h3>放東西</h3>${free.length ? `<div class="shopgrid">${free.map(k => `<button class="sitem" data-v="${k}"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(GI[k].n)}</b><small>還有 ${inv[k] - (placed[k] || 0)} 個</small></button>`).join('')}</div>` : '<p>倉庫是空的，去商店逛逛吧。</p>'}
    ${papers.length ? `<h3 style="margin-top:12px">壁紙、地板</h3><div class="shopgrid">${papers.map(k => { const on = l.wallp === k || l.floorp === k; return `<button class="sitem${on ? ' owned' : ''}" data-v="${k}"><span class="pic">${Game.itemIcon(k)}</span><b>${esc(GI[k].n)}</b><small>${on ? '用中（點一下拿掉）' : '換上'}</small></button>`; }).join('')}</div>` : ''}${btns(['關閉', ''], ['去商店', 'shop'])}`);
  if (!x.v) return;
  if (x.v === 'shop') { endDecor(); openPanel('shop'); return; }
  const it = GI[x.v];
  if (it.t === 'wallp') { l.wallp = l.wallp === x.v ? '' : x.v; Room.preview(l); saveDecor(); return; }
  if (it.t === 'floorp') { l.floorp = l.floorp === x.v ? '' : x.v; Room.preview(l); saveDecor(); return; }
  placeItem(x.v);
}
function placeItem(k) {
  const it = GI[k], l = Room.layout(), u = 'u' + Store.uid();
  if (it.t === 'wallp' || it.t === 'floorp') { l[it.t] = k; Room.preview(l); saveDecor(); return; }
  const inv = Game.inventory(), placed = Game.placedCount(roomsOpen());
  if ((inv[k] || 0) - (placed[k] || 0) <= 0) { toast('這個已經都放在房間裡了'); return; }
  l.items.push(it.t === 'wall' ? { u, k, wall: 'R', t: 3, z: 120, r: 0 } : { u, k, x: 3, y: 3, r: 0 });
  Room.preview(l); Room.select(u); saveDecor(); renderDecorBar(l.items.find(i => i.u === u));
  toast(okIcon() + `放好了，拖到喜歡的位置吧`);
}
async function roomDialog() {
  const rs = Game.ROOMS, sv = savedNow();
  const x = await dialog(`<h3>房間</h3>${rs.map(r => sv >= r.need ? `<button class="btn${r.id === ROOM ? ' primary' : ''}" data-v="${r.id}">${esc(r.n)}${r.id === ROOM ? '（現在）' : ''}</button>` : `<button class="btn" disabled>${esc(r.n)}・開始用 App 後存滿 $${fmt(r.need)} 解鎖（還差 $${fmt(r.need - sv)}）</button>`).join('')}${btns(['關閉', ''])}`);
  if (!x.v || x.v === ROOM) return;
  ROOM = x.v; localStorage.setItem('hy_room', ROOM); roomKey = ''; Room.setLayout(Game.layout(ROOM)); renderAll();
  const rd = rs.find(r => r.id === ROOM); toast(heartIcon() + `大家搬到${rd.n}了`);
}

/* ───────── 收據照片 ───────── */
const photoCache = {};
function addPhoto() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    toast('照片上傳中…', { ms: 15000 });
    try {
      const data = await compress(f, 1280, .72);
      const recId = F.id || F.newId, j = await Sync.photoPut(data, recId);
      photoCache[j.id] = 'data:image/jpeg;base64,' + data;
      F.photos = (F.photos || []).concat([j.id]).slice(0, 3);
      if (F.id) Store.put({ id: F.id, photos: F.photos });
      renderCalc(); toast(okIcon() + '收據照片加好了' + (F.id ? '' : '，存檔時一起存'));
    } catch (e) { toast('上傳失敗，等有網路再試'); }
  };
  inp.click();
}
function compress(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q).split(',')[1]); };
    img.onerror = rej; img.src = u;
  });
}
async function photoDialog() {
  const ids = F.photos || [];
  const h = `<h3>收據照片</h3><div class="photos">${ids.map((id, i) => `<div class="ph"><img data-ph="${id}" alt="收據 ${i + 1}" src="${photoCache[id] || ''}"><button data-v="del:${i}">移除</button></div>`).join('')}</div>${btns(['關閉', ''], ...(ids.length < 3 && Sync.online() ? [['再加一張', 'add']] : []))}`;
  const p = dialog(h);
  ids.forEach(async id => { if (photoCache[id]) return; try { const j = await Sync.photoGet(id); photoCache[id] = 'data:image/jpeg;base64,' + j.data; const im = document.querySelector(`#mbox img[data-ph="${id}"]`); if (im) im.src = photoCache[id]; } catch (e) { } });
  const x = await p;
  if (x.v === 'add') addPhoto();
  if (x.v && x.v.indexOf('del:') === 0) { F.photos = ids.filter((_, i) => i !== +x.v.slice(4)); if (F.id) Store.put({ id: F.id, photos: F.photos }); renderCalc(); }
}

/* ───────── 統計頁 ───────── */
function renderStats() {
  Stats.render($('#statsView'), { recs: recs(), S, me, other: other(), CAT, N, today: today(), AV });
}
$('#statsView').addEventListener('click', e => Stats.onClick(e, renderStats, (c, v) => { const o = Object.assign({}, Store.settings().catBudgets || {}); o[c] = v; Store.put({ id: 'settings', catBudgets: o }); toast(okIcon() + `${(CAT[c] || CAT.other).n}的分類預算設成 $${fmt(v)}`); }));

/* ───────── 切換頁面 ───────── */
let VIEW = 'room';
function setView(v) {
  VIEW = v;
  $$('#nav .nb').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $('#listView').classList.toggle('on', v === 'list'); $('#wishView').classList.toggle('on', v === 'wish'); $('#statsView').classList.toggle('on', v === 'stats');
  $('#playbar').style.visibility = v === 'room' ? '' : 'hidden';
  if (v !== 'room' && Room.isZoomed()) Room.exitZoom();
  if (v === 'list') renderList(); if (v === 'wish') renderWish(); if (v === 'stats') { renderStats(); practice('stats'); }
  if (v !== 'room' && DECOR_ON) endDecor();
}
$('#nav').addEventListener('click', e => {
  const b = e.target.closest('.nb'); if (!b) return;
  if (b.dataset.soon) { toast(b.dataset.soon); return; }
  setView(b.dataset.view);
});

/* ───────── 全部重畫 ───────── */
let rq = 0;
function renderAll() {
  if (rq) return;
  rq = requestAnimationFrame(() => {
    rq = 0; S = Store.settings() || S;
    if (!S || !S.pet) return;
    applyCats(); gameTick();
    renderTop(); renderCards(); renderPet();
    if (VIEW === 'list') renderList(); if (VIEW === 'wish') renderWish(); if (VIEW === 'stats') renderStats();
    if (panelS.t > 0 && ['settings', 'cats', 'budget'].indexOf(panelKind) < 0) renderPanel();
    if (calcS.t > 0 && F) renderDepHint();
  });
}
function syncDot(s) { $('#syncDot').className = 'sync ' + (Sync.online() ? s : 'idle'); }

/* ───────── 開機：登入 → 建立家庭 → 選寵物 ───────── */
const gate = html => { $('#gate').innerHTML = html; $('#gate').classList.add('on'); };
$('#phone').addEventListener('scroll', () => { $('#phone').scrollTop = 0; });
const couplePics = () => `<div class="couple2"><img src="${AV.h}" alt=""><img src="${AV.w}" alt=""></div>`;
function loginGate(err) {
  return new Promise(res => {
    if (!Sync.online()) {
      gate(`${couplePics()}<h1>苰韻小金庫</h1><p>試用模式：資料只存在這支手機。<br>你是哪一位？</p><button class="big" data-p="h">我是苰栯</button><button class="big ghost" data-p="w">我是韻雯</button>`);
      $('#gate').onclick = async e => { const b = e.target.closest('[data-p]'); if (!b) return; await Sync.loginLocal(b.dataset.p); res(); };
      return;
    }
    gate(`${couplePics()}<h1>苰韻小金庫</h1><p>用你的 Google 帳號登入，兩支手機會自動同步。</p><div id="gbtn" style="margin-top:16px;min-height:44px"></div>${err ? `<p class="err">${esc(err)}</p>` : ''}<p style="font-size:12px;margin-top:14px">只有我們兩個的帳號可以登入。</p>`);
    const go = () => {
      google.accounts.id.initialize({
        client_id: CFG.CLIENT_ID, auto_select: true, callback: async r => {
          $('#gbtn').innerHTML = '<p>登入中…</p>';
          try { await Sync.loginWithGoogle(r.credential); res(); }
          catch (e) { loginGate(e.message === 'not allowed' ? '這個帳號沒有在名單裡，請換我們兩個的 Google 帳號' : '登入失敗，請再試一次').then(res); }
        }
      });
      google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'zh-TW', width: 280 });
    };
    if (window.google && google.accounts) go();
    else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = go; s.onerror = () => { $('#gbtn').innerHTML = '<p class="err">連不上 Google，檢查網路後重新打開</p>'; }; document.head.appendChild(s); }
  });
}
function setupGate() {
  return new Promise(res => {
    // 舊帳：上線時由後端放好（不放在公開網站上）；本機試用時有 js/seed.js 才放
    const have = Store.all('rec').length > 0, local = typeof SEED !== 'undefined' && !have;
    const L = Money.ledger(have ? recs() : local ? SEED.recs : []);
    const intro = have || local ? `已經放好到 11/25 為止的舊帳和待買清單：郵局應有 <b>$${fmt(L.bank)}</b>，基金可用 <b>$${fmt(L.usable)}</b>。` : '從零開始記帳。';
    gate(`${couplePics()}<h1>建立我們的小金庫</h1><p>${intro}</p>
      <div class="group" style="width:100%;max-width:340px;text-align:left">
      <div class="field"><span>每月預算<small>日常共同開銷</small></span><input type="number" inputmode="numeric" id="g-bud" value="40000"></div>
      <div class="field"><span>苰栯每月存</span><input type="number" inputmode="numeric" id="g-th" value="10000"></div>
      <div class="field"><span>韻雯每月存</span><input type="number" inputmode="numeric" id="g-tw" value="10000"></div></div>
      <p style="font-size:12.5px">之後都可以在設定裡改。</p><button class="big" id="g-go">建立</button>`);
    $('#g-go').onclick = () => {
      if (Store.settings()) return res();
      Store.put({ id: 'settings', kind: 'setting', names: { h: '苰栯', w: '韻雯' }, budget: toInt($('#g-bud').value), budgets: {},
        targets: { h: toInt($('#g-th').value), w: toInt($('#g-tw').value) }, pet: null, vacation: { on: false }, mail: {}, lastReconcile: '', start: today() });
      if (local) Store.putMany(SEED.recs.map(r => Object.assign({}, r)).concat(SEED.wishes.map(w => Object.assign({}, w))));
      res();
    };
  });
}
function petGate() {
  return new Promise(res => {
    let pick = 'abyssinian';
    const img = sp => { const e = MAN[sp + '/sit-open'] || MAN[sp + '/sit-front']; return e ? 'assets/sprites/' + e.a : ''; };
    gate(`<h1>選一隻一起住的寵物</h1><p>兩個人一起決定喔！牠會跟著你們記帳慢慢長大。</p>
      <div class="petgrid">${PETS.map(([sp, n]) => `<button class="petopt${sp === pick ? ' on' : ''}" data-sp="${sp}"><img src="${img(sp)}" alt="">${n}</button>`).join('')}</div>
      <input class="nm" id="g-nm" placeholder="幫牠取個名字" maxlength="8" value="阿比"><button class="big" id="g-pet">就是牠了</button>`);
    const defName = { abyssinian: '阿比', cat: '小橘', shiba: '柴柴', bordercollie: '邊邊', hamster: '倉倉', djungarian: '三線', cockatiel: '玄玄', budgie: '虎皮' };
    let typed = false;
    $('#g-nm').oninput = () => { typed = true; };
    $('#gate').onclick = e => {
      const b = e.target.closest('.petopt'); if (!b) return;
      pick = b.dataset.sp; $$('.petopt').forEach(x => x.classList.toggle('on', x === b));
      if (!typed) $('#g-nm').value = defName[pick] || '曼曼';
    };
    $('#g-pet').onclick = () => {
      const nm = $('#g-nm').value.trim() || '寶貝';
      Store.put({ id: 'settings', pet: { species: pick, name: nm, born: today() } });
      res();
    };
  });
}

async function boot() {
  await Store.init();
  $('#meBtn').querySelector('#avH').src = AV.h; $('#meBtn').querySelector('#avW').src = AV.w;
  if (Sync.online() && Store.meta('token') === 'local') await Store.wipe();   // 試用資料不上傳
  if (!Store.meta('token')) await loginGate();
  me = Store.meta('me') || 'h';
  Sync.onState(syncDot); syncDot(Sync.state());
  if (Sync.online()) {
    gate(`${couplePics()}<h1>苰韻小金庫</h1><p>同步資料中…</p>`);
    await Promise.race([Sync.run(), new Promise(r => setTimeout(r, 8000))]);
    if (!Store.meta('token')) { await loginGate('要重新登入'); me = Store.meta('me') || 'h'; await Sync.run(); }
  }
  MAN = await (await fetch('assets/sprites/manifest.json')).json();
  if (!Store.settings()) await setupGate();
  S = Store.settings();
  if (!S.pet) { await petGate(); S = Store.settings(); }
  $('#gate').classList.remove('on'); $('#gate').onclick = null;
  buildKeys(); sheetLoop();
  dragClose($('#calcHead'), $('#calcSheet'), calcS, v => closeCalc(v));
  dragClose($('#panelHead'), $('#panel'), panelS, v => closePanel(v));
  applyCats();
  await Room.init(petList(), Game.layout(ROOM));
  Room.onAct(onPetAct);
  Room.onSelect(() => renderPet());
  Room.onDecor(onDecorSel);
  Store.onChange(renderAll);
  setInterval(() => { if (S && S.pet && !document.hidden) renderPet(); }, 60000);   // 飽足慢慢變餓、用餐時段到了要更新
  renderAll();
  Sync.start();
  setInterval(() => { if (!document.hidden) renderAll(); }, 60000);
  // 休假模式最多 14 天
  if (S.vacation && S.vacation.on && S.vacation.since && (new Date(today()) - new Date(S.vacation.since)) / 864e5 > 14) { if (S.vacation.at) Game.addEv(null, { t: 'vac', from: S.vacation.at, to: S.vacation.at + 14 * 864e5, coins: 0 }); Store.put({ id: 'settings', vacation: { on: false } }); }
  registerSW();
}

/* ───────── 新版本提示 ───────── */
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const show = w => {
      $('#bannerTx').textContent = '有新版本了'; $('#banner').classList.add('on');
      $('#bannerBtn').onclick = () => { w.postMessage('skip'); $('#banner').classList.remove('on'); };
    };
    if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); });
    });
    setInterval(() => reg.update().catch(() => { }), 3600e3);
  }).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; location.reload(); });
}

boot().catch(e => { console.error(e); gate(`<h1>出了點問題</h1><p class="err">${esc(e.message)}</p><button class="big" onclick="location.reload()">重新打開</button>`); });
})();
