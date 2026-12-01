'use strict';
/* ================= UI primitives ================= */
function toast(msg, type = 'info', action) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + type; el.setAttribute('role', 'status');
  const s = document.createElement('span'); s.textContent = msg; el.append(s);
  if (action) { const b = document.createElement('button'); b.className = 'toast-btn'; b.textContent = action.label; b.onclick = () => { el.remove(); action.run(); }; el.append(b); }
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  const life = action ? 8000 : 3800;
  setTimeout(() => el.classList.add('out'), life); setTimeout(() => el.remove(), life + 350);
}
const modals = [];
function openModal(html, opts = {}) {
  const bd = document.createElement('div'); bd.className = 'modal-backdrop';
  bd.innerHTML = `<div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
  bd._opts = opts; bd._prevFocus = document.activeElement;
  bd.addEventListener('mousedown', e => { if (e.target === bd) closeModal(bd); });
  document.body.append(bd); modals.push(bd);
  const f = bd.querySelector('[autofocus], input, select, textarea, button'); if (f) setTimeout(() => f.focus(), 30);
  return bd;
}
function closeModal(bd, silent) {
  if (!bd || !bd.isConnected) return;
  bd.remove(); const i = modals.indexOf(bd); if (i >= 0) modals.splice(i, 1);
  if (!silent && bd._opts.onClose) bd._opts.onClose();
  if (bd._prevFocus && bd._prevFocus.isConnected) try { bd._prevFocus.focus(); } catch { }
}
function confirmBox({ title, text, ok = 'OK', danger = false }) {
  return new Promise(res => {
    const bd = openModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="modal-actions"><button class="btn ghost" data-m="no">Abbrechen</button><button class="btn ${danger ? 'danger' : 'blue'}" data-m="yes">${esc(ok)}</button></div>`, { onClose: () => res(false) });
    bd.querySelector('[data-m=yes]').onclick = () => { closeModal(bd, true); res(true); };
    bd.querySelector('[data-m=no]').onclick = () => { closeModal(bd, true); res(false); };
  });
}
function choiceBox({ title, text, buttons }) {
  return new Promise(res => {
    const bd = openModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="modal-actions"><button class="btn ghost" data-m="">Abbrechen</button>${buttons.map(b => `<button class="btn ${b.cls || 'blue'}" data-m="${esc(b.id)}">${esc(b.label)}</button>`).join('')}</div>`, { onClose: () => res(null) });
    bd.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { closeModal(bd, true); res(b.dataset.m || null); });
  });
}
// Partikel-Effekt: Formen als SVG-Pfade (24er Raster), Farben frei wählbar
const RECT = 'M2 8h20v8H2z';
function confetti(opts = {}) {
  if (reduceMotion()) return;
  const old = $('#confetti'); if (old) old.remove();
  const c = document.createElement('canvas'); c.id = 'confetti'; document.body.append(c);
  const ctx = c.getContext('2d'); if (!ctx || typeof Path2D !== 'function') { c.remove(); return; }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight; c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; ctx.scale(dpr, dpr);
  const cols = opts.colors || ['#2340c8', '#f6b40e', '#e8513d', '#0f9b73', '#7a4fe0'];
  const paths = (opts.shapes || [RECT]).map(d => new Path2D(d));
  const dur = opts.duration || 2200, n = opts.count || 140, rain = !!opts.rain;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const mk = (fromTop) => ({
    x: fromTop ? Math.random() * W : W / 2 + (Math.random() - .5) * 220, y: fromTop ? -30 - Math.random() * H * .6 : H * .38,
    vx: fromTop ? (Math.random() - .5) * 1.2 : (Math.random() - .5) * 15, vy: fromTop ? 1 + Math.random() * 2 : -Math.random() * 15 - 4,
    s: (opts.size || 12) * (.6 + Math.random() * .9), a: Math.random() * 6, va: (Math.random() - .5) * .12, sw: Math.random() * 6, c: pick(cols), p: pick(paths), fromTop
  });
  const ps = Array.from({ length: n }, (_, i) => mk(rain && i % 2 === 0));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    const fade = Math.min(1, Math.max(0, (dur - (t - t0)) / 600));
    for (const p of ps) {
      if (p.fromTop) { p.vy = Math.min(p.vy + .02, 2.6); p.x += p.vx + Math.sin((t - t0) / 600 + p.sw) * .6; }
      else { p.vy += .32; p.vx *= .99; p.x += p.vx; }
      p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(p.s / 24, p.s / 24); ctx.translate(-12, -12); ctx.fillStyle = p.c; ctx.fill(p.p); ctx.restore();
    }
    if (t - t0 < dur) requestAnimationFrame(frame); else c.remove();
  })(t0);
}
async function saveFile(filename, text, mime) {
  if (Caps.downloads) {
    try { await Caps.downloads.save({ filename, data: new Blob([text], { type: mime }) }); return; }
    catch (e) { if (e && /cancel|declin|dismiss/i.test(String(e.code || ''))) return; }
  }
  if (!hasClaude()) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; } catch { }
  }
  const bd = openModal(`<h2>Backup kopieren</h2><p class="muted">Speichern als Datei ist hier nicht möglich. Kopiere den Text und bewahre ihn sicher auf (z. B. in einer Notiz).</p><textarea class="input" id="copy-ta" rows="10" readonly></textarea><div class="modal-actions"><button class="btn ghost" data-m="close">Schließen</button><button class="btn blue" data-m="copy">${icon('check')}Kopieren</button></div>`);
  const ta = bd.querySelector('#copy-ta'); ta.value = text;
  bd.querySelector('[data-m=close]').onclick = () => closeModal(bd);
  bd.querySelector('[data-m=copy]').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Kopiert', 'ok'); } catch { ta.focus(); ta.select(); toast('Text ist markiert – kopiere ihn mit Strg+C.'); } };
}

/* ================= Designs ================= */
const SKINS = [
  { id: 'azulejo', name: 'Azulejo', desc: 'Kobalt, Safran & Fliesen', sw: ['#2340c8', '#4a23b5', '#f6b40e'], font: '' },
  { id: 'atardecer', name: 'Atardecer', desc: 'Sonnenuntergang', sw: ['#ffb04a', '#ff6b5b', '#c42a6b'], font: 'Baloo+2:wght@500..800' },
  { id: 'neon', name: 'Neón Madrid', desc: 'Leuchtende Nacht', sw: ['#05040d', '#ff3fd8', '#2ee6ff'], font: 'Unbounded:wght@500..800' },
  { id: 'cuaderno', name: 'Cuaderno', desc: 'Schulheft & Textmarker', sw: ['#fffef7', '#2448b5', '#ffe04a'], font: 'Caveat:wght@500..700' }
];
const loadedFonts = new Set();
function loadFont(spec) {
  if (!spec || loadedFonts.has(spec)) return; loadedFonts.add(spec);
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = spec.startsWith('https://') ? spec : 'https://fonts.googleapis.com/css2?family=' + spec + '&display=swap';
  document.head.append(l);
}
function skinList() { return bonus ? [...SKINS, { id: bonus.id, name: bonus.name, desc: bonus.desc, sw: bonus.sw, font: bonus.font }] : SKINS; }
function applySkin() {
  const want = S.meta.settings.skin || 'azulejo';
  const sk = skinList().find(s => s.id === want) || SKINS[0];
  if (sk.id === 'azulejo') delete document.documentElement.dataset.skin; else document.documentElement.dataset.skin = sk.id;
  loadFont(sk.font);
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = sk.sw[0];
  // Hell/Dunkel selbst wählen – nur außerhalb von claude.ai (dort bestimmt die App das Farbschema)
  if (!hasClaude()) { const th = S.meta.settings.theme; if (th === 'light' || th === 'dark') document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }
}

/* ================= Codes ================= */
const BX = { s: '3wVpliaNzvjLoAxXCW/L/Q==', i: 'pvqPjEkyvE9Bh9hN', d: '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', n: 600000 };
let bonus = null, buddyEl = null, buddyTimer = null;
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function b64e(u) { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
const normCode = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const subtle = () => (window.crypto && window.crypto.subtle) || null;
async function openBox(key) {
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: b64d(BX.i) }, key, b64d(BX.d));
  const s = new Blob([pt]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(s).text());
}
async function deriveKey(code) {
  const base = await subtle().importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt: b64d(BX.s), iterations: BX.n, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
}
async function redeemFromForm() {
  const inp = $('#o-code'), msg = $('#code-msg'), btn = $('#code-btn'); if (!inp || !msg) return;
  if (!normCode(inp.value)) { inp.focus(); return; }
  if (!subtle()) { msg.textContent = 'Codes funktionieren nur über eine sichere Verbindung (https).'; return; }
  if (btn) btn.disabled = true; msg.textContent = 'Code wird geprüft …';
  let p = null, key = null;
  try { key = await deriveKey(inp.value); p = await openBox(key); } catch { p = null; }
  if (btn) btn.disabled = false;
  if (!p || typeof p !== 'object') { msg.textContent = 'Dieser Code ist leider ungültig.'; inp.select(); return; }
  inp.value = ''; msg.textContent = '';
  try { lsSet(LS_BONUS, b64e(new Uint8Array(await subtle().exportKey('raw', key)))); } catch { }
  applyBonus(p);
  if (p.fx) confetti(p.fx);
  if (p.win) openModal(p.win, { cls: p.cls || '' });
}
async function restoreBonus() {
  const k = lsGet(LS_BONUS); if (!k || !subtle()) return;
  try { const key = await subtle().importKey('raw', b64d(k), 'AES-GCM', false, ['decrypt']); applyBonus(await openBox(key)); refresh(); } catch { }
}
function applyBonus(p) {
  if (!p || bonus) return;
  bonus = p;
  const st = document.createElement('style'); st.textContent = String(p.css || ''); document.head.append(st);
  loadFont(p.font);
  buddyEl = document.createElement('div'); buddyEl.hidden = true;
  buddyEl.innerHTML = `<button class="bn" type="button" data-act="bn" aria-label="${esc(p.label || '')}">${p.icon || ''}</button><div class="bn-tip" role="status" hidden></div>`;
  document.body.append(buddyEl);
  applySkin(); updateBuddy();
}
function updateBuddy() {
  if (!buddyEl) return;
  const show = current === 'lernen' && !!sess;
  buddyEl.hidden = !show;
  document.body.classList.toggle('has-bn', show);
  if (!show) { const t = buddyEl.querySelector('.bn-tip'); if (t) t.hidden = true; }
}
function buddyTap() {
  if (!buddyEl || !bonus) return;
  const t = buddyEl.querySelector('.bn-tip'); if (!t) return;
  clearTimeout(buddyTimer);
  if (!t.hidden) { t.hidden = true; return; }
  t.textContent = bonus.bubble || ''; t.hidden = false;
  buddyTimer = setTimeout(() => { t.hidden = true; }, 5500);
}

/* ================= Texterkennung im Browser (ohne Claude) ================= */
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const OCR = {
  worker: null, loading: null, onStatus: null,
  load() {
    if (this.worker) return Promise.resolve(this.worker);
    if (!this.loading) this.loading = (async () => {
      if (!window.Tesseract) await loadScript(TESS);
      const w = await window.Tesseract.createWorker(['spa', 'deu'], 1, { logger: m => { try { if (this.onStatus) this.onStatus(m); } catch { } } });
      this.worker = w; return w;
    })().catch(e => { this.loading = null; throw e; });
    return this.loading;
  },
  reset() { const w = this.worker; this.worker = null; this.loading = null; if (w) try { w.terminate(); } catch { } }
};
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('Skript nicht geladen: ' + src)); document.head.append(s); });
}
async function prepImage(blob) {
  const bmp = await createImageBitmap(blob);
  const long = Math.max(bmp.width, bmp.height);
  const scale = long > 2400 ? 2400 / long : long < 1400 ? 1400 / long : 1;
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true });
  try { g.filter = 'grayscale(1) contrast(1.35)'; } catch { }
  g.drawImage(bmp, 0, 0, c.width, c.height);
  // Screenshots im Dunkelmodus (z. B. aus Vokabel-Apps): helle Schrift auf dunklem Grund umdrehen – das liest die Texterkennung viel besser
  try {
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { sum += d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; n++; }
    if (n && sum / n < 110) {
      for (let i = 0; i < d.length; i += 4) { const y = 255 - (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114); d[i] = d[i + 1] = d[i + 2] = y; }
      g.putImageData(id, 0, 0);
    }
  } catch { }
  return c;
}
// Apps wie cabuu zeigen Wort und Übersetzung oft untereinander statt nebeneinander:
// eng zusammenstehende, gleich eingerückte Einzelzeilen werden zu Paaren (zum Prüfen markiert)
function pairStacked(rows) {
  const singles = rows.filter(r => !r.de && r._b);
  if (singles.length < 4 || singles.length < rows.length * 0.5) return rows;
  const gaps = singles.slice(1).map((r, i) => r._b.y0 - singles[i]._b.y1);
  const cut = (Math.min(...gaps) + Math.max(...gaps)) / 2;
  const drop = new Set();
  for (let i = 0; i + 1 < singles.length; i++) {
    const a = singles[i], b = singles[i + 1], h = Math.max(8, a._b.y1 - a._b.y0);
    if (gaps[i] <= cut && gaps[i] < h * 2.5 && Math.abs(a._b.x0 - b._b.x0) < h * 3) { a.de = b.es; a.include = true; a.low = true; drop.add(b); i++; }
  }
  return rows.filter(r => !drop.has(r));
}
const OCR_STATUS = {
  'loading tesseract core': 'Texterkennung wird geladen', 'initializing tesseract': 'Texterkennung startet', 'initialized tesseract': 'Texterkennung startet',
  'loading language traineddata': 'Sprachdaten werden geladen (nur beim ersten Mal)', 'loaded language traineddata': 'Sprachdaten geladen',
  'initializing api': 'Texterkennung startet', 'initialized api': 'Texterkennung bereit', 'recognizing text': 'Text wird gelesen'
};
function cleanOcr(s) {
  return String(s || '').replace(/\[[^\]]*\]/g, ' ').replace(/[|_~•·©®“”"]/g, ' ').replace(/^\s*(\d+[.)]?|[-–•*])\s+/, '').replace(/\s+\d{1,3}\s*$/, '').replace(/\s+/g, ' ').trim();
}
function ocrRows(data) {
  const lines = ((data && data.lines) || []).filter(l => l && l.text && l.text.trim());
  const rows = []; let lesson = '';
  for (const l of lines) {
    const rawText = String(l.text).replace(/\s+/g, ' ').trim();
    if (/^(unidad|lecci[oó]n|lektion|unit|m[oó]dulo|kapitel)\s*\d+\b/i.test(rawText)) { if (!lesson) lesson = rawText.slice(0, 60); continue; }
    const text = cleanOcr(l.text);
    if (!text || !/\p{L}{2}/u.test(text)) continue;
    const ws = (l.words || []).filter(w => w && w.text && w.text.trim() && w.bbox);
    const h = Math.max(8, l.bbox ? l.bbox.y1 - l.bbox.y0 : 20);
    const segs = []; let seg = [];
    for (let i = 0; i < ws.length; i++) {
      if (i > 0 && ws[i].bbox.x0 - ws[i - 1].bbox.x1 > h * 1.2) { segs.push(seg); seg = []; }
      seg.push(ws[i].text);
    }
    if (seg.length) segs.push(seg);
    let es = '', de = '', ex = '';
    if (segs.length >= 2) { es = cleanOcr(segs[0].join(' ')); de = cleanOcr(segs[segs.length - 1].join(' ')); ex = segs.length > 2 ? cleanOcr(segs.slice(1, -1).map(s => s.join(' ')).join(' ')) : ''; }
    else { const p = splitLine(text); if (p) { es = cleanOcr(p[0]); de = cleanOcr(p[1]); } }
    const low = (l.confidence || 0) < 70;
    if (es && de) rows.push({ es, de, type: '', example: ex, exampleDe: '', note: '', guessed: false, include: true, low });
    else rows.push({ es: text, de: '', type: '', example: '', exampleDe: '', note: '', guessed: false, include: false, low: true, _b: l.bbox });
  }
  const out = pairStacked(rows); out.forEach(r => delete r._b);
  return { rows: orientRows(out), lesson };
}
async function runOcr() {
  if (imp.busy || !imp.photos.length) return;
  const run = ++imp.run;
  imp.busy = true; imp.error = ''; imp.t0 = Date.now();
  imp.ctl = { abort() { if (imp.run === run) { imp.run++; OCR.reset(); imp.busy = false; imp.ctl = null; imp.status = ''; render(); } } };
  imp.status = 'Texterkennung wird geladen …';
  OCR.onStatus = m => { if (imp.run !== run) return; const base = OCR_STATUS[m.status] || 'Texterkennung läuft'; imp.status = base + (m.progress && m.progress < 1 ? ` ${Math.round(m.progress * 100)} %` : '') + (imp.photos.length > 1 ? ` · Foto ${(imp.idx || 0) + 1}/${imp.photos.length}` : ''); };
  render();
  const rows = []; let lesson = '';
  try {
    const w = await OCR.load();
    for (let i = 0; i < imp.photos.length; i++) {
      if (imp.run !== run) return;
      imp.idx = i;
      const img = await prepImage(imp.photos[i].blob);
      const { data } = await w.recognize(img);
      if (imp.run !== run) return;
      const r = ocrRows(data); rows.push(...r.rows); if (!lesson) lesson = r.lesson;
    }
    if (!rows.some(r => r.include)) imp.error = 'Es wurden keine Vokabel-Paare erkannt. Fotografiere die Liste gerade, hell und scharf – oder nutze „Text / Liste“.' + (rows.length ? ' Unten siehst du, was gelesen wurde.' : '');
    if (rows.length) { setReview(rows, lesson); imp.photos.forEach(p => URL.revokeObjectURL(p.url)); imp.photos = []; }
  } catch (e) {
    if (imp.run !== run) return;
    console.error(e);
    imp.error = 'Die Texterkennung konnte nicht geladen werden. Prüfe deine Internetverbindung (beim ersten Mal werden Sprachdaten geladen) oder nutze „Text / Liste“.';
  } finally {
    if (imp.run === run) { imp.busy = false; imp.ctl = null; OCR.onStatus = null; if (current === 'import') render(); }
  }
}
