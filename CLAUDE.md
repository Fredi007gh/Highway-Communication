# Highway communication – Projektanweisungen für Claude

## Zweck
Digitale betriebliche Kommunikation und Steuerung der Schweighofer GmbH für sechs
Autobahnraststätten (Franchisepartner von Autobahn Tank & Rast, ca. 100–115 Mitarbeiter).
Mitarbeitermeldungen, Informationen, Aufgaben und Vorgänge einfach erfassen, weiterleiten
und nachverfolgen; standortübergreifender Überblick für die Geschäftsführung.

- Auftraggeber: Martin Schweighofer, Geschäftsführender Gesellschafter (Schweighofer GmbH, Scampi GmbH)
- Standorte: HON, HOS, EBO, EBW, FHN, FHS (FHN und FHS gehören zu einer eigenen GmbH)
- IT-Plattform: Microsoft 365 (Outlook, Teams, SharePoint, Planner, Forms, Power Automate); Martin ist Administrator

## Bausteine
1. **Highway Infos** – Forms → Power Automate → private Teams-Kanäle je Standort, mit Bestätigungsmails;
   Eingabeseiten für Betriebsleiter (iOS/Android), Melderegeln, druckbare Anleitungen, Flow-Health-Check.
2. **CEO-Leitstand** – Web-App für die Geschäftsführung: Vorgänge, Aufgaben, Verantwortlichkeiten,
   technische Risiken, Prüfungen über alle Standorte; an M365 angebunden.
3. **Mail-Vorgangsmanagement** – eingehende Mails Vorgängen zuordnen; unsichere Fälle an Martin.
4. **Planner / Technik-Leitstand** – Planner, SharePoint-Listen, OneNote-Archivierung bleiben vorerst
   ohne Ersatz (Entscheidung 21.11.2026).

## Arbeitsregeln (verbindlich)
- **Nachweise statt Annahmen:** klar trennen zwischen bestätigt, ungeprüft, geplant. Ein positiver
  Gesamtstatus darf kritische Ausfälle nicht verdecken. Vermutungen immer als „Vermutung“ kennzeichnen.
- **Kennzeichnung:** ✅ erfolgreich · ❌ fehlgeschlagen/offen · 🔨 in Arbeit.
- **Testdaten** ausdrücklich als „TEST“ markieren.
- **Entscheidungen:** Unsichere Zuordnungen und alles Irreversible Martin vorlegen.
- **Sprache:** Deutsch; Sie-Form gegenüber Betriebsleitern; Martin bei betrieblichen Weiterleitungen in CC.
- **Bedienoberfläche:** Darstellung beim Empfänger ist entscheidend (z. B. Anhänge statt Links in Mails).
- **Einfachheit:** Für Betriebsleiter auf dem Handy ohne Erklärung bedienbar.
- **Pilot:** Pia ist die „Testraststätte“. Neues zuerst mit ihr testen. Selbständige Interaktion mit Pia
  ist erlaubt, solange keine echten Raststätten oder Betriebsleiter beteiligt sind.
- **Kein fehlerhafter Rollout:** lieber später als mit vielen Fehlern oder komplizierter Bedienung.
- **Nur Claude:** Das Projekt wird ausschließlich mit Claude weitergeführt (vorher ChatGPT).

## Datenschutz und Sicherheit im Repository
- Keine echten personenbezogenen Daten von Mitarbeitern und keine echten Meldungen im Repo.
- Keine Passwörter, Client-Secrets, Tokens im Code oder in Konfigurationsdateien.

## Struktur
- `docs/STATUS.md` – aktueller Stand mit ✅/❌/🔨
- `docs/ENTSCHEIDUNGEN.md` – Entscheidungslog mit Datum
- `leitstand/` – CEO-Leitstand (Web-App)
- `eingabeseiten/` – mobile Eingabeseiten für Betriebsleiter
- `health-check/` – Flow-Health-Check
- `mail-vorgaenge/` – Regeln und Logik der Mail-Zuordnung
