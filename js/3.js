'use strict';
/* ================= Lektion teilen ================= */
const b64url = u => b64e(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function b64urlDec(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64d(s); }
const safeName = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'lektion';
async function packDeck(d) {
  const obj = { v: 1, n: d.name, w: d.words.map(w => [w.es, w.de, w.type, w.example, w.exampleDe, w.note]) };
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') {
    try { const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'z' + b64url(new Uint8Array(await new Response(s).arrayBuffer())); } catch { }
  }
  return 'j' + b64url(bytes);
}
async function unpackDeck(code) {
  const bytes = b64urlDec(code.slice(1)); let json;
  if (code[0] === 'z') { const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); json = await new Response(s).text(); }
  else json = new TextDecoder().decode(bytes);
  const o = JSON.parse(json);
  const rows = (Array.isArray(o.w) ? o.w : []).slice(0, 3000).map(a => Array.isArray(a) ? cleanRow({ es: a[0], de: a[1], type: a[2], example: a[3], exampleDe: a[4], note: a[5] }) : null).filter(Boolean);
  return { name: str(o.n, 80), rows };
}
const canLink = () => !hasClaude() && /^https?:$/.test(location.protocol);
function deckFileJSON(d) {
  return JSON.stringify({ app: 'Vocablo', type: 'deck', version: 1, deck: { name: d.name, color: d.color, words: d.words.map(({ es, de, type, example, exampleDe, note }) => ({ es, de, type, example, exampleDe, note })) } }, null, 1);
}
async function openShare(deckId) {
  const d = S.decks[deckId]; if (!d) return;
  const link = canLink();
  const bd = openModal(`<h2>„${esc(d.name)}“ teilen</h2>
    <p class="muted">Deine Freunde bekommen ${plural(d.words.length, 'Wort', 'Wörter')} – ohne deinen Lernstand. Vor dem Speichern können sie alles prüfen.</p>
    <div class="formgrid">
      ${link ? `<div class="field"><label for="share-link">Link</label><input class="input" id="share-link" readonly value="Link wird erstellt …"></div>` : ''}
      <div class="row">${link ? `<button class="btn blue" data-m="copy">${icon('check')}Link kopieren</button>` : ''}${link && navigator.share ? `<button class="btn ghost" data-m="native">${icon('share')}Teilen …</button>` : ''}<button class="btn ghost" data-m="file">${icon('download')}Als Datei speichern</button></div>
      <p class="muted small">${link ? 'Schick den Link einfach per WhatsApp, Signal oder Mail. ' : ''}Eine Datei laden Freunde unter Importieren → Backup-Datei.</p>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-m="close">Schließen</button></div>`);
  let url = '';
  bd.querySelector('[data-m=close]').onclick = () => closeModal(bd);
  bd.querySelector('[data-m=file]').onclick = () => saveFile(`vocablo-lektion-${safeName(d.name)}.json`, deckFileJSON(d), 'application/json');
  const cp = bd.querySelector('[data-m=copy]');
  if (cp) cp.onclick = async () => { if (!url) return; try { await navigator.clipboard.writeText(url); toast('Link kopiert – jetzt einfach verschicken.', 'ok'); } catch { const i = bd.querySelector('#share-link'); i.focus(); i.select(); toast('Der Link ist markiert – kopiere ihn mit Strg+C.'); } };
  const nt = bd.querySelector('[data-m=native]');
  if (nt) nt.onclick = async () => { if (!url) return; try { await navigator.share({ title: 'Vocablo: ' + d.name, text: `Lern mit mir „${d.name}“ auf Vocablo:`, url }); } catch { } };
  if (link) {
    try { url = location.origin + location.pathname + '#teilen=' + await packDeck(d); } catch { url = ''; }
    const inp = bd.querySelector('#share-link'); if (inp) inp.value = url || 'Link konnte nicht erstellt werden – nutze die Datei.';
    if (url.length > 8000) toast('Der Link ist sehr lang. Falls er nicht ankommt, schick lieber die Datei.');
  }
}
async function handleShareHash() {
  const h = location.hash || '';
  if (!h.startsWith('#teilen=')) return false;
  const code = h.slice(8);
  try { history.replaceState(null, '', location.pathname + location.search + '#import'); } catch { }
  try {
    const r = await unpackDeck(code);
    if (!r.rows.length) throw new Error('leer');
    imp.photos = []; setReview(r.rows, r.name || 'Geteilte Lektion');
    toast(`Lektion „${r.name || 'Geteilte Lektion'}“ empfangen – prüf sie kurz und übernimm sie.`, 'ok');
  } catch { toast('Dieser Link ist leider kaputt oder unvollständig. Lass ihn dir noch einmal schicken.', 'warn'); }
  route();
  return true;
}

/* ================= Als App installieren ================= */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; refresh(['optionen']); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('Vocablo ist jetzt installiert.', 'ok'); refresh(['optionen']); });
const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ================= Konto (Firebase, nur in der GitHub-Version) ================= */
// Öffentliche Projekt-Kennungen (kein Geheimnis) – geschützt werden die Daten durch die Firestore-Regeln.
const FB_CONFIG = {
  apiKey: 'AIzaSyCJJQMYI-P3vspxhkQhGsXmZI5U7SK9ZMk',
  authDomain: 'vocablo-7c59b.firebaseapp.com',
  projectId: 'vocablo-7c59b',
  storageBucket: 'vocablo-7c59b.firebasestorage.app',
  messagingSenderId: '867782009048',
  appId: '1:867782009048:web:a04f9fa231044ab75337ad'
};
const FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const AUTH_ERR = {
  'auth/invalid-email': 'Diese E-Mail-Adresse ist ungültig.',
  'auth/missing-email': 'Bitte gib deine E-Mail-Adresse ein.',
  'auth/missing-password': 'Bitte gib dein Passwort ein.',
  'auth/invalid-credential': 'E-Mail oder Passwort stimmt nicht.',
  'auth/invalid-login-credentials': 'E-Mail oder Passwort stimmt nicht.',
  'auth/wrong-password': 'E-Mail oder Passwort stimmt nicht.',
  'auth/user-not-found': 'E-Mail oder Passwort stimmt nicht.',
  'auth/email-already-in-use': 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich an oder setze dein Passwort zurück.',
  'auth/weak-password': 'Das Passwort braucht mindestens 6 Zeichen.',
  'auth/too-many-requests': 'Zu viele Versuche. Warte kurz und versuch es dann noch einmal.',
  'auth/network-request-failed': 'Keine Verbindung. Prüfe dein Internet und versuch es noch einmal.',
  'auth/popup-blocked': 'Das Anmeldefenster wurde blockiert. Erlaube Pop-ups für diese Seite oder melde dich mit E-Mail an.',
  'auth/operation-not-allowed': 'Diese Anmeldeart ist noch nicht freigeschaltet. Nutze bitte die andere Anmeldeart.',
  'auth/unauthorized-domain': 'Diese Adresse ist für die Anmeldung noch nicht freigegeben.',
  'auth/requires-recent-login': 'Aus Sicherheitsgründen bitte einmal ab- und wieder anmelden, dann noch einmal versuchen.',
  'auth/user-disabled': 'Dieses Konto ist gesperrt.'
};
const authError = e => (e && AUTH_ERR[e.code]) || 'Das hat nicht geklappt. Bitte versuch es noch einmal.';
const Account = {
  state: 'off', user: null, auth: null, db: null, // state: off | loading | ready | failed
  available() { return this.state === 'ready'; },
  async init() {
    if (hasClaude() || !/^https?:$/.test(location.protocol)) return;
    this.state = 'loading';
    try {
      await loadScript(FB_SDK + 'firebase-app-compat.js');
      await Promise.all([loadScript(FB_SDK + 'firebase-auth-compat.js'), loadScript(FB_SDK + 'firebase-firestore-compat.js')]);
      const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(FB_CONFIG);
      this.auth = app.auth(); this.auth.languageCode = 'de';
      this.db = app.firestore();
    } catch (e) { console.error(e); this.state = 'failed'; renderAccountBtn(); refresh(['optionen']); return; }
    this.state = 'ready';
    this.auth.onAuthStateChanged(u => this.onUser(u));
  },
  onUser(u) {
    if (!u) {
      this.user = null;
      if (Cloud.kind === 'fb') { Cloud.detach(); Cloud.kind = ''; }
      renderAccountBtn(); refresh(); return;
    }
    this.user = u;
    // Lokale Daten eines anderen Kontos gehören nicht in dieses Konto
    if (S.owner && S.owner !== u.uid) { const dev = S.device; S = freshState(); S.device = dev; sess = null; applySkin(); }
    S.owner = u.uid; saveLocal();
    const col = this.db.collection('users').doc(u.uid).collection('data');
    Cloud.kind = 'fb';
    Cloud.attach(col, (next, err) => col.onSnapshot({ includeMetadataChanges: true }, next, err));
    renderAccountBtn(); refresh();
  },
  label() { const u = this.user; return u ? (u.displayName || u.email || 'Dein Konto') : ''; },
  async google() {
    try { await this.auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()); this.afterLogin(); }
    catch (e) { if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return; this.msg(authError(e)); }
  },
  async email(mode) {
    const m = $('#l-mail'), p = $('#l-pass'); if (!m || !p) return;
    const mail = m.value.trim(), pass = p.value;
    if (!mail) { this.msg(AUTH_ERR['auth/missing-email']); m.focus(); return; }
    if (pass.length < 6) { this.msg(AUTH_ERR['auth/weak-password']); p.focus(); return; }
    this.msg(mode === 'signup' ? 'Konto wird erstellt …' : 'Anmeldung läuft …');
    try {
      if (mode === 'signup') await this.auth.createUserWithEmailAndPassword(mail, pass);
      else await this.auth.signInWithEmailAndPassword(mail, pass);
      this.afterLogin();
    } catch (e) { this.msg(authError(e)); }
  },
  async reset() {
    const m = $('#l-mail'); const mail = m ? m.value.trim() : '';
    if (!mail) { this.msg('Trag zuerst deine E-Mail-Adresse ein, dann schicke ich dir einen Link.'); if (m) m.focus(); return; }
    try { await this.auth.sendPasswordResetEmail(mail); } catch (e) { if (e && e.code !== 'auth/user-not-found') { this.msg(authError(e)); return; } }
    this.msg('Falls es ein Konto mit dieser E-Mail gibt, ist jetzt ein Link zum Zurücksetzen unterwegs. Schau auch im Spam-Ordner.');
  },
  msg(t) { const el = $('#l-msg'); if (el) el.textContent = t; },
  afterLogin() {
    const bd = modals[modals.length - 1]; if (bd && bd.querySelector('#login-form')) closeModal(bd, true);
    toast(`Angemeldet als ${this.label()}. Dein Fortschritt wird jetzt gesichert.`, 'ok');
    renderAccountBtn(); refresh();
  },
  async waitForSync(ms = 6000) {
    const t0 = Date.now(); Cloud.flushNow();
    while (Date.now() - t0 < ms && (Cloud.flushing || Cloud.dirty.size || Cloud.removed.size)) await new Promise(r => setTimeout(r, 200));
    try { await Promise.race([this.db.waitForPendingWrites(), new Promise(r => setTimeout(r, 3000))]); } catch { }
  },
  async logout() {
    if (!this.user) return;
    if (!await confirmBox({ title: 'Abmelden?', text: 'Dein Fortschritt bleibt in deinem Konto gespeichert. Auf diesem Gerät werden die Vokabeln entfernt, bis du dich wieder anmeldest.', ok: 'Abmelden' })) return;
    await this.waitForSync();
    Cloud.detach(); Cloud.kind = '';
    try { await this.auth.signOut(); } catch { }
    const dev = S.device; S = freshState(); S.device = dev; sess = null; saveLocal(); applySkin();
    toast('Abgemeldet.'); go('start');
  },
  async remove() {
    const u = this.user; if (!u) return;
    if (!await confirmBox({ title: 'Konto löschen?', text: 'Dein Konto und alle gespeicherten Vokabeln und Lernstände werden endgültig gelöscht. Das lässt sich nicht rückgängig machen. Speichere vorher ein Backup, wenn du die Vokabeln behalten möchtest.', ok: 'Endgültig löschen', danger: true })) return;
    const col = this.db.collection('users').doc(u.uid).collection('data');
    Cloud.detach(); Cloud.kind = '';
    try {
      const snap = await col.get();
      for (const d of snap.docs) await d.ref.delete();
      await u.delete();
    } catch (e) {
      toast(authError(e), 'warn');
      if (this.user) { Cloud.kind = 'fb'; Cloud.attach(col, (next, err) => col.onSnapshot({ includeMetadataChanges: true }, next, err)); }
      return;
    }
    const dev = S.device; S = freshState(); S.device = dev; sess = null; saveLocal(); applySkin();
    toast('Dein Konto wurde gelöscht.'); go('start');
  }
};
function openLogin() {
  if (!Account.available()) { toast('Die Anmeldung ist gerade nicht erreichbar. Prüfe deine Internetverbindung.', 'warn'); return; }
  openModal(`<h2>Anmelden oder Konto erstellen</h2>
    <p class="muted">Mit einem Konto ist dein Fortschritt sicher gespeichert und auf all deinen Geräten gleich. Was du auf diesem Gerät schon gelernt hast, wird übernommen.</p>
    <button class="btn ghost big" type="button" data-act="login-google" style="width:100%">${icon('user')}Mit Google anmelden</button>
    <div class="or"><span>oder mit E-Mail</span></div>
    <form id="login-form" class="formgrid" novalidate>
      <div class="field"><label for="l-mail">E-Mail</label><input class="input" id="l-mail" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label for="l-pass">Passwort (mindestens 6 Zeichen)</label><input class="input" id="l-pass" type="password" autocomplete="current-password"></div>
      <p class="small" id="l-msg" role="status"></p>
      <div class="modal-actions" style="justify-content:space-between"><button type="button" class="btn ghost sm" data-act="login-reset">Passwort vergessen?</button>
        <div class="row"><button type="submit" class="btn ghost" data-mode="signup">Konto erstellen</button><button type="submit" class="btn primary" data-mode="signin">Anmelden</button></div></div>
    </form>`);
}
function renderAccountBtn() {
  const b = $('#acct'); if (!b) return;
  if (hasClaude() || Account.state === 'off' || Account.state === 'failed') { b.hidden = true; return; }
  b.hidden = false;
  const u = Account.user;
  b.innerHTML = u ? `<span class="acct-av">${esc((Account.label()[0] || '?').toUpperCase())}</span><span class="label">Konto</span>` : `${icon('user')}<span class="label">Anmelden</span>`;
  b.title = u ? `Angemeldet als ${Account.label()}` : 'Anmelden, damit kein Fortschritt verloren geht';
  b.setAttribute('aria-label', b.title);
}
function accountPanelHTML() {
  if (hasClaude() || Account.state === 'off') return '';
  if (Account.state === 'failed') return `<section class="panel"><h2>${icon('user')} Konto</h2><p class="muted">Die Anmeldung konnte nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu. Deine Daten bleiben in diesem Browser gespeichert.</p></section>`;
  if (Account.state === 'loading') return `<section class="panel"><h2>${icon('user')} Konto</h2><p class="muted">Wird geladen …</p></section>`;
  const u = Account.user;
  if (!u) return `<section class="panel"><h2>${icon('user')} Konto</h2><p class="muted">Mit einem kostenlosen Konto geht kein Fortschritt verloren – auch nicht bei einem neuen Handy. Deine Vokabeln sind dann auf allen Geräten gleich.</p>
    <button class="btn primary" data-act="account">${icon('user')}Anmelden oder Konto erstellen</button></section>`;
  return `<section class="panel"><h2>${icon('user')} Konto</h2><p class="muted">Angemeldet als <b>${esc(Account.label())}</b>${u.displayName && u.email ? ` (${esc(u.email)})` : ''}. Status: ${esc(SYNC_LABEL[Cloud.status] || '')}.</p>
    <div class="row"><button class="btn ghost" data-act="logout">Abmelden</button><button class="btn ghost" data-act="delete-account" style="color:var(--coral)">${icon('trash')}Konto löschen</button></div></section>`;
}

/* ================= Router ================= */
const VIEWS = ['start', 'lernen', 'woerter', 'import', 'optionen'];
let current = 'start';
function route() {
  const h = (location.hash || '').slice(1);
  current = VIEWS.includes(h) ? h : 'start';
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  render();
  try { window.scrollTo({ top: 0 }); } catch { }
}
function go(v) { if (location.hash.slice(1) === v) route(); else location.hash = v; }
function render() {
  const v = $('#view');
  try {
    if (current === 'lernen') { if (sess) renderSession(); else renderLearn(); }
    else if (current === 'woerter') renderWords();
    else if (current === 'import') renderImport();
    else if (current === 'optionen') renderOptions();
    else renderStart();
  } catch (e) {
    console.error(e);
    v.innerHTML = `<div class="panel"><h2>Hoppla, da ist etwas schiefgelaufen.</h2><p class="muted">Deine Daten sind gespeichert. Lade die Seite neu oder geh zur Startseite.</p><div class="row" style="margin-top:14px"><a class="btn blue" href="#start">Zur Startseite</a></div></div>`;
  }
  updateBuddy();
}
function refresh(only) {
  if (only && !only.includes(current)) return;
  if (modals.length) return;
  if (current === 'lernen' && sess) return;
  const ae = document.activeElement;
  if (ae && ae.matches && ae.matches('input[type=text], input[type=search], textarea') && $('#view').contains(ae)) {
    if (current === 'woerter') renderWordList();
    return;
  }
  render();
}
