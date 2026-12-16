(function (root) {
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  const DB_NAME = 'corange-lianxu-offline', STATE = 'state', MEDIA = 'media';
  let opening, backend = 'indexeddb';
  const urls = new Map(), pendingURLs = new Map();
  function database() {
    if (!opening) opening = new Promise(resolve => {
      let request, settled = false;
      const finish = db => { if (settled) { if (db) db.close(); return; } settled = true; clearTimeout(timer); if (!db) backend = 'localstorage'; resolve(db); };
      const timer = setTimeout(() => finish(null), 5000);
      try {
        request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => { const db = request.result; if (!db.objectStoreNames.contains(STATE)) db.createObjectStore(STATE, { keyPath: 'key' }); if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA, { keyPath: 'id' }); };
        request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); finish(request.result); };
        request.onerror = () => finish(null); request.onblocked = () => finish(null);
      } catch (_) { finish(null); }
    });
    return opening;
  }
  function requestValue(db, store, key) {
    return new Promise((resolve, reject) => { const tx = db.transaction(store, 'readonly'), req = tx.objectStore(store).get(key); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  }
  const revision = raw => { try { const value = JSON.parse(raw); return Number.isInteger(value.revision) ? value.revision : -1; } catch (_) { return -1; } };
  function localRaw(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function mirror(key, raw, rev) {
    try { localStorage.setItem(key, raw); } catch (_) { /* The complete state is already durable in IndexedDB. */ }
    try { localStorage.setItem(key + '.revision', JSON.stringify({ revision: rev, at: Date.now(), nonce: Math.random() })); } catch (_) {}
  }
  async function load(key) {
    const db = await database(), local = localRaw(key); let persisted;
    if (db) persisted = await requestValue(db, STATE, key);
    const stored = persisted && persisted.raw;
    return stored && (!local || revision(stored) >= revision(local)) ? stored : local;
  }
  async function seed(key, state) {
    const raw = JSON.stringify(state), db = await database();
    if (!db) { localStorage.setItem(key, raw); return; }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STATE, 'readwrite'), store = tx.objectStore(STATE), req = store.get(key);
      req.onsuccess = () => { if (!req.result || revision(req.result.raw) <= state.revision) store.put({ key, raw, revision: state.revision }); };
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error(T('本机存储事务被取消')));
    }); mirror(key, raw, state.revision);
  }
  async function commit(key, state, expectedRevision) {
    const db = await database(), raw = JSON.stringify(state);
    if (!db) {
      const current = localRaw(key); if (current && revision(current) !== expectedRevision) { const error = new Error(T('其他窗口已更新数据')); error.currentRaw = current; throw error; }
      localStorage.setItem(key, raw); mirror(key, raw, state.revision); return raw;
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STATE, 'readwrite'), store = tx.objectStore(STATE), req = store.get(key); let conflict;
      req.onsuccess = () => {
        const current = req.result, local = localRaw(key), latestRaw = local && (!current || revision(local) > revision(current.raw)) ? local : current && current.raw;
        if (latestRaw && revision(latestRaw) !== expectedRevision) { conflict = new Error(T('其他窗口已更新数据')); conflict.currentRaw = latestRaw; tx.abort(); return; }
        store.put({ key, raw, revision: state.revision });
      };
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(conflict || tx.error || new Error(T('本机保存未成功')));
    }); mirror(key, raw, state.revision); return raw;
  }
  async function putRaw(key, raw) {
    const db = await database();
    if (!db) { localStorage.setItem(key, raw); return; }
    await new Promise((resolve, reject) => { const tx = db.transaction(STATE, 'readwrite'); tx.objectStore(STATE).put({ key, raw, revision: revision(raw) }); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    try { localStorage.setItem(key, raw); } catch (_) {}
  }
  async function removeRaw(key) {
    const db = await database();
    if (db) await new Promise((resolve, reject) => { const tx = db.transaction(STATE, 'readwrite'); tx.objectStore(STATE).delete(key); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    try { localStorage.removeItem(key); } catch (_) {}
  }
  function readDataURL(blob) { return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error || new Error(T('图片读取失败'))); r.readAsDataURL(blob); }); }
  function dataBlob(data) {
    if (typeof data !== 'string' || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/.test(data)) throw new Error(T('备份包含无效图片'));
    const [header, encoded] = data.split(','), binary = atob(encoded), bytes = new Uint8Array(binary.length);
    if (binary.length > 6 * 1024 * 1024) throw new Error(T('单张备份图片超过6MB'));
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: header.slice(5, header.indexOf(';')) });
  }
  function imageFrom(blob) {
    return new Promise((resolve, reject) => { const img = new Image(), url = URL.createObjectURL(blob); img.onload = () => { URL.revokeObjectURL(url); resolve(img); }; img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(T('这张图片无法解码，请换用PNG、JPEG或WebP'))); }; img.src = url; });
  }
  function canvasBlob(canvas, mime = 'image/webp', quality = .86) { return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error(T('图片处理失败'))), mime, quality)); }
  async function digest(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (root.crypto && root.crypto.subtle) { const hash = new Uint8Array(await root.crypto.subtle.digest('SHA-256', bytes)); return Array.from(hash).map(n => n.toString(16).padStart(2, '0')).join(''); }
    return sha256(bytes);
  }
  // The same SHA-256 is used on file: WebViews without WebCrypto, so image backups migrate unchanged.
  function sha256(bytes) {
    const k = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2], h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64); padded.set(bytes); padded[bytes.length] = 0x80;
    const data = new DataView(padded.buffer); data.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000)); data.setUint32(padded.length - 4, bytes.length * 8 >>> 0);
    const rotate = (x, n) => x >>> n | x << 32 - n, w = new Uint32Array(64);
    for (let offset = 0; offset < padded.length; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = data.getUint32(offset + i * 4);
      for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (rotate(a, 7) ^ rotate(a, 18) ^ a >>> 3) + w[i - 16] + (rotate(b, 17) ^ rotate(b, 19) ^ b >>> 10) + w[i - 7] >>> 0; }
      let [a,b,c,d,e,f,g,v] = h;
      for (let i = 0; i < 64; i++) { const t1 = v + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + (e & f ^ ~e & g) + k[i] + w[i] >>> 0, t2 = (rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0; v = g; g = f; f = e; e = d + t1 >>> 0; d = c; c = b; b = a; a = t1 + t2 >>> 0; }
      [a,b,c,d,e,f,g,v].forEach((v, i) => h[i] = h[i] + v >>> 0);
    }
    return h.map(n => n.toString(16).padStart(8, '0')).join('');
  }
  async function writeMedia(records) {
    const db = await database(); if (!db) throw new Error(T('当前环境未能打开图片存储，请重新打开链序后再试；现有记录未改变'));
    await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA, 'readwrite'), store = tx.objectStore(MEDIA); let failure;
      records.forEach(record => { const req = store.get(record.id); req.onsuccess = () => { const previous = req.result; if (previous && previous.digest !== record.digest) { failure = new Error(T('图片编号冲突，已停止导入以保护原图')); tx.abort(); } else store.put(record); }; });
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(failure || tx.error || new Error(T('图片保存失败，可能是设备空间不足')));
    });
  }
  async function addImage(file, options = {}) {
    if (!file || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) throw new Error(T('请选择PNG、JPEG、WebP或GIF图片'));
    if (file.size > 25 * 1024 * 1024) throw new Error(T('请选择25MB以内的图片'));
    const img = await imageFrom(file); if (img.naturalWidth * img.naturalHeight > 64000000) throw new Error(T('图片像素过大，请先选择较小的图片'));
    const limit = options.icon ? 512 : 1600;
    const ratio = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio)); canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio)); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = ratio === 1 && file.size <= (options.icon ? 80 * 1024 : 2 * 1024 * 1024) ? file : await canvasBlob(canvas), hash = await digest(blob), id = 'img-' + hash, name = String(file.name || T('图片')).slice(0, 200);
    const record = { id, name, mime: blob.type, size: blob.size, width: canvas.width, height: canvas.height, digest: hash, blob };
    await writeMedia([record]); return { id, name, mime: blob.type, size: blob.size, width: canvas.width, height: canvas.height };
  }
  async function getMedia(id) { const db = await database(); if (!db) throw new Error(T('本机图片存储不可用')); const record = await requestValue(db, MEDIA, id); if (!record) throw new Error(T('图片文件缺失，请重新导入包含图片的完整备份')); return record; }
  async function mediaURL(id) {
    if (urls.has(id)) return urls.get(id);
    if (pendingURLs.has(id)) return pendingURLs.get(id);
    const pending=getMedia(id).then(record=>{const url=URL.createObjectURL(record.blob);urls.set(id,url);if(urls.size>150){const oldest=urls.keys().next().value;URL.revokeObjectURL(urls.get(oldest));urls.delete(oldest);}return url;});pendingURLs.set(id,pending);
    try{return await pending;}finally{if(pendingURLs.get(id)===pending)pendingURLs.delete(id);}
  }
  async function exportMedia(ids) {
    const files = []; for (const id of [...new Set(ids)]) { const f = await getMedia(id); files.push({ id, name: f.name, mime: f.mime, size: f.size, width: f.width, height: f.height, digest: f.digest, data: await readDataURL(f.blob) }); } return files;
  }
  async function importMedia(files) {
    const records = [];
    for (const f of files || []) {
      const blob = dataBlob(f.data), hash = await digest(blob);
      if (f.digest && f.digest !== hash) throw new Error(T`图片校验失败：${f.name || f.id}`);
      const img = await imageFrom(blob); if (img.naturalWidth !== f.width || img.naturalHeight !== f.height || blob.type !== f.mime) throw new Error(T('图片尺寸或格式与备份不符'));
      records.push({ id: f.id, name: f.name || T('图片'), mime: blob.type, size: blob.size, width: f.width, height: f.height, digest: hash, blob });
    }
    if (records.length) await writeMedia(records);
  }
  const api = { database, load, seed, commit, putRaw, removeRaw, addImage, getMedia, mediaURL, exportMedia, importMedia, readDataURL, dataBlob, digest, sha256, backend: () => backend };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LianxuStorage = api;
})(typeof globalThis === 'object' ? globalThis : this);
