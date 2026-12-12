/* Saha Haritası – güvenlik ve GitHub yayın katmanı.
   Veri AES-256-GCM ile şifreli; anahtar sadece doğru kullanıcı adı + şifre ile tarayıcıda açılır.
   users.json: {v, dv, files[], slots{id:{s,i,k,d}}, vault}
     k = kullanıcı anahtarı (UK), şifreden türetilen anahtarla (PBKDF2) kilitli
     d = {dk, role, name}, UK ile kilitli  (dk = veri anahtarı)
     vault = {users:[{id,name,role,uk,t}]}, veri anahtarıyla kilitli (sadece yönetici paneli kullanır) */
(function (W) {
  'use strict';
  const te = new TextEncoder(), td = new TextDecoder();
  const ITER = 600000, LIM = 4 * 1024 * 1024;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const b64 = u8 => { let s = ''; const C = 0x8000; for (let i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s); };
  const unb64 = s => { const b = atob(String(s).trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  async function gz(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); }
  async function gunz(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function kek(pw, salt, iter) {
    const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function enc(key, u8) { const iv = rnd(12); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, u8)); const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return b64(o); }
  async function dec(key, s) { const u = unb64(s); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12))); }
  const encObj = (k, o) => enc(k, te.encode(JSON.stringify(o)));
  const decObj = async (k, s) => JSON.parse(td.decode(await dec(k, s)));
  const encData = async (k, text) => enc(k, await gz(te.encode(text)));
  const decData = async (k, s) => JSON.parse(td.decode(await gunz(await dec(k, s))));
  const reenc = async (oldK, newK, s) => enc(newK, await dec(oldK, s));
  async function uid(name) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('saha:' + name.trim().toLocaleLowerCase('tr')))); return [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function sha16(text) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(text))); return [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  function genPw(n = 14) { const A = 'ABCDEFGHJKLMNPRSTUVYZabcdefghijkmnprstuvyz23456789'; let s = ''; while (s.length < n) { for (const v of rnd(32)) { if (v < 250 && s.length < n) s += A[v % 50]; } } return s; }
  function pwProblem(pw) { if (pw.length < 12) return 'Şifre en az 12 karakter olmalı.'; if (!/[a-zçğıöşü]/.test(pw) || !/[A-ZÇĞİÖŞÜ]/.test(pw) || !/[0-9]/.test(pw)) return 'Şifrede büyük harf, küçük harf ve rakam olmalı.'; return ''; }

  async function makeSlot(pw, uk) { const salt = rnd(16); const K = await kek(pw, salt, ITER); return { s: b64(salt), i: ITER, k: await enc(K, uk) }; }
  async function openSlot(slot, pw) { const K = await kek(pw, unb64(slot.s), slot.i); return dec(K, slot.k); }
  async function setGrant(slot, uk, payload) { slot.d = await encObj(await aesKey(uk), payload); }

  async function session(U, id, uk) {
    const sl = U.slots[id]; if (!sl) { const e = new Error('gone'); e.code = 'gone'; throw e; }
    const g = await decObj(await aesKey(uk), sl.d);
    return { id, uk, ukB64: b64(uk), DK: await aesKey(unb64(g.dk)), dkB64: g.dk, role: g.role, name: g.name };
  }
  async function login(U, name, pw) {
    const id = await uid(name); const sl = U.slots[id];
    const bad = () => { const e = new Error('bad'); e.code = 'bad'; return e; };
    if (!sl) { await kek(pw, rnd(16), ITER); throw bad(); }   // aynı süre beklesin
    let uk; try { uk = await openSlot(sl, pw); } catch (e) { throw bad(); }
    return session(U, id, uk);
  }
  async function addUser(U, dkB64, users, name, role, pw) {
    name = name.trim(); if (!name) throw new Error('Kullanıcı adı boş olamaz.');
    const id = await uid(name); if (U.slots[id]) throw new Error('Bu kullanıcı adı zaten var.');
    const uk = rnd(32); const sl = await makeSlot(pw, uk); await setGrant(sl, uk, { dk: dkB64, role, name });
    U.slots[id] = sl; users.push({ id, name, role, uk: b64(uk), t: new Date().toISOString().slice(0, 10) });
    return id;
  }
  async function resetPw(U, user, pw) { const uk = unb64(user.uk); const old = U.slots[user.id]; const sl = await makeSlot(pw, uk); sl.d = old.d; U.slots[user.id] = sl; }
  const openVault = async (U, DK) => (await decObj(DK, U.vault)).users;
  async function sealVault(U, DK, users) { U.vault = await encObj(DK, { users }); }
  async function newInstall(adminName, adminPw) {
    const raw = rnd(32), dkB64 = b64(raw), DK = await aesKey(raw);
    const U = { v: 1, dv: 1, files: [], slots: {}, vault: '' }, users = [];
    await addUser(U, dkB64, users, adminName, 'admin', adminPw); await sealVault(U, DK, users);
    return { U, DK, dkB64 };
  }
  async function rekey(U, users) {
    const raw = rnd(32), dkB64 = b64(raw), DK = await aesKey(raw);
    for (const u of users) await setGrant(U.slots[u.id], unb64(u.uk), { dk: dkB64, role: u.role, name: u.name });
    await sealVault(U, DK, users); return { DK, dkB64 };
  }
  async function lockText(uk, text) { return enc(await aesKey(uk), te.encode(text)); }
  async function unlockText(uk, s) { return td.decode(await dec(await aesKey(uk), s)); }

  /* Klasörden yayın dosyaları: veri/*.json -> enc/*.enc (şifreli), diğer metin dosyaları olduğu gibi */
  const TEXT = /\.(html|js|json|css|txt|md|svg)$/i;
  const SKIP = /^(KURULUM\.html|BENIOKU.*|users\.json|desktop\.ini|thumbs\.db|\.ds_store)$/i;
  async function prepareFolder(fileList, DK, prog) {
    const all = [...fileList].map(f => ({ f, r: (f.webkitRelativePath || f.name).replace(/\\/g, '/') }));
    // paket kökünü bul: index.html ile veri/idx.json'un yan yana olduğu en kısa klasör (iç içe çıkarılmış zip'ler için)
    const set = new Set(all.map(x => x.r)); let root = null;
    for (const { r } of all) if (r === 'index.html' || r.endsWith('/index.html')) { const pre = r.slice(0, -10); if (set.has(pre + 'veri/idx.json') && (root === null || pre.length < root.length)) root = pre; }
    if (root === null) { const one = all[0] && all[0].r.includes('/') ? all[0].r.split('/')[0] + '/' : ''; root = one; }
    const list = all.filter(x => x.r.startsWith(root)).map(x => ({ f: x.f, p: x.r.slice(root.length) }));
    const out = [], names = [], skipped = []; let n = 0;
    for (const { f, p } of list) {
      n++; const base = p.split('/').pop();
      if (SKIP.test(base) || SKIP.test(p) || p.startsWith('.git/')) continue;
      if (p.startsWith('veri/')) {
        if (!/\.json$/i.test(p)) { skipped.push(p); continue; }
        const name = p.slice(5, -5); names.push(name);
        out.push({ path: 'enc/' + name + '.enc', content: await encData(DK, await f.text()) });
      } else if (TEXT.test(p) || base === '.nojekyll') out.push({ path: p, content: await f.text() });
      else skipped.push(p);
      if (prog && n % 10 === 0) prog(n, list.length);
    }
    if (!out.some(x => x.path === '.nojekyll')) out.push({ path: '.nojekyll', content: '\n' });
    return { files: out, names, skipped };
  }

  class GH {
    constructor(owner, repo, token) { this.o = owner.trim(); this.r = repo.trim(); this.t = token.trim(); this.branch = 'main'; }
    get base() { return `/repos/${encodeURIComponent(this.o)}/${encodeURIComponent(this.r)}`; }
    async api(m, p, body, accept) {
      const h = { Authorization: 'Bearer ' + this.t, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
      if (body) h['Content-Type'] = 'application/json';
      let r; try { r = await fetch('https://api.github.com' + p, { method: m, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
      catch (e) { const x = new Error('GitHub\'a bağlanılamadı. İnternet bağlantını kontrol et.'); x.status = 0; throw x; }
      if (!r.ok) {
        let t = ''; try { t = await r.text(); } catch (e) { }
        const msg = r.status === 401 ? 'Token geçersiz ya da süresi dolmuş.' : r.status === 403 ? 'Token bu depoya yazma iznine sahip değil (Contents: Read and write gerekli).' : r.status === 404 ? 'Depo bulunamadı ya da token bu depoyu göremiyor.' : 'GitHub hatası ' + r.status;
        const x = new Error(msg); x.status = r.status; x.body = t; throw x;
      }
      if (accept && accept.includes('raw')) return r.text();
      return r.status === 204 ? null : r.json();
    }
    async info() { const j = await this.api('GET', this.base); this.branch = j.default_branch || 'main'; if (j.permissions && !j.permissions.push) { const x = new Error('Token bu depoya yazma iznine sahip değil (Contents: Read and write gerekli).'); x.status = 403; throw x; } return j; }
    async raw(path) { try { return await this.api('GET', this.base + '/contents/' + path.split('/').map(encodeURIComponent).join('/') + '?ref=' + encodeURIComponent(this.branch), null, 'application/vnd.github.raw+json'); } catch (e) { if (e.status === 404) return null; throw e; } }
    async head() { try { return (await this.api('GET', this.base + '/git/ref/heads/' + encodeURIComponent(this.branch))).object.sha; } catch (e) { if (e.status === 409 || e.status === 404) return null; throw e; } }
    async commit(files, msg, prog, opt) {
      opt = opt || {};
      let parent = await this.head();
      if (!parent) { await this.api('PUT', this.base + '/contents/.nojekyll', { message: 'Başlangıç', content: 'Cg==', branch: this.branch }); parent = await this.head(); }
      let tree = (await this.api('GET', this.base + '/git/commits/' + parent)).tree.sha;
      let chunk = [], size = 0, done = 0;
      const flush = async () => {
        if (!chunk.length) return;
        try { tree = (await this.api('POST', this.base + '/git/trees', { base_tree: tree, tree: chunk.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.content })) })).sha; }
        catch (e) {
          if ([0, 401, 403, 404].includes(e.status)) throw e;
          const ents = [];
          for (const f of chunk) { const b = await this.api('POST', this.base + '/git/blobs', { content: b64(te.encode(f.content)), encoding: 'base64' }); ents.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); await sleep(900); }
          tree = (await this.api('POST', this.base + '/git/trees', { base_tree: tree, tree: ents })).sha;
        }
        done += chunk.length; if (prog) prog(done, files.length); chunk = []; size = 0;
      };
      for (const f of files) { if (size + f.content.length > LIM && chunk.length) await flush(); chunk.push(f); size += f.content.length; }
      await flush();
      const c = await this.api('POST', this.base + '/git/commits', { message: msg, tree, parents: opt.orphan ? [] : [parent] });
      await this.api('PATCH', this.base + '/git/refs/heads/' + encodeURIComponent(this.branch), { sha: c.sha, force: !!opt.orphan });
      return c.sha;
    }
  }

  W.GUV = { sha16, b64, unb64, uid, genPw, pwProblem, login, session, addUser, resetPw, openVault, sealVault, newInstall, rekey, reenc, encData, decData, lockText, unlockText, prepareFolder, GH };
})(window);
