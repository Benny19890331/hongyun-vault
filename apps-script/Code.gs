/* 苰韻小金庫：後端（Google Apps Script + Google 試算表）
 *
 * 指令碼屬性（專案設定 → 指令碼屬性，不要寫在程式裡）：
 *   CLIENT_ID  Google 登入的用戶端 ID
 *   EMAILS     可以登入的信箱 → 誰，例如 {"a@gmail.com":"h","b@gmail.com":"w"}
 *   SHEET_ID   試算表的 ID（網址 /d/ 後面那一串）；程式是從試算表裡打開的話可以不填
 *   MAIL_TO    提醒信寄給誰，例如 {"h":"a@gmail.com","w":"b@gmail.com"}
 * 第一次：執行 setup() 一次（建立工作表、每天 9 點檢查、每月備份）。
 *
 * 資料表「docs」每列一筆：id | kind | version | serverAt | json
 */
var SHEET = 'docs';
var KINDS = { rec: 1, wish: 1, setting: 1, ev: 1, pet: 1, room: 1 };   // ev 遊戲事件、pet 寵物、room 房間佈置

function props() { return PropertiesService.getScriptProperties(); }
function jsonProp(k, d) { try { return JSON.parse(props().getProperty(k) || '') || d; } catch (e) { return d; } }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sha(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function doGet() { return out({ ok: true, app: 'hongyun-vault' }); }

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'bad request' }); }
  try {
    switch (body.a) {
      case 'login': return out(login(body));
      case 'sync': return out(sync(body));
      case 'devices': return out(devices(body));
      case 'revoke': return out(revoke(body));
      case 'prefs': return out(prefs(body));
      case 'photoPut': return out(photoPut(body));
      case 'photoGet': return out(photoGet(body));
    }
    return out({ error: 'unknown' });
  } catch (err) {
    if (err.message === 'auth') return out({ error: 'auth' });
    console.error(err);
    return out({ error: String(err.message || err) });
  }
}

/* ───── 登入：驗 Google ID token → 發這支手機的通行碼 ───── */
function login(b) {
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(b.idToken || ''), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('bad token');
  var t = JSON.parse(r.getContentText());
  if (t.aud !== props().getProperty('CLIENT_ID')) throw new Error('bad token');
  if (String(t.email_verified) !== 'true') throw new Error('not allowed');
  if (+t.exp * 1000 < Date.now()) throw new Error('bad token');
  var email = String(t.email).toLowerCase(), person = jsonProp('EMAILS', {})[email];
  if (person !== 'h' && person !== 'w') throw new Error('not allowed');
  var token = Utilities.getUuid() + Utilities.getUuid();
  props().setProperty('tok:' + sha(token), JSON.stringify({ person: person, email: email, device: String(b.device || '手機').slice(0, 20), created: Date.now(), last: Date.now() }));
  return { token: token, person: person, email: email };
}
function auth(token) {
  if (!token) throw new Error('auth');
  var k = 'tok:' + sha(token), v = props().getProperty(k);
  if (!v) throw new Error('auth');
  var info = JSON.parse(v); info.key = k;
  if (Date.now() - (info.last || 0) > 3600e3) { info.last = Date.now(); var c = JSON.parse(v); c.last = info.last; props().setProperty(k, JSON.stringify(c)); }
  return info;
}

/* ───── 同步 ───── */
function book() {
  var id = props().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
}
function sheet() {
  var ss = book(), sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(['id', 'kind', 'version', 'serverAt', 'json']); sh.setFrozenRows(1); }
  return sh;
}
function readAll(sh) {
  var n = sh.getLastRow(), map = {};
  if (n < 2) return map;
  sh.getRange(2, 1, n - 1, 5).getValues().forEach(function (row, i) {
    if (!row[0]) return;
    map[row[0]] = { row: i + 2, version: +row[2], serverAt: +row[3], json: row[4] };
  });
  return map;
}
/* 對方的個人開銷：只傳金額和日期，不傳分類和備註 */
function forViewer(d, person, all) {
  if (d.kind !== 'rec') return d;
  var o = d.type === 'refund' && all[d.refundOf] ? JSON.parse(all[d.refundOf].json) : d;
  if ((o.type === 'expense') && (o.owner === 'h' || o.owner === 'w') && o.owner !== person) {
    var c = JSON.parse(JSON.stringify(d));
    if (d.type === 'expense') c.cat = 'other';
    c.note = ''; c.priv = true; delete c.photos;
    return c;
  }
  return d;
}
function sync(b) {
  var me = auth(b.token), lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sh = sheet(), all = readAll(sh), last = +props().getProperty('CURSOR') || 0;
    var now = Math.max(Date.now(), last + 1), accepted = [], extra = [], appends = [];
    (b.push || []).slice(0, 500).forEach(function (d) {
      if (!d || typeof d.id !== 'string' || !KINDS[d.kind] || d.id.length > 60) return;
      accepted.push(d.id);
      var cur = all[d.id];
      if (cur && cur.version >= +d.version) { extra.push(cur); return; }     // 舊的或一樣：用伺服器的
      if (cur && JSON.parse(cur.json).priv) { /* 不會發生：私人資料不會被對方推回來 */ }
      if (d.priv) return;                                                    // 拿到的是遮蔽版本，不接受
      var json = JSON.stringify(d);
      if (cur) { sh.getRange(cur.row, 2, 1, 4).setValues([[d.kind, +d.version, now, json]]); cur.version = +d.version; cur.serverAt = now; cur.json = json; }
      else { appends.push([d.id, d.kind, +d.version, now, json]); all[d.id] = { version: +d.version, serverAt: now, json: json }; }
    });
    if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, 5).setValues(appends);
    props().setProperty('CURSOR', String(now));
    var since = +b.since || 0, docs = [];
    Object.keys(all).forEach(function (id) { var x = all[id]; if (x.serverAt > since || extra.indexOf(x) >= 0) docs.push(forViewer(JSON.parse(x.json), me.person, all)); });
    return { now: now, docs: docs, accepted: accepted, person: me.person };
  } finally { lock.releaseLock(); }
}

/* ───── 裝置 ───── */
function devices(b) {
  var me = auth(b.token), p = props().getProperties(), list = [];
  Object.keys(p).forEach(function (k) {
    if (k.indexOf('tok:') !== 0) return;
    var v = JSON.parse(p[k]);
    list.push({ id: k.slice(4, 16), person: v.person, device: v.device, last: v.last, current: k === me.key });
  });
  list.sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
  return { devices: list };
}
function revoke(b) {
  var me = auth(b.token), p = props().getProperties(), n = 0;
  Object.keys(p).forEach(function (k) { if (k.indexOf('tok:') === 0 && k.slice(4, 16) === b.target && k !== me.key) { props().deleteProperty(k); n++; } });
  return { revoked: n };
}
function prefs(b) {
  var me = auth(b.token);
  if (b.prefs && typeof b.prefs.mail === 'boolean') props().setProperty('mail:' + me.person, b.prefs.mail ? 'on' : 'off');
  return { ok: true };
}

/* ───── 收據照片：存在私人雲端硬碟「小金庫收據」資料夾，不產生公開連結 ───── */
function photoFolder() {
  var id = props().getProperty('PHOTO_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var f = DriveApp.createFolder('小金庫收據'); props().setProperty('PHOTO_FOLDER', f.getId()); return f;
}
function photoPut(b) {
  var me = auth(b.token);
  var data = String(b.data || '');
  if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 2.5e6) throw new Error('bad photo');
  var blob = Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', 'r-' + Date.now() + '.jpg');
  var f = photoFolder().createFile(blob);
  f.setDescription(JSON.stringify({ by: me.person, rec: String(b.rec || '').slice(0, 60) }));
  return { id: f.getId() };
}
function photoGet(b) {
  var me = auth(b.token), f = DriveApp.getFileById(String(b.id || ''));
  if (f.getParents().next().getId() !== photoFolder().getId()) throw new Error('not allowed');
  // 個人開銷的照片只有本人看得到
  var all = readAll(sheet()), recId = (JSON.parse(f.getDescription() || '{}').rec) || '', r = all[recId] ? JSON.parse(all[recId].json) : null;
  if (r && r.type === 'expense' && (r.owner === 'h' || r.owner === 'w') && r.owner !== me.person) throw new Error('not allowed');
  return { data: Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ───── 排程：每天 9 點、每月 1 號 ───── */
function setup() {
  var sh = sheet();
  if (sh.getLastRow() < 2 && typeof seedDocs === 'function') {          // 第一次：放進舊帳和待買清單
    var now = Date.now();
    var rows = seedDocs().map(function (d) { return [d.id, d.kind, d.version, now, JSON.stringify(d)]; });
    sh.getRange(2, 1, rows.length, 5).setValues(rows);
    props().setProperty('CURSOR', String(now));
  }
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyCheck').timeBased().everyDays(1).atHour(9).create();
  ScriptApp.newTrigger('monthlyBackup').timeBased().onMonthDay(1).atHour(4).create();
  return 'ok';
}
function loadDocs() {
  var all = readAll(sheet()), docs = [];
  Object.keys(all).forEach(function (id) { docs.push(JSON.parse(all[id].json)); });
  return docs;
}
function tz() { return Session.getScriptTimeZone() || 'Asia/Taipei'; }

/* 每月 15 號：還沒存到目標的人，寄一封提醒信（設定裡可以關掉） */
function dailyCheck() {
  var now = new Date(), day = +Utilities.formatDate(now, tz(), 'd');
  if (day !== 15) return;
  var docs = loadDocs(), S = null;
  docs.forEach(function (d) { if (d.id === 'settings') S = d; });
  if (!S || (S.vacation && S.vacation.on)) return;
  var month = Utilities.formatDate(now, tz(), 'yyyy-MM'), L = Money.ledger(docs), to = jsonProp('MAIL_TO', {});
  ['h', 'w'].forEach(function (p) {
    if (props().getProperty('mail:' + p) === 'off' || !to[p]) return;
    var dp = Money.deposit(docs, S, p, month, L.debts);
    if (!dp.target || dp.reached || dp.need <= 0) return;
    var name = (S.names && S.names[p]) || (p === 'h' ? '苰栯' : '韻雯'), pet = (S.pet && S.pet.name) || '寶貝';
    var body = name + '，午安！\n\n這個月的存款目標是 $' + dp.target.toLocaleString() + '，目前存了 $' + dp.done.toLocaleString() + '。\n' +
      '還要存 $' + dp.need.toLocaleString() + ' 就達標了' + (dp.debt > 0 ? '（基金欠你的 $' + dp.debt.toLocaleString() + ' 存款時可以直接抵掉）' : '') + '。\n\n' +
      pet + '在小金庫等你喔。\n\n— 苰韻小金庫';
    MailApp.sendEmail(to[p], '小金庫：這個月還差 $' + dp.need.toLocaleString() + ' 就達標', body);
  });
}

/* 每月備份：複製整份試算表到「小金庫備份」資料夾 */
function monthlyBackup() {
  var ss = book(), name = '小金庫備份';
  var it = DriveApp.getFoldersByName(name), folder = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  DriveApp.getFileById(ss.getId()).makeCopy('小金庫 ' + Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd'), folder);
}
