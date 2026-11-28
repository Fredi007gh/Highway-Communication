# Highway Infos · Quellcode des CEO-Leitstands und des Pia-Piloten

Veröffentlichte Version 21, Stand 21. November 2026. Git-Commit `6acc6e4163ca94f28deac79cf0b4b777aa44ea41`.

## Einstieg

| Datei oder Verzeichnis | Inhalt |
| --- | --- |
| `docs/pia-pilot-betrieb.md` | So wird aus einem freigegebenen Auftrag ein Teams-Beitrag, eine Planner-Aufgabe und bei Bedarf ein Kalendereintrag. |
| `components/pia-pilot-handoff.tsx` | Freigabe und Statusanzeige in Martins Leitstand. |
| `lib/pia-pilot-message.mjs` | Wortlaut von Pias Teams-Aufträgen. |
| `scripts/pia-thread-activity.mjs` | Prüft, ob Pia am richtigen Beitrag mit „Erledigt“ oder 👍 geantwortet hat. |
| `lib/pia-pilot-store.mjs` | Speichert die Freigabe, die Zuordnung zu Microsoft und den bestätigten Bearbeitungsstand. |
| `app/api/pia-pilot/` und `app/api/pia-pilot-sync/` | Schnittstellen für die Freigabe im Leitstand und den Abgleich. |
| `betrieb/pia-prueflauf.json` | Separat exportierter Auftrag mit Zeitplan und Zeitzone des aktiven automatischen Prüflaufs. |
| `README.md`, `package.json`, `tests/` | Technischer Einstieg, Abhängigkeiten und Tests. |

## Lokal prüfen

Das Archiv entpacken und im Projektordner mit Node.js ab 22.13 ausführen.

```sh
node --test tests/*.test.mjs
```

Für die Webanwendung beschreibt die README die Installation und den lokalen Start. Für den Betrieb mit Microsoft 365 werden die eingerichteten Verbindungen und Berechtigungen für Teams, Planner und Outlook benötigt. Der Prüflauf in `betrieb/` ist als Konfiguration exportiert.

Der Direktlink im bestehenden Pilottermin wurde in Outlook ergänzt. Die veröffentlichte Vorlage für neue Einladungen verwendet einen kurzen Hinweis auf den Teams-Kanal.

Die versionierten Quelldateien sind unverändert. Vier historische Bildschirmfotos aus `docs/` sind im Quellcodeexport ausgelassen.
