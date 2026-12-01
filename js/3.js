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

/* ================= Start view ================= */
function greeting() { const h = new Date().getHours(); return h < 12 ? '¡Buenos días!' : h < 19 ? '¡Buenas tardes!' : '¡Buenas noches!'; }
function counts(deckIds) {
  const st = S.meta.settings, now = Date.now(), ds = dirsFor(st.direction);
  let due = 0, newCards = 0; const lv = { new: 0, learning: 0, known: 0 };
  for (const [w] of allWords(deckIds)) {
    lv[wordLevel(w)]++;
    for (const d of ds) { const c = w.srs[d]; if (isDue(c, now)) due++; else if (!c.seen) newCards++; }
  }
  return { due, newCards, lv, total: lv.new + lv.learning + lv.known };
}
function renderStart() {
  const v = $('#view');
  const total = allWords().length;
  if (!total) { v.innerHTML = emptyStartHTML(); return; }
  const st = S.meta.settings, c = counts(), day = getDay(todayKey());
  const newLeft = Math.min(c.newCards, Math.max(0, st.newPerDay - day.newLearned));
  const goal = Math.max(1, st.dailyGoal), p = clamp(day.answers / goal, 0, 1), circ = 2 * Math.PI * 52;
  const acc = day.answers ? Math.round(day.correct / day.answers * 100) : 0;
  const lvlNo = Math.floor(S.meta.stats.xp / 500) + 1;
  const todo = c.due + newLeft;
  const title = todo ? `${plural(todo, 'Karte wartet', 'Karten warten')} auf dich` : (day.answers >= goal ? 'Tagesziel geschafft. ¡Fantástico!' : 'Alles wiederholt – stark!');
  const lead = todo ? `${c.due} zum Wiederholen · ${newLeft} neue Wörter für heute` : 'Du kannst trotzdem vorauslernen, ein Crash-Training machen oder neue Vokabeln importieren.';
  let html = `
  <section class="hero tile">
    <div>
      <p class="eyebrow">${greeting()}</p>
      <h1>${esc(title)}</h1>
      <p class="lead">${esc(lead)}</p>
      <div class="row">
        <button class="btn primary big" data-act="quickstart">${icon('play')}${todo ? 'Jetzt lernen' : 'Vorauslernen'}</button>
        <a class="btn on-hero" href="#import">${icon('camera')}Foto importieren</a>
      </div>
    </div>
    <div class="ring-wrap" role="img" aria-label="Tagesziel: ${day.answers} von ${goal} Karten">
      <svg class="ring" viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg" cx="60" cy="60" r="52" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - p)).toFixed(1)}"/></svg>
      <div class="ring-label"><b class="num">${day.answers}</b><span>von ${goal} heute</span></div>
    </div>
  </section>
  <div class="stats">
    <div class="stat" style="--c:var(--coral)"><div class="ico">${icon('flame')}</div><div><b class="num">${streak()}</b><span>Tage Serie</span></div></div>
    <div class="stat" style="--c:var(--mint)"><div class="ico">${icon('target')}</div><div><b class="num">${acc}%</b><span>richtig heute</span></div></div>
    <div class="stat" style="--c:var(--cobalt)"><div class="ico">${icon('book')}</div><div><b class="num">${c.lv.known}<small class="muted" style="font-size:1rem"> / ${c.total}</small></b><span>Wörter sitzen</span></div></div>
    <div class="stat" style="--c:var(--violet)"><div class="ico">${icon('trophy')}</div><div><b class="num">Lv ${lvlNo}</b><span>${S.meta.stats.xp} XP gesamt</span></div></div>
  </div>
  <section>
    <div class="section-head"><div><h2>Deine Lektionen</h2><p class="muted small">Tippe auf „Crash-Training“, wenn ein Test ansteht.</p></div><span class="spacer"></span><button class="btn ghost sm" data-act="new-deck">${icon('plus')}Lektion</button></div>
    <div class="decks">${decks().map(deckCardHTML).join('')}</div>
  </section>
  <div class="two">
    <section class="panel"><div class="section-head" style="margin-bottom:10px"><h2>Deine letzten 12 Wochen</h2></div>${heatmapHTML()}<p class="muted small" style="margin-top:10px">Jedes Kästchen ist ein Tag. Je kräftiger, desto mehr hast du geübt.</p></section>
    <section class="panel">${problemHTML()}</section>
  </div>`;
  v.innerHTML = html;
}
function deckCardHTML(d) {
  const c = counts([d.id]); const t = Math.max(1, c.total);
  const initials = (d.name.replace(/^beispiel\s*·\s*/i, '').match(/\d+/) || [d.name.replace(/[^\p{L}\d]/gu, '').slice(0, 2)])[0] || '·';
  return `<article class="deck" style="--c:${d.color}">
    <div class="deck-top"><div class="mono" aria-hidden="true">${esc(String(initials).slice(0, 3).toUpperCase())}</div>
      <div style="min-width:0;flex:1"><div class="deck-name">${esc(d.name)}</div><div class="muted small">${plural(c.total, 'Wort', 'Wörter')} · ${c.due} fällig</div></div>
      <button class="icon-btn" data-act="deck-share" data-id="${esc(d.id)}" aria-label="Lektion teilen" title="Mit Freunden teilen">${icon('share')}</button><button class="icon-btn" data-act="deck-menu" data-id="${esc(d.id)}" aria-label="Lektion bearbeiten" title="Bearbeiten">${icon('edit')}</button></div>
    <div><div class="mbar" aria-hidden="true"><i class="k" style="width:${c.lv.known / t * 100}%"></i><i class="l" style="width:${c.lv.learning / t * 100}%"></i></div>
    <div class="legend" style="margin-top:8px"><span><i style="background:var(--mint)"></i>${c.lv.known} sitzen</span><span><i style="background:var(--saffron)"></i>${c.lv.learning} lernend</span><span><i style="background:var(--surface-2)"></i>${c.lv.new} neu</span></div></div>
    <div class="row"><button class="btn blue sm" data-act="learn-deck" data-id="${esc(d.id)}">${icon('play')}Lernen</button><button class="btn ghost sm" data-act="crash-deck" data-id="${esc(d.id)}">${icon('bolt')}Crash-Training</button></div>
  </article>`;
}
function heatmapHTML() {
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const start = new Date(end); start.setDate(start.getDate() - 83 - ((end.getDay() + 6) % 7)); // Montag ausrichten
  const cells = []; const tk = todayKey();
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = dateKey(d), a = getDay(k).answers;
    const l = a === 0 ? 0 : a < 10 ? 1 : a < 30 ? 2 : a < 60 ? 3 : 4;
    cells.push(`<i data-l="${l}" class="${k === tk ? 'today' : ''}" title="${esc(d.toLocaleDateString('de-DE'))}: ${a} Karten"></i>`);
  }
  return `<div class="heat" role="img" aria-label="Lernaktivität der letzten 12 Wochen">${cells.join('')}</div>`;
}
function problemHTML() {
  const ps = allWords().filter(([w]) => isProblem(w)).sort((a, b) => (b[0].srs.de2es.wrong + b[0].srs.es2de.wrong) - (a[0].srs.de2es.wrong + a[0].srs.es2de.wrong)).slice(0, 6);
  if (!ps.length) return `<h2>Problemwörter</h2><p class="muted" style="margin-top:8px">Noch keine. Wörter, die du öfter falsch hast, landen hier, damit du sie gezielt üben kannst.</p>`;
  return `<div class="section-head" style="margin-bottom:6px"><h2>Problemwörter</h2><span class="spacer"></span><button class="btn primary sm" data-act="learn-problem">${icon('target')}Gezielt üben</button></div>
  <ul class="plist">${ps.map(([w]) => `<li><button class="icon-btn" data-act="say" data-text="${esc(w.es)}" aria-label="Vorlesen">${icon('speaker')}</button><div class="t"><b>${esc(w.es)}</b><span class="muted small">${esc(w.de)}</span></div><span class="badge-bad">${w.srs.de2es.wrong + w.srs.es2de.wrong}× falsch</span></li>`).join('')}</ul>`;
}
function emptyStartHTML() {
  return `<section class="hero tile empty" style="grid-template-columns:1fr">
    <div>
      <p class="eyebrow">¡Bienvenido!</p>
      <h1>Dein Spanisch-Vokabeltrainer</h1>
      <p class="lead">Fotografiere die Vokabelliste aus deinem Buch, Vocablo liest sie ab – und Vocablo fragt dich so lange ab, bis jedes Wort sitzt.</p>
      <div class="cards3">
        <button class="choice" data-act="goto" data-to="import">${icon('camera')}<b>Foto importieren</b><span>Buchseite fotografieren oder hochladen</span></button>
        <button class="choice" data-act="add-word">${icon('pen')}<b>Wörter eintippen</b><span>Einzeln oder als Liste einfügen</span></button>
        <button class="choice" data-act="load-sample">${icon('spark')}<b>Beispiel ausprobieren</b><span>18 Wörter „En la ciudad“ zum Testen</span></button>
      </div>
    </div>
  </section>
  <div class="tips">
    <div><b>Wiederholen, bis es sitzt</b>Falsche Wörter kommen in derselben Runde wieder – und später genau dann, wenn du sie sonst vergessen würdest.</div>
    <div><b>Crash-Training vor dem Test</b>Eine ganze Lektion drillen, bis jedes Wort zweimal richtig war.</div>
    <div><b>Überall dabei</b>${Cloud.status === 'local' ? 'Deine Daten werden in diesem Browser gespeichert. Backups gibt es unter Optionen.' : 'Deine Vokabeln werden in deinem Claude-Konto gesichert und zwischen deinen Geräten synchronisiert.'}</div>
  </div>`;
}

/* ================= Sample data ================= */
const SAMPLE = [
  ['la ciudad', 'die Stadt', 'Nomen', 'Vivo en una ciudad grande.', 'Ich wohne in einer großen Stadt.'],
  ['la calle', 'die Straße', 'Nomen', 'La calle es muy larga.', 'Die Straße ist sehr lang.'],
  ['el mercado', 'der Markt', 'Nomen', 'Compramos fruta en el mercado.', 'Wir kaufen Obst auf dem Markt.'],
  ['la panadería', 'die Bäckerei', 'Nomen', '', ''],
  ['la estación', 'der Bahnhof', 'Nomen', '¿Dónde está la estación?', 'Wo ist der Bahnhof?'],
  ['el autobús', 'der Bus', 'Nomen', 'Tomo el autobús a las ocho.', 'Ich nehme den Bus um acht.'],
  ['ir', 'gehen, fahren', 'Verb', 'Voy al cine.', 'Ich gehe ins Kino.', 'unregelmäßig: voy, vas, va, vamos, vais, van'],
  ['hablar', 'sprechen', 'Verb', '¿Hablas español?', 'Sprichst du Spanisch?'],
  ['comer', 'essen', 'Verb', '', ''],
  ['grande', 'groß', 'Adjektiv', '', ''],
  ['pequeño', 'klein', 'Adjektiv', '', ''],
  ['barato', 'billig, günstig', 'Adjektiv', '', ''],
  ['caro', 'teuer', 'Adjektiv', '', ''],
  ['a la derecha', 'rechts', 'Ausdruck', '', ''],
  ['a la izquierda', 'links', 'Ausdruck', '', ''],
  ['todo recto', 'geradeaus', 'Ausdruck', 'Siga todo recto.', 'Gehen Sie geradeaus.'],
  ['¿Dónde está…?', 'Wo ist …?', 'Ausdruck', '', ''],
  ['cerca de', 'in der Nähe von', 'Ausdruck', 'El hotel está cerca de la playa.', 'Das Hotel ist in der Nähe des Strandes.']
];
function loadSample() {
  const d = newDeck('Beispiel · Unidad 1: En la ciudad', COLORS[0]); d.sample = true;
  d.words = SAMPLE.map(([es, de, type, example, exampleDe, note]) => sanitizeWord({ es, de, type, example, exampleDe, note: note || '' }));
  touchDeck(d.id);
  toast('Beispiel-Lektion geladen – leg los!', 'ok');
  render();
}
