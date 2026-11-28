/* 登入與同步。
 * 有設定 API_URL：用 Google 登入一次，後端發一組「這支手機的通行碼」，之後都用它同步（可以在設定裡登出其他手機）。
 * 沒有設定 API_URL：本機試用模式，資料只存在這支手機。
 */
var Sync = (function () {
  'use strict';
  var CFG = window.HY_CONFIG || {};
  var timer = null, running = false, backoff = 0, state = 'idle', lastErr = '';
  var listeners = [];
  var online = function () { return !!CFG.API_URL; };

  function setState(s, err) { state = s; lastErr = err || ''; listeners.forEach(function (f) { f(s, lastErr); }); }

  async function call(body) {
    var r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json();
    if (j.error === 'auth') { await Store.setMeta('token', null); throw Object.assign(new Error('auth'), { auth: true }); }
    if (j.error) throw new Error(j.error);
    return j;
  }

  /* Google 登入拿到 ID token 後，換成這支手機的通行碼 */
  async function loginWithGoogle(idToken) {
    var dev = (navigator.userAgent.match(/iPhone|iPad|Android|Mac|Windows/) || ['手機'])[0];
    var j = await call({ a: 'login', idToken: idToken, device: dev });
    await Store.setMeta('token', j.token); await Store.setMeta('me', j.person); await Store.setMeta('email', j.email);
    await Store.setMeta('cursor', 0);
    return j;
  }
  async function loginLocal(person) { await Store.setMeta('me', person); await Store.setMeta('token', 'local'); }
  async function logout() { await Store.setMeta('token', null); }

  async function run() {
    if (!online() || running) return;
    if (!Store.meta('token') || Store.meta('token') === 'local') return;
    if (!navigator.onLine) { setState('offline'); return; }
    running = true; setState('busy');
    try {
      var push = Store.dirtyDocs();
      var j = await call({ a: 'sync', token: Store.meta('token'), since: Store.meta('cursor') || 0, push: push });
      Store.acked(j.accepted || []);
      Store.merge(j.docs || []);
      await Store.setMeta('cursor', j.now);
      await Store.setMeta('lastSync', Date.now());
      if (j.person) await Store.setMeta('me', j.person);
      backoff = 0; setState(Store.dirtyDocs().length ? 'pending' : 'ok');
    } catch (e) {
      backoff = Math.min(60000, (backoff || 2000) * 2);
      setState(e.auth ? 'auth' : 'err', e.message);
      if (!e.auth) setTimeout(run, backoff);
    } finally { running = false; }
  }
  function soon() { clearTimeout(timer); timer = setTimeout(run, 1200); }

  async function devices() { return call({ a: 'devices', token: Store.meta('token') }); }
  async function revoke(target) { return call({ a: 'revoke', token: Store.meta('token'), target: target }); }
  async function prefs(p) { return call({ a: 'prefs', token: Store.meta('token'), prefs: p }); }
  async function photoPut(data, rec) { return call({ a: 'photoPut', token: Store.meta('token'), data: data, rec: rec }); }
  async function photoGet(id) { return call({ a: 'photoGet', token: Store.meta('token'), id: id }); }

  function start() {
    Store.onChange(function () { if (Store.dirtyDocs().length) soon(); });
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
    setInterval(function () { if (!document.hidden) run(); }, 60000);
    run();
  }

  return { online: online, loginWithGoogle: loginWithGoogle, loginLocal: loginLocal, logout: logout, run: run, start: start,
    devices: devices, revoke: revoke, prefs: prefs, photoPut: photoPut, photoGet: photoGet, state: function () { return state; }, onState: function (f) { listeners.push(f); } };
})();
