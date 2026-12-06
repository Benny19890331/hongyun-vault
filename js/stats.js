/* 苰韻小金庫：統計（基金、我的、總覽、動態）與花費建議 */
(function () {
'use strict';
const fmt = n => Math.round(Math.abs(n)).toLocaleString('en-US');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ym = d => String(d).slice(0, 7);
const ymAdd = (m, k) => { const [y, mo] = m.split('-').map(Number); const x = new Date(y, mo - 1 + k, 1); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); };
const DARK = () => matchMedia('(prefers-color-scheme: dark)').matches;
const COL = () => DARK() ? { h: '#5A93DB', w: '#D96690', bar: '#E0A73A', bar2: '#6B5A48' } : { h: '#4E86CC', w: '#E0698E', bar: '#E5A631', bar2: '#E9DCC8' };

/* 一筆支出（或退款）算在誰身上、哪個分類；退款是負的 */
function spendRows(recs) {
  const byId = {}; recs.forEach(r => byId[r.id] = r);
  const out = [];
  recs.forEach(r => {
    if (r.deleted || r.kind !== 'rec') return;
    if (r.type === 'expense') out.push({ date: r.date, amt: +r.amount, owner: r.owner, cat: r.cat, big: !!r.big, priv: !!r.priv });
    else if (r.type === 'refund') { const o = byId[r.refundOf]; if (o) out.push({ date: r.date, amt: -r.amount, owner: o.owner, cat: o.cat, big: !!o.big, priv: !!o.priv }); }
  });
  return out;
}
function inRange(d, R) { return R.kind === 'all' ? (!R.from || d >= R.from) : R.kind === 'year' ? d.slice(0, 4) === R.key : ym(d) === R.key; }
function prevRange(R) { return R.kind === 'month' ? { kind: 'month', key: ymAdd(R.key, -1) } : R.kind === 'year' ? { kind: 'year', key: String(+R.key - 1) } : null; }
function rangeLabel(R) { return R.kind === 'all' ? (R.from ? R.name + '開始到現在' : '從開始到現在') : R.kind === 'year' ? R.key + ' 年' : R.key.slice(0, 4) + ' 年 ' + (+R.key.slice(5)) + ' 月'; }

/* 近 3 個完整月的分類平均（建議預算、異常提醒用） */
function catAvg(recs, month) {
  const rows = spendRows(recs).filter(x => x.owner === 'shared' && !x.big), sums = {}, months = [];
  for (let i = 1; i <= 3; i++) {
    const m = ymAdd(month, -i), has = rows.some(x => ym(x.date) === m);
    if (has) months.push(m);
  }
  rows.forEach(x => { if (months.indexOf(ym(x.date)) >= 0) sums[x.cat] = (sums[x.cat] || 0) + x.amt; });
  const avg = {}; Object.keys(sums).forEach(k => avg[k] = sums[k] / Math.max(1, months.length));
  return { avg, n: months.length };
}
function suggestions(recs, month) {
  const { avg, n } = catAvg(recs, month);
  if (n < 2) return { n, list: [] };
  return { n, list: Object.keys(avg).filter(k => avg[k] >= 300).sort((a, b) => avg[b] - avg[a]).map(k => ({ cat: k, avg: Math.round(avg[k]), sug: Math.ceil(avg[k] * 1.02 / 500) * 500 })) };
}
/* 某分類這個月比近 3 個月平均多花 50% 以上 */
function anomalies(recs, month) {
  const { avg, n } = catAvg(recs, month);
  if (n < 2) return [];
  const cur = {}; spendRows(recs).forEach(x => { if (x.owner === 'shared' && !x.big && ym(x.date) === month) cur[x.cat] = (cur[x.cat] || 0) + x.amt; });
  return Object.keys(cur).filter(k => avg[k] >= 500 && cur[k] > avg[k] * 1.5).map(k => ({ cat: k, cur: cur[k], avg: Math.round(avg[k]), pct: Math.round((cur[k] / avg[k] - 1) * 100) }));
}
/* 上個月回顧 */
function review(recs, S, month) {
  const rows = spendRows(recs).filter(x => ym(x.date) === month);
  const shared = rows.filter(x => x.owner === 'shared' && !x.big).reduce((s, x) => s + x.amt, 0);
  const big = rows.filter(x => x.owner === 'shared' && x.big).reduce((s, x) => s + x.amt, 0);
  const budget = (S.budgets && S.budgets[month]) || S.budget || 0;
  const byCat = {}; rows.filter(x => x.owner === 'shared' && !x.big).forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + x.amt);
  const top = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0];
  const dep = { h: 0, w: 0 };
  recs.forEach(r => { if (!r.deleted && r.kind === 'rec' && r.type === 'income' && dep[r.payer] !== undefined && (r.forMonth || ym(r.date)) === month) dep[r.payer] += (+r.amount || 0) + (+r.settle || 0); });
  return { month, shared, big, budget, top, topAmt: top ? byCat[top] : 0, dep };
}

/* ───────── 小圖表 ───────── */
function catBars(map, prev, CAT, showDelta) {
  const ks = Object.keys(map).filter(k => map[k] > 0).sort((a, b) => map[b] - map[a]);
  if (!ks.length) return '<p class="note2">這段期間沒有支出。</p>';
  const max = map[ks[0]], tot = ks.reduce((s, k) => s + map[k], 0);
  return `<div class="cbars">${ks.map(k => {
    const c = CAT[k] || { n: k, bg: '#F0EBE5', fg: '#8E7A6B', ic: '' }, p = prev ? (prev[k] || 0) : null;
    const d = showDelta && p !== null ? map[k] - p : null;
    return `<div class="cbar"><span class="ic" style="--bg:${c.bg};--fg:${c.fg}"><svg viewBox="0 0 24 24">${c.ic}</svg></span><div class="cb"><div class="cl"><b>${esc(c.n)}</b><span class="num">$${fmt(map[k])}<small>${Math.round(map[k] / tot * 100)}%</small></span></div><div class="ctrack"><i style="width:${(map[k] / max * 100).toFixed(1)}%"></i></div>${d !== null && Math.abs(d) >= 1 ? `<small class="delta ${d > 0 ? 'up' : 'down'}">比上期${d > 0 ? '多' : '少'} $${fmt(d)}</small>` : ''}</div></div>`;
  }).join('')}</div>`;
}
/* 每月長條：series = [{key, name, color, vals:{month:amt}}]；一個系列就不畫圖例 */
function monthChart(months, series, opt) {
  opt = opt || {};
  const W = 340, H = 150, pl = 8, pr = 8, pt = 14, pb = 22, n = months.length, k = series.length;
  const max = Math.max(1000, opt.ref || 0, ...months.map(m => Math.max(...series.map(s => s.vals[m] || 0))));
  const nice = (v => { const p = Math.pow(10, Math.floor(Math.log10(v))); return Math.ceil(v / p / (v / p > 5 ? 2 : 1)) * p * (v / p > 5 ? 2 : 1); })(max);
  const cw = (W - pl - pr) / n, gap = 2, bw = Math.max(3, Math.min(14, (cw - 6) / k - gap));
  const y = v => pt + (H - pt - pb) * (1 - v / nice);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="mchart" role="img" aria-label="${esc(opt.label || '每月')}">`;
  [0, .5, 1].forEach(f => { const yy = y(nice * f); s += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" class="gl"/>`; });
  s += `<text x="${W - pr}" y="${y(nice) - 3}" class="ax" text-anchor="end">$${fmt(nice)}</text>`;
  if (opt.ref) s += `<line x1="${pl}" x2="${W - pr}" y1="${y(opt.ref)}" y2="${y(opt.ref)}" class="ref"/><text x="${pl + 2}" y="${y(opt.ref) - 3}" class="ax">預算</text>`;
  months.forEach((m, i) => {
    const x0 = pl + i * cw + (cw - (bw * k + gap * (k - 1))) / 2;
    series.forEach((se, j) => {
      const v = se.vals[m] || 0, yy = y(Math.max(0, v)), h = Math.max(0, y(0) - yy);
      const tip = `${+m.slice(5)} 月${k > 1 ? se.name : ''} $${fmt(v)}`;
      s += `<rect x="${(x0 + j * (bw + gap)).toFixed(1)}" y="${yy.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, bw / 2)}" fill="${se.color}" opacity="${opt.hi && m !== opt.hi ? .55 : 1}" class="mk" data-tip="${esc(tip)}"/>`;
      s += `<rect x="${(pl + i * cw).toFixed(1)}" y="${pt}" width="${cw.toFixed(1)}" height="${H - pt - pb}" fill="transparent" class="hit" data-tip="${esc(series.map(z => `${+m.slice(5)} 月${k > 1 ? z.name : ''} $${fmt(z.vals[m] || 0)}`).join('、'))}"/>`;
    });
    if (n <= 12 || i % 2 === 0) s += `<text x="${(pl + i * cw + cw / 2).toFixed(1)}" y="${H - 6}" class="ax" text-anchor="middle">${+m.slice(5)}${n > 12 && m.slice(5) === '01' ? '/' + m.slice(2, 4) : ''}</text>`;
  });
  s += '</svg>';
  const legend = k > 1 ? `<div class="legend">${series.map(se => `<span><i style="background:${se.color}"></i>${esc(se.name)}</span>`).join('')}</div>` : '';
  const table = `<details class="tbl"><summary>看數字</summary><table><tr><th>月份</th>${series.map(se => `<th>${esc(se.name)}</th>`).join('')}</tr>${months.map(m => `<tr><td>${m.slice(0, 4)}/${+m.slice(5)}</td>${series.map(se => `<td class="num">$${fmt(se.vals[m] || 0)}</td>`).join('')}</tr>`).join('')}</table></details>`;
  return `<div class="chartbox">${legend}<div class="tipline" aria-live="polite">點長條看金額</div>${s}${table}</div>`;
}

/* ───────── 畫面 ───────── */
let TAB = 'fund', RANGE = null;
function monthsOf(R, recs, start) {
  if (R.kind === 'year') return Array.from({ length: 12 }, (_, i) => R.key + '-' + ('0' + (i + 1)).slice(-2));
  if (R.kind === 'month') { const out = []; for (let i = 5; i >= 0; i--) out.push(ymAdd(R.key, -i)); return out; }
  const first = R.from ? R.from.slice(0, 7) : [start ? start.slice(0, 7) : null].concat(recs.filter(r => r.kind === 'rec' && !r.deleted).map(r => ym(r.date))).filter(Boolean).sort()[0] || ym(new Date().toISOString());
  const out = []; let m = first; const now = ym(Money.localDay(Date.now())); while (m <= now && out.length < 60) { out.push(m); m = ymAdd(m, 1); } return out;
}
function render(el, o) {
  const { recs, S, me, other, CAT, N, today } = o;
  if (!RANGE) RANGE = { kind: 'month', key: ym(today) };
  if (RANGE.kind === 'all') { RANGE.from = S.fundStart || ''; RANGE.name = S.fundName || '基金'; }
  const R = RANGE, P = prevRange(R), rows = spendRows(recs), months = monthsOf(R, recs, S.fundStart || S.start), C = COL();
  let h = `<div class="vhead"><div class="mbar">${R.kind !== 'all' ? '<button class="rbtn" data-rg="prev" aria-label="上一期"><svg viewBox="0 0 24 24" fill="none" stroke="#8E7A6B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' : ''}<h2>${rangeLabel(R)}</h2>${R.kind !== 'all' ? '<button class="rbtn" data-rg="next" aria-label="下一期"><svg viewBox="0 0 24 24" fill="none" stroke="#8E7A6B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>' : ''}</div>
    <div class="filters">${[['month', '月'], ['year', '年'], ['all', '從開始到現在']].map(([k, n]) => `<button class="fchip${R.kind === k ? ' on' : ''}" data-rk="${k}">${n}</button>`).join('')}</div>
    <div class="seg2">${[['fund', '基金'], ['mine', '我的'], ['all', '總覽'], ['feed', '動態']].map(([k, n]) => `<button class="${TAB === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div></div>`;
  const sumBy = (f, rng) => { const m = {}; rows.filter(x => inRange(x.date, rng) && f(x)).forEach(x => m[x.cat] = (m[x.cat] || 0) + x.amt); return m; };
  const tot = m => Object.keys(m).reduce((s, k) => s + m[k], 0);
  const perMonth = f => { const v = {}; rows.filter(f).forEach(x => { const k = ym(x.date); v[k] = (v[k] || 0) + x.amt; }); return v; };
  if (TAB === 'fund') {
    const cur = sumBy(x => x.owner === 'shared' && !x.big, R), prev = P ? sumBy(x => x.owner === 'shared' && !x.big, P) : null;
    const big = tot(sumBy(x => x.owner === 'shared' && x.big, R));
    const dep = { h: {}, w: {} }; let depT = { h: 0, w: 0 };
    recs.forEach(r => { if (!r.deleted && r.kind === 'rec' && r.type === 'income' && dep[r.payer]) { const m = r.forMonth || ym(r.date); const v = (+r.amount || 0) + (+r.settle || 0); dep[r.payer][m] = (dep[r.payer][m] || 0) + v; if (inRange(m + '-01', R)) depT[r.payer] += v; } });
    h += `<div class="hero"><div><span>日常共同開銷</span><b class="num">$${fmt(tot(cur))}</b>${prev && tot(prev) > 0 ? `<small>上期 $${fmt(tot(prev))}</small>` : ''}</div><div><span>一次性大筆</span><b class="num">$${fmt(big)}</b></div></div>`;
    const offs = recs.filter(r => !r.deleted && r.kind === 'rec' && r.type === 'expense' && +r.off > 0 && r.owner !== other && inRange(r.date, R));
    if (offs.length) h += `<p class="note2">🏷️ 這段期間折扣省下 <b>$${fmt(offs.reduce((s, r) => s + +r.off, 0))}</b>（${offs.length} 筆）</p>`;
    h += `<div class="group"><h3>花在哪裡</h3>${catBars(cur, prev, CAT, !!prev && tot(prev) > 0)}</div>`;
    const bud = R.kind === 'month' ? ((S.budgets && S.budgets[R.key]) || S.budget || 0) : 0;
    h += `<div class="group"><h3>每月日常共同開銷</h3>${monthChart(months, [{ key: 's', name: '共同開銷', color: C.bar, vals: perMonth(x => x.owner === 'shared' && !x.big) }], { ref: R.kind !== 'all' ? (S.budget || 0) : 0, hi: R.kind === 'month' ? R.key : '', label: '每月日常共同開銷' })}</div>`;
    h += `<div class="group"><h3>兩人各自存了多少</h3><div class="hero two"><div><span>${esc(N('h'))}</span><b class="num">$${fmt(depT.h)}</b></div><div><span>${esc(N('w'))}</span><b class="num">$${fmt(depT.w)}</b></div></div>${monthChart(months, [{ key: 'h', name: N('h'), color: C.h, vals: dep.h }, { key: 'w', name: N('w'), color: C.w, vals: dep.w }], { label: '每月存款' })}</div>`;
    const sg = suggestions(recs, ym(today));
    h += `<div class="group"><h3>花費建議</h3>`;
    if (sg.n < 2) h += `<p class="note2">用滿 2 個月後，這裡會照你們實際的花費，建議每個分類的預算。</p>`;
    else h += `<p class="note2">照近 ${sg.n} 個月的平均：</p>` + sg.list.map(x => `<div class="field"><span>${esc((CAT[x.cat] || { n: x.cat }).n)}<small>平均 $${fmt(x.avg)}${S.catBudgets && S.catBudgets[x.cat] ? `・現在設 $${fmt(S.catBudgets[x.cat])}` : ''}</small></span><button class="pill" data-sug="${esc(x.cat)}:${x.sug}">設成 $${fmt(x.sug)}</button></div>`).join('');
    const an = anomalies(recs, ym(today));
    if (an.length) h += an.map(a => `<p class="note2">這個月${esc((CAT[a.cat] || { n: a.cat }).n)}比平常多花 ${a.pct}%（平均 $${fmt(a.avg)}，這個月 $${fmt(a.cur)}）。</p>`).join('');
    h += `</div>`;
  } else if (TAB === 'mine') {
    const cur = sumBy(x => x.owner === me, R), prev = P ? sumBy(x => x.owner === me, P) : null;
    const oth = tot(sumBy(x => x.owner === other, R));
    h += `<div class="hero"><div><span>我的個人開銷</span><b class="num">$${fmt(tot(cur))}</b>${prev && tot(prev) > 0 ? `<small>上期 $${fmt(tot(prev))}</small>` : ''}</div><div><span>${esc(N(other))}的個人</span><b class="num">$${fmt(oth)}</b><small>只看得到總額</small></div></div>`;
    h += `<div class="group"><h3>花在哪裡</h3>${catBars(cur, prev, CAT, !!prev && tot(prev) > 0)}</div>`;
    h += `<div class="group"><h3>每月個人開銷</h3>${monthChart(months, [{ key: 'm', name: '我的個人開銷', color: me === 'h' ? C.h : C.w, vals: perMonth(x => x.owner === me) }], { hi: R.kind === 'month' ? R.key : '', label: '每月我的個人開銷' })}</div>`;
  } else if (TAB === 'all') {
    const sh = tot(sumBy(x => x.owner === 'shared', R)), ph = tot(sumBy(x => x.owner === 'h', R)), pw = tot(sumBy(x => x.owner === 'w', R));
    h += `<div class="hero three"><div><span>共同</span><b class="num">$${fmt(sh)}</b></div><div><span>${esc(N('h'))}個人</span><b class="num">$${fmt(ph)}</b></div><div><span>${esc(N('w'))}個人</span><b class="num">$${fmt(pw)}</b></div></div>`;
    h += `<p class="note2">全家這段期間一共花了 <b>$${fmt(sh + ph + pw)}</b>（含一次性大筆）。</p>`;
    const mix = sumBy(x => x.owner === 'shared' || x.owner === me, R); const o2 = tot(sumBy(x => x.owner === other, R));
    if (o2) mix['__o'] = o2;
    const CAT2 = Object.assign({}, CAT, { __o: { n: N(other) + '的個人開銷', bg: '#F3EBDD', fg: '#8E7A6B', ic: '<circle cx="12" cy="9" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0" fill="none" stroke="currentColor" stroke-width="2"/>' } });
    h += `<div class="group"><h3>花在哪裡</h3>${catBars(mix, null, CAT2, false)}</div>`;
    h += `<div class="group"><h3>全家每月花多少</h3>${monthChart(months, [{ key: 't', name: '全家', color: C.bar, vals: perMonth(() => true) }], { hi: R.kind === 'month' ? R.key : '', label: '全家每月開銷' })}</div>`;
  } else {
    h += `<div class="group feed">${feed(o).map(x => `<div class="fd">${x.av}<div class="tx">${x.html}<small>${x.when}</small></div></div>`).join('') || '<p class="note2">最近還沒有動態。</p>'}</div>`;
  }
  el.innerHTML = h + '<div style="height:24px"></div>';
}
/* 家庭動態：不顯示對方個人開銷的明細 */
function feed(o) {
  const { recs, me, other, CAT, N, AV } = o, since = Date.now() - 21 * 864e5, out = [];
  const av = p => (p === 'h' || p === 'w') ? `<img src="${AV[p]}" alt="">` : '';
  const when = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  const seen = {};
  recs.forEach(r => {
    if (r.deleted || r.kind !== 'rec' || r.seed || r.createdAt < since) return;
    if (r.group) { if (seen[r.group]) return; seen[r.group] = 1; }
    let t;
    if (r.type === 'expense') t = r.owner !== 'shared' && r.owner !== me ? `記了一筆${esc(N(r.owner))}的個人開銷` : `記了${esc((CAT[r.cat] || { n: '' }).n)}${r.note ? '「' + esc(r.note) + '」' : ''} <b class="num">$${fmt(r.amount)}</b>${r.owner === 'shared' ? '' : '（個人）'}`;
    else if (r.type === 'income') t = `存了 <b class="num">$${fmt(r.amount)}</b> 進基金`;
    else if (r.type === 'refund') t = `記了一筆退款 <b class="num">$${fmt(r.amount)}</b>`;
    else if (r.type === 'repay') t = r.dir === 'out' ? `記下基金還${esc(N(r.who))} $${fmt(r.amount)}` : `記下${esc(N(r.who))}還基金 $${fmt(r.amount)}`;
    else if (r.type === 'cash') t = `領了現金 $${fmt(r.amount)}`;
    else t = '對了一次帳';
    out.push({ t: r.createdAt, av: av(r.by), html: `<b>${esc(N(r.by))}</b> ${t}`, when: when(r.createdAt) });
  });
  Store.all('wish').forEach(w => {
    if (w.createdAt >= since && !w.seed) out.push({ t: w.createdAt, av: av(w.by), html: `<b>${esc(N(w.by))}</b> 加了待買「${esc(w.name)}」`, when: when(w.createdAt) });
    if (w.done && w.doneAt >= since) out.push({ t: w.doneAt, av: av(w.updatedBy), html: `<b>${esc(N(w.updatedBy))}</b> 買到了「${esc(w.name)}」`, when: when(w.doneAt) });
  });
  const I = Game.ITEMS;
  Store.all('ev').forEach(e => {
    if (e.createdAt < since) return; let t = '';
    if (e.t === 'buy') t = `在商店買了${esc((I[e.item] || {}).n || '')}`;
    else if (e.t === 'task') t = `完成任務，拿到 ${e.coins} 金幣`;
    else if (e.t === 'ach') { const b = Game.badges().find(x => x.id === e.aid); t = `拿到徽章「${esc(b ? b.n : '')}」`; }
    else if (e.t === 'zero') t = `今天零消費打卡`;
    else if (e.t === 'gacha') t = `轉了扭蛋`;
    else if (e.t === 'gift') t = `收到節日禮物：${esc((I[e.item] || {}).n || '')}`;
    else if (e.t === 'ticket') t = '拿到一張扭蛋券';
    else return;
    out.push({ t: e.createdAt, av: av(e.by), html: `<b>${esc(N(e.by))}</b> ${t}`, when: when(e.createdAt) });
  });
  Store.all('pet').forEach(p => { if (p.createdAt >= since) out.push({ t: p.createdAt, av: av(p.by), html: `<b>${esc(N(p.by))}</b> ${p.gacha ? '從扭蛋帶回' : '領養了'}${esc(p.name)}`, when: when(p.createdAt) }); });
  return out.sort((a, b) => b.t - a.t).slice(0, 60);
}
function onClick(e, rerender, onSug) {
  const b = e.target.closest('[data-rg],[data-rk],[data-tab],[data-sug],[data-tip]'); if (!b) return;
  if (b.dataset.tip) { const box = b.closest('.chartbox'); if (box) box.querySelector('.tipline').textContent = b.dataset.tip; return; }
  if (b.dataset.sug) { const [c, v] = b.dataset.sug.split(':'); onSug(c, +v); return; }
  if (b.dataset.tab) TAB = b.dataset.tab;
  if (b.dataset.rk) { const t = Money.localDay(Date.now()); RANGE = b.dataset.rk === 'month' ? { kind: 'month', key: ym(t) } : b.dataset.rk === 'year' ? { kind: 'year', key: t.slice(0, 4) } : { kind: 'all' }; }
  if (b.dataset.rg) { const k = b.dataset.rg === 'prev' ? -1 : 1; RANGE = RANGE.kind === 'month' ? { kind: 'month', key: ymAdd(RANGE.key, k) } : { kind: 'year', key: String(+RANGE.key + k) }; }
  rerender();
}

window.Stats = { render, onClick, suggestions, anomalies, review, catAvg };
})();
