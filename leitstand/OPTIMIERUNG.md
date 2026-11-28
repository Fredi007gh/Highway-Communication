# CEO-Leitstand – Optimierung
Ausgangsstand: d2215605b92be98224bcab2008f8c4e58fff0b4b (Version 6).

## Umfang
1. Bearbeitung und unabhängigen Nachweis getrennt darstellen. Belegtext allein schließt keine Nachweislücke. Fristgrundlage, Zuständigkeitsgrundlage und Wiedervorlage als optionale Entwurfsfelder.
2. Entscheidungsstartseite, lesbare Detailansicht, Änderungen seit dem auf diesem Browser bestätigten Stand. Keine Geschäftsentscheidung oder Zuständigkeit erfinden.
3. Quellenzeitpunkte und Abweichungen anzeigen, mobile volle verfügbare Breite, Liste/Detail ab ausreichender Breite. Keine Gerätemaße erfinden.

## Grenzen
Owner-private. Kein M365-Schreiben. Kein automatischer Eingriff in bestehende Entwürfe oder Quelldaten. Keine neue Veröffentlichung von Geschäftsdaten an andere Zielgruppen. SYNC.md bleibt maßgeblich. checkedAt ist nur Abgleichzeit, verifiedAt die Quellenprüfung, kein Erledigungsnachweis. Browser-Vergleich speichert nur Fingerprints und Zeitpunkt, ist gerätebezogen und kein Server-Audit.

## Prüfung / Stand
Alle drei Pakete implementiert. Keine Geschäftsdaten migriert oder neu bewertet.
- Typprüfung und Produktionsbuild erfolgreich.
- Isolierte Worker/D1-Tests: Erstellen, Lesen, Revisionskonflikte, Parallelzugriffe, Herkunftsprüfung, Nutzertrennung, Nachweispflichtfelder, neue Entwurfsfelder, Schutz manueller Felder beim Quellenabgleich erfolgreich.
- Fachlogiktests: Belegtext schließt Nachweislücke nicht; Vorschlagsfrist nicht überfällig; Wiedervorlage; Änderungsfingerprints; Erholung nur laut Quelle.
- Browserprüfung mit ausschließlich synthetischen Daten: 320 und 390 px schmal, 900 px breit; kein horizontaler Überlauf; Liste/Detail nebeneinander bei ausreichender Breite; Vergleichsstand und Speicherung von Wiedervorlage/Nachweisstatus geprüft.
- Browserprüfung fand fehlende Übernahme bei date-input-Events; onInput ergänzt und unabhängig nach erneutem Speichern sichtbar überprüft.
- Temporäre QA-Seiten vor Produktionsbuild entfernt. Kein Testdatensatz in der Produktivdatenbank.
- Keine Prüfung auf Martins physischem iPhone oder der äußeren ChatGPT-Vorschauhülle. Die App nutzt den ihr bereitgestellten Viewport; Systemleisten und App-Rahmen liegen außerhalb ihres CSS-Zugriffs.

## Wiederaufnahme
Repository über dieselbe Sites-Projekt-ID öffnen. OPTIMIERUNG.md und SYNC.md lesen. Neue optionale Entwurfsfelder sind rückwärtskompatibel; kein Schema-Migrationslauf nötig. Quellenabgleiche weiterhin ausschließlich über /api/sync. Die Besuchsmarkierung muss in jedem Browser einmal explizit gestartet werden; sie ist kein geräteübergreifender Verlauf.

## Versionsanzeige
Vor jeder Bereitstellung einer neuen Fassung `LEITSTAND_VERSION` in `app/page.tsx` auf die nächste Sites-Version setzen und die Nummer nach der Bereitstellung abgleichen. Reine Datenabgleiche ändern die App-Version nicht.
