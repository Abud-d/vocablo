'use strict';
/* ================= Import view ================= */
const imp = { tab: 'foto', photos: [], busy: false, ctl: null, status: '', error: '', rows: null, lesson: '', target: '', text: '', swapped: false, t0: 0, run: 0, idx: 0 };
const photoReady = () => !(hasClaude() && AI.fn === undefined);
function renderImport() {
  const v = $('#view');
  if (imp.rows) { v.innerHTML = reviewHTML(); return; }
  v.innerHTML = `
  <div><h1>Vokabeln importieren</h1><p class="muted" style="margin-top:6px">Aus einem Foto deines Buches, aus einer Liste oder aus einem Backup.</p></div>
  <div class="seg" role="tablist" aria-label="Import-Art">${[['foto', 'camera', 'Foto'], ['text', 'text', 'Text / Liste'], ['datei', 'file', 'Backup-Datei']].map(([k, ic, t]) => `<button role="tab" data-act="imp-tab" data-tab="${k}" aria-pressed="${imp.tab === k}" aria-selected="${imp.tab === k}">${icon(ic)} ${t}</button>`).join('')}</div>
  ${imp.tab === 'foto' ? photoTabHTML() : imp.tab === 'text' ? textTabHTML() : fileTabHTML()}`;
  if (imp.busy) startBusyTicker();
}
function photoTabHTML() {
  if (!photoReady()) return `<div class="busy"><div class="spinner"></div><div>Verbinde mit Claude …</div></div>`;
  const lim = AI.fn && AI.limits && AI.limits.images;
  const note = AI.fn ? '' : `<div class="panel"><h3>${icon('camera')} Texterkennung direkt auf deinem Gerät</h3><p class="muted" style="margin-top:6px">Beim ersten Mal werden einmalig Sprachdaten (Spanisch & Deutsch) geladen. Danach prüfst du die erkannte Liste kurz – besonders Akzente wie á, é, ñ. <b>Tipp:</b> Die Texterkennung deines Handys (Google Lens, iPhone „Live Text“) ist oft noch genauer – kopierten Text fügst du unter <a href="#import" data-act="imp-tab" data-tab="text">Text / Liste</a> ein.</p></div>`;
  return `${note}
  <div class="drop" id="drop">
    <div class="bigico">${icon('camera')}</div>
    <h3>Foto der Vokabelliste hinzufügen</h3>
    <p class="muted small">Hierher ziehen, mit Strg+V einfügen oder auswählen. Mehrere Seiten auf einmal gehen auch.</p>
    <div class="row" style="justify-content:center">
      <label class="btn primary" for="ph-cam">${icon('camera')}Foto aufnehmen</label>
      <label class="btn ghost" for="ph-file">${icon('upload')}Bilder auswählen</label>
    </div>
    <input type="file" id="ph-cam" accept="image/*" capture="environment" hidden>
    <input type="file" id="ph-file" accept="${lim ? esc(lim.mediaTypes.join(',')) : 'image/*'}" multiple hidden>
  </div>
  ${imp.photos.length ? `<div class="thumbs">${imp.photos.map((p, i) => `<div class="thumb"><img src="${p.url}" alt="Foto ${i + 1}"><button data-act="ph-remove" data-i="${i}" aria-label="Foto entfernen">${icon('x')}</button></div>`).join('')}</div>` : ''}
  ${imp.error ? `<div class="fb bad"><div class="fb-head">${icon('x')}Das hat nicht geklappt</div><p>${esc(imp.error)}</p></div>` : ''}
  ${imp.busy ? `<div class="busy"><div class="spinner"></div><div style="flex:1"><b id="busy-text">${esc(imp.status)}</b><div class="muted small">${AI.fn ? 'Claude braucht meist 10–60 Sekunden pro Foto.' : 'Das dauert je nach Gerät 10–60 Sekunden pro Foto.'}</div></div><button class="btn ghost sm" data-act="imp-stop">${icon('stop')}Stopp</button></div>`
      : `<div class="row"><button class="btn blue big" data-act="imp-run" ${imp.photos.length ? '' : 'disabled'}>${icon('spark')}Vokabeln erkennen${imp.photos.length ? ` (${imp.photos.length})` : ''}</button></div>`}
  <div class="tips">
    <div><b>Gerade & hell</b>Fotografiere die Seite von oben, ohne Schatten und Spiegelung.</div>
    <div><b>Ganze Liste im Bild</b>Lieber zwei Fotos als eine abgeschnittene Spalte.</div>
    <div><b>Du hast das letzte Wort</b>Vor dem Speichern siehst du alles in einer Liste und kannst korrigieren.</div>
  </div>`;
}
function textTabHTML() {
  return `<div class="panel formgrid">
    <div class="field"><label for="imp-text">Eine Vokabel pro Zeile</label>
    <textarea class="input" id="imp-text" rows="10" placeholder="el perro - der Hund&#10;la casa = das Haus&#10;hablar; sprechen&#10;comer	essen">${esc(imp.text)}</textarea></div>
    <p class="muted small">Trennzeichen: Bindestrich, =, Semikolon, Doppelpunkt oder Tab. Spanisch links, Deutsch rechts – wenn es andersherum ist, tauscht Vocablo automatisch.</p>
    <div class="row"><button class="btn blue" data-act="text-parse">${icon('list')}Liste prüfen</button>
    ${AI.fn ? `<button class="btn ghost" data-act="text-ai">${icon('spark')}Unordentlichen Text mit Claude aufbereiten</button>` : ''}</div>
    ${imp.error ? `<div class="fb bad"><p>${esc(imp.error)}</p></div>` : ''}
    ${imp.busy ? `<div class="busy"><div class="spinner"></div><div style="flex:1"><b id="busy-text">${esc(imp.status)}</b></div><button class="btn ghost sm" data-act="imp-stop">${icon('stop')}Stopp</button></div>` : ''}
  </div>`;
}
function fileTabHTML() {
  return `<div class="panel formgrid">
    <h2>Backup, geteilte Lektion oder Tabelle laden</h2>
    <p class="muted">Ein Vocablo-Backup (.json) stellt Lektionen samt Lernstand wieder her. Eine geteilte Lektion von Freunden (vocablo-lektion-….json) oder eine CSV-Datei (z. B. aus Excel oder Anki: Spanisch;Deutsch) wird als neue Lektion importiert.</p>
    <div class="row"><label class="btn blue" for="imp-file">${icon('upload')}Datei auswählen</label><input type="file" id="imp-file" accept=".json,.csv,.txt,.tsv,application/json,text/csv,text/plain" hidden></div>
    ${imp.error ? `<div class="fb bad"><p>${esc(imp.error)}</p></div>` : ''}
  </div>`;
}
let busyTicker = null;
function startBusyTicker() {
  clearInterval(busyTicker);
  busyTicker = setInterval(() => {
    const el = $('#busy-text'); if (!el || !imp.busy) { clearInterval(busyTicker); return; }
    el.textContent = imp.status + ' · ' + Math.round((Date.now() - imp.t0) / 1000) + ' s';
  }, 1000);
}
const ACCEPT_DEFAULT = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
async function addPhotos(files) {
  const imgs = [...files].filter(f => f && (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name || '')));
  if (!imgs.length) { toast('Das ist kein Bild. Wähle ein Foto (JPG oder PNG).', 'warn'); return; }
  const ok = (AI.limits && AI.limits.images && AI.limits.images.mediaTypes) || ACCEPT_DEFAULT;
  for (const f of imgs.slice(0, 12)) {
    let blob = f;
    if (!ok.includes(f.type)) {
      try { blob = await toJpeg(f); } catch { toast(`„${f.name || 'Bild'}“ kann nicht gelesen werden. Speichere es als JPG oder mach einen Screenshot.`, 'warn'); continue; }
    }
    imp.photos.push({ blob, url: URL.createObjectURL(blob) });
  }
  imp.error = '';
  render();
}
async function toJpeg(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/jpeg', 0.9));
}
const EXTRACT_PROMPT = `Du bekommst Foto(s) einer Seite aus einem Spanisch-Lehrbuch oder Vokabelheft für deutschsprachige Lernende.
Aufgabe: Lies ALLE Vokabeln vollständig und exakt ab, in der Reihenfolge wie im Buch.
Regeln:
- "es": der spanische Ausdruck genau wie gedruckt, mit allen Akzenten (á é í ó ú ü ñ) und ¿ ¡. Bei Nomen den bestimmten Artikel voranstellen (el/la/los/las), wenn er im Buch steht oder sich aus der Angabe (m/f) eindeutig ergibt.
- "de": die deutsche Bedeutung. Mehrere Bedeutungen mit ", " trennen. Fehlt die deutsche Bedeutung auf der Seite, übersetze selbst und setze "guessed": true.
- "type": genau eines von "Nomen", "Verb", "Adjektiv", "Adverb", "Ausdruck", "Sonstiges".
- "example": spanischer Beispielsatz nur, wenn er auf der Seite steht, sonst "". "exampleDe": seine deutsche Übersetzung, wenn vorhanden, sonst "".
- "note": kurze Zusatzangaben aus dem Buch (z. B. unregelmäßig, Plural, o→ue), sonst "".
- Lautschrift, Seitenzahlen, Überschriften und Übungsanweisungen weglassen. Nichts erfinden, was nicht auf den Bildern steht.
- "lesson": Name der Lektion/Unidad, wenn auf der Seite erkennbar, sonst "".
Antworte nur mit JSON in genau dieser Form:
{"lesson":"Unidad 3","words":[{"es":"el perro","de":"der Hund","type":"Nomen","example":"","exampleDe":"","note":"","guessed":false}]}`;
function cleanRow(r) {
  if (!r || typeof r !== 'object') return null;
  const row = { es: str(r.es), de: str(r.de), type: TYPES.includes(r.type) ? r.type : '', example: str(r.example, 600), exampleDe: str(r.exampleDe, 600), note: str(r.note, 600), guessed: !!r.guessed, include: true };
  return row.es || row.de ? row : null;
}
async function runExtract() {
  if (!AI.fn || imp.busy || !imp.photos.length) return;
  const max = Math.max(1, (AI.limits && AI.limits.images && AI.limits.images.maxCount) || 1);
  const batches = []; for (let i = 0; i < imp.photos.length; i += max) batches.push(imp.photos.slice(i, i + max).map(p => p.blob));
  imp.busy = true; imp.error = ''; imp.t0 = Date.now(); imp.ctl = new AbortController();
  const rows = []; let lesson = '';
  try {
    for (let i = 0; i < batches.length; i++) {
      imp.status = batches.length > 1 ? `Claude liest Teil ${i + 1} von ${batches.length} …` : 'Claude liest deine Seite …';
      render();
      const res = await AI.fn.json(EXTRACT_PROMPT, { images: batches[i], signal: imp.ctl.signal });
      const arr = Array.isArray(res) ? res : (res && Array.isArray(res.words) ? res.words : []);
      if (!lesson && res && typeof res.lesson === 'string') lesson = str(res.lesson, 80);
      rows.push(...arr.map(cleanRow).filter(Boolean));
    }
    if (!rows.length) { imp.error = 'Auf dem Foto wurden keine Vokabeln gefunden. Ist die Liste gut lesbar und ganz im Bild?'; }
    else { setReview(rows, lesson); imp.photos.forEach(p => URL.revokeObjectURL(p.url)); imp.photos = []; }
  } catch (e) {
    const m = aiError(e); if (m) imp.error = m;
    if (rows.length) { setReview(rows, lesson); toast('Nur ein Teil wurde erkannt. Prüf die Liste.', 'warn'); }
  } finally { imp.busy = false; imp.ctl = null; if (current === 'import') render(); }
}
async function runTextAI() {
  const ta = $('#imp-text'); imp.text = ta ? ta.value : imp.text;
  if (!imp.text.trim()) { toast('Füge zuerst Text ein.', 'warn'); return; }
  if (!AI.fn || imp.busy) return;
  imp.busy = true; imp.error = ''; imp.t0 = Date.now(); imp.ctl = new AbortController(); imp.status = 'Claude ordnet deine Liste …'; render();
  try {
    const res = await AI.fn.json(EXTRACT_PROMPT.replace('Du bekommst Foto(s) einer Seite', 'Du bekommst kopierten Text einer Seite').replace('auf den Bildern', 'im Text') + '\n\nText:\n' + imp.text.slice(0, 20000), { signal: imp.ctl.signal });
    const arr = Array.isArray(res) ? res : (res && Array.isArray(res.words) ? res.words : []);
    const rows = arr.map(cleanRow).filter(Boolean);
    if (rows.length) setReview(rows, res && typeof res.lesson === 'string' ? str(res.lesson, 80) : ''); else imp.error = 'Im Text wurden keine Vokabeln gefunden.';
  } catch (e) { const m = aiError(e); if (m) imp.error = m; }
  finally { imp.busy = false; imp.ctl = null; if (current === 'import') render(); }
}
const DE_HINT = /^(der|die|das|ein|eine|sich|zu)\s|(ung|keit|heit|chen|en)$/i;
const ES_HINT = /^(el|la|los|las|un|una)\s|[ñáéíóú¿¡]|(ción|dad|ar|er|ir|o|a)$/i;
function splitLine(line) {
  for (const sep of ['\t', ' = ', '=', ' – ', ' — ', ' - ', ';', ' : ', ':', ' -', '- ']) {
    const i = line.indexOf(sep);
    if (i > 0 && i < line.length - sep.length) return [line.slice(0, i), line.slice(i + sep.length)];
  }
  const m = line.match(/^(.+?)\s{2,}(.+)$/); return m ? [m[1], m[2]] : null;
}
function orientRows(rows) {
  let deLeft = 0, esLeft = 0;
  for (const r of rows) { if (!r.de) continue; if (DE_HINT.test(r.es) && ES_HINT.test(r.de)) deLeft++; if (ES_HINT.test(r.es) && DE_HINT.test(r.de)) esLeft++; }
  if (deLeft > esLeft) for (const r of rows) if (r.de) [r.es, r.de] = [r.de, r.es];
  return rows;
}
function parseList(text) {
  const rows = [];
  for (let line of String(text).split(/\r?\n/)) {
    line = line.replace(/^\s*(\d+[.)]|[-•*·])\s+/, '').trim();
    if (!line) continue;
    const parts = splitLine(line);
    if (!parts || !parts[0].trim() || !parts[1].trim()) continue;
    rows.push({ es: str(parts[0]), de: str(parts[1]), type: '', example: '', exampleDe: '', note: '', guessed: false, include: true });
  }
  return orientRows(rows);
}
// Duplikate markieren: schon in einer Lektion vorhanden oder doppelt in derselben Liste
function markDups(rows, uncheck) {
  const seen = new Set();
  for (const r of rows) {
    const d = dupOf(r.es), k = keyOf(r.es);
    r.dup = d ? d[1].name : (k && seen.has(k) ? '\u0000' : '');
    if (k) seen.add(k);
    if (r.dup && uncheck) r.include = false;
  }
}
function setReview(rows, lesson) {
  markDups(rows, true);
  imp.rows = rows; imp.lesson = lesson || '';
  const match = lesson && decks().find(d => normAns(d.name) === normAns(lesson));
  imp.target = match ? match.id : '__new';
}
function reviewHTML() {
  const rows = imp.rows, n = rows.filter(r => r.include).length;
  return `<div class="section-head" style="margin:0"><div><h1>Prüfen & übernehmen</h1><p class="muted" style="margin-top:6px">${plural(rows.length, 'Vokabel', 'Vokabeln')} erkannt. Korrigiere direkt in der Tabelle, entferne Häkchen bei allem, was nicht rein soll.</p></div></div>
  <div class="panel optgrid" style="align-items:end">
    <div class="field"><label for="rv-target">In Lektion</label><select class="input" id="rv-target">${decks().map(d => `<option value="${esc(d.id)}" ${imp.target === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}<option value="__new" ${imp.target === '__new' ? 'selected' : ''}>+ Neue Lektion</option></select></div>
    <div class="field" ${imp.target === '__new' ? '' : 'hidden'} id="rv-name-wrap"><label for="rv-name">Name der neuen Lektion</label><input class="input" id="rv-name" value="${esc(imp.lesson)}" placeholder="z. B. Unidad 3"></div>
  </div>
  <div class="row"><button class="btn ghost sm" data-act="rv-swap">${icon('refresh')}Spalten tauschen</button><button class="btn ghost sm" data-act="rv-all">Alle anhaken</button><button class="btn ghost sm" data-act="rv-none">Keine</button>${rows.some(r => r.dup) ? `<span class="muted small">Bereits vorhandene Wörter sind abgewählt.</span>` : ''}</div>
  <div class="rtable-wrap"><table class="rtable"><thead><tr><th style="width:36px"></th><th>Spanisch</th><th>Deutsch</th><th style="width:130px">Wortart</th><th>Beispiel / Notiz</th></tr></thead><tbody>
  ${rows.map((r, i) => `<tr class="${r.include ? '' : 'off'}" data-row="${i}">
    <td><input type="checkbox" data-rv="${i}" ${r.include ? 'checked' : ''} aria-label="Übernehmen" style="width:18px;height:18px;accent-color:var(--cobalt)"></td>
    <td><input class="input" data-rf="es" data-i="${i}" value="${esc(r.es)}" lang="es" aria-label="Spanisch">${r.dup ? `<span class="flag dup">${r.dup === '\u0000' ? 'doppelt in dieser Liste' : `schon in „${esc(r.dup)}“`}</span>` : ''}${r.low && !r.dup ? `<span class="flag low">${r.de ? 'bitte prüfen' : 'nicht getrennt – bitte aufteilen'}</span>` : ''}</td>
    <td><input class="input" data-rf="de" data-i="${i}" value="${esc(r.de)}" aria-label="Deutsch">${r.guessed ? `<span class="flag guess">von Claude übersetzt</span>` : ''}</td>
    <td><select class="input" data-rf="type" data-i="${i}" aria-label="Wortart"><option value="">–</option>${TYPES.map(t => `<option ${r.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
    <td><input class="input" data-rf="example" data-i="${i}" value="${esc(r.example || r.note)}" lang="es" aria-label="Beispiel oder Notiz"></td></tr>`).join('')}
  </tbody></table></div>
  <div class="startbar"><button class="btn ghost" data-act="rv-cancel">Verwerfen</button><button class="btn primary big" data-act="rv-save" id="rv-save" ${n ? '' : 'disabled'}>${icon('check')}${plural(n, 'Vokabel', 'Vokabeln')} übernehmen</button></div>`;
}
function saveReview() {
  const rows = imp.rows.filter(r => r.include && (r.es.trim() || r.de.trim()));
  if (!rows.length) return;
  let deckId = imp.target;
  if (deckId === '__new' || !S.decks[deckId]) { const nm = ($('#rv-name') && $('#rv-name').value.trim()) || imp.lesson || ('Import ' + new Date().toLocaleDateString('de-DE')); deckId = newDeck(str(nm, 80)).id; }
  const d = S.decks[deckId];
  const added = rows.map(r => sanitizeWord({ id: uid(), es: r.es, de: r.de, type: r.type, example: r.note && r.example === r.note ? '' : r.example, exampleDe: r.exampleDe, note: r.note }));
  d.words.push(...added); touchDeck(deckId);
  imp.rows = null; imp.text = ''; imp.lesson = '';
  learnCfg.decks = [deckId]; learnCfg.kind = 'normal';
  toast(`${plural(added.length, 'Vokabel', 'Vokabeln')} in „${d.name}“ übernommen`, 'ok', {
    label: 'Rückgängig', run: () => { const ids = new Set(added.map(w => w.id)); const dd = S.decks[deckId]; if (dd) { dd.words = dd.words.filter(w => !ids.has(w.id)); touchDeck(deckId); } refresh(); toast('Import rückgängig gemacht'); }
  });
  go('start');
}
async function importFile(file) {
  imp.error = '';
  let text = '';
  try { text = await file.text(); } catch { imp.error = 'Die Datei konnte nicht gelesen werden.'; render(); return; }
  if (/\.json$/i.test(file.name) || /^\s*\{/.test(text)) {
    let data; try { data = JSON.parse(text); } catch { imp.error = 'Das ist keine gültige Backup-Datei (JSON fehlerhaft).'; render(); return; }
    if (data && data.type === 'deck' && data.deck && Array.isArray(data.deck.words)) {
      const rows = data.deck.words.slice(0, 3000).map(cleanRow).filter(Boolean);
      if (!rows.length) { imp.error = 'Diese Lektion enthält keine Wörter.'; render(); return; }
      setReview(rows, str(data.deck.name, 80) || 'Geteilte Lektion'); render(); return;
    }
    if (!data || typeof data !== 'object' || !data.decks || typeof data.decks !== 'object') { imp.error = 'In dieser Datei wurden keine Vocablo-Lektionen gefunden.'; render(); return; }
    const inc = migrate(data);
    const nDecks = Object.keys(inc.decks).length, nWords = Object.values(inc.decks).reduce((a, d) => a + d.words.length, 0);
    const choice = allWords().length ? await choiceBox({
      title: 'Backup laden',
      text: `Das Backup enthält ${plural(nDecks, 'Lektion', 'Lektionen')} mit ${plural(nWords, 'Wort', 'Wörtern')}. „Zusammenführen“ ergänzt deine Lektionen (bei gleichen gewinnt der neuere Stand). „Ersetzen“ löscht deinen aktuellen Stand und lädt nur das Backup.`,
      buttons: [{ id: 'merge', label: 'Zusammenführen', cls: 'blue' }, { id: 'replace', label: 'Ersetzen', cls: 'danger' }]
    }) : 'replace';
    if (!choice) return;
    if (choice === 'merge') {
      for (const d of Object.values(inc.decks)) { const loc = S.decks[d.id]; if (!loc || d.updated > loc.updated) { S.decks[d.id] = { ...d, updated: Date.now(), synced: false }; if (!S.meta.order.includes(d.id)) S.meta.order.push(d.id); delete S.tombs['deck-' + d.id]; touchDeck(d.id); } }
      S.meta.stats = mergeStats(S.meta.stats, inc.meta.stats); touchMeta();
    } else {
      for (const id of Object.keys(S.decks)) if (!inc.decks[id]) Cloud.markRemoved('deck-' + id);
      S.decks = {}; for (const d of Object.values(inc.decks)) { S.decks[d.id] = { ...d, updated: Date.now(), synced: false }; delete S.tombs['deck-' + d.id]; touchDeck(d.id); }
      S.meta.order = inc.meta.order.filter(id => S.decks[id]); S.meta.settings = inc.meta.settings; S.meta.stats = mergeStats(inc.meta.stats, {}); touchMeta();
    }
    saveLocal(); applySkin(); toast('Backup geladen', 'ok'); go('start'); return;
  }
  const rows = parseCSV(text);
  if (!rows.length) { imp.error = 'In der Datei wurden keine Vokabel-Paare gefunden. Erwartet: eine Zeile pro Vokabel, Spanisch;Deutsch.'; render(); return; }
  setReview(rows, file.name.replace(/\.[^.]+$/, '')); render();
}
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const sep = ['\t', ';', ','].find(s => lines.slice(0, 5).every(l => l.includes(s)));
  if (!sep) return parseList(text);
  const split = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
  let rows = lines.map(split);
  if (rows[0] && /^(es|spanisch|español|front)$/i.test(rows[0][0])) rows = rows.slice(1);
  const out = rows.filter(r => r[0] || r[1]).map(r => ({ es: str(r[0]), de: str(r[1]), type: TYPES.includes(r[2]) ? r[2] : '', example: str(r[3], 600), exampleDe: '', note: str(r[4], 600), guessed: false, include: true }));
  return out;
}
