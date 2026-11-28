# Status – Highway communication

Stand: 28.11.2026 · Legende: ✅ bestätigt · ❌ fehlgeschlagen/offen · 🔨 in Arbeit

## Highway Infos
| Punkt | Status | Nachweis / Bemerkung |
|---|---|---|
| Ende-zu-Ende-Zustellung der Pilot-Meldungen | ❌ | nicht bestätigt |
| Funktion der Flows | ❌ | nur teilweise nachgewiesen; EBO hatte OneNote-Synchronisationsstörung |
| SSL | ❌ | offen |
| Android-Tests | ❌ | offen |
| Rollout auf die Geräte | ❌ | offen; folgt nach erfolgreichem Pia-Pilot (Vermutung, kein Termin) |

## CEO-Leitstand

> ❌ **Außer Betrieb** seit Kündigung des ChatGPT-Kontos (gemeldet 28.11.2026). Neuaufbau unabhängig von ChatGPT erforderlich.

| Punkt | Status | Nachweis / Bemerkung |
|---|---|---|
| Quellcode v21 (ChatGPT Sites, Stand 21.11.2026) im Repo | ✅ | aus Google Drive „Highway-Infos_Quellcode_v21.zip“ nach `leitstand/` übernommen |
| Mitgelieferte Tests (`node --test tests/*.test.mjs`) | ✅ | 17 von 17 bestanden am 28.11.2026 (Node 22) |
| Build und Betrieb außerhalb von ChatGPT Sites | ❌ | ungeprüft; Code ist an ChatGPT Sites / Cloudflare gebunden |
| Neuere Version als v21 in ChatGPT | ❌ | ungeprüft; Martin sieht nach |
| „CEO-Leitstand-Quellcode-Rekonstruktion.zip“ (von ChatGPT, 28.11.2026) | ❌ | laut eigener README **nicht** der Originalcode, sondern Demo (ca. 200 Zeilen, Browser-Speicher, keine M365-Anbindung); nicht übernommen |

### M365-Anbindung im Original v21 (Codeprüfung 28.11.2026)
| Teil | Status | Nachweis / Bemerkung |
|---|---|---|
| Anmeldung am Leitstand | ❌ | über ChatGPT-Konto (`app/chatgpt-auth.ts`), außerhalb von ChatGPT Sites nicht nutzbar |
| Bridge zu Power Automate (Entra-App + Flow „CEO-Leitstand-Bridge – Pilot Martin“) | 🔨 | Code vorhanden (`lib/bridge-client.mjs`); laut TASK-HANDOFF Verbindungstest 200 OK, aber nur „connection_only“, keine Planner-Schreibzugriffe; Client-Secret läuft 08.05.2027 ab |
| Planner-Aufgaben, Teams-Beiträge, Outlook-Termine für Pia | ❌ | nicht im App-Code, sondern als ChatGPT-Aufgabe („Prüflauf“, `betrieb/pia-prueflauf.json`) mit ChatGPT-Microsoft-Connectors; fällt ohne ChatGPT weg |

## Berichtswesen
| Punkt | Status | Nachweis / Bemerkung |
|---|---|---|
| Ausbau gemeinsam mit Claude | ❌ | geplant |

## Sicherheit nach ChatGPT-Kündigung
| Punkt | Status | Bemerkung |
|---|---|---|
| Client-Secret der Entra-App „CEO-Leitstand-Bridge“ (Client ID d4b5e08b-…) widerrufen | ❌ | Secret lag in ChatGPT Sites, gültig bis 08.05.2027 |
| Power-Automate-Flow „CEO-Leitstand-Bridge – Pilot Martin“ ausschalten | ❌ | offen |
| Offene Pia-Pilotaufgaben in Planner/Teams sichten | ❌ | Prüflauf ist weggefallen |
| Daten des Leitstands (Vorgänge) gesichert? | ❌ | ungeprüft |

## Infrastruktur
| Punkt | Status | Nachweis / Bemerkung |
|---|---|---|
| GitHub-Repository angelegt | ✅ | fredi007gh/highway-communication, Klonen erfolgreich |
| Schreibzugriff für Claude (Push) | ❌ | Claude GitHub App noch nicht installiert |
