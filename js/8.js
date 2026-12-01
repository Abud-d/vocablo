'use strict';
/* ================= Options view ================= */
function renderOptions() {
  const st = S.meta.settings;
  const n = allWords().length;
  $('#view').innerHTML = `
  <div><h1>Optionen</h1><p class="muted" style="margin-top:6px">Design, Lernziele, Abfrage und deine Daten.</p></div>
  <section class="panel"><h2>${icon('palette')} Design</h2><p class="muted">Such dir einen Look aus – hell oder dunkel folgt deinem Gerät.</p>
    <div class="skins" role="group" aria-label="Design">${skinList().map(sk => `<button class="skin" data-act="set-skin" data-skin="${esc(sk.id)}" aria-pressed="${(document.documentElement.dataset.skin || 'azulejo') === sk.id}">
      <span class="pv" style="background:linear-gradient(135deg,${sk.sw.map(esc).join(',')})">${sk.sw.map(c => `<i style="background:${esc(c)}"></i>`).join('')}</span><b>${esc(sk.name)}</b><span>${esc(sk.desc)}</span></button>`).join('')}</div>
    ${hasClaude() ? '' : `<div class="field" style="margin-top:16px"><span class="label">Hell oder dunkel</span><div class="seg" role="group" aria-label="Farbschema">${[['auto', 'Wie Gerät'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, t]) => `<button data-act="set-theme" data-v="${k}" aria-pressed="${st.theme === k}">${t}</button>`).join('')}</div><p class="muted small">Neón Madrid ist immer dunkel, Cuaderno immer hell.</p></div>`}</section>
  <div class="optgrid">
    ${accountPanelHTML()}
    <section class="panel"><h2>Lernziele</h2><p class="muted">Kleine tägliche Runden bringen am meisten.</p>
      <div class="formgrid">
        <div class="field"><label for="o-goal">Tagesziel: <b class="num" id="o-goal-v">${st.dailyGoal}</b> Karten</label><input type="range" id="o-goal" data-setting="dailyGoal" min="10" max="150" step="5" value="${st.dailyGoal}"></div>
        <div class="field"><label for="o-new">Neue Wörter pro Tag: <b class="num" id="o-new-v">${st.newPerDay}</b></label><input type="range" id="o-new" data-setting="newPerDay" min="0" max="60" step="1" value="${st.newPerDay}"></div>
        <div class="field"><label for="o-size">Karten pro Runde: <b class="num" id="o-size-v">${st.sessionSize}</b></label><input type="range" id="o-size" data-setting="sessionSize" min="5" max="60" step="5" value="${st.sessionSize}"></div>
      </div></section>
    <section class="panel"><h2>Abfrage</h2><p class="muted">Wie streng Vocablo deine Antworten prüft.</p>
      <div class="formgrid">
        <div class="field"><span class="label">Akzente & Tippfehler</span><div class="seg" role="group" aria-label="Strenge">
          <button data-act="set-accents" data-v="locker" aria-pressed="${st.accents === 'locker'}">Locker</button><button data-act="set-accents" data-v="streng" aria-pressed="${st.accents === 'streng'}">Streng</button></div>
          <p class="muted small">${st.accents === 'locker' ? 'Fehlender Akzent, fehlender Artikel oder ein kleiner Tippfehler zählen als richtig – mit Hinweis.' : 'Nur exakte Antworten zählen. Gut kurz vor einer Klassenarbeit.'}</p></div>
        <label class="check"><input type="checkbox" id="o-auto" data-setting="autoSpeak" ${st.autoSpeak ? 'checked' : ''}>Spanisches Wort nach jeder Antwort vorlesen</label>
        <div class="field"><label for="o-rate">Sprechtempo: <b class="num" id="o-rate-v">${Math.round(st.rate * 100)}%</b></label><input type="range" id="o-rate" data-setting="rate" min="0.7" max="1.3" step="0.05" value="${st.rate}"></div>
        <div class="row">${Speech.available() ? `<button class="btn ghost sm" data-act="say" data-text="¿Dónde está la estación de tren?">${icon('speaker')}Stimme testen</button>` : `<span class="muted small">Vorlesen ist in diesem Browser nicht verfügbar.</span>`}</div>
      </div></section>
    <section class="panel"><h2>Deine Daten</h2>
      <p class="muted">${Cloud.status === 'local' ? 'Gespeichert in diesem Browser. Exportiere ab und zu ein Backup, damit nichts verloren geht.' : 'In deinem Konto gespeichert und zwischen deinen Geräten synchronisiert. Ein Backup schadet trotzdem nie.'}</p>
      <div class="formgrid"><div class="row"><button class="btn blue" data-act="export-json" ${n ? '' : 'disabled'}>${icon('download')}Backup speichern (.json)</button><button class="btn ghost" data-act="export-csv" ${n ? '' : 'disabled'}>${icon('download')}Als Tabelle (.csv)</button></div>
      <div class="row"><button class="btn ghost" data-act="goto-file">${icon('upload')}Backup laden</button>${decks().some(d => d.sample) ? '' : `<button class="btn ghost" data-act="load-sample">${icon('spark')}Beispiel-Lektion laden</button>`}</div></div></section>
    ${!hasClaude() && !isStandalone() ? `<section class="panel"><h2>${icon('phone')} Als App installieren</h2><p class="muted">Leg Vocablo auf deinen Startbildschirm – dann startet es wie eine App und funktioniert auch offline.</p>
      ${installEvt ? `<button class="btn blue" data-act="install">${icon('download')}Jetzt installieren</button>`
        : isIOS() ? `<p>Tippe in Safari unten auf <b>Teilen</b> (Quadrat mit Pfeil) und dann auf <b>„Zum Home-Bildschirm“</b>.</p>`
        : `<p>Öffne das Browser-Menü (⋮ oben rechts) und wähle <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b>.</p>`}</section>` : ''}
    <section class="panel"><h2>${icon('key')} Code einlösen</h2><p class="muted">Hast du einen Code bekommen? Gib ihn hier ein.</p>
      <form id="code-form" class="codebox" autocomplete="off"><input class="input" id="o-code" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code eingeben" aria-label="Code"><button class="btn blue" id="code-btn" type="submit">Einlösen</button></form>
      <p class="small muted" id="code-msg" role="status" style="margin-top:8px"></p></section>
    <section class="panel"><h2>Neu anfangen</h2><p class="muted">Löscht alle Lektionen, Wörter und Statistiken – auf allen Geräten.</p>
      <div class="row"><button class="btn ghost" data-act="reset-progress-all" ${n ? '' : 'disabled'}>${icon('refresh')}Nur Lernstand zurücksetzen</button><button class="btn danger" data-act="reset-all">${icon('trash')}Alles löschen</button></div></section>
  </div>
  <p class="muted small">Vocablo · ${plural(n, 'Vokabel', 'Vokabeln')} · ${SYNC_LABEL[Cloud.status]}</p>`;
}
function exportJSON() {
  const data = { app: 'Vocablo', version: 1, exported: new Date().toISOString(), meta: S.meta, decks: S.decks };
  saveFile(`vocablo-backup-${todayKey()}.json`, JSON.stringify(data, null, 1), 'application/json');
  S.meta.lastBackup = Date.now(); saveLocalSoon();
  if (current === 'start') setTimeout(() => refresh(['start']), 300);
}
// Speicher-Schutz: Browser bitten, die Daten nicht automatisch zu löschen (wichtig bei Safari/iPhone)
let persistAsked = false;
function requestPersist() {
  if (persistAsked || hasClaude()) return; persistAsked = true;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => { }); } catch { }
}
function backupReminderHTML() {
  if (Cloud.status !== 'local' || allWords().length < 15) return '';
  if (Date.now() - num(S.meta.lastBackup) < 14 * DAY) return '';
  if (num(lsGet('vocablo.snooze')) > Date.now()) return '';
  const acct = Account.available();
  return `<div class="resume" role="note">${icon(acct ? 'user' : 'download')}<div style="flex:1;min-width:200px"><b>${acct ? 'Sichere deinen Fortschritt' : 'Sicherheitskopie empfohlen'}</b><div class="small">Deine ${allWords().length} Vokabeln liegen nur in diesem Browser. ${acct ? 'Mit einem kostenlosen Konto sind sie sicher und auf all deinen Geräten gleich.' : S.meta.lastBackup ? 'Dein letztes Backup ist über zwei Wochen alt.' : 'Speichere einmal ein Backup – falls der Browser seine Daten löscht oder du das Handy wechselst.'}</div></div>
    ${acct ? `<button class="btn primary sm" data-act="account">Konto anlegen</button>` : ''}<button class="btn ${acct ? 'ghost' : 'blue'} sm" data-act="export-json">Backup speichern</button><button class="btn ghost sm" data-act="backup-snooze">Später</button></div>`;
}
function exportCSV() {
  const q = s => `"${String(s || '').replace(/"/g, '""')}"`;
  const lines = ['Spanisch;Deutsch;Wortart;Beispiel;Notiz;Lektion;Stand'];
  for (const [w, d] of allWords()) lines.push([w.es, w.de, w.type, w.example, w.note, d.name, { new: 'neu', learning: 'lernend', known: 'sitzt' }[wordLevel(w)]].map(q).join(';'));
  saveFile(`vocablo-${todayKey()}.csv`, String.fromCharCode(0xFEFF) + lines.join('\r\n'), 'text/csv');
}
