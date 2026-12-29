/* Saha Haritası – CRM'den güncelleme. Dynamics sekmesinde çalışır (yer imi ya da yönetim paneli ile).
   Veriyi senin oturumunla okur, uygulama dosyalarını hazırlar ve Saha Haritası yönetim paneline gönderir.
   CRM'e hiçbir şey yazmaz. */
(function () {
  'use strict';
  if (window.__sahaSync) { window.__sahaSync.show(); return; }
  if (!/\.dynamics\.com$/.test(location.hostname)) { window.open('https://tekyaz.crm4.dynamics.com/main.aspx?appid=b6b4b855-46b1-e911-a841-000d3ab0a861', '_blank'); return; }
  const SRC = (document.currentScript && document.currentScript.src) || window.__sahaSrc || '';
  const SITE = SRC ? SRC.replace(/crmsync\.js.*$/, '') : '';
  const SITE_ORIGIN = SITE ? new URL(SITE).origin : '';
  const API = '/api/data/v9.2/', FV = '@OData.Community.Display.V1.FormattedValue', LN = '@Microsoft.Dynamics.CRM.lookuplogicalname';
  const HDR = { Accept: 'application/json', 'OData-MaxVersion': '4.0', 'OData-Version': '4.0', Prefer: 'odata.maxpagesize=5000,odata.include-annotations="OData.Community.Display.V1.FormattedValue,Microsoft.Dynamics.CRM.lookuplogicalname"' };
  const FVK = new Set(['statuscode', 'statecode', 'new_uruntipi', 'new_abonelikbitistarihikontrol', 'new_teknikdestekanlasmasi', 'new_yenilenecekmi', 'new_lisansaidiyet', 'new_konu', 'caseorigincode', 'severitycode', 'new_mevcutyenimusteri', 'new_satissekli', 'new_odemetipi']);
  const LNK = new Set(['_customerid_value', '_regardingobjectid_value']);
  function compact(v, sel) { const o = {}; for (const f of sel) { const x = v[f]; if (x !== null && x !== undefined && x !== '') o[f] = x; if (f[0] === '_' || FVK.has(f)) { const fv = v[f + FV]; if (fv != null) o[f + FV] = fv; } if (LNK.has(f) && v[f + LN]) o[f + LN] = v[f + LN]; } return o; }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const D = v => v ? String(v).slice(0, 10) : null;
  const F = (x, k) => x[k + FV] ?? null;
  const strip = (s, n) => { if (!s) return null; s = String(s).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); return n && s.length > n ? s.slice(0, n) + '…' : s; };
  const S = { rows: 0, step: '', skips: [], t0: Date.now(), done: false, err: null };

  /* ---------- arayüz ---------- */
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:360px;max-width:calc(100vw - 32px);background:#0a2540;color:#fff;border-radius:14px;padding:16px 18px;font:14px/1.5 "Segoe UI",system-ui,sans-serif;box-shadow:0 10px 40px #0007';
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">Saha Haritası · CRM güncelleme</b><button id="ssx" style="background:none;border:0;color:#9fb6cf;font-size:20px;cursor:pointer">×</button></div><div id="sss" style="margin-top:8px"></div><div style="height:6px;background:#1d3d63;border-radius:3px;margin-top:10px;overflow:hidden"><div id="ssp" style="height:100%;width:0;background:#8fd3ff;transition:width .4s"></div></div><div id="ssm" style="margin-top:8px;color:#9fb6cf;font-size:12.5px"></div>';
  document.body.appendChild(box);
  box.querySelector('#ssx').onclick = () => { box.style.display = 'none'; };
  const ui = (s, p, m) => { if (s != null) box.querySelector('#sss').textContent = s; if (p != null) box.querySelector('#ssp').style.width = Math.round(p * 100) + '%'; if (m != null) box.querySelector('#ssm').textContent = m; };
  window.__sahaSync = { show: () => { box.style.display = ''; } };

  /* ---------- yönetim paneliyle bağlantı ---------- */
  let peer = window.opener && !window.opener.closed ? window.opener : null, started = false, GEO = {}, KNOWN = new Set(), EXTRA = [];
  const send = m => { try { peer && peer.postMessage(m, SITE_ORIGIN); } catch (e) { } };
  window.addEventListener('message', e => {
    if (e.origin !== SITE_ORIGIN || !e.data || typeof e.data !== 'object') return;
    if (e.data.t === 'start' && !started) { started = true; peer = e.source; GEO = e.data.geo || {}; KNOWN = new Set(e.data.known || []); EXTRA = e.data.extra || []; run(e.data.opt || {}); }
    if (e.data.t === 'status') ui(e.data.s, e.data.p, e.data.m);
    if (e.data.t === 'finished') { ui(e.data.s || 'Bitti. Bu sekmeyi kapatabilirsin.', 1, ''); }
  });
  const TEST = !!window.__sahaTest;
  if (TEST) { started = true; peer = null; setTimeout(() => run({}), 10); }
  ui('Yönetim paneline bağlanılıyor…', 0.01, 'Saha Haritası açık ve yönetici olarak giriş yapmış olmalısın.');
  if (!peer && !TEST) { peer = window.open(SITE + '#crmsync', 'sahaharita'); if (!peer) ui('Saha Haritası penceresi açılamadı.', 0, 'Tarayıcı açılır pencereyi engelledi. Adres çubuğundaki uyarıdan izin ver ve tekrar dene.'); }
  let hello = 0; const hi = setInterval(() => { if (started || hello++ > 120) { clearInterval(hi); if (!started) ui('Yönetim paneline bağlanılamadı.', 0, 'Saha Haritası\'nda yönetici olarak giriş yaptığından ve GitHub bağlantısının kayıtlı olduğundan emin ol.'); return; } send({ t: 'hello' }); }, 1000);

  /* ---------- okuma ---------- */
  async function page(url) {
    for (let t = 0; t < 5; t++) {
      let r; try { r = await fetch(url, { headers: HDR, credentials: 'same-origin' }); } catch (e) { await sleep(2000 * (t + 1)); continue; }
      if (r.ok) return r.json();
      if (r.status === 401) { const x = new Error('CRM oturumu kapanmış. Dynamics\'e tekrar giriş yap.'); x.fatal = true; throw x; }
      if (r.status === 429 || r.status >= 500 && r.status !== 500) { await sleep(3000 * (t + 1)); continue; }
      const txt = await r.text(); const x = new Error(txt.slice(0, 300)); x.bad = true; x.status = r.status; throw x;
    }
    throw new Error('CRM yanıt vermiyor.');
  }
  async function all(url, sel) { const out = []; let u = url; while (u) { const j = await page(u); for (const v of j.value) out.push(compact(v, sel)); S.rows += j.value.length; u = j['@odata.nextLink']; } return out; }
  const iso = t => new Date(t).toISOString().slice(0, 19) + 'Z';
  async function win(set, sel, filt, a, b) {
    const f = `createdon ge ${iso(a)} and createdon lt ${iso(b)}` + (filt ? ` and (${filt})` : '');
    try { return await all(`${API}${set}?$select=${sel.join(',')}&$filter=${encodeURIComponent(f)}`, sel); }
    catch (e) {
      if (!e.bad) throw e;
      const m = /property named '([^']+)'/.exec(e.message); if (m && sel.includes(m[1])) { sel.splice(sel.indexOf(m[1]), 1); return win(set, sel, filt, a, b); }
      if (b - a <= 60e3) { S.skips.push(set + ' ' + iso(a)); return []; }
      const mid = a + Math.floor((b - a) / 2); return [...await win(set, sel, filt, a, mid), ...await win(set, sel, filt, mid, b)];
    }
  }
  async function pull(label, set, sel, filt, fromIso) {
    S.step = label; const sel2 = sel.split(','); const from = Date.parse(fromIso || '1990-01-01T00:00:00Z'), to = Date.now() + 864e5 * 2;
    const ranges = []; let a = from; const y0 = new Date(from).getUTCFullYear();
    if (y0 < 2005) { ranges.push([a, Date.UTC(2005, 0, 1)]); a = Date.UTC(2005, 0, 1); }
    while (a < to) { const d = new Date(a); const n = Math.min(to, Date.UTC(d.getUTCFullYear() + 1, 0, 1)); ranges.push([a, n]); a = n; }
    const res = new Array(ranges.length); let i = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { while (i < ranges.length) { const k = i++; res[k] = await win(set, sel2, filt, ranges[k][0], ranges[k][1]); } }));
    return res.flat();
  }

  async function run(opt) {
    try {
      const now = new Date(); const cut = new Date(Date.UTC(now.getUTCFullYear() - 3, now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 19) + 'Z';
      const tick = setInterval(() => { ui('CRM okunuyor: ' + S.step, null, `${S.rows.toLocaleString('tr-TR')} kayıt · ${Math.round((Date.now() - S.t0) / 1000)} sn`); send({ t: 'progress', step: S.step, rows: S.rows }); }, 1500);
      const steps = [];
      const P = async (k, ...a) => { const v = await pull(...a); steps.push(k); ui(null, steps.length / 13); return v; };
      const opps = await P('opps', 'Fırsatlar', 'opportunities', 'opportunityid,name,statecode,statuscode,estimatedvalue,actualvalue,estimatedclosedate,actualclosedate,createdon,modifiedon,_customerid_value,_parentaccountid_value,_parentcontactid_value,_ownerid_value,new_urungrubu,new_alturungrubu,description,new_toplamsatisfiyati,new_toplamalisfiyati,new_indirimlisatisfiyati,new_indirimlialisfiyati,new_brutkartutari,new_brutkaryuzdesi,new_kdvorani,new_kdvtutari,new_kdvlitoplamtutar,_new_neredengeldiid_value,_new_neredenduydunuz_value');
      const accs = await P('accs', 'Firmalar', 'accounts', 'accountid,name,new_ticariunvan,telephone1,emailaddress1,new_adres,address1_line1,_new_ilid_value,address1_city,_new_ilceid_value,address1_county,_new_sektorid_value,_new_altsektorid_value,_ownerid_value,new_soniletisimtarihi,_new_sontelefongorusmesiid_value,new_latitude,new_longitude,address1_latitude,address1_longitude,_primarycontactid_value');
      const cons = await P('cons', 'İlgili kişiler', 'contacts', 'contactid,fullname,jobtitle,emailaddress1,telephone1,mobilephone,modifiedon,_parentcustomerid_value', 'statecode eq 0');
      const lics = await P('lics', 'Lisanslar', 'new_lisanses', 'new_lisansid,new_name,_new_urunid_value,new_uruntipi,new_adet,new_bitistarihi,new_abonelikbaslangictarihi,new_abonelikbitistarihi,new_abonelikbitistarihikontrol,new_teknikdestekanlasmasi,new_teknikdestekbitistarihi,new_yenilenecekmi,new_yenilemenotu,new_lisansaidiyet,_new_bayiid_value,_new_kilitid_value,statecode,_new_firmaid_value');
      const kils = await P('kil', 'Kilitler', 'new_kilits', 'new_kilitid,new_name,_new_urungrubuid_value,new_bitistarihi,_new_sahipdurumuid_value,_new_firmaid_value');
      const pays = await P('pay', 'Ödeme planları', 'new_odemes', 'new_odemeid,new_odemetarihi,new_odemetutari,new_odemetipi,new_taksitsayisi,new_gerceklesenodemetarihi,new_gecikmegunsayisi,new_tlodeme,statuscode,statecode,_transactioncurrencyid_value,_new_ilgilifirsatid_value');
      const notes = await P('notes', 'CRM notları', 'annotations', 'annotationid,subject,notetext,filename,createdon,_createdby_value,_objectid_value,objecttypecode', "objecttypecode eq 'account' or objecttypecode eq 'opportunity'");
      const fu = await P('fu', 'Fırsat ürünleri', 'new_firsaturunus', '_new_firsatid_value,new_sira,new_opsiyon,new_alisbirimlistefiyati,new_alisindirimyuzdesi,new_alisindirimbirimtutari,new_alisindirimlibirimfiyat,new_satisbirimlistefiyati,new_satisindirimyuzdesi,new_satisbirimindirimtutari,new_satisindirimlibirimfiyat,new_adet,new_lisanssuresi,new_alisindirimlitoplamfiyat,new_satisindirimlitoplamfiyat,new_brutkaryuzdesi,new_alistoplamlistefiyati,new_alistoplamindirimtutari,new_satistoplamlistefiyati,new_satistoplamindirimtutari,new_brutkartutari,new_satisturu,new_name,_new_urunid_value,_new_kilitid_value,_new_urungrubuid_value,_new_alturungrubuid_value');
      const incs = await P('inc', 'Servis talepleri', 'incidents', 'incidentid,ticketnumber,title,createdon,statuscode,statecode,_customerid_value,_primarycontactid_value,_new_urungrubuid_value,caseorigincode,severitycode,description,_ownerid_value', null, cut);
      const sas = await P('sa', 'Servis etkinlikleri', 'serviceappointments', 'subject,scheduledstart,scheduledend,actualend,createdon,statuscode,_new_servistalebiid_value,_regardingobjectid_value,_ownerid_value,description', null, cut);
      const lds = await P('ld', 'Lead\'ler', 'leads', 'leadid,companyname,fullname,jobtitle,telephone1,mobilephone,emailaddress1,new_adres,address1_line1,_new_ilid_value,_new_ilceid_value,address1_city,statuscode,statecode,createdon,_ownerid_value,description,websiteurl,_new_neredenduydunuz_value,_new_neredengeldiid_value,_parentaccountid_value,subject,_new_satistemsilcisiid_value,address1_latitude,address1_longitude');
      clearInterval(tick);
      ui('Uygulama dosyaları hazırlanıyor…', 0.97, `${S.rows.toLocaleString('tr-TR')} kayıt okundu`);
      await sleep(50);
      const out = build({ opps, accs, cons, lics, kils, pays, notes, fu, incs, sas, lds }, cut);
      out.skips = S.skips; out.rows = S.rows; out.secs = Math.round((Date.now() - S.t0) / 1000);
      ui('Veri yönetim paneline gönderildi; şifrelenip yükleniyor…', 1, 'Bu sekmeyi işlem bitene kadar kapatma.');
      if (TEST) { window.__sahaOut = out; ui('Deneme bitti', 1, ''); } else send({ t: 'data', out });
    } catch (e) { ui('Hata: ' + e.message, 0, 'Sayfayı yenileyip tekrar dene.'); send({ t: 'error', msg: e.message }); }
  }

  /* ---------- dosyaları hazırla (eski build2.py + wiz.py mantığı) ---------- */
  function build(R, cut) {
    const cutD = cut.slice(0, 10);
    const WON = new Set(['W - Win', 'Bitti-Satıldı']);
    const cat = o => WON.has(o.st) ? 1 : o.s === 0 ? 0 : 2;
    // fırsatlar
    const opps = R.opps.map(x => {
      const o = { id: x.opportunityid, a: x._parentaccountid_value || (x[`_customerid_value${LN}`] === 'account' ? x._customerid_value : null), n: x.name, s: x.statecode, st: F(x, 'statuscode'), ev: x.estimatedvalue, ecd: D(x.estimatedclosedate), c: D(x.createdon), m: D(x.modifiedon), ct: F(x, '_parentcontactid_value'), ow: F(x, '_ownerid_value'), g: x.new_urungrubu, ag: x.new_alturungrubu, av: x.actualvalue, acd: D(x.actualclosedate), ds: x.description ? strip(x.description, 3000) : undefined, ng: F(x, '_new_neredengeldiid_value'), nd: F(x, '_new_neredenduydunuz_value') };
      for (const k of Object.keys(o)) if (o[k] == null) delete o[k];
      const f = [x.new_toplamsatisfiyati, x.new_toplamalisfiyati, x.new_indirimlisatisfiyati, x.new_indirimlialisfiyati, x.new_brutkartutari, x.new_brutkaryuzdesi];
      if (f.some(v => v != null && v !== 0)) o.f = f;
      o._k = [x.new_kdvorani, x.new_kdvtutari, x.new_kdvlitoplamtutar];
      return o;
    }).filter(o => o.a);
    const accSet = new Set(opps.filter(o => o.c >= cutD).map(o => o.a));
    const oppById = {}; opps.forEach(o => { oppById[o.id] = o; });
    // aksiyon listelerindeki firmaları CRM ile eşleştir
    const nk = s => String(s || '').toLocaleUpperCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const byName = {}; for (const x of R.accs) { const k = nk(x.name); if (k) (byName[k] = byName[k] || []).push(x); }
    const actmap = {};
    for (const [key, n, il] of EXTRA) { const c = byName[nk(n)]; if (!c) continue; const m = c.find(x => nk(F(x, '_new_ilid_value') || x.address1_city) === nk(il)) || c[0]; actmap[key] = m.accountid; accSet.add(m.accountid); }
    // kişiler
    const conById = {}, cmap = {}, CI = [];
    for (const c of R.cons) {
      const r = { n: c.fullname, t: c.jobtitle, e: c.emailaddress1, p: c.telephone1, m: c.mobilephone, u: D(c.modifiedon) };
      for (const k of Object.keys(r)) if (r[k] == null) delete r[k];
      conById[c.contactid] = r;
      const a = c._parentcustomerid_value; if (a && accSet.has(a)) { (cmap[a] = cmap[a] || []).push(r); CI.push([c.contactid, a, r.n || null, r.t || null, r.e || null, r.p || null, r.m || null, r.u || null]); }
    }
    // son telefon görüşmesi tarihi
    // firmalar
    const accs = [];
    for (const x of R.accs) {
      if (!accSet.has(x.accountid)) continue;
      const pcn = x._primarycontactid_value && conById[x._primarycontactid_value];
      const a = { id: x.accountid, n: x.name, u: x.new_ticariunvan, tel: x.telephone1, em: x.emailaddress1, adr: (x.new_adres || x.address1_line1 || '').replace(/\s*\r?\n\s*/g, ', ').trim() || null, il: F(x, '_new_ilid_value') || (x.address1_city || '').toLocaleUpperCase('tr') || null, ilce: F(x, '_new_ilceid_value') || (x.address1_county || '').toLocaleUpperCase('tr') || null, sek: F(x, '_new_sektorid_value'), alt: F(x, '_new_altsektorid_value'), own: F(x, '_ownerid_value'), si: D(x.new_soniletisimtarihi), stel: F(x, '_new_sontelefongorusmesiid_value') };
      if (pcn) { a.pc = { n: pcn.n, t: pcn.t, p: pcn.p || pcn.m, e: pcn.e }; for (const k of Object.keys(a.pc)) if (a.pc[k] == null) delete a.pc[k]; }
      const lat = x.new_latitude || x.address1_latitude, lng = x.new_longitude || x.address1_longitude;
      if (lat && lng && lat > 34 && lat < 43 && lng > 25 && lng < 45) { a.lat = +(+lat).toFixed(6); a.lng = +(+lng).toFixed(6); }
      else { const g = GEO[a.id]; if (g && g[0]) { a.lat = g[0]; a.lng = g[1]; a.gp = g[2]; } }
      for (const k of Object.keys(a)) if (a[k] == null) delete a[k];
      accs.push(a);
    }
    // ilçe merkezleri (yaklaşık konum)
    const cent = {}; const key = (il, ilce) => ((il || '').toLocaleUpperCase('tr') + '|' + (ilce || '').toLocaleUpperCase('tr'));
    for (const a of accs) if (a.lat && a.gp !== 'ilçe' && a.ilce) (cent[key(a.il, a.ilce)] = cent[key(a.il, a.ilce)] || []).push([a.lat, a.lng]);
    const med = v => { const s = [...v].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
    const centOf = (il, ilce) => { const p = cent[key(il, ilce)]; return p && p.length >= 3 ? [+med(p.map(q => q[0])).toFixed(5), +med(p.map(q => q[1])).toFixed(5)] : null; };
    const need = [];
    for (const a of accs) if (!a.lat) {
      const g = GEO[a.id]; const tried = g && !g[0];
      if (a.adr && !tried && !KNOWN.has(a.id)) need.push({ k: 'a', id: a.id, q: [a.adr, a.ilce, a.il].filter(Boolean).join(', '), il: a.il, pr: 0 });
      const c = a.ilce && centOf(a.il, a.ilce); if (c) { a.lat = c[0]; a.lng = c[1]; a.gp = 'ilçe'; }
    }
    // lisanslar
    const lic = {};
    for (const x of R.lics) {
      const a = x._new_firmaid_value; if (!accSet.has(a)) continue;
      const td = F(x, 'new_teknikdestekanlasmasi');
      const l = { n: x.new_name, p: F(x, '_new_urunid_value'), tip: F(x, 'new_uruntipi'), q: x.new_adet, bit: D(x.new_bitistarihi), ab: D(x.new_abonelikbaslangictarihi), abb: D(x.new_abonelikbitistarihi), abk: F(x, 'new_abonelikbitistarihikontrol'), td: x.new_teknikdestekanlasmasi === true || td === 'Var' || td === 'Evet', tdb: D(x.new_teknikdestekbitistarihi), yen: F(x, 'new_yenilenecekmi'), yn: x.new_yenilemenotu, aid: F(x, 'new_lisansaidiyet'), bayi: F(x, '_new_bayiid_value'), kilit: F(x, '_new_kilitid_value'), st: F(x, 'statecode') };
      l.kid = x._new_kilitid_value || undefined;
      for (const k of Object.keys(l)) if (l[k] == null) delete l[k];
      (lic[a] = lic[a] || []).push(l);
    }
    const pay = {};
    for (const x of R.pays || []) { const oid = x._new_ilgilifirsatid_value; if (!oid) continue; (pay[oid] = pay[oid] || []).push([D(x.new_odemetarihi), x.new_odemetutari, F(x, 'new_odemetipi'), x.new_taksitsayisi, D(x.new_gerceklesenodemetarihi), x.new_gecikmegunsayisi, F(x, 'statuscode'), x.new_tlodeme === true ? 1 : 0, F(x, '_transactioncurrencyid_value')]); }
    for (const k in pay) pay[k].sort((p, q) => String(p[0] || '').localeCompare(String(q[0] || '')));
    const kil = {};
    for (const x of R.kils || []) { const a = x._new_firmaid_value; if (!accSet.has(a)) continue; (kil[a] = kil[a] || []).push([x.new_kilitid, x.new_name || null, F(x, '_new_urungrubuid_value'), D(x.new_bitistarihi), F(x, '_new_sahipdurumuid_value')]); }
    // notlar
    const NOTECAP = 400, notes = {};
    for (const x of R.notes) {
      const isA = x.objecttypecode === 'account'; const o = isA ? null : oppById[x._objectid_value];
      const a = isA ? x._objectid_value : o && o.a; if (!a || !accSet.has(a)) continue;
      const n = { c: D(x.createdon), by: F(x, '_createdby_value'), s: x.subject || undefined, x: x.notetext ? strip(x.notetext, 6000) : undefined, f: x.filename || undefined };
      if (o) n.on = o.c < cutD ? `${o.n} (${(o.c || '').slice(0, 4)}, ${o.st || ''})` : o.n;
      for (const k of Object.keys(n)) if (n[k] == null) delete n[k];
      (notes[a] = notes[a] || []).push(n);
    }
    // ürün satırları (kârlılık + sihirbaz)
    const prods = {}, wiz = {};
    for (const x of R.fu) {
      const oid = x._new_firsatid_value; const o = oppById[oid]; if (!o || !accSet.has(o.a)) continue;
      const ad = F(x, '_new_urunid_value') || x.new_name;
      (prods[oid] = prods[oid] || []).push([ad, F(x, '_new_urungrubuid_value'), F(x, '_new_alturungrubuid_value'), x.new_adet, x.new_satisindirimlitoplamfiyat, x.new_alisindirimlitoplamfiyat, x.new_brutkartutari, x.new_brutkaryuzdesi, x.new_opsiyon, x.new_satisturu, x.new_lisanssuresi, x.new_sira]);
      (wiz[oid] = wiz[oid] || []).push([x.new_sira, F(x, '_new_kilitid_value'), ad, x.new_opsiyon, x.new_alisbirimlistefiyati, x.new_alisindirimyuzdesi, x.new_alisindirimbirimtutari, x.new_alisindirimlibirimfiyat, x.new_satisbirimlistefiyati, x.new_satisindirimyuzdesi, x.new_satisbirimindirimtutari, x.new_satisindirimlibirimfiyat, x.new_adet, x.new_lisanssuresi, x.new_alisindirimlitoplamfiyat, x.new_satisindirimlitoplamfiyat, x.new_brutkaryuzdesi, x.new_alistoplamlistefiyati, x.new_alistoplamindirimtutari, x.new_satistoplamlistefiyati, x.new_satistoplamindirimtutari, x.new_brutkartutari, x.new_satisturu]);
    }
    for (const k in prods) prods[k].sort((p, q) => ((p[8] || 1) - (q[8] || 1)) || ((p[11] || 0) - (q[11] || 0)));
    for (const k in wiz) wiz[k].sort((p, q) => ((p[3] || 1) - (q[3] || 1)) || ((p[0] || 0) - (q[0] || 0)));
    // ürün grubu adları
    const gkey = x => x ? x.trim().toLocaleUpperCase('tr').replace(/İ/g, 'I') : '';
    const variants = {};
    for (const o of opps) for (const x of (o.g || '').split(',')) if (x.trim()) { const v = variants[gkey(x)] = variants[gkey(x)] || {}; v[x.trim()] = (v[x.trim()] || 0) + 1; }
    const gdisp = {}; for (const k in variants) gdisp[k] = Object.entries(variants[k]).sort((p, q) => q[1] - p[1])[0][0];
    const gl = o => [...new Set((o.g || '').split(',').filter(x => x.trim()).map(x => gdisp[gkey(x)]))].sort();
    const owners = {}, groups = {}, stats = {}, lstats = {};
    const ix = (d, k) => { if (!k) return -1; if (!(k in d)) d[k] = Object.keys(d).length; return d[k]; };
    const by = {}; for (const o of opps) if (accSet.has(o.a)) (by[o.a] = by[o.a] || []).push(o);
    // ek bölümler: aktiviteler, e-postalar, siparişler, ödemeler, servis
    const incAcc = {}; for (const x of R.incs) if (x[`_customerid_value${LN}`] === 'account') incAcc[x.incidentid] = x._customerid_value;
    const resolve = (x, extra) => {
      for (const k of extra || []) if (x[k] && accSet.has(x[k])) return x[k];
      const r = x._regardingobjectid_value, t = x[`_regardingobjectid_value${LN}`];
      if (!r) return null;
      if (t === 'account') return accSet.has(r) ? r : null;
      if (t === 'opportunity') { const o = oppById[r]; return o && accSet.has(o.a) ? o.a : null; }
      if (t === 'incident') { const a = incAcc[r]; return a && accSet.has(a) ? a : null; }
      return null;
    };
    const X = {}; const xa = (a, k, v) => { const e = X[a] = X[a] || {}; (e[k] = e[k] || []).push(v); };
    const incById = {};
    for (const x of R.incs) {
      const a = incAcc[x.incidentid]; if (!a || !accSet.has(a)) continue;
      const v = [x.ticketnumber, D(x.createdon), x.title, F(x, 'statuscode'), F(x, '_primarycontactid_value'), F(x, '_new_urungrubuid_value'), F(x, 'caseorigincode'), F(x, 'severitycode'), strip(x.description, 500), F(x, '_ownerid_value')];
      xa(a, 'sv', v); incById[x.incidentid] = a;
    }
    for (const x of R.sas) {
      const a = (x._new_servistalebiid_value && incAcc[x._new_servistalebiid_value]) || resolve(x); if (!a || !accSet.has(a)) continue;
      xa(a, 'sa', [D(x.scheduledstart || x.createdon), x.subject || null, F(x, 'statuscode'), F(x, '_ownerid_value'), strip(x.description, 400)]);
    }
    const desc = i => (p, q) => String(q[i] || '').localeCompare(String(p[i] || ''));
    for (const a in X) { const e = X[a]; if (e.sv) e.sv.sort(desc(1)); if (e.sa) e.sa.sort(desc(0)); }
    // indeks + parçalar
    const idx = [], dS = {}, wS = {}, xS = {};
    const K64 = id => (parseInt(id.slice(0, 2), 16) || 0) % 64;
    for (const a of accs) {
      const os = (by[a.id] || []).sort((p, q) => String(q.acd || q.m || q.c || '').localeCompare(String(p.acd || p.m || p.c || '')));
      const rec = os.filter(o => o.c >= cutD), ops = [];
      for (const o of rec) for (const g of (gl(o).length ? gl(o) : [null])) ops.push(cat(o), ix(owners, o.ow), ix(groups, g), ix(stats, o.st));
      const head = rec.find(o => cat(o) === 0) || rec[0];
      const ls = lic[a.id] || []; const act = ls.filter(l => l.st === 'Etkin').length;
      const h = head ? [head.n, ix(stats, head.st), ix(groups, gl(head)[0] || null), cat(head)] : null;
      idx.push([a.id, a.n, a.u || null, a.lat || null, a.lng || null, a.gp || null, a.ilce || null, a.il || null, ix(owners, a.own), ops, act, h, [(a.pc || {}).n || null, (a.pc || {}).t || null, (a.pc || {}).p || null, a.tel || null]]);
      const k = K64(a.id);
      const det = {}; for (const [kk, v] of Object.entries(a)) if (!['lat', 'lng', 'n', 'u', 'ilce', 'il', 'gp'].includes(kk)) det[kk] = v;
      det.o = os.map(o => { const c = Object.assign({}, o); delete c._k; if (prods[o.id]) c.pr = prods[o.id].map(r => r.slice(0, 10)); return c; });
      det.l = ls; if (kil[a.id]) det.k = kil[a.id];
      const pcn = (a.pc || {}).n; const cs = (cmap[a.id] || []).sort((p, q) => ((p.n !== pcn) - (q.n !== pcn)) || String(p.n || '').toLocaleLowerCase('tr').localeCompare(String(q.n || '').toLocaleLowerCase('tr')));
      det.csn = cs.length; det.cs = cs.slice(0, 400);
      det.nt = (notes[a.id] || []).sort((p, q) => String(q.c || '').localeCompare(String(p.c || ''))).slice(0, NOTECAP);
      (dS[k] = dS[k] || {})[a.id] = det;
      const wk = k % 16; for (const o of os) { if (wiz[o.id]) { const w = (wS[wk] = wS[wk] || {}); w[o.id] = { l: wiz[o.id] }; if (o._k && o._k.some(v => v != null)) w[o.id].k = o._k; } if (pay[o.id]) { const w = (wS[wk] = wS[wk] || {}); (w[o.id] = w[o.id] || {}).p = pay[o.id]; } }
      if (X[a.id]) (xS[k] = xS[k] || {})[a.id] = X[a.id];
    }
    // lead'ler
    const Ld = [], ldS = {}; let jit = 0;
    for (const x of R.lds) {
      const il = F(x, '_new_ilid_value') || (x.address1_city || '').toLocaleUpperCase('tr') || null, ilce = F(x, '_new_ilceid_value') || null;
      const adr = (x.new_adres || x.address1_line1 || '').replace(/\s*\r?\n\s*/g, ', ').trim() || null;
      let lat = x.address1_latitude, lng = x.address1_longitude, gp = null;
      if (!(lat && lng)) { const g = GEO['L' + x.leadid]; if (g && g[0]) { lat = g[0]; lng = g[1]; gp = g[2]; } else {
        lat = lng = null; const tried = g && !g[0];
        if (adr && !tried && !KNOWN.has(x.leadid)) need.push({ k: 'l', id: x.leadid, q: [adr, ilce, il].filter(Boolean).join(', '), il, pr: x.statecode === 0 ? 1 : 2, c: x.createdon });
        const c = ilce && centOf(il, ilce); if (c) { const h = parseInt(x.leadid.slice(0, 8), 16); const ang = (h % 360) * Math.PI / 180, r = 0.004 + ((h >> 9) % 100) / 100 * 0.012; lat = +(c[0] + r * Math.cos(ang)).toFixed(5); lng = +(c[1] + r * Math.sin(ang) * 1.3).toFixed(5); gp = 'ilçe'; jit++; } } }
      Ld.push([x.leadid, x.companyname || x.fullname || '—', x.companyname ? x.fullname || null : null, lat, lng, gp, ilce, il, ix(lstats, F(x, 'statuscode')), ix(owners, F(x, '_ownerid_value')), D(x.createdon), x.telephone1 || x.mobilephone || null, x.statecode]);
      const det = { adr, t: x.jobtitle, p: x.telephone1, m: x.mobilephone, e: x.emailaddress1, w: x.websiteurl, ds: strip(x.description, 2000), sb: x.subject, src: F(x, '_new_neredenduydunuz_value'), gel: F(x, '_new_neredengeldiid_value'), st: F(x, 'statuscode'), own: F(x, '_ownerid_value'), tem: F(x, '_new_satistemsilcisiid_value'), acc: x._parentaccountid_value || undefined, accn: F(x, '_parentaccountid_value') || undefined, c: D(x.createdon) };
      for (const k of Object.keys(det)) if (det[k] == null) delete det[k];
      (ldS[(parseInt(x.leadid.slice(0, 2), 16) || 0) % 16] = ldS[(parseInt(x.leadid.slice(0, 2), 16) || 0) % 16] || {})[x.leadid] = det;
    }
    // CRM görünümü indeksleri
    const OI = { own: [], st: [], src: [], r: [] }, dix = (arr, v) => { if (v == null || v === '') return -1; let i = arr.indexOf(v); if (i < 0) { i = arr.length; arr.push(v); } return i; };
    for (const o of opps) { if (!accSet.has(o.a)) continue; const f = o.f || [];
      OI.r.push([o.id, o.a, o.n || '', o.s, dix(OI.st, o.st), o.ev ?? null, o.ecd || null, o.acd || null, o.c || null, o.ct || null, dix(OI.own, o.ow), o.g || null, f[3] ?? null, f[2] ?? null, f[4] ?? null, f[5] ?? null, dix(OI.src, o.ng), dix(OI.src, o.nd), o.av ?? null, o.m || null]); }
    const AI = {};
    for (const a of accs) { const won = (by[a.id] || []).some(o => cat(o) === 1), act = (lic[a.id] || []).some(l => l.st === 'Etkin'); AI[a.id] = [a.sek || null, a.alt || null, (a.pc || {}).e || null, won || act ? 'Mevcut Müşteri' : 'Müşteri Adayı', a.em || null]; }
    const files = {};
    files.oi = OI; files.ci = CI; files.ai = AI; files.actmap = actmap;
    files.idx = { gen: new Date().toISOString(), own: Object.keys(owners), grp: Object.keys(groups), st: Object.keys(stats), lst: Object.keys(lstats), a: idx, L: Ld };
    for (let k = 0; k < 64; k++) { files['d/' + k] = dS[k] || {}; files['x/' + k] = xS[k] || {}; }
    for (let k = 0; k < 16; k++) { files['w/' + k] = wS[k] || {}; files['ld/' + k] = ldS[k] || {}; }
    const HOMEIL = ['İSTANBUL', 'KOCAELİ', 'SAKARYA', 'YALOVA', 'BURSA', 'TEKİRDAĞ', 'BİLECİK', 'DÜZCE'];
    need.sort((p, q) => (p.k === q.k ? 0 : p.k === 'a' ? -1 : 1) || (HOMEIL.includes(q.il) - HOMEIL.includes(p.il)) || (p.pr - q.pr) || String(q.c || '').localeCompare(String(p.c || '')));
    return { files, need: need.slice(0, 3000), stats: { accs: accs.length, opps: opps.filter(o => accSet.has(o.a)).length, leads: Ld.length, jit, needN: need.length } };
  }
})();
