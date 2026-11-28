/* 資料存在手機的 IndexedDB（比 localStorage 不容易被 iPhone 清掉），有網路再跟後端同步。
 * 每一筆資料（doc）都有：id、kind('rec' 帳 | 'wish' 待買 | 'setting' 設定 | 'pet' 寵物)、version、updatedAt、deleted
 * 改過還沒傳上去的 id 記在 dirty；同一筆以 version 大的為準（後端也會再擋一次）。
 */
var Store = (function () {
  'use strict';
  var DB = 'hongyun', db = null, docs = {}, meta = {}, listeners = [];
  var mem = !('indexedDB' in window) || !!window.HY_MEM;   // HY_MEM：測試頁用，只存在記憶體

  function open() {
    return new Promise(function (res) {
      if (mem) return res(null);
      var rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function () { var d = rq.result; d.createObjectStore('docs', { keyPath: 'id' }); d.createObjectStore('meta'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { mem = true; res(null); };
    });
  }
  function tx(store, mode, fn) {
    if (!db) return Promise.resolve();
    return new Promise(function (res, rej) {
      var t = db.transaction(store, mode), s = t.objectStore(store);
      fn(s); t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); };
    });
  }
  function getAll(store) {
    if (!db) return Promise.resolve([]);
    return new Promise(function (res) {
      var t = db.transaction(store, 'readonly'), s = t.objectStore(store), out = [];
      var c = s.openCursor();
      c.onsuccess = function () { var cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); };
    });
  }

  async function init() {
    db = await open();
    (await getAll('docs')).forEach(function (kv) { docs[kv[0]] = kv[1]; });
    (await getAll('meta')).forEach(function (kv) { meta[kv[0]] = kv[1]; });
    if (!meta.dirty) meta.dirty = [];
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  }

  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }

  function saveDocs(list) { return tx('docs', 'readwrite', function (s) { list.forEach(function (d) { s.put(d); }); }); }
  function setMeta(k, v) { meta[k] = v; return tx('meta', 'readwrite', function (s) { s.put(v, k); }); }

  /* 新增或修改一筆。回傳存好的 doc。 */
  function put(fields) {
    var now = Date.now(), me = meta.me || 'h';
    var old = fields.id && docs[fields.id];
    var d = old ? Object.assign({}, old, fields) : Object.assign({ id: uid(), createdAt: now, by: me, deleted: false }, fields);
    d.version = (old ? old.version || 0 : 0) + 1;
    d.updatedAt = now; d.updatedBy = me;
    docs[d.id] = d;
    if (meta.dirty.indexOf(d.id) < 0) meta.dirty.push(d.id);
    saveDocs([d]); setMeta('dirty', meta.dirty);
    emit();
    return d;
  }
  function putMany(list) { var out = list.map(function (f) { var d = put(f); return d; }); return out; }
  function remove(id) { return put({ id: id, deleted: true }); }
  function restore(id) { return put({ id: id, deleted: false }); }

  function get(id) { return docs[id]; }
  function all(kind, withDeleted) { return Object.keys(docs).map(function (k) { return docs[k]; }).filter(function (d) { return d.kind === kind && (withDeleted || !d.deleted); }); }
  function raw() { return Object.keys(docs).map(function (k) { return docs[k]; }); }

  /* 後端回來的資料：版本大的蓋掉版本小的；自己還沒傳的改動不被蓋掉 */
  function merge(incoming) {
    var changed = [];
    incoming.forEach(function (d) {
      var mine = docs[d.id];
      if (!mine || d.version > mine.version || (d.version === mine.version && meta.dirty.indexOf(d.id) < 0)) {
        docs[d.id] = d; changed.push(d);
      }
    });
    if (changed.length) { saveDocs(changed); emit(); }
  }
  function acked(ids) {
    meta.dirty = meta.dirty.filter(function (id) { return ids.indexOf(id) < 0; });
    setMeta('dirty', meta.dirty);
  }
  function dirtyDocs() { return meta.dirty.map(function (id) { return docs[id]; }).filter(Boolean); }

  function settings() { return docs.settings || null; }

  /* 從試用模式換成正式同步時，清掉這支手機上的試用資料 */
  async function wipe() {
    docs = {}; meta = { dirty: [] };
    await tx('docs', 'readwrite', function (s) { s.clear(); });
    await tx('meta', 'readwrite', function (s) { s.clear(); });
  }
  function exportAll() { return JSON.stringify({ exportedAt: new Date().toISOString(), docs: raw() }, null, 1); }

  return { init: init, put: put, putMany: putMany, remove: remove, restore: restore, get: get, all: all, raw: raw,
    merge: merge, acked: acked, wipe: wipe, dirtyDocs: dirtyDocs, settings: settings, exportAll: exportAll, uid: uid,
    meta: function (k) { return meta[k]; }, setMeta: setMeta, onChange: function (f) { listeners.push(f); } };
})();
