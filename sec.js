/* Saha Haritası – giriş ekranı, hesap menüsü ve yönetici paneli */
(function () {
  'use strict';
  const G = window.GUV;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SK = 'saha_oturum', TK = 'saha_ghtok', RK = 'saha_ghrepo';
  let U = null, S = null, readyRes, GHc = null, busy = false;
  window.SEC = {
    ready: new Promise(r => { readyRes = r; }),
    data: async n => { const r = await fetch('enc/' + n + '.enc?v=' + U.dv); if (!r.ok) throw new Error('veri ' + r.status); return G.decData(S.DK, await r.text()); },
    get me() { return S; },
    fresh: async n => {
      if (S && S.role === 'admin' && localStorage.getItem(TK)) { try { const gh = await getGH(); const t = await gh.raw('enc/' + n + '.enc'); if (t) return G.decData(S.DK, t); return null; } catch (e) { } }
      const r = await fetch('enc/' + n + '.enc?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return null; return G.decData(S.DK, await r.text());
    },
    /* oku-değiştir-yaz: okuma hatasında yazmaz, böylece kayıtlı veri boş veriyle ezilmez */
    update: async (n, fn, msg) => {
      const gh = await getGH(); const t = await gh.raw('enc/' + n + '.enc');
      const files = [{ path: 'enc/' + n + '.enc', content: await G.encData(S.DK, JSON.stringify(fn(t ? await G.decData(S.DK, t) : {}))) }];
      const U2 = JSON.parse(await gh.raw('users.json'));
      if (!(U2.files || []).includes(n)) { U2.files = [...new Set([...(U2.files || []), n])]; files.push({ path: 'users.json', content: JSON.stringify(U2) }); U.files = U2.files; }
      await gh.commit(files, msg);
    },
    canSave: () => !!(S && S.role === 'admin' && localStorage.getItem(TK)),
    saveFile: async (n, obj) => {
      const gh = await getGH(); const files = [{ path: 'enc/' + n + '.enc', content: await G.encData(S.DK, JSON.stringify(obj)) }];
      if (!(U.files || []).includes(n)) { const U2 = JSON.parse(await gh.raw('users.json')); U2.files = [...new Set([...(U2.files || []), n])]; files.push({ path: 'users.json', content: JSON.stringify(U2) }); U = U2; }
      await gh.commit(files, 'Aksiyon güncellemesi');
    }
  };

  const css = `
.sec-ov{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:#0a2540}
.sec-ov.dim{background:#0a2540cc}
.sec-card{width:min(400px,100%);background:#fff;color:#0a2540;border-radius:16px;padding:26px 24px;box-shadow:0 10px 40px #0006;font:16px/1.5 "Hanken Grotesk",system-ui,sans-serif}
.sec-logo{font-size:28px;font-weight:300;color:#0a2540}.sec-logo b{font-weight:700}
.sec-sub{margin:2px 0 18px;color:#4f6580;font-size:14px}
.sec-card label{display:block;font-size:14px;font-weight:600;margin:12px 0 4px}
.sec-card input:not([type=checkbox]){display:block;width:100%;height:46px;border:1px solid #c9d6e5;border-radius:10px;padding:0 12px;font-size:16px;margin-top:4px;background:#f7fafd;color:#0a2540}
.sec-card .sec-chk{display:flex;gap:8px;align-items:center;font-weight:400}
.sec-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#1a73e8;color:#fff;font-weight:600;font-size:15px;cursor:pointer}
.sec-btn:disabled{opacity:.55;cursor:default}
.sec-btn.wide{width:100%;margin-top:18px;height:48px;font-size:16px}
.sec-btn.ghost{background:#eef3f9;color:#0a2540}.sec-btn.red{background:#d93025}.sec-btn.sm{min-height:34px;padding:0 10px;font-size:13px}
.sec-msg{min-height:22px;margin-top:10px;color:#d93025;font-size:14px}
.sec-panel{width:min(760px,100%);max-height:92dvh;overflow:auto;background:#fff;color:#0a2540;border-radius:16px;padding:20px 22px 24px;box-shadow:0 10px 40px #0006;font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;position:relative}
.sec-panel h2{margin:0 40px 6px 0;font-size:22px}.sec-panel h3{margin:22px 0 8px;font-size:16px}
.sec-panel .x{position:absolute;right:12px;top:10px;width:40px;height:40px;border-radius:10px;border:0;background:#eef3f9;font-size:22px;cursor:pointer;color:#0a2540}
.sec-panel input{height:40px;border:1px solid #c9d6e5;border-radius:10px;padding:0 10px;font-size:15px;background:#f7fafd;color:#0a2540;width:100%}
.sec-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}.sec-row>*{flex:1 1 180px}.sec-row>.sec-btn{flex:0 0 auto}
.sec-panel label{font-size:13px;font-weight:600}
.sec-hint{color:#4f6580;font-size:13px;margin:6px 0 0}
.sec-tbl{width:100%;border-collapse:collapse;font-size:14px}.sec-tbl th,.sec-tbl td{text-align:left;padding:8px 6px;border-bottom:1px solid #e3eaf2;vertical-align:middle}
.sec-tbl td.act{text-align:right;white-space:nowrap}.sec-tbl td.act .sec-btn{margin-left:4px}
.sec-tag{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;background:#e8f0fe;color:#1a73e8;font-weight:600}
.sec-pw{margin-top:12px;padding:12px 14px;border-radius:12px;background:#e6f4ea;border:1px solid #b7e1c1}
.sec-pw code{font-size:17px;font-weight:700;letter-spacing:.03em;user-select:all}
.sec-log{margin-top:18px;padding:10px 12px;border-radius:10px;background:#f4f7fb;font-size:13px;min-height:20px;white-space:pre-wrap}
.sec-log.err{background:#fce8e6;color:#a50e0e}
.sec-ok{color:#188038;font-weight:600}
header h1 .upd{display:block;font-size:11px;font-weight:400;opacity:.75;letter-spacing:0;margin-top:2px;line-height:1.1}
@media(max-width:600px){.sec-tbl td.act{white-space:normal}.sec-tbl td.act .sec-btn{margin:3px 0 0 4px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const ov = document.createElement('div'); ov.className = 'sec-ov'; ov.id = 'secLog';
  ov.innerHTML = `<form class="sec-card" id="secForm" autocomplete="on">
<div class="sec-logo"><b>Saha</b> Haritası</div><p class="sec-sub">Tekyaz satış ekibi · giriş gerekli</p>
<label for="secU">Kullanıcı adı</label><input id="secU" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required>
<label for="secP">Şifre</label><input id="secP" type="password" name="password" autocomplete="current-password" required>
<label class="sec-chk"><input type="checkbox" id="secR" checked> Bu cihazda oturumum açık kalsın</label>
<button class="sec-btn wide" id="secB" type="submit" disabled>Yükleniyor…</button>
<div class="sec-msg" id="secM" role="alert"></div></form>`;
  document.body.appendChild(ov);
  const msg = t => { $('#secM').textContent = t; };

  const readStore = () => { try { return JSON.parse(localStorage.getItem(SK) || sessionStorage.getItem(SK) || 'null'); } catch (e) { return null; } };
  const clearStore = () => { try { localStorage.removeItem(SK); sessionStorage.removeItem(SK); } catch (e) { } };
  const saveStore = rem => { const v = JSON.stringify({ id: S.id, uk: S.ukB64 }); try { (rem ? localStorage : sessionStorage).setItem(SK, v); } catch (e) { } };
  const fetchU = async () => { const r = await fetch('users.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('users ' + r.status); return r.json(); };

  function enter() {
    ov.remove();
    try { const t = (U.sync && U.sync.t) || null; const h = document.querySelector('header h1'); if (t && h && !h.querySelector('.upd')) { const d = new Date(t); h.insertAdjacentHTML('beforeend', `<small class="upd" title="Son CRM güncellemesi">Güncelleme: ${d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</small>`); } } catch (e) { }
    const b = $('#bMe'); if (b) { b.hidden = false; b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-3px"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor"/></svg><span class="hm"> ' + esc(S.name) + '</span>'; b.title = b.ariaLabel = S.name + ' · hesap'; b.onclick = account; }
    readyRes();
  }
  async function start() {
    try { U = await fetchU(); }
    catch (e) { msg('Site henüz kurulmamış ya da şu an ulaşılamıyor. Biraz sonra sayfayı yenile.'); $('#secB').textContent = 'Giriş yap'; return; }
    const sv = readStore();
    if (sv) {
      try { S = await G.session(U, sv.id, G.unb64(sv.uk)); return enter(); }
      catch (e) { clearStore(); if (e.code === 'gone') msg('Bu cihazdaki erişimin kaldırılmış. Yöneticiyle görüş.'); }
    }
    const b = $('#secB'); b.disabled = false; b.textContent = 'Giriş yap'; $('#secU').focus();
  }
  $('#secForm').addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#secB'); if (b.disabled) return;
    b.disabled = true; b.textContent = 'Kontrol ediliyor…'; msg('');
    try { S = await G.login(U, $('#secU').value, $('#secP').value); saveStore($('#secR').checked); enter(); }
    catch (er) { msg(er.code === 'bad' ? 'Kullanıcı adı ya da şifre hatalı.' : 'Giriş yapılamadı: ' + er.message); b.disabled = false; b.textContent = 'Giriş yap'; $('#secP').select(); }
  });

  /* ---------- modal yardımcıları ---------- */
  function modal(html) {
    const m = document.createElement('div'); m.className = 'sec-ov dim'; m.innerHTML = `<div class="sec-panel" role="dialog" aria-modal="true">${html}<button class="x" aria-label="Kapat">×</button></div>`;
    m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('x')) { if (!busy) m.remove(); } });
    document.body.appendChild(m); return m;
  }
  function account() {
    const m = modal(`<h2>${esc(S.name)}</h2><p class="sec-hint">${S.role === 'admin' ? 'Yönetici' : 'Kullanıcı'} olarak giriş yaptın.</p>
<div class="sec-row" style="margin-top:16px">${S.role === 'admin' ? '<button class="sec-btn" id="mAdm">Yönetim paneli</button>' : ''}<button class="sec-btn ghost" id="mOut">Çıkış yap</button></div>
<p class="sec-hint" style="margin-top:14px">Çıkış yapınca bu cihazda tekrar şifre sorulur.</p>`);
    m.querySelector('#mOut').onclick = () => { clearStore(); location.reload(); };
    const a = m.querySelector('#mAdm'); if (a) a.onclick = () => { m.remove(); admin(); };
  }

  /* ---------- yönetici paneli ---------- */
  function repoGuess() {
    try { const v = JSON.parse(localStorage.getItem(RK) || 'null'); if (v) return v; } catch (e) { }
    const h = location.hostname, m = h.match(/^([^.]+)\.github\.io$/i);
    return { o: m ? m[1] : '', r: m ? (location.pathname.split('/')[1] || (m[1] + '.github.io')) : '' };
  }
  async function getGH() {
    if (GHc) return GHc;
    const rp = repoGuess(); const s = localStorage.getItem(TK);
    if (!s || !rp.o || !rp.r) throw new Error('Önce GitHub bağlantısını kaydet (hesap, depo ve token).');
    const tok = await G.unlockText(S.uk, s); const g = new G.GH(rp.o, rp.r, tok); await g.info(); GHc = g; return g;
  }
  let P = null;
  const log = (t, err) => { const l = P && P.querySelector('#aLog'); if (l) { l.textContent = t; l.classList.toggle('err', !!err); } };

  async function admin() {
    const rp = repoGuess();
    P = modal(`<h2>Yönetim paneli</h2><p class="sec-hint">Kullanıcı ekle, erişim kaldır, şifre sıfırla, veriyi güncelle. Değişiklikler GitHub'a kaydedilir ve 1–2 dakika içinde siteye yansır.</p>
<h3>GitHub bağlantısı</h3>
<div class="sec-row"><label>GitHub hesabı<input id="aO" value="${esc(rp.o)}" autocapitalize="none"></label><label>Depo<input id="aR" value="${esc(rp.r)}" autocapitalize="none"></label></div>
<div class="sec-row" style="margin-top:8px"><label>Token<input id="aT" type="password" placeholder="${localStorage.getItem(TK) ? 'Kayıtlı (değiştirmek için yenisini yapıştır)' : 'github_pat_…'}" autocomplete="off"></label><button class="sec-btn" id="aTS">Bağlan ve kaydet</button></div>
<p class="sec-hint" id="aTM">Token sadece bu cihazda, senin anahtarınla şifrelenmiş olarak saklanır.</p>
<h3>Kullanıcılar</h3><table class="sec-tbl"><thead><tr><th>Kullanıcı adı</th><th>Rol</th><th>Eklenme</th><th></th></tr></thead><tbody id="aU"><tr><td colspan="4">Yükleniyor…</td></tr></tbody></table>
<div class="sec-row" style="margin-top:10px"><label>Yeni kullanıcı adı<input id="aN" placeholder="ör. ahmet.yilmaz" autocapitalize="none" spellcheck="false"></label><button class="sec-btn" id="aAdd">Kullanıcı ekle</button></div>
<div id="aPw"></div>
<h3>CRM verisini güncelle</h3>
<p class="sec-hint" id="aSyncL"></p>
<div class="sec-row" style="margin-top:8px"><button class="sec-btn" id="aSync">CRM verisini güncelle</button><a class="sec-btn ghost" id="aBm" style="flex:0 0 auto;text-decoration:none" title="Yer imleri çubuğuna sürükle">CRM verisini güncelle</a></div>
<p class="sec-hint">Yer imleri çubuğundaki <b>CRM verisini güncelle</b>'ye Dynamics açıkken tıkla; gerisi kendiliğinden olur. CRM'e hiçbir şey yazılmaz.</p>
<div class="sec-log" id="aSyncS">${esc(SY.msg || '')}</div>
<h3>Veri</h3><p class="sec-hint" id="aDv"></p>
<div class="sec-row" style="margin-top:8px"><label class="sec-btn ghost" style="flex:0 0 auto">Veri güncelle (klasör seç)<input type="file" id="aF" webkitdirectory directory multiple hidden></label><button class="sec-btn ghost" id="aRk">Şifreleme anahtarını yenile</button></div>
<div class="sec-row" style="margin-top:8px"><label class="sec-btn ghost" style="flex:0 0 auto">Aksiyon listesi yükle (.json)<input type="file" id="aAct" accept=".json,application/json" hidden></label></div>
<p class="sec-hint">Veri güncelle: sana gönderdiğim yeni paketin klasörünü seç; veri burada şifrelenip yüklenir. Anahtarı yenilemek, eski bir kopyası olan birinin yeni veriyi açmasını engeller (erişim kaldırınca otomatik yapılır).</p>
<div class="sec-log" id="aLog"></div>`);
    P.querySelector('#aTS').onclick = saveToken;
    P.querySelector('#aAdd').onclick = addU;
    P.querySelector('#aN').addEventListener('keydown', e => { if (e.key === 'Enter') addU(); });
    P.querySelector('#aRk').onclick = () => mutate('Şifreleme anahtarı yenileniyor', async (U2, users, gh) => rekeyAll(U2, users, gh, 'Şifreleme anahtarı yenilendi.'));
    P.querySelector('#aF').onchange = e => { const fl = [...(e.target.files || [])]; e.target.value = ''; if (fl.length) updData(fl); };
    P.querySelector('#aU').addEventListener('click', onUserAct);
    P.querySelector('#aAct').onchange = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; let inc; try { inc = JSON.parse(await f.text()); } catch (er) { log('Dosya okunamadı: ' + er.message, true); return; }
      const cur = (await SEC.fresh('acts').catch(() => null)) || { lists: [] }; for (const l of inc.lists || []) { const i = cur.lists.findIndex(x => x.id === l.id); if (i >= 0) cur.lists[i] = l; else cur.lists.push(l); }
      mutate('Aksiyon listesi yükleniyor', async U2 => { U2.files = [...new Set([...(U2.files || []), 'acts'])]; return { files: [{ path: 'enc/acts.enc', content: await G.encData(S.DK, JSON.stringify(cur)) }], bumpDv: true, msg: 'Aksiyon listesi', done: `${(inc.lists || []).length} aksiyon listesi yüklendi (${(inc.lists || []).reduce((t, l) => t + (l.rows || []).length, 0)} firma). Bir sonraki CRM güncellemesinde firmalar CRM ile eşleşir.` }; }); };
    P.querySelector('#aBm').href = BOOKMARK;
    P.querySelector('#aBm').onclick = e => { e.preventDefault(); syncMsg('Bu düğmeyi tıklamak yerine yer imleri çubuğuna sürükle. Yer imleri çubuğu görünmüyorsa Ctrl+Shift+B.'); };
    P.querySelector('#aSync').onclick = () => { if (SY.busy) return; const w = window.open(CRM_URL, 'sahacrm'); if (w) { SY.peer = w; syncMsg('Dynamics açıldı. O sekmede yer imindeki "CRM verisini güncelle"ye tıkla.'); } else syncMsg('Dynamics sekmesi açılamadı; açılır pencereye izin ver.', true); };
    render();
  }
  async function render() {
    if (!P) return;
    let users = [];
    try { users = await G.openVault(U, S.DK); } catch (e) { }
    users.sort((a, b) => (a.role === 'admin' ? -1 : 0) - (b.role === 'admin' ? -1 : 0) || a.name.localeCompare(b.name, 'tr'));
    P.querySelector('#aU').innerHTML = users.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${u.role === 'admin' ? '<span class="sec-tag">Yönetici</span>' : 'Kullanıcı'}</td><td>${esc(u.t)}</td><td class="act">${u.id === S.id
      ? '<button class="sec-btn ghost sm" data-a="me">Şifremi değiştir</button>'
      : `<button class="sec-btn ghost sm" data-a="reset" data-id="${u.id}">Şifre sıfırla</button><button class="sec-btn red sm" data-a="del" data-id="${u.id}">Erişimi kaldır</button>`}</td></tr>`).join('') || '<tr><td colspan="4">Kullanıcı yok.</td></tr>';
    P.querySelector('#aDv').textContent = `Yayındaki veri sürümü: ${U.dv} · ${U.files.length} şifreli dosya`;
    const sl = P.querySelector('#aSyncL'); if (sl) sl.textContent = U.sync ? `Son CRM güncellemesi: ${new Date(U.sync.t).toLocaleString('tr-TR')} · ${(U.sync.rows || 0).toLocaleString('tr-TR')} kayıt okundu` : 'Henüz CRM\'den güncelleme yapılmadı.';
  }
  function setBusy(v) { busy = v; if (P) P.querySelectorAll('button,input').forEach(b => { if (!b.classList.contains('x')) b.disabled = v; }); }

  async function mutate(label, fn) {
    if (busy) return false; setBusy(true); log(label + '…');
    try {
      const gh = await getGH();
      const raw = await gh.raw('users.json'); if (!raw) throw new Error('Depoda users.json bulunamadı.');
      const U2 = JSON.parse(raw);
      Object.assign(S, await G.session(U2, S.id, S.uk));
      const users = await G.openVault(U2, S.DK);
      const r = await fn(U2, users, gh);
      if (r.bumpDv) U2.dv = (U2.dv || 1) + 1;
      const files = [...(r.files || []), { path: 'users.json', content: JSON.stringify(U2) }];
      await gh.commit(files, r.msg || label, (d, t) => { log(`${label}… GitHub'a yükleniyor ${d}/${t}`); if (r.prog) r.prog(d, t); }, { orphan: !!r.orphan });
      U = U2; if (r.newKey) { S.DK = r.newKey.DK; S.dkB64 = r.newKey.dkB64; }
      log('✓ ' + r.done + ' Değişiklik 1–2 dakika içinde siteye yansır.');
      await render(); if (r.after) r.after(); return true;
    } catch (e) { log('Hata: ' + e.message, true); SY.lastErr = e.message; return false; }
    finally { setBusy(false); }
  }
  async function rekeyAll(U2, users, gh, done) {
    const old = S.DK; const nk = await G.rekey(U2, users); const files = []; let i = 0;
    for (const n of U2.files) {
      const t = await gh.raw('enc/' + n + '.enc'); i++;
      if (t) files.push({ path: 'enc/' + n + '.enc', content: await G.reenc(old, nk.DK, t) });
      if (i % 5 === 0) log(`Veri yeniden şifreleniyor ${i}/${U2.files.length}`);
    }
    return { files, newKey: nk, bumpDv: true, orphan: true, msg: 'Şifreleme anahtarı yenilendi', done };
  }

  async function saveToken() {
    const o = P.querySelector('#aO').value.trim(), r = P.querySelector('#aR').value.trim(), t = P.querySelector('#aT').value.trim();
    const m = P.querySelector('#aTM');
    if (!o || !r) { m.textContent = 'GitHub hesabı ve depo adı gerekli.'; return; }
    let tok = t; if (!tok) { const s = localStorage.getItem(TK); if (s) tok = await G.unlockText(S.uk, s); }
    if (!tok) { m.textContent = 'Token yapıştır.'; return; }
    setBusy(true); m.textContent = 'Kontrol ediliyor…';
    try { const g = new G.GH(o, r, tok); await g.info(); localStorage.setItem(RK, JSON.stringify({ o, r })); localStorage.setItem(TK, await G.lockText(S.uk, tok)); GHc = g; P.querySelector('#aT').value = ''; m.innerHTML = '<span class="sec-ok">Bağlandı, yazma izni var.</span> Token bu cihazda şifreli saklandı.'; }
    catch (e) { m.textContent = 'Bağlanamadı: ' + e.message; }
    finally { setBusy(false); }
  }
  function showPw(name, pw, title) {
    const url = location.origin + location.pathname;
    const text = `Saha Haritası\nAdres: ${url}\nKullanıcı adı: ${name}\nŞifre: ${pw}`;
    P.querySelector('#aPw').innerHTML = `<div class="sec-pw"><b>${esc(title)}</b><br>Kullanıcı adı: <code>${esc(name)}</code><br>Şifre: <code>${esc(pw)}</code><br><span class="sec-hint">Bu şifre bir daha gösterilmez. Kişiye telefonda ya da yüz yüze ilet; e-postayla göndermemeye çalış.</span><div style="margin-top:8px"><button class="sec-btn sm" id="aCp">Bilgileri kopyala</button></div></div>`;
    P.querySelector('#aCp').onclick = e => { const done = () => e.target.textContent = 'Kopyalandı'; if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => { }); };
  }
  function addU() {
    const name = P.querySelector('#aN').value.trim();
    if (!/^[\p{L}0-9._-]{3,40}$/u.test(name)) { log('Kullanıcı adı 3–40 karakter olmalı; harf, rakam, nokta, tire ya da alt çizgi kullan (boşluk yok).', true); return; }
    const pw = G.genPw(14);
    mutate('Kullanıcı ekleniyor', async (U2, users) => {
      await G.addUser(U2, S.dkB64, users, name, 'user', pw); await G.sealVault(U2, S.DK, users);
      return { msg: 'Kullanıcı eklendi', done: `${name} eklendi.`, after: () => { P.querySelector('#aN').value = ''; showPw(name, pw, 'Yeni kullanıcı'); } };
    });
  }
  function onUserAct(e) {
    const b = e.target.closest('button[data-a]'); if (!b || busy) return;
    const a = b.dataset.a, id = b.dataset.id;
    if (a === 'me') return changeMine();
    if (a === 'reset') {
      const pw = G.genPw(14);
      return mutate('Şifre sıfırlanıyor', async (U2, users) => { const u = users.find(x => x.id === id); if (!u) throw new Error('Kullanıcı bulunamadı.'); await G.resetPw(U2, u, pw); return { msg: 'Şifre sıfırlandı', done: `${u.name} için yeni şifre oluşturuldu.`, after: () => showPw(u.name, pw, 'Yeni şifre') }; });
    }
    if (a === 'del') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Eminim, kaldır'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Erişimi kaldır'; } }, 5000); return; }
      return mutate('Erişim kaldırılıyor', async (U2, users, gh) => {
        const u = users.find(x => x.id === id); if (!u) throw new Error('Kullanıcı bulunamadı.');
        delete U2.slots[id]; const rest = users.filter(x => x.id !== id);
        const r = await rekeyAll(U2, rest, gh, `${u.name} artık giriş yapamaz; veri yeni anahtarla şifrelendi.`);
        r.msg = 'Erişim kaldırıldı'; return r;
      });
    }
  }
  function changeMine() {
    P.querySelector('#aPw').innerHTML = `<div class="sec-pw" style="background:#f4f7fb;border-color:#dbe4ef"><b>Şifreni değiştir</b><div class="sec-row" style="margin-top:8px"><label>Yeni şifre<input id="aP1" type="password" autocomplete="new-password"></label><label>Tekrar<input id="aP2" type="password" autocomplete="new-password"></label><button class="sec-btn" id="aPS">Kaydet</button></div><p class="sec-hint">En az 12 karakter; büyük harf, küçük harf ve rakam içersin.</p></div>`;
    P.querySelector('#aPS').onclick = () => {
      const p1 = P.querySelector('#aP1').value, p2 = P.querySelector('#aP2').value, pr = G.pwProblem(p1);
      if (pr) return log(pr, true); if (p1 !== p2) return log('Şifreler aynı değil.', true);
      mutate('Şifren değiştiriliyor', async (U2, users) => { const u = users.find(x => x.id === S.id); await G.resetPw(U2, u, p1); return { msg: 'Yönetici şifresi değişti', done: 'Şifren değişti.', after: () => { P.querySelector('#aPw').innerHTML = ''; } }; });
    };
  }
  function updData(fl) {
    mutate('Veri güncelleniyor', async (U2) => {
      const r = await G.prepareFolder(fl, S.DK, (d, t) => log(`Dosyalar şifreleniyor ${d}/${t}`));
      if (!r.names.length && r.files.length <= 1) throw new Error('Seçilen klasörde yüklenecek dosya bulunamadı. Paketin ana klasörünü seç.');
      U2.files = [...new Set([...(U2.files || []), ...r.names])];
      return { files: r.files, bumpDv: true, orphan: true, msg: 'Veri güncellemesi', done: `${r.names.length} şifreli veri dosyası ve ${r.files.length - r.names.length} site dosyası yüklendi.` };
    });
  }

  /* ---------- CRM'den güncelleme ---------- */
  const CRM_ORIGIN = 'https://tekyaz.crm4.dynamics.com';
  const CRM_URL = CRM_ORIGIN + '/main.aspx?appid=b6b4b855-46b1-e911-a841-000d3ab0a861';
  const SITE = location.origin + location.pathname.replace(/[^/]*$/, '');
  const BOOKMARK = `javascript:(function(){var s=document.createElement('script');s.src='${SITE}crmsync.js?v='+Date.now();document.body.appendChild(s);})();`;
  const SY = { peer: null, busy: false, msg: '' };
  function syncMsg(t, err, toPeer) {
    SY.msg = t; const el = P && P.querySelector('#aSyncS'); if (el) { el.textContent = t; el.classList.toggle('err', !!err); }
    if (toPeer !== false && SY.peer) try { SY.peer.postMessage({ t: 'status', s: t }, CRM_ORIGIN); } catch (e) { }
  }
  async function loadGeo(gh) {
    const raw = await gh.raw('enc/geo.enc');
    if (raw) { try { return await G.decData(S.DK, raw); } catch (e) { } }
    const g = {}; try { const idx = await SEC.data('idx'); for (const r of idx.a) if (r[3] && r[4] && r[5] !== 'ilçe') g[r[0]] = [r[3], r[4], r[5] || 'crm']; for (const r of (idx.L || [])) if (r[3] && r[4] && r[5] !== 'ilçe') g['L' + r[0]] = [r[3], r[4], r[5] || 'crm']; } catch (e) { }
    return g;
  }
  window.addEventListener('message', async e => {
    if (e.origin !== CRM_ORIGIN || !e.data || typeof e.data !== 'object') return;
    const m = e.data;
    if (m.t === 'hello') {
      if (!S || S.role !== 'admin' || SY.busy) return;
      SY.busy = true; SY.peer = e.source;
      try {
        const gh = await getGH(); SY.gh = gh; SY.geo = await loadGeo(gh);
        const old = Date.now() - 60 * 864e5, send = {};
        for (const [k, v] of Object.entries(SY.geo)) { if (v[0] || v[4] === 2) send[k] = v; else delete SY.geo[k]; }
        let known = []; try { const idx = await SEC.data('idx'); known = [...idx.a.map(r => r[0]), ...(idx.L || []).map(r => r[0])]; } catch (er) { }
        let extra = []; try { const A = await SEC.fresh('acts'); for (const l of (A && A.lists) || []) for (const r of l.rows || []) extra.push([l.id + '|' + r.k, r.n, r.il || '']); } catch (er) { }
        e.source.postMessage({ t: 'start', geo: send, known, extra }, CRM_ORIGIN); syncMsg('CRM okunuyor…', false, false);
      } catch (er) { SY.busy = false; syncMsg('Güncelleme başlatılamadı: ' + er.message + (P ? '' : ' Yönetim panelinden GitHub bağlantısını kontrol et.'), true); }
    } else if (m.t === 'progress') { if (SY.busy) syncMsg(`CRM okunuyor: ${m.step} · ${Number(m.rows).toLocaleString('tr-TR')} kayıt`, false, false); }
    else if (m.t === 'error') { SY.busy = false; syncMsg('CRM okunamadı: ' + m.msg, true, false); }
    else if (m.t === 'data' && SY.busy) processSync(m.out);
  });
  async function nomi(q) {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=tr&limit=1&accept-language=tr&q=' + encodeURIComponent(q + ', Türkiye'));
    await new Promise(z => setTimeout(z, 1100));
    if (!r.ok) throw new Error('nominatim ' + r.status);
    const j = await r.json(); return j && j[0] ? j[0] : null;
  }
  function variants(q) {
    const parts = q.split(',').map(x => x.trim()).filter(Boolean); const tail = parts.slice(-2).join(', '); const adr = parts.slice(0, -2).join(' ') || q;
    const v = [[q, 'adres']];
    const s = /([\p{L}\d.'\- ]{2,40}?\s(?:OSB|O\.S\.B\.?|Organize Sanayi(?: Bölgesi)?|Sanayi Sitesi|San\.? Sit(?:esi)?\.?|KSS|Küçük Sanayi))/iu.exec(adr);
    if (s) v.push([s[1].trim().replace(/^(?:\d+\.?\s*)?(?:cad(?:de(?:si)?)?|sok(?:ak|ağı)?|no)\b\.?\s*/i, '') + ', ' + tail, 'sanayi sitesi']);
    const m = /([\p{L}\d.'\-]{2,30}(?:\s[\p{L}\d.'\-]{2,30})?)\s+Mah(?:allesi|\.)?/iu.exec(adr);
    if (m) { const w = m[1].trim().split(/\s+/); if (w.length > 1) v.push([w[w.length - 1] + ' Mahallesi, ' + tail, 'mahalle']); v.push([m[1] + ' Mahallesi, ' + tail, 'mahalle']); }
    return v;
  }
  async function geocode(out) {
    const need = out.need || [], files = out.files, GEO = SY.geo; let ok = 0, n = 0, req = 0; const t0 = Date.now(), MAXR = 330, MAXT = 6 * 60e3;
    const aRow = new Map(files.idx.a.map(r => [r[0], r])), lRow = new Map(files.idx.L.map(r => [r[0], r]));
    for (const q of need) {
      if (req >= MAXR || Date.now() - t0 > MAXT) break; n++;
      if (n % 5 === 0) syncMsg(`Yeni adresler haritada bulunuyor: ${n} adres denendi, ${ok} bulundu`);
      const key = q.k === 'l' ? 'L' + q.id : q.id; let hit = null;
      try {
        for (const [qq, p] of variants(q.q)) { req++; const j = await nomi(qq); if (j) { hit = [+(+j.lat).toFixed(6), +(+j.lon).toFixed(6), p]; break; } if (req >= MAXR) break; }
        if (hit) { GEO[key] = hit; ok++; const row = q.k === 'l' ? lRow.get(q.id) : aRow.get(q.id); if (row) { row[3] = hit[0]; row[4] = hit[1]; row[5] = hit[2]; } }
        else GEO[key] = [0, 0, 'x', new Date().toISOString().slice(0, 10), 2];
      } catch (e) { }
    }
    return { ok, n, left: Math.max(0, (out.stats.needN || need.length) - n) };
  }
  async function processSync(out) {
    try {
      syncMsg(`CRM okundu: ${out.rows.toLocaleString('tr-TR')} kayıt, ${Math.round(out.secs / 60)} dk. Yeni adresler haritada bulunuyor…`);
      const gr = await geocode(out);
      const files = out.files; files.geo = SY.geo;
      let enc = 0, skip = 0;
      const okc = await mutate('CRM verisi yükleniyor', async (U2) => {
        U2.hs = U2.hs || {}; const list = [];
        const names = Object.keys(files);
        for (const name of names) {
          const text = JSON.stringify(files[name]); const h = await G.sha16(text);
          if (U2.hs[name] === h && (U2.files || []).includes(name)) { skip++; continue; }
          list.push({ path: 'enc/' + name + '.enc', content: await G.encData(S.DK, text) }); U2.hs[name] = h; enc++;
          if (enc % 10 === 0) syncMsg(`Şifreleniyor ${enc + skip}/${names.length}`);
        }
        U2.files = [...new Set([...(U2.files || []), ...names])];
        U2.sync = { t: new Date().toISOString(), rows: out.rows, secs: out.secs, stats: out.stats, geo: gr, skips: (out.skips || []).length };
        return { files: list, bumpDv: true, orphan: true, msg: 'CRM güncellemesi', prog: (d, t) => syncMsg(`GitHub'a yükleniyor ${d}/${t}`), done: `CRM güncellemesi yüklendi (${enc} dosya değişti).` };
      });
      if (!okc) throw new Error(SY.lastErr || 'GitHub\'a yüklenemedi.');
      const s = out.stats;
      syncMsg(`Bitti. ${s.accs.toLocaleString('tr-TR')} firma, ${s.opps.toLocaleString('tr-TR')} fırsat, ${s.leads.toLocaleString('tr-TR')} lead. ${enc} dosya güncellendi; ${gr.n ? `${gr.n} yeni adres arandı, ${gr.ok} tanesi haritaya eklendi` : 'yeni adres yok'}${gr.left ? ` (${gr.left.toLocaleString('tr-TR')} adres sonraki güncellemede)` : ''}. Site 1–2 dakika içinde yenilenir.`);
      try { SY.peer && SY.peer.postMessage({ t: 'finished', s: 'Bitti. Saha Haritası güncellendi; bu sekmeyi kapatabilirsin.' }, CRM_ORIGIN); } catch (e) { }
    } catch (e) { syncMsg('Yükleme hatası: ' + e.message, true); }
    finally { SY.busy = false; }
  }
  if (location.hash === '#crmsync') SEC.ready.then(() => { if (S.role === 'admin') { admin(); syncMsg('Dynamics\'ten veri bekleniyor…', false, false); } });

  start();
})();
