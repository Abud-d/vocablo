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
- **Als App installieren** (Startbildschirm) und offline nutzen.

## Deine Daten
Alles wird nur in deinem Browser gespeichert (localStorage). Es gibt kein Konto und keinen Server.
Unter *Optionen → Backup speichern* kannst du deine Daten sichern und auf einem anderen Gerät wieder laden.

## Technik
Reines HTML/CSS/JavaScript ohne Build-Werkzeuge. Texterkennung: [Tesseract.js](https://github.com/naptha/tesseract.js) (läuft lokal im Browser).
Veröffentlicht über GitHub Pages (`.github/workflows/pages.yml`).
