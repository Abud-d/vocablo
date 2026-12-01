'use strict';
/* ================= Helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const DAY = 864e5;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const int = n => Number.isFinite(+n) ? Math.round(+n) : 0;
const num = n => Number.isFinite(+n) ? +n : 0;
const str = (s, max = 400) => (typeof s === 'string' ? s : s == null ? '' : String(s)).trim().slice(0, max);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pad = n => String(n).padStart(2, '0');
const dateKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayKey = () => dateKey(new Date());
const icon = (n, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const hasClaude = () => !!(window.claude && typeof window.claude.use === 'function');

/* ================= Data model ================= */
const LS_KEY = 'vocablo.v1';
const TYPES = ['Nomen', 'Verb', 'Adjektiv', 'Adverb', 'Ausdruck', 'Sonstiges'];
const COLORS = ['#2340c8', '#e8513d', '#0f9b73', '#d99a00', '#7a4fe0', '#0b8fb0', '#d43f8d', '#5c7a14'];
const IV = [0, 1, 2, 4, 7, 15, 30, 60, 120]; // Tage pro Fach
const KNOWN_BOX = 5;
const DEFAULTS = { dailyGoal: 30, newPerDay: 15, sessionSize: 20, accents: 'locker', direction: 'de2es', mode: 'write', rate: 0.9, autoSpeak: true, skin: 'azulejo', theme: 'auto' };
const LS_BONUS = 'vocablo.k';

function freshState() {
  return { v: 1, device: uid(), owner: '', tombs: {}, meta: { updated: 0, lastBackup: 0, settings: { ...DEFAULTS }, stats: { days: {}, xp: 0, bestMatch: 0 }, order: [] }, decks: {} };
}
function sanitizeCard(c) {
  c = c && typeof c === 'object' ? c : {};
  return { box: clamp(int(c.box), 0, 8), due: num(c.due), seen: Math.max(0, int(c.seen)), right: Math.max(0, int(c.right)), wrong: Math.max(0, int(c.wrong)), last: num(c.last) };
}
function sanitizeWord(w) {
  w = w && typeof w === 'object' ? w : {};
  return {
    id: str(w.id, 40) || uid(), es: str(w.es), de: str(w.de), type: TYPES.includes(w.type) ? w.type : (w.type ? 'Sonstiges' : ''),
    example: str(w.example, 600), exampleDe: str(w.exampleDe, 600), note: str(w.note, 600),
    created: num(w.created) || Date.now(), updated: num(w.updated) || Date.now(),
    srs: { de2es: sanitizeCard(w.srs && w.srs.de2es), es2de: sanitizeCard(w.srs && w.srs.es2de) }
  };
}
function sanitizeDeck(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    id: str(d.id, 40) || uid(), name: str(d.name, 80) || 'Lektion', color: COLORS.includes(d.color) ? d.color : COLORS[0],
    sample: !!d.sample, created: num(d.created) || Date.now(), updated: num(d.updated) || Date.now(), synced: !!d.synced,
    words: Array.isArray(d.words) ? d.words.map(sanitizeWord).filter(w => w.es || w.de) : []
  };
}
// Einstellungen und Statistik aus Backups/Sync nur als geprüfte Werte übernehmen (keine fremden Inhalte ins HTML)
function sanitizeSettings(x) {
  x = x && typeof x === 'object' ? x : {};
  const pick = (v, list, d) => list.includes(v) ? v : d;
  return {
    dailyGoal: clamp(int(x.dailyGoal) || DEFAULTS.dailyGoal, 5, 500), newPerDay: clamp(Number.isFinite(+x.newPerDay) ? int(x.newPerDay) : DEFAULTS.newPerDay, 0, 200),
    sessionSize: clamp(int(x.sessionSize) || DEFAULTS.sessionSize, 5, 200), accents: pick(x.accents, ['locker', 'streng'], 'locker'),
    direction: pick(x.direction, ['de2es', 'es2de', 'mix'], 'de2es'), mode: pick(x.mode, ['write', 'flash', 'mc', 'listen', 'match'], 'write'),
    rate: clamp(num(x.rate) || 0.9, 0.7, 1.4), autoSpeak: x.autoSpeak !== false,
    skin: /^[a-z0-9-]{1,20}$/.test(String(x.skin || '')) ? String(x.skin) : 'azulejo', theme: pick(x.theme, ['auto', 'light', 'dark'], 'auto')
  };
}
function sanitizeDays(days) {
  const out = {};
  if (days && typeof days === 'object') for (const [k, v] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
    out[k] = { answers: Math.max(0, int(v.answers)), correct: Math.max(0, int(v.correct)), xp: Math.max(0, int(v.xp)), newLearned: Math.max(0, int(v.newLearned)) };
  }
  return out;
}
function migrate(s) {
  const f = freshState();
  if (!s || typeof s !== 'object') return f;
  const out = { v: 1, device: str(s.device, 40) || f.device, owner: str(s.owner, 128), tombs: s.tombs && typeof s.tombs === 'object' ? s.tombs : {}, meta: { ...f.meta }, decks: {} };
  const m = s.meta && typeof s.meta === 'object' ? s.meta : {};
  out.meta.updated = num(m.updated);
  out.meta.settings = sanitizeSettings(m.settings);
  out.meta.lastBackup = num(m.lastBackup);
  const st = m.stats && typeof m.stats === 'object' ? m.stats : {};
  out.meta.stats = { days: sanitizeDays(st.days), xp: Math.max(0, int(st.xp)), bestMatch: Math.max(0, num(st.bestMatch)) };
  if (s.decks && typeof s.decks === 'object') for (const d of Object.values(s.decks)) { const sd = sanitizeDeck(d); out.decks[sd.id] = sd; }
  const order = Array.isArray(m.order) ? m.order.filter(id => out.decks[id]) : [];
  for (const id of Object.keys(out.decks)) if (!order.includes(id)) order.push(id);
  out.meta.order = [...new Set(order)];
  return out;
}
function loadState() {
  const raw = lsGet(LS_KEY);
  if (!raw) return freshState();
  try { return migrate(JSON.parse(raw)); }
  catch { lsSet(LS_KEY + '.kaputt-' + Date.now(), raw); return freshState(); }
}
let S = loadState();

let saveTimer = null, warnedStorage = false;
function saveLocal() {
  clearTimeout(saveTimer); saveTimer = null;
  if (!lsSet(LS_KEY, JSON.stringify(S)) && !warnedStorage) {
    warnedStorage = true;
    if (!Cloud.col) toast('Dieser Browser erlaubt kein lokales Speichern. Exportiere regelmäßig ein Backup unter Optionen.', 'warn');
  }
}
const saveLocalSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveLocal, 250); };
function touchDeck(id) { const d = S.decks[id]; if (!d) return; d.updated = Date.now(); d.synced = false; Cloud.mark('deck-' + id); saveLocalSoon(); requestPersist(); }
function touchMeta() { S.meta.updated = Date.now(); Cloud.mark('meta'); saveLocalSoon(); }

/* ================= Domain helpers ================= */
const decks = () => S.meta.order.map(id => S.decks[id]).filter(Boolean);
function allWords(deckIds) { const out = []; for (const d of decks()) if (!deckIds || deckIds.includes(d.id)) for (const w of d.words) out.push([w, d]); return out; }
function findWord(id) { for (const d of Object.values(S.decks)) { const w = d.words.find(x => x.id === id); if (w) return [w, d]; } return [null, null]; }
const dirsFor = ds => ds === 'mix' ? ['de2es', 'es2de'] : [ds === 'es2de' ? 'es2de' : 'de2es'];
function wordLevel(w, ds = S.meta.settings.direction) {
  const cs = dirsFor(ds).map(d => w.srs[d]);
  if (cs.every(c => !c.seen)) return 'new';
  if (cs.every(c => c.box >= KNOWN_BOX)) return 'known';
  return 'learning';
}
const wordBox = (w, ds = S.meta.settings.direction) => Math.min(...dirsFor(ds).map(d => w.srs[d].box));
function isProblem(w) { const r = w.srs.de2es.right + w.srs.es2de.right, f = w.srs.de2es.wrong + w.srs.es2de.wrong; return f >= 2 && f / (r + f) >= 0.34; }
const isDue = (c, now = Date.now()) => c.seen > 0 && c.due <= now;
const EMPTY_DAY = { answers: 0, correct: 0, xp: 0, newLearned: 0 };
const getDay = k => S.meta.stats.days[k] || EMPTY_DAY;
function ensureDay() { const k = todayKey(); return S.meta.stats.days[k] || (S.meta.stats.days[k] = { ...EMPTY_DAY }); }
function streak() { let n = 0; const d = new Date(); if (!getDay(dateKey(d)).answers) d.setDate(d.getDate() - 1); while (getDay(dateKey(d)).answers > 0 && n < 3650) { n++; d.setDate(d.getDate() - 1); } return n; }
const keyOf = s => deacc(stripArt(normAns(s)));
function dupOf(es, exceptId) { const k = keyOf(es); if (!k) return null; for (const [w, d] of allWords()) if (w.id !== exceptId && keyOf(w.es) === k) return [w, d]; return null; }
function applySrs(c, grade) {
  const now = Date.now(); c.seen++; c.last = now;
  if (grade === 'again') { c.wrong++; c.box = c.box >= 3 ? 1 : 0; c.due = now + 10 * 60e3; return; }
  c.right++;
  if (grade === 'hard') c.box = Math.max(1, c.box);
  else if (grade === 'easy') c.box = Math.min(8, c.box + 2);
  else c.box = Math.min(8, c.box + 1);
  c.due = now + IV[c.box] * DAY * (grade === 'hard' ? 0.6 : 1) - 3 * 3600e3;
}
function newDeck(name, color) {
  const d = sanitizeDeck({ id: uid(), name: name || 'Neue Lektion', color: color || COLORS[decks().length % COLORS.length], words: [] });
  S.decks[d.id] = d; S.meta.order.push(d.id); delete S.tombs['deck-' + d.id];
  touchDeck(d.id); touchMeta(); return d;
}

/* ================= Answer checking ================= */
const ART_ES = ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'lo'];
const ART_DE = ['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen'];
function normAns(s) { return String(s || '').toLowerCase().normalize('NFC').replace(/[¿¡?!.,;:"“”„'’`´()\[\]…~*_]/g, ' ').replace(/\s+/g, ' ').trim(); }
function deacc(s) { return String(s).normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC'); }
function stripArt(s) { const p = s.split(' '); return p.length > 1 && (ART_ES.includes(p[0]) || ART_DE.includes(p[0])) ? p.slice(1).join(' ') : s; }
function variantsOf(target) {
  const raw = String(target || '');
  const out = new Set([normAns(raw)]);
  for (const p of raw.split(/[,;\/]|\s\|\s/)) {
    if (!p.trim()) continue;
    out.add(normAns(p));
    out.add(normAns(p.replace(/\([^)]*\)/g, ' ')));
    out.add(normAns(p.replace(/[()]/g, ' ')));
  }
  out.add(normAns(raw.replace(/\([^)]*\)/g, ' ')));
  return [...out].filter(Boolean);
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  // Damerau-Levenshtein (OSA): Buchstabendreher zählen als ein Fehler
  const m = a.length, n = b.length; const D = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) D[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1);
  }
  return D[m][n];
}
function checkAnswer(input, target, strict) {
  const a = normAns(input);
  if (!a) return { kind: 'empty', correct: false };
  const vs = variantsOf(target);
  if (vs.includes(a)) return { kind: 'correct', correct: true };
  const aD = deacc(a);
  for (const v of vs) if (deacc(v) === aD) return { kind: 'accent', correct: !strict, expected: v };
  const aS = stripArt(a);
  for (const v of vs) {
    const vS = stripArt(v);
    if (vS === aS || deacc(vS) === deacc(aS)) {
      if (vS === v && aS !== a) return { kind: 'correct', correct: true };
      if (vS !== v && aS === a) return { kind: vS === aS ? 'article-missing' : 'article-accent', correct: !strict, expected: v };
      return { kind: 'article-wrong', correct: false, expected: v };
    }
  }
  const x = deacc(aS);
  for (const v of vs) { const t = deacc(stripArt(v)); const lim = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0; if (lim && lev(x, t) <= lim) return { kind: 'typo', correct: !strict, expected: v }; }
  return { kind: 'wrong', correct: false };
}

/* ================= Cloud sync (Artifact db) ================= */
const SYNC_LABEL = { local: 'Nur auf diesem Gerät', connecting: 'Verbinde …', syncing: 'Speichert …', synced: 'Synchronisiert', offline: 'Offline – synchronisiert später', error: 'Sync-Problem – lokal gesichert' };
const Cloud = {
  col: null, status: 'local', dirty: new Set(), removed: new Set(), timer: null, flushing: false, firstSync: false,
  set(st) { this.status = st; renderSync(); },
  async init() {
    if (!hasClaude()) { this.set('local'); return; }
    this.set('connecting');
    let db = null, user = null;
    try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch { }
    if (!db || !user) { this.set('local'); return; }
    let id = null; try { id = await user.id(); } catch { }
    if (!id) { this.set('local'); return; }
    let col; try { col = db.collection('data/users/' + id); } catch { this.set('local'); return; }
    this.attach(col, (next, err) => col.onSnapshot(next, err));
  },
  // Verbindet den Sync mit einer Dokument-Sammlung (Claude-Artifact-Speicher oder Firebase-Konto)
  attach(col, subscribe) {
    this.detach();
    this.col = col; this.firstSync = false; this.set('connecting');
    const t = setTimeout(() => { if (!this.firstSync && this.col === col) this.set('offline'); }, 10000);
    this.unsub = subscribe(
      snap => { if (this.col !== col) return; if (!snap.metadata.fromCache) clearTimeout(t); try { this.onSnap(snap); } catch (e) { console.error(e); } },
      err => {
        clearTimeout(t); if (this.col !== col) return;
        this.col = null; this.set(err && err.code === 'revoked' ? 'local' : 'error');
        if (err && err.code === 'permission-denied') toast('Der Sync wurde abgelehnt. Bitte melde dich neu an.', 'warn');
      }
    );
  },
  detach() {
    try { if (this.unsub) this.unsub(); } catch { }
    this.unsub = null; this.col = null; this.firstSync = false; this.flushing = false;
    clearTimeout(this.timer); this.dirty.clear(); this.removed.clear();
    this.set('local');
  },
  mark(key) { this.dirty.add(key); this.removed.delete(key); this.schedule(); },
  markRemoved(key) { this.dirty.delete(key); this.removed.add(key); S.tombs[key] = Date.now(); this.schedule(); },
  schedule(ms = 1500) { if (!this.col) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); },
  body(key) {
    if (key === 'meta') return { kind: 'meta', updated: S.meta.updated, device: S.device, settings: S.meta.settings, stats: S.meta.stats, order: S.meta.order };
    const d = S.decks[key.slice(5)]; if (!d) return null;
    const { synced, ...rest } = d;
    return { kind: 'deck', updated: d.updated, device: S.device, deck: rest };
  },
  async flush() {
    if (!this.col || this.flushing || !this.firstSync) return;
    if (!this.dirty.size && !this.removed.size) return;
    if (navigator.onLine === false) { this.set('offline'); this.schedule(8000); return; }
    this.flushing = true; this.set('syncing');
    let failed = false;
    try {
      for (const key of [...this.removed]) {
        try { await this.col.doc(key).delete(); this.removed.delete(key); } catch (e) { failed = true; }
      }
      for (const key of [...this.dirty]) {
        const body = this.body(key);
        this.dirty.delete(key);
        if (!body) continue;
        const json = JSON.stringify(body);
        if (json.length > 250000) { toast('Die Lektion „' + (body.deck ? body.deck.name : '') + '“ ist zu groß für die Cloud. Teile sie in zwei Lektionen auf – lokal ist alles gespeichert.', 'warn'); continue; }
        try {
          await this.col.doc(key).set(JSON.parse(json));
          if (key !== 'meta' && S.decks[key.slice(5)] && S.decks[key.slice(5)].updated === body.updated) S.decks[key.slice(5)].synced = true;
        } catch (e) {
          this.dirty.add(key); failed = true;
          if (e && e.code === 'quota_exceeded') toast('Cloud-Speicher ist voll. Lokal ist alles gespeichert; lösche alte Lektionen oder exportiere ein Backup.', 'warn');
          break;
        }
      }
    } finally { this.flushing = false; }
    saveLocalSoon();
    if (failed) { this.set('error'); this.schedule(10000); }
    else if (this.dirty.size || this.removed.size) this.schedule(400);
    else this.set('synced');
  },
  onSnap(snap) {
    const definitive = !snap.metadata.fromCache;
    const first = definitive && !this.firstSync;
    let changed = false;
    const remoteKeys = new Set();
    for (const doc of snap.docs) {
      const key = doc.id; remoteKeys.add(key);
      const b = doc.data(); if (!b || typeof b !== 'object') continue;
      const ru = num(b.updated);
      if (key === 'meta') {
        if (ru > num(S.meta.updated)) {
          const local = S.meta.stats;
          const m = migrate({ meta: b, decks: S.decks });
          S.meta.settings = m.meta.settings;
          S.meta.stats = mergeStats(local, m.meta.stats);
          const order = (Array.isArray(b.order) ? b.order : []).filter(id => S.decks[id] || remoteKeys.has('deck-' + id));
          for (const id of S.meta.order) if (!order.includes(id) && S.decks[id]) order.push(id);
          S.meta.order = [...new Set(order)];
          S.meta.updated = ru; this.dirty.delete('meta'); changed = true;
        } else if (ru < num(S.meta.updated)) this.dirty.add('meta');
      } else if (key.startsWith('deck-') && b.deck) {
        const id = key.slice(5), local = S.decks[id], tomb = S.tombs[key];
        if (!local && tomb && tomb >= ru) { this.removed.add(key); continue; }
        if (!local || ru > num(local.updated)) {
          const d = sanitizeDeck({ ...b.deck, id, updated: ru }); d.synced = true;
          S.decks[id] = d; delete S.tombs[key];
          if (!S.meta.order.includes(id)) S.meta.order.push(id);
          this.dirty.delete(key); changed = true;
        } else if (ru < num(local.updated)) this.dirty.add(key);
        else local.synced = true;
      }
    }
    if (this.firstSync && !first) {
      for (const ch of snap.docChanges()) {
        if (ch.type !== 'removed' || !definitive) continue;
        const key = ch.doc.id;
        if (key.startsWith('deck-') && !this.dirty.has(key)) { const id = key.slice(5); if (S.decks[id]) { delete S.decks[id]; S.meta.order = S.meta.order.filter(x => x !== id); changed = true; } }
      }
    }
    if (first) {
      this.firstSync = true;
      for (const id of Object.keys(S.decks)) {
        const key = 'deck-' + id;
        if (remoteKeys.has(key)) continue;
        if (S.decks[id].synced && !this.dirty.has(key)) { delete S.decks[id]; S.meta.order = S.meta.order.filter(x => x !== id); changed = true; }
        else this.dirty.add(key);
      }
      if (!remoteKeys.has('meta')) this.dirty.add('meta');
    }
    if (changed) { saveLocalSoon(); applySkin(); refresh(); }
    if (this.firstSync) { if (this.dirty.size || this.removed.size) this.schedule(500); else if (!this.flushing) this.set('synced'); }
  },
  flushNow() { if (this.col && this.firstSync) { clearTimeout(this.timer); this.flush(); } }
};
function mergeStats(a, b) {
  const days = { ...(a && a.days) };
  for (const [k, v] of Object.entries((b && b.days) || {})) if (!days[k] || num(v.answers) > num(days[k].answers)) days[k] = v;
  const bests = [num(a && a.bestMatch), num(b && b.bestMatch)].filter(x => x > 0);
  return { days, xp: Math.max(num(a && a.xp), num(b && b.xp)), bestMatch: bests.length ? Math.min(...bests) : 0 };
}
function renderSync() {
  const el = $('#sync'); if (!el) return;
  el.dataset.s = Cloud.status;
  el.querySelector('.label').textContent = SYNC_LABEL[Cloud.status] || '';
  el.title = Cloud.status === 'local' ? 'Deine Daten liegen in diesem Browser. Mach ab und zu ein Backup (Optionen).' : SYNC_LABEL[Cloud.status];
}

/* ================= Claude & speech ================= */
const AI = { fn: undefined, limits: null };
const Caps = { downloads: null };
const Speech = {
  cap: null, off: false, voice: null,
  web() { return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'; },
  available() { return !this.off && (!!this.cap || this.web()); },
  pickVoice() {
    if (!this.web()) return null;
    try { const vs = speechSynthesis.getVoices(); this.voice = vs.find(v => /^es[-_]ES/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; } catch { }
    return this.voice;
  },
  async say(text, slow) {
    text = String(text || '').replace(/\s*\/\s*/g, ', ').slice(0, 300);
    if (!text || this.off) return;
    const rate = slow ? 0.7 : clamp(num(S.meta.settings.rate) || 0.9, 0.7, 1.4);
    if (this.cap) {
      try { await this.cap.speak(text, { language: 'es', rate }); } catch (e) {
        if (e && e.code === 'not_granted') { this.off = true; toast('Vorlesen ist für diese Seite ausgeschaltet. Du kannst es im Berechtigungs-Menü des Artifacts wieder erlauben.'); refresh(); }
      }
      return;
    }
    if (this.web()) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; u.rate = rate;
        const v = this.voice || this.pickVoice(); if (v) u.voice = v;
        speechSynthesis.speak(u);
      } catch { }
    }
  }
};
try { if (Speech.web()) { Speech.pickVoice(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => Speech.pickVoice()); } } catch { }

function initCaps() {
  if (!hasClaude()) { AI.fn = null; Cloud.set('local'); Account.init(); return; }
  window.claude.use('sample').then(async s => { AI.fn = s || null; if (s) AI.limits = await s.limits().catch(() => null); refresh(['import', 'woerter']); }).catch(() => { AI.fn = null; refresh(['import']); });
  window.claude.use('tts').then(t => { Speech.cap = t || null; }).catch(() => { });
  window.claude.use('downloads').then(d => { Caps.downloads = d || null; }).catch(() => { });
  Cloud.init();
}
function aiError(e) {
  const c = e && e.code;
  if (c === 'cancelled') return null;
  return ({
    not_granted: 'Du hast Claude für diese Seite nicht erlaubt. Du kannst es im Berechtigungs-Menü des Artifacts wieder einschalten.',
    sampling_disabled: 'Claude ist für dein Konto hier nicht verfügbar. Nutze die Text-Eingabe.',
    rate_limited: 'Gerade zu viele Anfragen oder dein Nutzungslimit ist erreicht. Versuch es in ein paar Minuten noch einmal.',
    session_expired: 'Du bist bei Claude abgemeldet. Melde dich neu an und versuch es noch einmal.',
    image_rejected: 'Das Bild konnte nicht gelesen werden. Nutze ein JPG oder PNG unter 20 MB.',
    images_unavailable: 'Fotos können in dieser Ansicht nicht an Claude geschickt werden. Öffne die Seite auf claude.ai oder nutze die Text-Eingabe.',
    invalid_json: 'Claude hat keine saubere Liste geliefert. Versuch es noch einmal, am besten mit einem schärferen Foto.',
    refused: 'Claude konnte dieses Bild nicht verarbeiten. Versuch ein anderes Foto.',
    empty_completion: 'Claude hat nichts erkannt. Ist die Vokabelliste gut lesbar und ganz im Bild?',
    prompt_too_large: 'Zu viel auf einmal. Schick weniger Fotos oder kürzeren Text.'
  })[c] || 'Die Verbindung zu Claude ist fehlgeschlagen. Bitte versuch es noch einmal.';
}
