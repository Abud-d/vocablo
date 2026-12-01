'use strict';
/* ================= Match game ================= */
function startMatch(deckIds) {
  const pool = allWords(deckIds).map(x => x[0]).filter(w => w.es && w.de);
  if (pool.length < 3) { toast('Für das Paare-Spiel brauchst du mindestens 3 Wörter.'); return; }
  const weighted = shuffle(pool).sort((a, b) => wordBox(a) - wordBox(b));
  const seenEs = new Set(), seenDe = new Set(), pick = [];
  for (const w of weighted.slice(0, 18)) { const a = normAns(w.es), b = normAns(w.de); if (seenEs.has(a) || seenDe.has(b)) continue; seenEs.add(a); seenDe.add(b); pick.push(w); if (pick.length === 6) break; }
  const pairs = shuffle(pick);
  sess = { mode: 'match', phase: 'play', pairs, lcol: shuffle(pairs.map(w => w.id)), rcol: shuffle(pairs.map(w => w.id)), sel: null, matched: new Set(), miss: 0, started: Date.now(), cfg: { mode: 'match', deckIds }, right: 0, wrong: 0, total: pairs.length, done: 0, xp: 0, queue: [], mistakes: new Set() };
  if (current !== 'lernen') go('lernen'); else render();
}
function renderMatch() {
  const v = $('#view');
  const byId = Object.fromEntries(sess.pairs.map(w => [w.id, w]));
  const btn = (side, id) => {
    const w = byId[id]; const done = sess.matched.has(id); const sel = sess.sel && sess.sel.side === side && sess.sel.id === id;
    return `<button data-act="match" data-side="${side}" data-id="${esc(id)}" class="${done ? 'done' : ''} ${sel ? 'sel' : ''}" ${done ? 'disabled' : ''} lang="${side === 'l' ? 'es' : 'de'}">${esc(side === 'l' ? w.es : w.de)}</button>`;
  };
  v.innerHTML = `<div class="sess"><div class="sess-top"><button class="icon-btn" data-act="end-sess" aria-label="Spiel beenden">${icon('x')}</button>
    <div class="prog"><i style="width:${sess.matched.size / sess.pairs.length * 100}%"></i></div>
    <div class="score num"><span id="match-time">0,0 s</span><span class="w">${icon('x')} ${sess.miss}</span></div></div>
    <p class="muted" style="text-align:center">Finde die Paare: links Spanisch, rechts Deutsch.</p>
    <div class="match"><div class="col">${sess.lcol.map(id => btn('l', id)).join('')}</div><div class="col">${sess.rcol.map(id => btn('r', id)).join('')}</div></div></div>`;
  tickMatch();
}
let matchTimer = null;
function tickMatch() {
  clearInterval(matchTimer);
  matchTimer = setInterval(() => {
    const el = $('#match-time'); if (!el || !sess || sess.mode !== 'match' || sess.phase !== 'play') { clearInterval(matchTimer); return; }
    el.textContent = ((Date.now() - sess.started) / 1000).toFixed(1).replace('.', ',') + ' s';
  }, 100);
}
function matchClick(side, id, el) {
  if (!sess || sess.phase !== 'play' || sess.matched.has(id)) return;
  if (!sess.sel || sess.sel.side === side) {
    sess.sel = { side, id };
    $$('.match button.sel').forEach(b => b.classList.remove('sel')); el.classList.add('sel');
    if (side === 'l') { const w = sess.pairs.find(x => x.id === id); if (w && S.meta.settings.autoSpeak && Speech.available()) Speech.say(w.es); }
    return;
  }
  if (sess.sel.id === id) {
    sess.matched.add(id); sess.sel = null;
    $$(`.match button[data-id="${CSS.escape(id)}"]`).forEach(b => { b.classList.remove('sel'); b.classList.add('done'); b.disabled = true; });
    const pr = $('.sess .prog i'); if (pr) pr.style.width = (sess.matched.size / sess.pairs.length * 100) + '%';
    if (sess.matched.size === sess.pairs.length) finishMatch();
  } else {
    sess.miss++;
    const other = $(`.match button.sel`);
    [el, other].forEach(b => { if (b) { b.classList.add('no', 'shake'); setTimeout(() => b.classList.remove('no', 'shake', 'sel'), 450); } });
    sess.sel = null;
    const wEl = $('.sess .score .w'); if (wEl) wEl.innerHTML = `${icon('x')} ${sess.miss}`;
  }
}
function finishMatch() {
  const ms = Date.now() - sess.started;
  const best = S.meta.stats.bestMatch;
  const record = sess.pairs.length === 6 && sess.miss === 0 && (!best || ms < best);
  if (record) S.meta.stats.bestMatch = ms;
  const day = ensureDay(); const xp = sess.pairs.length * 5 + (sess.miss === 0 ? 10 : 0);
  day.xp += xp; S.meta.stats.xp += xp; touchMeta();
  sess.phase = 'done-match';
  setTimeout(() => {
    if (!sess || sess.mode !== 'match') return;
    $('#view').innerHTML = `<div class="sess"><section class="qcard tile end"><p class="eyebrow">${record ? 'Neue Bestzeit!' : 'Alle Paare gefunden'}</p>
      <div class="big num">${(ms / 1000).toFixed(1).replace('.', ',')} s</div>
      <div class="end-stats num"><div><b>${sess.pairs.length}</b><span>Paare</span></div><div><b>${sess.miss}</b><span>Fehlgriffe</span></div><div><b>+${xp}</b><span>XP</span></div></div>
      ${!record && best ? `<p style="opacity:.85">Bestzeit ohne Fehler: ${(best / 1000).toFixed(1).replace('.', ',')} s</p>` : ''}</section>
      <div class="row" style="justify-content:center"><button class="btn primary big" data-act="again-round">${icon('refresh')}Nochmal spielen</button><button class="btn ghost big" data-act="close-sess">Zur Startseite</button></div></div>`;
    confetti();
  }, 350);
}

/* ================= Words view ================= */
const wf = { q: '', deck: 'all', level: 'all', sort: 'deck' };
const selected = new Set();
function renderWords() {
  const v = $('#view');
  const n = allWords().length;
  v.innerHTML = `
  <div class="section-head" style="margin:0"><div><h1>Wörter</h1><p class="muted" style="margin-top:6px">${plural(n, 'Vokabel', 'Vokabeln')} in ${plural(decks().length, 'Lektion', 'Lektionen')}. Tippe auf ein Wort, um es zu bearbeiten.</p></div><span class="spacer"></span>
    <div class="row"><button class="btn ghost" data-act="new-deck">${icon('book')}Neue Lektion</button><button class="btn primary" data-act="add-word">${icon('plus')}Wort hinzufügen</button></div></div>
  <div class="toolbar">
    <div class="search">${icon('search')}<input class="input" type="search" id="w-q" placeholder="Suchen (Spanisch oder Deutsch) …" value="${esc(wf.q)}" aria-label="Suchen"></div>
    <select class="input" id="w-deck" aria-label="Lektion"><option value="all">Alle Lektionen</option>${decks().map(d => `<option value="${esc(d.id)}" ${wf.deck === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <select class="input" id="w-level" aria-label="Stand">${[['all', 'Jeder Stand'], ['new', 'Neu'], ['learning', 'Am Lernen'], ['known', 'Sitzt'], ['problem', 'Problemwörter'], ['due', 'Fällig']].map(([k, t]) => `<option value="${k}" ${wf.level === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <select class="input" id="w-sort" aria-label="Sortierung">${[['deck', 'Buch-Reihenfolge'], ['az', 'A–Z (Spanisch)'], ['weak', 'Schwächste zuerst'], ['recent', 'Zuletzt hinzugefügt']].map(([k, t]) => `<option value="${k}" ${wf.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
  </div>
  <div id="wlist-wrap"></div>
  <div id="bulk-wrap"></div>`;
  renderWordList();
}
function filteredWords() {
  const q = deacc(normAns(wf.q)); const now = Date.now();
  let list = allWords(wf.deck === 'all' ? null : [wf.deck]);
  if (q) list = list.filter(([w]) => deacc(normAns(w.es + ' ' + w.de + ' ' + w.note + ' ' + w.example)).includes(q));
  if (wf.level === 'problem') list = list.filter(([w]) => isProblem(w));
  else if (wf.level === 'due') list = list.filter(([w]) => dirsFor(S.meta.settings.direction).some(dd => isDue(w.srs[dd], now)));
  else if (wf.level !== 'all') list = list.filter(([w]) => wordLevel(w) === wf.level);
  if (wf.sort === 'az') list.sort((a, b) => stripArt(normAns(a[0].es)).localeCompare(stripArt(normAns(b[0].es)), 'es'));
  else if (wf.sort === 'weak') list.sort((a, b) => wordBox(a[0]) - wordBox(b[0]) || (b[0].srs.de2es.wrong + b[0].srs.es2de.wrong) - (a[0].srs.de2es.wrong + a[0].srs.es2de.wrong));
  else if (wf.sort === 'recent') list.sort((a, b) => b[0].created - a[0].created);
  return list;
}
function lvlHTML(w) {
  const b = wordBox(w); const on = Math.min(5, b); const col = b >= KNOWN_BOX ? 'var(--mint)' : b >= 2 ? 'var(--saffron)' : 'var(--coral)';
  const label = wordLevel(w) === 'new' ? 'Neu' : b >= KNOWN_BOX ? 'Sitzt' : 'Am Lernen';
  return `<span class="lvl" style="--c:${col}" title="${label} (Fach ${b})" aria-label="${label}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= on ? 'on' : ''}"></i>`).join('')}</span>`;
}
function renderWordList() {
  const wrap = $('#wlist-wrap'); if (!wrap) return;
  const list = filteredWords();
  for (const id of [...selected]) if (!findWord(id)[0]) selected.delete(id);
  if (!list.length) {
    wrap.innerHTML = `<div class="wlist"><div class="empty-list">${allWords().length ? 'Keine Treffer. Ändere Suche oder Filter.' : `Noch keine Vokabeln.<div class="row" style="justify-content:center;margin-top:14px"><a class="btn primary" href="#import">${icon('camera')}Foto importieren</a><button class="btn ghost" data-act="add-word">${icon('plus')}Wort hinzufügen</button></div>`}</div></div>`;
  } else {
    const shown = list.slice(0, 600);
    wrap.innerHTML = `<ul class="wlist">${shown.map(([w, d]) => `<li class="wrow">
      <input type="checkbox" data-sel="${esc(w.id)}" ${selected.has(w.id) ? 'checked' : ''} aria-label="${esc(w.es)} auswählen">
      <div class="wmain"><div class="wes">${Speech.available() ? `<button class="icon-btn" data-act="say" data-text="${esc(w.es)}" aria-label="Vorlesen" style="width:30px;height:30px">${icon('speaker')}</button>` : ''}<span lang="es">${esc(w.es)}</span></div><div class="wde">${esc(w.de)}</div></div>
      <div class="wmeta">${w.type ? `<span class="chip" style="--c:var(--muted)">${esc(w.type)}</span>` : ''}${wf.deck === 'all' && decks().length > 1 ? `<span class="chip" style="--c:${d.color}"><span class="sw"></span>${esc(d.name)}</span>` : ''}${isProblem(w) ? `<span class="chip" style="--c:var(--coral)">Problem</span>` : ''}</div>
      ${lvlHTML(w)}
      <button class="icon-btn edit" data-act="edit-word" data-id="${esc(w.id)}" aria-label="${esc(w.es)} bearbeiten">${icon('edit')}</button>
    </li>`).join('')}</ul>${list.length > shown.length ? `<p class="muted small" style="margin-top:8px">${list.length - shown.length} weitere – nutze die Suche, um sie zu finden.</p>` : ''}`;
  }
  renderBulk();
}
function renderBulk() {
  const b = $('#bulk-wrap'); if (!b) return;
  if (!selected.size) { b.innerHTML = ''; return; }
  b.innerHTML = `<div class="bulk"><b>${selected.size} ausgewählt</b><button class="btn sm" data-act="sel-all">Alle sichtbaren</button><button class="btn sm" data-act="sel-none">Keine</button><span class="spacer"></span>
    <select id="bulk-move" aria-label="Verschieben nach"><option value="">Verschieben nach …</option>${decks().map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select>
    <button class="btn sm" data-act="bulk-reset">${icon('refresh')}Fortschritt zurücksetzen</button>
    <button class="btn danger sm" data-act="bulk-delete">${icon('trash')}Löschen</button></div>`;
}
function deleteWords(ids) {
  const removed = [];
  for (const id of ids) { const [w, d] = findWord(id); if (!w) continue; const idx = d.words.indexOf(w); d.words.splice(idx, 1); removed.push({ w, deckId: d.id, idx }); touchDeck(d.id); selected.delete(id); }
  if (!removed.length) return;
  refresh();
  toast(removed.length === 1 ? `„${removed[0].w.es}“ gelöscht` : `${removed.length} Vokabeln gelöscht`, 'info', {
    label: 'Rückgängig', run: () => {
      for (const r of removed.slice().reverse()) { const d = S.decks[r.deckId] || newDeck('Wiederhergestellt'); d.words.splice(Math.min(r.idx, d.words.length), 0, r.w); touchDeck(d.id); }
      refresh(); toast('Wiederhergestellt', 'ok');
    }
  });
}
function resetProgress(ids) { for (const id of ids) { const [w, d] = findWord(id); if (!w) continue; w.srs = { de2es: sanitizeCard(), es2de: sanitizeCard() }; touchDeck(d.id); } }

/* ================= Word form ================= */
function deckOptions(sel) { return decks().map(d => `<option value="${esc(d.id)}" ${sel === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('') + `<option value="__new">+ Neue Lektion …</option>`; }
function openWordForm(wordId, presetDeck) {
  const [w, d] = wordId ? findWord(wordId) : [null, null];
  if (wordId && !w) return;
  const deckSel = d ? d.id : (presetDeck || (wf.deck !== 'all' ? wf.deck : (decks()[0] && decks()[0].id)) || '__new');
  const bd = openModal(`
    <h2>${w ? 'Vokabel bearbeiten' : 'Vokabel hinzufügen'}</h2>
    <form id="word-form" class="formgrid">
      <div class="optgrid" style="gap:12px">
        <div class="field"><label for="f-es">Spanisch</label><input class="input" id="f-es" lang="es" value="${esc(w ? w.es : '')}" placeholder="z. B. el perro" autocomplete="off" spellcheck="false" required></div>
        <div class="field"><label for="f-de">Deutsch</label><input class="input" id="f-de" value="${esc(w ? w.de : '')}" placeholder="z. B. der Hund" autocomplete="off"></div>
      </div>
      <div class="keys" aria-label="Sonderzeichen">${['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'].map(ch => `<button type="button" data-act="ins-form" data-ch="${ch}" tabindex="-1">${ch}</button>`).join('')}</div>
      <div id="dup-slot"></div>
      <div class="optgrid" style="gap:12px">
        <div class="field"><label for="f-type">Wortart</label><select class="input" id="f-type"><option value="">–</option>${TYPES.map(t => `<option ${w && w.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label for="f-deck">Lektion</label><select class="input" id="f-deck">${deckOptions(deckSel)}</select></div>
      </div>
      <div class="field" id="f-newdeck-wrap" ${deckSel === '__new' ? '' : 'hidden'}><label for="f-newdeck">Name der neuen Lektion</label><input class="input" id="f-newdeck" placeholder="z. B. Unidad 2"></div>
      <div class="field"><label for="f-ex">Beispielsatz (Spanisch)</label><input class="input" id="f-ex" lang="es" value="${esc(w ? w.example : '')}" autocomplete="off"></div>
      <div class="field"><label for="f-exde">Beispielsatz (Deutsch)</label><input class="input" id="f-exde" value="${esc(w ? w.exampleDe : '')}" autocomplete="off"></div>
      <div class="field"><label for="f-note">Notiz / Eselsbrücke</label><input class="input" id="f-note" value="${esc(w ? w.note : '')}" placeholder="z. B. unregelmäßig, Plural …" autocomplete="off"></div>
      <p class="muted small" id="ai-status" role="status"></p>
      <div class="modal-actions" style="justify-content:space-between">
        <div class="row">${AI.fn ? `<button type="button" class="btn ghost sm" data-act="ai-fill">${icon('spark')}Mit Claude ergänzen</button>` : ''}
          ${w ? `<button type="button" class="btn ghost sm" data-act="form-reset">${icon('refresh')}Fortschritt zurücksetzen</button><button type="button" class="btn ghost sm" data-act="form-delete" style="color:var(--coral)">${icon('trash')}Löschen</button>` : ''}</div>
        <div class="row"><button type="button" class="btn ghost" data-act="modal-close">Abbrechen</button>
          ${w ? '' : `<button type="submit" class="btn ghost" data-more="1">Speichern & nächstes</button>`}
          <button type="submit" class="btn primary">${icon('check')}Speichern</button></div>
      </div>
    </form>`);
  bd._wordId = wordId || null;
  const form = bd.querySelector('#word-form');
  const upDup = () => {
    const dd = dupOf(bd.querySelector('#f-es').value, wordId);
    bd.querySelector('#dup-slot').innerHTML = dd ? `<div class="dupwarn">Gibt es schon in „${esc(dd[1].name)}“: <b>${esc(dd[0].es)}</b> = ${esc(dd[0].de)}</div>` : '';
  };
  bd.querySelector('#f-es').addEventListener('input', upDup); upDup();
  bd.querySelector('#f-deck').addEventListener('change', e => { bd.querySelector('#f-newdeck-wrap').hidden = e.target.value !== '__new'; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const more = e.submitter && e.submitter.dataset.more === '1';
    const val = id => bd.querySelector(id).value.trim();
    const es = val('#f-es'), de = val('#f-de');
    if (!es && !de) { toast('Bitte mindestens Spanisch oder Deutsch eintragen.', 'warn'); bd.querySelector('#f-es').focus(); return; }
    let deckId = val('#f-deck');
    if (deckId === '__new' || !S.decks[deckId]) deckId = newDeck(val('#f-newdeck') || 'Meine Vokabeln').id;
    const data = { es, de, type: val('#f-type'), example: val('#f-ex'), exampleDe: val('#f-exde'), note: val('#f-note') };
    if (w) {
      const [cw, cd] = findWord(wordId);
      if (!cw) { closeModal(bd); return; }
      Object.assign(cw, sanitizeWord({ ...cw, ...data, updated: Date.now() }));
      if (cd.id !== deckId) { cd.words.splice(cd.words.indexOf(cw), 1); touchDeck(cd.id); S.decks[deckId].words.push(cw); }
      touchDeck(deckId);
      closeModal(bd, true); toast('Gespeichert', 'ok');
      if (sess && current === 'lernen') renderSession(); else refresh();
    } else {
      S.decks[deckId].words.push(sanitizeWord({ ...data, id: uid() })); touchDeck(deckId);
      toast(`„${es || de}“ hinzugefügt`, 'ok');
      if (more) {
        ['#f-es', '#f-de', '#f-ex', '#f-exde', '#f-note'].forEach(id => bd.querySelector(id).value = '');
        bd.querySelector('#f-deck').innerHTML = deckOptions(deckId); bd.querySelector('#f-newdeck-wrap').hidden = true;
        upDup(); bd.querySelector('#f-es').focus();
        refreshBehind();
      } else { closeModal(bd, true); refresh(); }
    }
  });
}
function refreshBehind() { const m = modals.splice(0); refresh(); modals.push(...m); }
async function aiFill(bd) {
  if (!AI.fn) return;
  const g = id => bd.querySelector(id);
  const es = g('#f-es').value.trim(), de = g('#f-de').value.trim();
  if (!es && !de) { toast('Trag zuerst Spanisch oder Deutsch ein.', 'warn'); return; }
  const st = g('#ai-status'); st.textContent = 'Claude denkt nach …';
  const btn = bd.querySelector('[data-act=ai-fill]'); if (btn) btn.disabled = true;
  try {
    const r = await AI.fn.json(`Ergänze eine Spanisch-Vokabel für einen deutschsprachigen Lernenden (Niveau A1–B1).
Gegeben: Spanisch = "${es.replace(/"/g, "'")}", Deutsch = "${de.replace(/"/g, "'")}" (eines davon kann leer sein).
Regeln: Bei Nomen den bestimmten Artikel (el/la) im Spanischen und (der/die/das) im Deutschen. Korrigiere nur offensichtliche Tippfehler und fehlende Akzente. Beispielsatz kurz und einfach.
Antworte nur mit JSON: {"es":"…","de":"…","type":"Nomen|Verb|Adjektiv|Adverb|Ausdruck|Sonstiges","example":"spanischer Beispielsatz","exampleDe":"deutsche Übersetzung","note":"kurzer Hinweis, z. B. unregelmäßig oder Plural, sonst leer"}`, { modelTier: 'quick' });
    if (!bd.isConnected) return;
    if (r && typeof r === 'object') {
      const set = (id, v, force) => { const el = g(id); if (v && (force || !el.value.trim())) el.value = str(v); };
      set('#f-es', r.es, false); set('#f-de', r.de, false); set('#f-ex', r.example); set('#f-exde', r.exampleDe); set('#f-note', r.note);
      if (TYPES.includes(r.type) && !g('#f-type').value) g('#f-type').value = r.type;
      if (r.es && normAns(r.es) !== normAns(g('#f-es').value)) st.textContent = `Vorschlag von Claude: „${str(r.es)}“ – übernimm ihn bei Bedarf.`;
      else st.textContent = 'Ergänzt. Prüf kurz, ob alles stimmt.';
      g('#f-es').dispatchEvent(new Event('input'));
    }
  } catch (e) { if (bd.isConnected) st.textContent = aiError(e) || ''; }
  finally { if (btn && btn.isConnected) btn.disabled = false; }
}

/* ================= Deck dialogs ================= */
function openDeckForm(deckId) {
  const d = deckId ? S.decks[deckId] : null;
  let color = d ? d.color : COLORS[decks().length % COLORS.length];
  const bd = openModal(`<h2>${d ? 'Lektion bearbeiten' : 'Neue Lektion'}</h2>
    <form id="deck-form" class="formgrid">
      <div class="field"><label for="d-name">Name</label><input class="input" id="d-name" value="${esc(d ? d.name : '')}" placeholder="z. B. Unidad 3 – La comida" required autocomplete="off"></div>
      <div class="field"><span class="label">Farbe</span><div class="colors">${COLORS.map(c => `<button type="button" style="--c:${c}" data-color="${c}" aria-pressed="${c === color}" aria-label="Farbe ${c}"></button>`).join('')}</div></div>
      ${d ? `<p class="muted small">${plural(d.words.length, 'Wort', 'Wörter')} in dieser Lektion.</p>` : ''}
      <div class="modal-actions" style="justify-content:space-between"><div class="row">${d ? `<button type="button" class="btn ghost sm" data-act="deck-share" data-id="${esc(d.id)}">${icon('share')}Teilen</button><button type="button" class="btn ghost sm" data-act="deck-reset">${icon('refresh')}Fortschritt zurücksetzen</button><button type="button" class="btn ghost sm" data-act="deck-delete" style="color:var(--coral)">${icon('trash')}Lektion löschen</button>` : ''}</div>
      <div class="row"><button type="button" class="btn ghost" data-act="modal-close">Abbrechen</button><button type="submit" class="btn primary">${icon('check')}Speichern</button></div></div>
    </form>`);
  bd._deckId = deckId;
  bd.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { color = b.dataset.color; bd.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  bd.querySelector('#deck-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = bd.querySelector('#d-name').value.trim() || 'Lektion';
    if (d) { d.name = str(name, 80); d.color = color; d.sample = d.sample && /beispiel/i.test(name); touchDeck(d.id); }
    else newDeck(str(name, 80), color);
    closeModal(bd, true); toast('Gespeichert', 'ok'); refresh();
  });
}
async function deleteDeck(id) {
  const d = S.decks[id]; if (!d) return;
  const ok = await confirmBox({ title: 'Lektion löschen?', text: `„${d.name}“ mit ${plural(d.words.length, 'Wort', 'Wörtern')} wird gelöscht. Du kannst das direkt danach noch rückgängig machen.`, ok: 'Löschen', danger: true });
  if (!ok) return;
  const idx = S.meta.order.indexOf(id);
  delete S.decks[id]; S.meta.order = S.meta.order.filter(x => x !== id);
  Cloud.markRemoved('deck-' + id); touchMeta(); saveLocalSoon();
  if (wf.deck === id) wf.deck = 'all';
  refresh();
  toast(`„${d.name}“ gelöscht`, 'info', { label: 'Rückgängig', run: () => { S.decks[id] = d; S.meta.order.splice(Math.max(0, idx), 0, id); delete S.tombs['deck-' + id]; touchDeck(id); touchMeta(); refresh(); toast('Wiederhergestellt', 'ok'); } });
}
