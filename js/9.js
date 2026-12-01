'use strict';
/* ================= Events ================= */
const ACT = {
  goto: t => go(t.dataset.to),
  'goto-file': () => { imp.tab = 'datei'; imp.rows = null; go('import'); },
  'load-sample': loadSample,
  'add-word': () => openWordForm(null),
  'edit-word': t => openWordForm(t.dataset.id),
  'new-deck': () => openDeckForm(null),
  'deck-menu': t => openDeckForm(t.dataset.id),
  'deck-share': t => { const id = t.dataset.id; if (modals.length) closeModal(modals[modals.length - 1], true); openShare(id); },
  'set-skin': t => { S.meta.settings.skin = t.dataset.skin; touchMeta(); applySkin(); render(); },
  'set-theme': t => { S.meta.settings.theme = t.dataset.v; touchMeta(); applySkin(); render(); },
  account: () => { if (Account.user) go('optionen'); else openLogin(); },
  'login-google': () => Account.google(),
  'login-reset': () => Account.reset(),
  logout: () => Account.logout(),
  'delete-account': () => Account.remove(),
  'backup-snooze': () => { lsSet('vocablo.snooze', String(Date.now() + 7 * DAY)); render(); },
  'bonus-use': () => { if (!bonus) return; S.meta.settings.skin = bonus.id; touchMeta(); applySkin(); if (modals.length) closeModal(modals[modals.length - 1], true); render(); },
  bn: () => buddyTap(),
  install: async () => { if (!installEvt) return; try { installEvt.prompt(); await installEvt.userChoice; } catch { } installEvt = null; render(); },
  'deck-delete': () => { const bd = modals[modals.length - 1]; const id = bd && bd._deckId; closeModal(bd, true); if (id) deleteDeck(id); },
  'deck-reset': async () => { const bd = modals[modals.length - 1]; const id = bd && bd._deckId; const d = S.decks[id]; if (!d) return; closeModal(bd, true); if (await confirmBox({ title: 'Fortschritt zurücksetzen?', text: `Alle Wörter in „${d.name}“ gelten danach wieder als neu.`, ok: 'Zurücksetzen', danger: true })) { resetProgress(d.words.map(w => w.id)); toast('Zurückgesetzt'); refresh(); } },
  'modal-close': () => closeModal(modals[modals.length - 1]),
  'form-delete': () => { const bd = modals[modals.length - 1]; const id = bd && bd._wordId; closeModal(bd, true); if (id) { deleteWords([id]); if (sess && current === 'lernen') renderSession(); } },
  'form-reset': () => { const bd = modals[modals.length - 1]; const id = bd && bd._wordId; if (id) { resetProgress([id]); toast('Lernstand zurückgesetzt – das Wort gilt wieder als neu.'); } },
  'ai-fill': () => aiFill(modals[modals.length - 1]),
  'ins-form': (t, e) => { const bd = modals[modals.length - 1]; const a = bd && bd.contains(document.activeElement) && document.activeElement.matches('input') ? document.activeElement : bd && bd.querySelector('#f-es'); insertChar(a, t.dataset.ch, e.shiftKey); },
  say: t => Speech.say(t.dataset.text),
  'say-slow': t => Speech.say(t.dataset.text, true),
  quickstart: () => { learnCfg.decks = null; learnCfg.kind = 'normal'; const q = buildQueue({ dir: S.meta.settings.direction, deckIds: selDecks(), kind: 'normal', mode: S.meta.settings.mode }); startSession({ deckIds: selDecks(), kind: q.length ? 'normal' : 'ahead', mode: S.meta.settings.mode === 'match' ? 'write' : S.meta.settings.mode }); },
  'learn-deck': t => { learnCfg.decks = [t.dataset.id]; learnCfg.kind = 'normal'; go('lernen'); },
  'crash-deck': t => { learnCfg.decks = [t.dataset.id]; learnCfg.kind = 'crash'; startSession({ deckIds: [t.dataset.id], kind: 'crash', mode: S.meta.settings.mode === 'match' ? 'write' : S.meta.settings.mode }); },
  'learn-problem': () => { learnCfg.decks = null; learnCfg.kind = 'problem'; startSession({ deckIds: selDecks(), kind: 'problem', mode: S.meta.settings.mode === 'match' ? 'write' : S.meta.settings.mode }); },
  'set-mode': t => { if (t.getAttribute('aria-disabled') === 'true') return; S.meta.settings.mode = t.dataset.mode; touchMeta(); render(); },
  'set-dir': t => { S.meta.settings.direction = t.dataset.dir; touchMeta(); render(); },
  'set-kind': t => { learnCfg.kind = t.dataset.kind; render(); },
  'toggle-deck': t => { const sel = new Set(selDecks()); const all = decks().map(d => d.id); if (sel.has(t.dataset.id)) sel.delete(t.dataset.id); else sel.add(t.dataset.id); learnCfg.decks = sel.size ? [...sel] : all; if (!sel.size) toast('Mindestens eine Lektion bleibt ausgewählt – jetzt sind wieder alle aktiv.'); render(); },
  start: t => startSession({ deckIds: selDecks(), kind: t.dataset.kind || learnCfg.kind, mode: S.meta.settings.mode === 'listen' && !Speech.available() ? 'write' : S.meta.settings.mode }),
  'end-sess': async () => { if (sess && (sess.phase === 'end' || sess.phase === 'done-match' || await confirmBox({ title: 'Runde beenden?', text: 'Was du schon beantwortet hast, ist gespeichert.', ok: 'Beenden' }))) { if (sess && sess.phase === 'feedback') commit(); sess = null; clearInterval(matchTimer); saveLocal(); Cloud.flushNow(); render(); } },
  'close-sess': () => { sess = null; go('start'); },
  'again-round': () => { const cfg = sess && sess.cfg; sess = null; if (cfg && cfg.mode === 'match') startMatch(cfg.deckIds); else { const kind = cfg && cfg.kind === 'list' ? 'normal' : (cfg && cfg.kind) || 'normal'; const q = buildQueue({ dir: S.meta.settings.direction, deckIds: (cfg && cfg.deckIds) || selDecks(), kind, mode: cfg && cfg.mode }); startSession({ ...(cfg || {}), wordIds: undefined, kind: q.length ? kind : 'ahead' }); } },
  'redo-mistakes': () => { const ids = [...sess.mistakes]; const mode = sess.mode; sess = null; startSession({ wordIds: ids, kind: 'list', mode }); },
  presented: () => { const it = cur(); if (it) { it.presented = true; sess.phase = 'question'; renderSession(); } },
  next: () => next(),
  'dont-know': () => { const it = cur(); if (it) answer({ kind: 'dontknow', correct: false, given: '' }); },
  override: () => { if (sess && sess.pending) { sess.pending = { ...sess.pending, correct: true, overridden: true }; sess.answeredAt = 0; renderSession(); } },
  mnemonic: async t => {
    const it = cur(); if (!it || !AI.fn) return; const [w] = findWord(it.wid); if (!w) return;
    t.disabled = true; const slot = $('#mn-slot'); if (slot) slot.innerHTML = `<div class="mn muted">Claude denkt sich etwas aus …</div>`;
    try {
      const r = await AI.fn(`Gib eine kurze, einprägsame Eselsbrücke auf Deutsch (höchstens 2 Sätze) für die spanische Vokabel „${w.es}“ = „${w.de}“. Nur die Eselsbrücke, ohne Einleitung.`, { modelTier: 'quick' });
      it.mnemonic = str(r.text, 500);
      if (!w.note) { w.note = it.mnemonic; touchDeck(findWord(w.id)[1].id); }
      if (sess && cur() === it) renderSession();
    } catch (e) { const m = aiError(e); if (slot && slot.isConnected) slot.innerHTML = m ? `<div class="mn">${esc(m)}</div>` : ''; t.disabled = false; }
  },
  mc: t => { const it = cur(); if (!it || !it.opts || sess.phase !== 'question') return; const [w] = findWord(it.wid); const L = langOf(it.dir); const given = it.opts[+t.dataset.i]; const ok = normAns(given) === normAns(w[L.af]); answer({ kind: ok ? 'correct' : 'mc', correct: ok, given }); },
  flip: () => { if (sess && sess.mode === 'flash' && sess.phase === 'question') { sess.phase = 'feedback'; sess.pending = null; sess.answeredAt = performance.now(); renderSession(); const it = cur(); const [w] = findWord(it.wid); if (w && S.meta.settings.autoSpeak && Speech.available()) Speech.say(w.es); } },
  grade: t => { if (!sess || sess.phase !== 'feedback') return; const g = t.dataset.g; sess.pending = { kind: g === 'again' ? 'wrong' : 'correct', correct: g !== 'again', grade: g }; commit(); if (!sess.queue.length) finish(); else renderSession(); },
  ins: (t, e) => insertChar($('#answer'), t.dataset.ch, e.shiftKey),
  match: t => matchClick(t.dataset.side, t.dataset.id, t),
  'sel-all': () => { filteredWords().slice(0, 600).forEach(([w]) => selected.add(w.id)); renderWordList(); },
  'sel-none': () => { selected.clear(); renderWordList(); },
  'bulk-delete': async () => { const ids = [...selected]; if (await confirmBox({ title: `${plural(ids.length, 'Vokabel', 'Vokabeln')} löschen?`, text: 'Du kannst das direkt danach noch rückgängig machen.', ok: 'Löschen', danger: true })) deleteWords(ids); },
  'bulk-reset': async () => { const ids = [...selected]; if (await confirmBox({ title: 'Lernstand zurücksetzen?', text: `${plural(ids.length, 'Vokabel gilt', 'Vokabeln gelten')} danach wieder als neu.`, ok: 'Zurücksetzen' })) { resetProgress(ids); selected.clear(); refresh(); toast('Zurückgesetzt'); } },
  'imp-tab': (t, e) => { e.preventDefault(); imp.tab = t.dataset.tab; imp.error = ''; if (current !== 'import') go('import'); else render(); },
  'ph-remove': t => { const p = imp.photos.splice(+t.dataset.i, 1)[0]; if (p) URL.revokeObjectURL(p.url); render(); },
  'imp-run': () => AI.fn ? runExtract() : runOcr(),
  'imp-stop': () => { if (imp.ctl) imp.ctl.abort(); },
  'text-parse': () => { const ta = $('#imp-text'); imp.text = ta ? ta.value : ''; const { rows, lesson } = parseTextFull(imp.text); if (!rows.length) { imp.error = 'Keine Paare erkannt. Schreib eine Vokabel pro Zeile, z. B. „el perro - der Hund“.' + (AI.fn ? ' Oder lass Claude den Text aufbereiten.' : ''); render(); return; } imp.error = ''; setReview(rows, lesson); render(); },
  'text-ai': () => runTextAI(),
  'rv-swap': () => { imp.rows.forEach(r => { [r.es, r.de] = [r.de, r.es]; }); markDups(imp.rows, false); render(); },
  'rv-all': () => { imp.rows.forEach(r => r.include = true); render(); },
  'rv-none': () => { imp.rows.forEach(r => r.include = false); render(); },
  'rv-cancel': async () => { if (await confirmBox({ title: 'Liste verwerfen?', text: 'Die erkannten Vokabeln werden nicht gespeichert.', ok: 'Verwerfen', danger: true })) { imp.rows = null; render(); } },
  'rv-save': () => saveReview(),
  'set-accents': t => { S.meta.settings.accents = t.dataset.v; touchMeta(); render(); },
  'export-json': exportJSON,
  'export-csv': exportCSV,
  'reset-progress-all': async () => { if (await confirmBox({ title: 'Lernstand zurücksetzen?', text: 'Alle Wörter bleiben erhalten, gelten aber wieder als neu. Statistiken bleiben.', ok: 'Zurücksetzen', danger: true })) { resetProgress(allWords().map(([w]) => w.id)); toast('Lernstand zurückgesetzt'); render(); } },
  'reset-all': async () => {
    if (!await confirmBox({ title: 'Wirklich alles löschen?', text: 'Alle Lektionen, Wörter und Statistiken werden gelöscht – auch in der Cloud. Das lässt sich nicht rückgängig machen. Speichere vorher ein Backup, wenn du unsicher bist.', ok: 'Alles löschen', danger: true })) return;
    for (const id of Object.keys(S.decks)) Cloud.markRemoved('deck-' + id);
    const keepTombs = S.tombs; const dev = S.device;
    S = freshState(); S.device = dev; S.tombs = keepTombs; touchMeta(); saveLocal(); sess = null; applySkin(); toast('Alles gelöscht'); go('start');
  }
};
function insertChar(inp, ch, upper) {
  if (!inp || inp.disabled || inp.readOnly || inp.dataset.locked) return;
  const c = upper ? ch.toUpperCase() : ch;
  const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length;
  inp.value = inp.value.slice(0, s) + c + inp.value.slice(e);
  inp.focus(); try { inp.setSelectionRange(s + c.length, s + c.length); } catch { }
  inp.dispatchEvent(new Event('input', { bubbles: true }));
}
['mousedown', 'pointerdown'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('[data-act="ins"],[data-act="ins-form"]')) e.preventDefault(); }));
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.getAttribute('aria-disabled') === 'true' && t.dataset.act !== 'set-mode') return;
  const fn = ACT[t.dataset.act]; if (!fn) return;
  if (t.tagName === 'A') e.preventDefault();
  try { const r = fn(t, e); if (r && r.catch) r.catch(err => { console.error(err); toast('Das hat nicht geklappt. Bitte nochmal versuchen.', 'warn'); }); }
  catch (err) { console.error(err); toast('Das hat nicht geklappt. Bitte nochmal versuchen.', 'warn'); }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'answer-form') { e.preventDefault(); if (sess && sess.phase === 'feedback') next(); else submitWrite(); }
  else if (e.target.id === 'code-form') { e.preventDefault(); redeemFromForm(); }
  else if (e.target.id === 'login-form') { e.preventDefault(); Account.email(e.submitter && e.submitter.dataset.mode === 'signup' ? 'signup' : 'signin'); }
});
let searchTimer = null;
document.addEventListener('input', e => {
  const t = e.target;
  // Nach dem Prüfen bleibt das Feld bearbeitbar (sonst schließt iOS die Tastatur), Eingaben werden aber zurückgesetzt
  if (t.id === 'answer' && t.dataset.locked && sess && sess.pending) { t.value = sess.pending.given || ''; return; }
  if (t.id === 'w-q') { clearTimeout(searchTimer); searchTimer = setTimeout(() => { wf.q = t.value; renderWordList(); }, 120); }
  else if (t.dataset && t.dataset.rf) { const r = imp.rows && imp.rows[+t.dataset.i]; if (r) { r[t.dataset.rf] = t.value; if (t.dataset.rf === 'example') r.note = ''; } }
  else if (t.dataset && t.dataset.setting && t.type === 'range') {
    const k = t.dataset.setting; S.meta.settings[k] = +t.value;
    const lab = $('#' + t.id + '-v'); if (lab) lab.textContent = k === 'rate' ? Math.round(+t.value * 100) + '%' : t.value;
    clearTimeout(t._tm); t._tm = setTimeout(touchMeta, 300);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'w-deck') { wf.deck = t.value; selected.clear(); renderWordList(); }
  else if (t.id === 'w-level') { wf.level = t.value; renderWordList(); }
  else if (t.id === 'w-sort') { wf.sort = t.value; renderWordList(); }
  else if (t.dataset && t.dataset.sel) { if (t.checked) selected.add(t.dataset.sel); else selected.delete(t.dataset.sel); renderBulk(); }
  else if (t.id === 'bulk-move' && t.value) {
    const to = S.decks[t.value]; if (!to) return; let n = 0;
    for (const id of selected) { const [w, d] = findWord(id); if (!w || d.id === to.id) continue; d.words.splice(d.words.indexOf(w), 1); touchDeck(d.id); to.words.push(w); n++; }
    touchDeck(to.id); selected.clear(); toast(`${plural(n, 'Vokabel', 'Vokabeln')} nach „${to.name}“ verschoben`, 'ok'); renderWordList();
  }
  else if (t.dataset && t.dataset.rv) { const r = imp.rows[+t.dataset.rv]; r.include = t.checked; t.closest('tr').classList.toggle('off', !t.checked); const n = imp.rows.filter(x => x.include).length; const b = $('#rv-save'); if (b) { b.disabled = !n; b.innerHTML = `${icon('check')}${plural(n, 'Vokabel', 'Vokabeln')} übernehmen`; } }
  else if (t.dataset && t.dataset.rf === 'type') { const r = imp.rows[+t.dataset.i]; if (r) r.type = t.value; }
  else if (t.id === 'rv-target') { imp.target = t.value; const w = $('#rv-name-wrap'); if (w) w.hidden = t.value !== '__new'; }
  else if (t.id === 'ph-file' || t.id === 'ph-cam') { if (t.files && t.files.length) addPhotos(t.files); t.value = ''; }
  else if (t.id === 'app-shots') { if (t.files && t.files.length) { imp.tab = 'foto'; addPhotos(t.files); } t.value = ''; }
  else if (t.id === 'imp-file') { if (t.files && t.files[0]) importFile(t.files[0]); t.value = ''; }
  else if (t.id === 'o-auto') { S.meta.settings.autoSpeak = t.checked; touchMeta(); }
  else if (t.id === 'imp-text') imp.text = t.value;
});
document.addEventListener('dragover', e => { const d = $('#drop'); if (d && current === 'import' && photoReady()) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = $('#drop'); if (d && (!e.relatedTarget || !d.contains(e.relatedTarget))) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = $('#drop'); if (d && current === 'import' && photoReady()) { e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) addPhotos(e.dataTransfer.files); } });
document.addEventListener('paste', e => {
  if (current !== 'import' || imp.tab !== 'foto' || !photoReady() || imp.rows || imp.busy) return;
  const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type));
  if (files.length) { e.preventDefault(); addPhotos(files); }
});
document.addEventListener('keydown', e => {
  if (modals.length) { if (e.key === 'Escape') { e.preventDefault(); closeModal(modals[modals.length - 1]); } return; }
  if (!sess || current !== 'lernen') return;
  const inField = e.target.matches && e.target.matches('input, textarea, select');
  const onButton = e.target.closest && e.target.closest('button, a, [role=button]');
  if (sess.mode === 'flash') {
    if ((e.key === ' ' || e.key === 'Enter') && sess.phase === 'question' && !inField) { e.preventDefault(); ACT.flip(); return; }
    if (sess.phase === 'feedback' && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); const g = ['again', 'hard', 'good', 'easy'][+e.key - 1]; ACT.grade({ dataset: { g } }); return; }
  }
  if (sess.mode === 'mc' && sess.phase === 'question' && ['1', '2', '3', '4'].includes(e.key) && !inField) { const b = $(`.mc button[data-i="${+e.key - 1}"]`); if (b) { e.preventDefault(); b.click(); } return; }
  if (e.key === 'Enter' && !inField && !onButton) {
    if (sess.phase === 'feedback' && sess.mode !== 'flash') { e.preventDefault(); next(); }
    else if (sess.phase === 'present') { e.preventDefault(); ACT.presented(); }
  }
});
window.addEventListener('hashchange', () => { if ((location.hash || '').startsWith('#teilen=')) handleShareHash(); else route(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { saveLocal(); Cloud.flushNow(); } });
window.addEventListener('pagehide', saveLocal);
window.addEventListener('online', () => { if (Cloud.col) { Cloud.set('syncing'); Cloud.flushNow(); } });
window.addEventListener('offline', () => { if (Cloud.col) Cloud.set('offline'); });
// Zweiter Tab: Stände pro Lektion zusammenführen (neuerer gewinnt), statt alles zu überschreiben
window.addEventListener('storage', e => {
  if (e.key !== LS_KEY || !e.newValue) return;
  let inc; try { inc = migrate(JSON.parse(e.newValue)); } catch { return; }
  let changed = false;
  for (const [key, t] of Object.entries(inc.tombs || {})) if (!S.tombs[key] || S.tombs[key] < t) { S.tombs[key] = t; const id = key.slice(5); if (S.decks[id] && num(S.decks[id].updated) <= t) { delete S.decks[id]; changed = true; } }
  for (const d of Object.values(inc.decks)) {
    const loc = S.decks[d.id], tomb = S.tombs['deck-' + d.id];
    if (tomb && tomb >= d.updated) continue;
    if (!loc || d.updated > loc.updated) { S.decks[d.id] = d; changed = true; }
  }
  if (num(inc.meta.updated) > num(S.meta.updated)) { S.meta.settings = inc.meta.settings; S.meta.updated = inc.meta.updated; S.meta.order = inc.meta.order; changed = true; }
  S.meta.stats = mergeStats(S.meta.stats, inc.meta.stats);
  for (const id of Object.keys(S.decks)) if (!S.meta.order.includes(id)) S.meta.order.push(id);
  S.meta.order = S.meta.order.filter(id => S.decks[id]);
  if (changed) { applySkin(); refresh(); }
});
window.addEventListener('error', e => { console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', e => { console.error(e.reason); });

/* ================= Boot ================= */
applySkin();
renderSync();
if ((location.hash || '').startsWith('#teilen=')) handleShareHash(); else route();
initCaps();
restoreBonus();
// Testhaken für automatische Prüfungen (keine Wirkung im normalen Betrieb)
window.__vocablo = { checkAnswer, parseList, parseCSV, parseTextFull, readXlsx, readText, importFile, pairStacked, imp, applySrs, buildQueue, ocrRows, packDeck, unpackDeck, migrate, state: () => S };
