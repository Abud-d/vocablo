'use strict';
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
  ${backupReminderHTML()}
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
    <div><b>Überall dabei</b>${Cloud.status !== 'local' ? 'Deine Vokabeln werden in deinem Konto gesichert und zwischen deinen Geräten synchronisiert.' : Account.available() ? 'Mit einem kostenlosen Konto (oben rechts „Anmelden“) geht kein Fortschritt verloren – auf allen Geräten.' : 'Deine Daten werden in diesem Browser gespeichert. Backups gibt es unter Optionen.'}</div>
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

/* ================= Learn setup ================= */
const learnCfg = { decks: null, kind: 'normal' };
const MODES = [
  { id: 'write', name: 'Schreiben', desc: 'Antwort eintippen – trainiert am besten', ico: 'pen', c: 'var(--cobalt)' },
  { id: 'flash', name: 'Karteikarte', desc: 'Umdrehen und selbst bewerten', ico: 'cards', c: 'var(--violet)' },
  { id: 'mc', name: 'Auswahl', desc: 'Aus 4 Antworten wählen', ico: 'choice', c: 'var(--mint)' },
  { id: 'listen', name: 'Hören', desc: 'Hören und auf Spanisch schreiben', ico: 'ear', c: 'var(--coral)' },
  { id: 'match', name: 'Paare-Spiel', desc: 'Paare finden auf Zeit', ico: 'grid', c: '#d99a00' }
];
function selDecks() { const ids = decks().map(d => d.id); const sel = (learnCfg.decks || ids).filter(id => ids.includes(id)); return sel.length ? sel : ids; }
function renderLearn() {
  const v = $('#view'), st = S.meta.settings;
  if (!allWords().length) { v.innerHTML = `<div class="panel"><h2>Noch keine Vokabeln</h2><p class="muted" style="margin:8px 0 16px">Importiere zuerst ein Foto aus deinem Buch oder tippe ein paar Wörter ein.</p><div class="row"><a class="btn primary" href="#import">${icon('camera')}Foto importieren</a><button class="btn ghost" data-act="load-sample">${icon('spark')}Beispiel laden</button></div></div>`; return; }
  const sel = selDecks();
  const mode = st.mode === 'listen' && !Speech.available() ? 'write' : st.mode;
  const q = mode === 'match' ? null : buildQueue({ dir: st.direction, deckIds: sel, kind: learnCfg.kind, mode });
  const matchN = Math.min(6, allWords(sel).length);
  let info;
  if (mode === 'match') info = matchN >= 3 ? `${matchN} Paare finden` : 'Mindestens 3 Wörter nötig';
  else if (q.length) info = `${plural(q.length, 'Karte', 'Karten')} in dieser Runde`;
  else if (learnCfg.kind === 'normal') {
    const waiting = counts(sel).newCards;
    info = waiting ? `Tageslimit für neue Wörter erreicht (${waiting} warten) – unter Optionen änderbar` : 'Heute ist nichts mehr fällig';
  } else info = 'Keine passenden Wörter';
  v.innerHTML = `
  <div><h1>Lernen</h1><p class="muted" style="margin-top:6px">Wähle, wie du üben möchtest. Falsche Antworten kommen so lange wieder, bis sie sitzen.</p></div>
  <div class="modes" role="group" aria-label="Lernmodus">${MODES.map(m => {
    const dis = m.id === 'listen' && !Speech.available();
    return `<button class="mode" style="--c:${m.c}" data-act="set-mode" data-mode="${m.id}" aria-pressed="${mode === m.id}" ${dis ? 'aria-disabled="true" title="Vorlesen ist hier nicht verfügbar"' : ''}><span class="ico">${icon(m.ico)}</span><b>${m.name}</b><span>${dis ? 'Vorlesen nicht verfügbar' : m.desc}</span></button>`;
  }).join('')}</div>
  <div class="panel opts">
    ${mode !== 'match' && mode !== 'listen' ? `<div class="field"><span class="label">Richtung</span><div class="seg" role="group" aria-label="Richtung">
      ${[['de2es', 'Deutsch → Spanisch'], ['es2de', 'Spanisch → Deutsch'], ['mix', 'Gemischt']].map(([k, t]) => `<button data-act="set-dir" data-dir="${k}" aria-pressed="${st.direction === k}">${t}</button>`).join('')}</div></div>` : ''}
    ${mode !== 'match' ? `<div class="field"><span class="label">Was üben?</span><div class="seg" role="group" aria-label="Art">
      ${[['normal', 'Fällige & neue'], ['crash', 'Crash-Training: alles'], ['problem', 'Nur Problemwörter']].map(([k, t]) => `<button data-act="set-kind" data-kind="${k}" aria-pressed="${learnCfg.kind === k}">${t}</button>`).join('')}</div>
      <p class="muted small">${learnCfg.kind === 'crash' ? 'Alle Wörter der gewählten Lektionen, bis jedes zweimal richtig war – ideal vor einem Test.' : learnCfg.kind === 'problem' ? 'Nur Wörter, die du oft falsch hattest.' : 'Empfohlen: Wiederholungen nach Plan plus neue Wörter bis zu deinem Tageslimit.'}</p></div>` : ''}
    <div class="field"><span class="label">Lektionen</span><div class="deckpick">${decks().map(d => `<button style="--c:${d.color}" data-act="toggle-deck" data-id="${esc(d.id)}" aria-pressed="${sel.includes(d.id)}"><span class="chip" style="--c:${d.color};padding:0;background:none"><span class="sw"></span></span><span class="n">${esc(d.name)}</span></button>`).join('')}</div></div>
  </div>
  <div class="startbar"><div><b>${esc(info)}</b><div class="muted small">${mode === 'match' ? (S.meta.stats.bestMatch ? 'Bestzeit: ' + (S.meta.stats.bestMatch / 1000).toFixed(1) + ' s' : 'Noch keine Bestzeit') : 'Tastatur: Enter = prüfen/weiter' + (mode === 'flash' ? ', Leertaste = umdrehen, 1–4 = bewerten' : mode === 'mc' ? ', 1–4 = Antwort' : '')}</div></div>
    <div class="row">${mode !== 'match' && !q.length && learnCfg.kind === 'normal' ? `<button class="btn ghost" data-act="start" data-kind="ahead">${icon('refresh')}Trotzdem üben</button>` : ''}
    <button class="btn primary big" data-act="start" ${(mode === 'match' ? matchN < 3 : !q.length) ? 'disabled' : ''}>${icon('play')}Los geht's</button></div></div>`;
}
function mkItem(w, dir, need) { return { wid: w.id, dir, isNew: !w.srs[dir].seen, need, graded: false, presented: false }; }
function buildQueue(cfg) {
  const st = S.meta.settings, now = Date.now();
  const dirs = cfg.mode === 'listen' ? ['es2de'] : dirsFor(cfg.dir);
  // Wörter ohne Spanisch oder Deutsch können nicht abgefragt werden
  const words = (cfg.wordIds ? cfg.wordIds.map(id => findWord(id)).filter(x => x[0]) : allWords(cfg.deckIds)).filter(([w]) => w.es && w.de);
  const size = clamp(int(st.sessionSize) || 20, 5, 200);
  let items = [];
  if (cfg.kind === 'crash' || cfg.kind === 'list') {
    for (const [w] of words) for (const dir of dirs) items.push(mkItem(w, dir, cfg.kind === 'list' ? 2 : (w.srs[dir].box >= KNOWN_BOX ? 1 : 2)));
    return shuffle(items);
  }
  if (cfg.kind === 'problem') {
    for (const [w] of words) if (isProblem(w)) for (const dir of dirs) items.push(mkItem(w, dir, 2));
    return shuffle(items).slice(0, size * 2);
  }
  if (cfg.kind === 'ahead') {
    for (const [w] of words) for (const dir of dirs) if (w.srs[dir].seen) items.push({ ...mkItem(w, dir, 1), due: w.srs[dir].due, box: w.srs[dir].box });
    items.sort((a, b) => a.box - b.box || a.due - b.due);
    if (!items.length) for (const [w] of words) for (const dir of dirs) items.push(mkItem(w, dir, 2));
    return shuffle(items.slice(0, size));
  }
  const due = [], fresh = [], seenNew = new Set();
  for (const [w] of words) for (const dir of dirs) {
    const c = w.srs[dir];
    if (isDue(c, now)) due.push({ ...mkItem(w, dir, 1), due: c.due });
    else if (!c.seen && !seenNew.has(w.id)) { seenNew.add(w.id); fresh.push(mkItem(w, dir, 2)); }
  }
  due.sort((a, b) => a.due - b.due);
  const newLeft = Math.max(0, int(st.newPerDay) - getDay(todayKey()).newLearned);
  const dueTake = shuffle(due.slice(0, size));
  const newTake = fresh.slice(0, Math.min(newLeft, Math.max(size - dueTake.length, Math.min(3, newLeft))));
  // neue Wörter gleichmäßig zwischen Wiederholungen verteilen
  const out = []; let i = 0, j = 0; const ratio = newTake.length ? Math.max(1, Math.round(dueTake.length / newTake.length)) : 1;
  while (i < dueTake.length || j < newTake.length) { for (let k = 0; k < ratio && i < dueTake.length; k++) out.push(dueTake[i++]); if (j < newTake.length) out.push(newTake[j++]); }
  return out;
}
