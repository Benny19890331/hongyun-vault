/* 苰韻小金庫：錢的計算（純函式，前端和 Apps Script 共用同一份）
 *
 * 帳戶：'fund' 基金、'h' 苰栯、'w' 韻雯、'o:名字' 其他人（例如爸媽）
 * 紀錄種類（rec.type）：
 *   expense 支出   amount, cat, payer, owner('shared'|'h'|'w'), big(一次性大筆), group(拆帳同一組), date
 *   refund  退款   amount, refundOf(原支出 id), to(錢退到哪個帳戶), date
 *   income  存款   amount(實際轉進基金), payer('h'|'w'|'other'), src, settle(這次順便抵掉的欠款), forMonth, date
 *   repay   還錢   amount, who, dir('out' 基金還給 who | 'in' who 還給基金), date
 *   cash    領現金 amount, who（基金的錢領出來交給 who，who 先欠基金）, date
 *   adjust  校正   amount(可正可負), bank(當時存摺餘額), date
 * 刪除只是 deleted=true；seed=true 代表舊帳（不給金幣）。
 */
var Money = (function () {
  'use strict';

  var live = function (recs) { return recs.filter(function (r) { return r && !r.deleted && r.kind === 'rec'; }); };
  var ym = function (date) { return String(date || '').slice(0, 7); };
  var benefOf = function (owner) { return owner === 'shared' ? 'fund' : owner; };
  var isPerson = function (a) { return a === 'h' || a === 'w' || String(a).indexOf('o:') === 0; };

  /* 「X 幫 Y 付了錢」→ Y 欠 X。只記基金和人之間的帳，夫妻互付個人東西不記 */
  function onBehalf(debts, paidBy, forWho, amt) {
    if (!amt || paidBy === forWho) return;
    if (paidBy === 'fund' && isPerson(forWho)) debts[forWho] = (debts[forWho] || 0) - amt;
    else if (forWho === 'fund' && isPerson(paidBy)) debts[paidBy] = (debts[paidBy] || 0) + amt;
  }

  /* 一次算出：郵局應有餘額、基金欠每個人多少（正 = 基金欠他，負 = 他欠基金） */
  function ledger(recs) {
    var rs = live(recs), byId = {}, bank = 0, debts = {};
    rs.forEach(function (r) { byId[r.id] = r; });
    rs.forEach(function (r) {
      var a = Math.round(+r.amount || 0);
      switch (r.type) {
        case 'expense':
          if (r.payer === 'fund') bank -= a;
          onBehalf(debts, r.payer, benefOf(r.owner), a);
          break;
        case 'refund':
          var o = byId[r.refundOf];
          var benef = o ? benefOf(o.owner) : 'fund';
          if (r.to === 'fund') bank += a;
          onBehalf(debts, benef, r.to, a);
          break;
        case 'income':
          bank += a;
          if (isPerson(r.payer)) onBehalf(debts, 'fund', r.payer, +r.settle || 0);
          break;
        case 'repay':
          if (r.dir === 'in') { bank += a; onBehalf(debts, r.who, 'fund', a); }
          else { bank -= a; onBehalf(debts, 'fund', r.who, a); }
          break;
        case 'cash':
          bank -= a; onBehalf(debts, 'fund', r.who, a);
          break;
        case 'adjust':
          bank += a;
          break;
      }
    });
    Object.keys(debts).forEach(function (k) { if (debts[k] === 0) delete debts[k]; });
    var owed = 0;
    Object.keys(debts).forEach(function (k) { if (debts[k] > 0) owed += debts[k]; });
    return { bank: bank, debts: debts, owed: owed, usable: bank - owed, byId: byId };
  }

  /* 日常共同開銷（算預算、算平均用）：共同、非一次性大筆；退款算在退款那個月 */
  function dailyShared(recs, month) {
    var rs = live(recs), byId = {}, sum = 0, big = 0;
    rs.forEach(function (r) { byId[r.id] = r; });
    rs.forEach(function (r) {
      if (r.type === 'expense' && r.owner === 'shared' && ym(r.date) === month) {
        if (r.big) big += +r.amount; else sum += +r.amount;
      } else if (r.type === 'refund' && ym(r.date) === month) {
        var o = byId[r.refundOf];
        if (o && o.owner === 'shared') { if (o.big) big -= +r.amount; else sum -= +r.amount; }
      }
    });
    return { daily: sum, big: big };
  }

  /* 本月預算：可用、已用 %、每天可用 */
  function budget(recs, settings, today) {
    var m = ym(today), b = (settings.budgets && settings.budgets[m]) || settings.budget || 0;
    var used = dailyShared(recs, m);
    var d = new Date(today + 'T00:00:00');
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    var daysLeft = last - d.getDate() + 1;
    var left = b - used.daily;
    return { budget: b, used: used.daily, big: used.big, left: left,
      pct: b > 0 ? Math.round(used.daily / b * 100) : 0,
      perDay: left > 0 ? Math.floor(left / daysLeft) : 0, daysLeft: daysLeft };
  }

  /* 基金還夠用約幾個月：可用金額 ÷ 近 3 個完整月的日常共同開銷平均 */
  function runway(recs, today, usable) {
    var d = new Date(today + 'T00:00:00'), tot = 0, n = 0;
    for (var i = 1; i <= 3; i++) {
      var x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      var key = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2);
      var any = live(recs).some(function (r) { return ym(r.date) === key; });
      if (!any) continue;
      tot += dailyShared(recs, key).daily; n++;
    }
    if (!n || tot <= 0) return null;
    var avg = tot / n;
    return { avg: Math.round(avg), months: usable / avg, basedOn: n };
  }

  /* 存款：這個月算進目標的金額（實際存的 + 抵掉的欠款），還要存多少 */
  function deposit(recs, settings, person, month, debts) {
    var done = 0;
    live(recs).forEach(function (r) {
      if (r.type === 'income' && r.payer === person && (r.forMonth || ym(r.date)) === month) done += (+r.amount || 0) + (+r.settle || 0);
    });
    var target = (settings.targets && settings.targets[person]) || 0;
    var d = (debts && debts[person]) || 0;
    return { target: target, done: done, debt: d, need: Math.max(0, target - done - d), reached: target > 0 && done >= target };
  }

  /* 開始用 App 之後兩人存的錢（領養新寵物用） */
  function savedSince(recs, start) {
    var s = 0;
    live(recs).forEach(function (r) {
      if (r.type === 'income' && (r.payer === 'h' || r.payer === 'w') && !r.seed && r.date >= start) s += (+r.amount || 0) + (+r.settle || 0);
    });
    return s;
  }

  /* 金幣：每人每天前 10 次記帳各 10 枚，之後每次 2 枚；拆帳算一次；還錢、校正、舊帳不給。刪掉就自然扣回。 */
  var COIN_TYPES = { expense: 1, refund: 1, income: 1 };
  function coins(recs) {
    var seen = {}, perDay = {}, total = 0, byPerson = {}, byDay = {}, byRec = {};
    live(recs).filter(function (r) { return COIN_TYPES[r.type] && !r.seed; })
      .sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); })
      .forEach(function (r) {
        var ev = r.group || r.id;
        if (seen[ev]) return; seen[ev] = 1;
        var day = localDay(r.createdAt), k = r.by + day;
        perDay[k] = (perDay[k] || 0) + 1;
        var c = perDay[k] <= 10 ? 10 : 2;
        total += c;
        byPerson[r.by] = (byPerson[r.by] || 0) + c;
        byDay[day] = (byDay[day] || 0) + c;
        byRec[ev] = c;
      });
    return { total: total, byPerson: byPerson, byDay: byDay, byRec: byRec };
  }
  function localDay(ms) {
    var d = new Date(ms || 0);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /* 今天各自記了幾次（寵物特寫用），以及連續記帳天數 */
  function activity(recs, today) {
    var per = { h: 0, w: 0 }, days = {}, seen = {}, total = 0;
    live(recs).forEach(function (r) {
      if (!COIN_TYPES[r.type] || r.seed) return;
      var ev = r.group || r.id; if (seen[ev]) return; seen[ev] = 1;
      var d = localDay(r.createdAt);
      days[d] = 1; total++;
      if (d === today && per[r.by] !== undefined) per[r.by]++;
    });
    var streak = 0, x = new Date(today + 'T00:00:00');
    if (!days[today]) x.setDate(x.getDate() - 1);
    while (days[localDay(x.getTime())]) { streak++; x.setDate(x.getDate() - 1); }
    var lastDay = Object.keys(days).sort().pop() || null;
    return { today: per, streak: streak, lastDay: lastDay, totalDays: Object.keys(days).length, total: total };
  }

  return { ledger: ledger, budget: budget, runway: runway, deposit: deposit, dailyShared: dailyShared,
    savedSince: savedSince, coins: coins, activity: activity, localDay: localDay, ym: ym, isPerson: isPerson };
})();
if (typeof module !== 'undefined') module.exports = Money;
