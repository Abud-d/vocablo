# Vocablo – Spanisch-Vokabeltrainer

**Online:** https://abud-d.github.io/vocablo/

Ein Vokabeltrainer für Spanisch ↔ Deutsch, der im Browser läuft – am PC und am Handy, auch offline.

## Funktionen
- **Foto-Import:** Vokabelliste aus dem Buch fotografieren, die Texterkennung liest sie ab, du prüfst die Liste vor dem Speichern.
- **Lernen, bis es sitzt:** Neue Wörter erst zeigen, dann abfragen; falsche Wörter kommen in derselben Runde wieder; danach Wiederholungsplan (Spaced Repetition).
- **5 Modi:** Schreiben, Karteikarte, Auswahl, Hören, Paare-Spiel.
- **Crash-Training** vor Tests, **Problemwörter**, Eselsbrücken-Notizen, Sonderzeichen-Leiste, Vorlesen.
- **Lektionen teilen:** per Link oder Datei an Freunde schicken.
- **Designs:** Azulejo, Atardecer, Neón Madrid, Cuaderno – hell und dunkel.
- **Konten:** Anmeldung mit Google oder E-Mail, Fortschritt auf allen Geräten.
- **Als App installieren** (Startbildschirm) und offline nutzen.

## Deine Daten
Ohne Anmeldung wird alles nur in deinem Browser gespeichert. Mit einem kostenlosen Konto (Google oder E-Mail) wird dein Fortschritt
in Firebase gesichert und zwischen deinen Geräten synchronisiert – jede Person kann nur ihre eigenen Daten lesen.
Unter *Optionen → Backup speichern* kannst du jederzeit zusätzlich eine Sicherung als Datei speichern.

## Technik
Reines HTML/CSS/JavaScript ohne Build-Werkzeuge. Texterkennung: [Tesseract.js](https://github.com/naptha/tesseract.js) (läuft lokal im Browser).
Veröffentlicht über GitHub Pages (`.github/workflows/pages.yml`).
