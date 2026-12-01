'use strict';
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
  const words = cfg.wordIds ? cfg.wordIds.map(id => findWord(id)).filter(x => x[0]) : allWords(cfg.deckIds);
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

/* ================= Session ================= */
let sess = null;
function startSession(cfg) {
  const st = S.meta.settings;
  const mode = cfg.mode || st.mode;
  if (mode === 'match') return startMatch(cfg.deckIds || selDecks());
  const queue = buildQueue({ dir: st.direction, mode, ...cfg });
  if (!queue.length) { toast('Keine passenden Karten gefunden.'); return; }
  sess = { mode, queue, total: queue.length, done: 0, right: 0, wrong: 0, xp: 0, phase: 'question', pending: null, mistakes: new Set(), started: Date.now(), cfg, answeredAt: 0 };
  if (current !== 'lernen') go('lernen'); else render();
}
const cur = () => sess && sess.queue[0];
function langOf(dir) { return dir === 'de2es' ? { q: 'DE', a: 'ES', qf: 'de', af: 'es' } : { q: 'ES', a: 'DE', qf: 'es', af: 'de' }; }
function effMode(item) {
  if (sess.mode === 'mc') { if (!item.opts) item.opts = mcOptions(item); return item.opts ? 'mc' : 'write'; }
  if (sess.mode === 'listen' && !Speech.available()) return 'write';
  return sess.mode;
}
function mcOptions(item) {
  const [w] = findWord(item.wid); if (!w) return null;
  const f = langOf(item.dir).af; const right = w[f]; const key = normAns(right);
  const pool = shuffle(allWords().map(x => x[0]).filter(x => x.id !== w.id && x[f] && normAns(x[f]) !== key));
  pool.sort((a, b) => (b.type === w.type) - (a.type === w.type));
  const picks = []; const seen = new Set([key]);
  for (const x of pool) { const k = normAns(x[f]); if (!seen.has(k)) { seen.add(k); picks.push(x[f]); } if (picks.length === 3) break; }
  if (picks.length < 2) return null;
  return shuffle([right, ...picks]);
}
function sessTopHTML() {
  const pct = sess.total ? Math.round(sess.done / sess.total * 100) : 0;
  return `<div class="sess-top"><button class="icon-btn" data-act="end-sess" aria-label="Runde beenden">${icon('x')}</button>
    <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Fortschritt"><i style="width:${pct}%"></i></div>
    <div class="score num"><span class="r">${icon('check')} ${sess.right}</span><span class="w">${icon('x')} ${sess.wrong}</span></div></div>`;
}
function renderSession() {
  const v = $('#view');
  if (sess.phase === 'end') return renderEnd();
  if (sess.mode === 'match') return renderMatch();
  let item = cur();
  while (item && !findWord(item.wid)[0]) { sess.queue.shift(); sess.total = Math.max(sess.done, sess.total - 1); item = cur(); }
  if (!item) return finish();
  const [w, d] = findWord(item.wid);
  const L = langOf(item.dir), mode = effMode(item);
  const meta = `<span class="chip tag" style="--c:${d.color}"><span class="sw"></span>${esc(d.name)}</span>`;
  let body = '';
  if (item.isNew && !item.presented && mode !== 'flash') { sess.phase = 'present'; body = presentHTML(w, d); }
  else if (mode === 'flash') body = flashHTML(w, item, L, meta);
  else if (mode === 'mc') body = mcHTML(w, item, L, meta);
  else body = writeHTML(w, item, L, meta, mode === 'listen');
  v.innerHTML = `<div class="sess">${sessTopHTML()}${body}</div>`;
  afterSessionRender(w, item, mode);
}
function presentHTML(w, d) {
  return `<div class="qcard tile">
    <span class="newflag">${icon('spark')}Neues Wort</span>
    <div class="qword" lang="es">${esc(w.es)}</div>
    <div class="qsub" style="font-size:1.25rem;font-weight:600">${esc(w.de)}</div>
    ${w.example ? `<p class="qnote" lang="es"><i>${esc(w.example)}</i>${w.exampleDe ? `<br><span style="opacity:.8">${esc(w.exampleDe)}</span>` : ''}</p>` : ''}
    ${w.note ? `<p class="qnote" style="opacity:.85">${esc(w.note)}</p>` : ''}
    ${Speech.available() ? `<button class="btn on-hero sm say-big" data-act="say" data-text="${esc(w.es)}">${icon('speaker')}Anhören</button>` : ''}
  </div>
  <div class="row" style="justify-content:center"><button class="btn primary big" data-act="presented" id="btn-next">Gemerkt – frag mich ab ${icon('chev')}</button></div>`;
}
function writeHTML(w, item, L, meta, listen) {
  const target = listen ? w.es : w[L.af];
  const fb = sess.phase === 'feedback' ? sess.pending : null;
  const cls = fb ? (fb.correct ? (fb.kind === 'correct' ? 'ok' : 'almost') : 'bad') : '';
  const answerEs = listen || L.af === 'es';
  const qcard = listen
    ? `<div class="qcard plain"><span class="lang">HÖREN</span>${meta}<button class="listen-btn" data-act="say" data-text="${esc(w.es)}" aria-label="Wort anhören">${icon('speaker')}</button><div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="say-slow" data-text="${esc(w.es)}">Langsam</button></div><p class="muted">Schreib, was du hörst – auf Spanisch.</p></div>`
    : `<div class="qcard tile"><span class="lang">${L.q}</span>${meta}<div class="qword" lang="${L.qf}">${esc(w[L.qf])}</div>${w.type ? `<div class="qsub">${esc(w.type)}</div>` : ''}${L.qf === 'es' && Speech.available() ? `<button class="btn on-hero sm say-big" data-act="say" data-text="${esc(w.es)}">${icon('speaker')}</button>` : ''}</div>`;
  return `${qcard}
  <form class="ansform" id="answer-form" autocomplete="off">
    <input class="input ${cls}" id="answer" name="answer" lang="${answerEs ? 'es' : 'de'}" placeholder="${answerEs ? 'Auf Spanisch …' : 'Auf Deutsch …'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${fb ? 'readonly' : ''} enterkeyhint="${fb ? 'next' : 'done'}" value="${fb ? esc(fb.given) : ''}" aria-label="Deine Antwort">
    ${fb ? '' : `<button class="btn blue" type="submit">Prüfen</button>`}
  </form>
  ${!fb && answerEs ? `<div class="keys" aria-label="Sonderzeichen">${['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'].map(ch => `<button type="button" data-act="ins" data-ch="${ch}" tabindex="-1">${ch}</button>`).join('')}<span class="spacer"></span><button type="button" class="btn ghost sm" data-act="dont-know" style="height:40px">Weiß ich nicht</button></div>` : ''}
  ${!fb && !answerEs ? `<div class="row"><span class="spacer"></span><button type="button" class="btn ghost sm" data-act="dont-know">Weiß ich nicht</button></div>` : ''}
  ${fb ? feedbackHTML(w, item, fb, target) : ''}`;
}
const FB_TEXT = {
  correct: '¡Correcto!', accent: 'Fast! Achte auf die Akzente.', 'article-missing': 'Fast! Der Artikel gehört dazu.', 'article-accent': 'Fast! Artikel und Akzente fehlen.', dontknow: 'Kein Problem – merk es dir:',
  'article-wrong': 'Falscher Artikel.', typo: 'Kleiner Tippfehler.', wrong: 'Leider falsch.', empty: 'Das kommt noch.', mc: 'Leider falsch.'
};
function feedbackHTML(w, item, fb, target) {
  const tone = fb.correct ? (fb.kind === 'correct' ? 'ok' : 'almost') : 'bad';
  const head = fb.overridden ? 'Als richtig gezählt.' : FB_TEXT[fb.kind] || (fb.correct ? '¡Correcto!' : 'Leider falsch.');
  const strictNote = !fb.correct && !fb.overridden && ['accent', 'typo', 'article-missing', 'article-accent'].includes(fb.kind) ? ' (Strenger Modus: zählt als falsch)' : '';
  return `<div class="fb ${tone}" role="status">
    <div class="fb-head">${icon(fb.correct ? 'check' : 'x')}${esc(head + strictNote)}</div>
    ${fb.kind !== 'correct' || item.dir === 'de2es' ? `<div class="sol"><span lang="es">${esc(w.es)}</span> <span class="muted" style="font-weight:500">= ${esc(w.de)}</span>
      ${Speech.available() ? `<button class="icon-btn" data-act="say" data-text="${esc(w.es)}" aria-label="Vorlesen">${icon('speaker')}</button>` : ''}</div>` : ''}
    ${w.example ? `<div class="ex" lang="es">${esc(w.example)}${w.exampleDe ? ` – ${esc(w.exampleDe)}` : ''}</div>` : ''}
    ${w.note ? `<div class="small">${esc(w.note)}</div>` : ''}
    <div id="mn-slot">${item.mnemonic ? `<div class="mn">${icon('spark')} ${esc(item.mnemonic)}</div>` : ''}</div>
    <div class="row">
      ${!fb.correct && fb.kind !== 'empty' && fb.kind !== 'dontknow' ? `<button class="btn ghost sm" data-act="override">${icon('check')}Ich hatte recht</button>` : ''}
      ${!fb.correct && AI.fn && !item.mnemonic ? `<button class="btn ghost sm" data-act="mnemonic">${icon('spark')}Eselsbrücke</button>` : ''}
      <button class="btn ghost sm" data-act="edit-word" data-id="${esc(w.id)}">${icon('edit')}Bearbeiten</button>
      <span class="spacer"></span>
      <button class="btn primary" data-act="next" id="btn-next">Weiter ${icon('chev')}</button>
    </div></div>`;
}
function mcHTML(w, item, L, meta) {
  const fb = sess.phase === 'feedback' ? sess.pending : null;
  const right = w[L.af];
  return `<div class="qcard tile"><span class="lang">${L.q}</span>${meta}<div class="qword" lang="${L.qf}">${esc(w[L.qf])}</div>${L.qf === 'es' && Speech.available() ? `<button class="btn on-hero sm say-big" data-act="say" data-text="${esc(w.es)}">${icon('speaker')}</button>` : ''}</div>
  <div class="mc" role="group" aria-label="Antworten">${item.opts.map((o, i) => {
    let cls = ''; if (fb) { if (o === right) cls = 'right'; else if (o === fb.given) cls = 'wrong'; }
    return `<button data-act="mc" data-i="${i}" class="${cls}" ${fb ? 'disabled' : ''} lang="${L.af}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`;
  }).join('')}</div>
  ${fb ? feedbackHTML(w, item, fb, right) : ''}`;
}
function flashHTML(w, item, L, meta) {
  const flipped = sess.phase === 'feedback';
  return `<div class="flip ${flipped ? 'flipped' : ''}" data-act="flip" role="button" tabindex="0" aria-label="${flipped ? 'Karte' : 'Karte umdrehen'}">
    <div class="flip-inner">
      <div class="face"><div class="qcard tile" style="height:100%">${item.isNew ? `<span class="newflag" style="position:absolute;top:14px;left:16px">Neu</span>` : `<span class="lang">${L.q}</span>`}${meta}<div class="qword" lang="${L.qf}">${esc(w[L.qf])}</div><div class="qsub">Tippen oder Leertaste zum Umdrehen</div></div></div>
      <div class="face back"><div class="qcard plain" style="height:100%"><span class="lang">${L.a}</span><div class="qsub muted" lang="${L.qf}">${esc(w[L.qf])} =</div><div class="qword" lang="${L.af}" style="color:var(--cobalt)">${esc(w[L.af])}</div>${w.example ? `<p class="qnote muted" lang="es"><i>${esc(w.example)}</i></p>` : ''}${w.note ? `<p class="qnote small">${esc(w.note)}</p>` : ''}</div></div>
    </div></div>
  ${flipped ? `<div class="grades" role="group" aria-label="Wie gut wusstest du es?">
    <button class="g-again" data-act="grade" data-g="again">Nochmal<small>1 · wusste ich nicht</small></button>
    <button class="g-hard" data-act="grade" data-g="hard">Schwer<small>2 · mit Mühe</small></button>
    <button class="g-good" data-act="grade" data-g="good">Gut<small>3 · gewusst</small></button>
    <button class="g-easy" data-act="grade" data-g="easy">Leicht<small>4 · sofort</small></button></div>`
    : `<div class="row" style="justify-content:center"><button class="btn blue big" data-act="flip">Umdrehen</button>${Speech.available() ? `<button class="btn ghost" data-act="say" data-text="${esc(w.es)}">${icon('speaker')}Anhören</button>` : ''}</div>`}`;
}
function afterSessionRender(w, item, mode) {
  if (sess.phase === 'present') { $('#btn-next')?.focus(); return; }
  const a = $('#answer');
  // Beim Schreiben bleibt der Fokus im Eingabefeld, damit die Handy-Tastatur offen bleibt (Enter = weiter)
  if (a && (mode === 'write' || mode === 'listen')) { a.focus({ preventScroll: true }); try { a.setSelectionRange(a.value.length, a.value.length); } catch { } return; }
  if (sess.phase === 'feedback') $('#btn-next')?.focus();
}
function answer(res) {
  if (!sess || sess.phase === 'feedback') return;
  sess.pending = res; sess.phase = 'feedback'; sess.answeredAt = performance.now();
  renderSession();
  const item = cur(); const [w] = findWord(item.wid);
  if (w && S.meta.settings.autoSpeak && Speech.available() && sess.mode !== 'listen') Speech.say(w.es);
  if (!res.correct) $('.qcard')?.classList.add('shake');
}
function submitWrite() {
  const item = cur(); if (!item) return;
  const [w] = findWord(item.wid); if (!w) return;
  const inp = $('#answer'); const given = inp ? inp.value : '';
  if (!given.trim()) { inp && inp.focus(); return; }
  const target = sess.mode === 'listen' ? w.es : w[langOf(item.dir).af];
  const r = checkAnswer(given, target, S.meta.settings.accents === 'streng');
  answer({ ...r, given });
}
function commit() {
  const item = cur(); const r = sess.pending; if (!item || !r) return;
  const [w, d] = findWord(item.wid);
  if (w && !item.graded) {
    applySrs(w.srs[item.dir], r.correct ? (r.grade || (r.kind === 'correct' ? 'good' : 'hard')) : 'again');
    item.graded = true; w.updated = Date.now(); touchDeck(d.id);
  }
  const day = ensureDay();
  day.answers++; if (r.correct) day.correct++;
  const xp = r.correct ? (item.isNew ? 15 : 10) : 2;
  day.xp += xp; S.meta.stats.xp += xp; sess.xp += xp;
  if (item.isNew && !item.countedNew) { day.newLearned++; item.countedNew = true; }
  touchMeta();
  if (r.correct) sess.right++; else { sess.wrong++; sess.mistakes.add(item.wid); }
  if (r.correct) item.need--; else item.need = Math.max(item.need, 2);
  sess.queue.shift();
  item.opts = null; item.mnemonic = item.mnemonic || null;
  if (item.need <= 0) sess.done++;
  else { const pos = Math.min(sess.queue.length, 2 + Math.floor(Math.random() * 3)); sess.queue.splice(pos, 0, item); }
  sess.pending = null; sess.phase = 'question';
}
function next() {
  if (!sess || sess.phase !== 'feedback') return;
  if (performance.now() - sess.answeredAt < 280) return;
  commit();
  if (!sess.queue.length) return finish();
  renderSession();
}
function finish() {
  sess.phase = 'end'; sess.ended = Date.now();
  saveLocal(); Cloud.flushNow();
  renderSession(); confetti();
}
function renderEnd() {
  const v = $('#view');
  const tot = sess.right + sess.wrong, acc = tot ? Math.round(sess.right / tot * 100) : 100;
  const mins = Math.max(1, Math.round(((sess.ended || Date.now()) - sess.started) / 60000));
  const mist = [...sess.mistakes].map(id => findWord(id)[0]).filter(Boolean);
  const msg = acc >= 90 ? '¡Excelente!' : acc >= 70 ? '¡Muy bien!' : acc >= 50 ? '¡Bien hecho!' : '¡Sigue así!';
  v.innerHTML = `<div class="sess"><section class="qcard tile end">
    <p class="eyebrow">Runde geschafft</p>
    <div class="big">${msg}</div>
    <div class="end-stats num"><div><b>${acc}%</b><span>richtig</span></div><div><b>${sess.total}</b><span>Karten</span></div><div><b>+${sess.xp}</b><span>XP</span></div><div><b>${mins} min</b><span>Zeit</span></div></div>
  </section>
  ${mist.length ? `<section class="panel"><div class="section-head" style="margin-bottom:6px"><h2>Daran arbeiten wir noch</h2><span class="spacer"></span><button class="btn primary sm" data-act="redo-mistakes">${icon('refresh')}Fehler nochmal üben</button></div>
    <ul class="plist">${mist.map(w => `<li><button class="icon-btn" data-act="say" data-text="${esc(w.es)}" aria-label="Vorlesen">${icon('speaker')}</button><div class="t"><b lang="es">${esc(w.es)}</b><span class="muted small">${esc(w.de)}</span></div></li>`).join('')}</ul></section>` : ''}
  <div class="row" style="justify-content:center"><button class="btn blue big" data-act="again-round">${icon('play')}Noch eine Runde</button><button class="btn ghost big" data-act="close-sess">Zur Startseite</button></div></div>`;
}
