# Pia als Test-Betriebsleiterin – Vorbereitung 09.11.2026

Status: Voraussetzungen geprüft, Pilot spezifiziert, noch nicht aktiviert oder versendet.

## Verifiziert
- Pia Schweighofer, p.schweighofer@schweighofer.de, Entra-ID ef5f794b-6fc0-44f0-ab27-fe5ec635ba2c: eindeutig aufgelöst, internes aktives Mitglied.
- Entra-Lizenzansicht: Microsoft 365 Business Standard aktiv; Planner, Teams und Exchange Online Plan 1 eingeschaltet. Kein zusätzlicher Lizenzkauf aus dieser Prüfung ableitbar.
- Zwölf Gruppenmitgliedschaften, darunter CEO HON/HOS/EBO/EBW/FHN/FHS, CEO Buchhaltung, CEO McDonalds EBO und Info-System. Keine Mitgliedschaft in CEO E-Mails, dem fest verdrahteten aktuellen Bridge-Ziel.
- Kalenderverbindung liefert Martins Kalender, keinen Pia-Kalender. Direkte Schreibdelegation an Pia ist nicht nachgewiesen. Einladungsweg über Martins Kalender vorsehen.
- Native Agent-Werkzeuge für Planner-Schreibaktionen und Outlook-Ereignisse vorhanden. Das belegt keine entsprechende Berechtigung des gehosteten Leitstands.
- Leitstand v14 weiterhin nur Martin-Aufgaben; Empfängerwahl, Termineinladung und Status-/Kommunikationsrücklauf fehlen technisch. Die vorhandene eindeutige Reservierung und Verifikation erhalten.
- Microsoft-Risikobericht: Zustand „Gefährdet“, Risikostufe „Keine“, letzte Aktualisierung 03.09.2025 07:43. Widersprüchlicher/alter Befund, kein Nachweis eines aktuellen Einbruchs. Nicht als sicher bestätigen oder Risiko verwerfen ohne Untersuchung.

## Zielkonfiguration (noch anzulegen)
- Separater privater Basisplan „TEST – Leitstand Pilot“, ausschließlich Martin und Pia; keine echten Betriebsdaten übernehmen.
- Rolle im Leitstand: „Pia Schweighofer – Test-Betriebsleitung“, Betrieb „TEST“. Keine Umleitung echter Betriebsaufträge.
- Empfänger serverseitig über Pias verifizierte Entra-ID erlauben, niemals frei über ungeprüfte E-Mail-Texte.
- Martin behält alleinigen Zugang zum CEO-Leitstand. Pia bearbeitet ihre Aufgabe in Planner und beantwortet Einladungen in Outlook. Ihr Zugang zum vollständigen CEO-Leitstand ist für den Pilot nicht erforderlich.
- Bestehende produktive CEO-Gruppenmitgliedschaften unverändert lassen.

## Bedienung und technische Umsetzung
Ein Formular: Arbeitsauftrag, Betrieb/Empfänger, Erledigen bis. Optional „Zusätzlich Termin vereinbaren“ mit Datum, Uhrzeit, Dauer, Zeitzone Europe/Berlin. Fälligkeit alleine erzeugt keinen Termin.
Vor Versand kompakte Zusammenfassung mit Pia, Auftrag und optionaler Einladung; Aktionsnamen „Aufgabe an Pia übergeben“ bzw. „Aufgabe übergeben und Pia einladen“.
Plan/Bucket und Empfänger im Server/Flow fest erlauben; nicht aus Browserfeldern vertrauen. Kalenderverbindung separat authentifizieren und vor Freigabe testen.
Aufgabe und Termin getrennt reservieren, Kennungen speichern und unabhängig zurücklesen. Teilfehler sichtbar anzeigen; nie komplette Übergabe wiederholen, wenn nur Termineinladung fehlgeschlagen ist.
Termineinladung aus Martins Kalender; keine direkten Einträge in Pias Kalender ohne gesondert geprüfte Delegation. Annahme/Ablehnung getrennt vom Aufgabenstatus zeigen.
Rückfragen über genau einen vereinbarten Kanal (für ersten Pilot bestehender Teams-Chat oder verknüpfter Aufgabenkommentar); Rücklauf in Leitstand muss erst implementiert und überprüft werden. Keine bloße Versandbestätigung als Zustellung/Lesebestätigung ausgeben.

## Konkreter erster Testauftrag
Titel: TEST – Lieferung prüfen
Text: Dies ist ein Funktionstest. Bitte bestätigen Sie den Eingang, stellen Sie eine kurze Rückfrage und markieren Sie die Aufgabe anschließend als erledigt. Es ist keine reale Lieferung zu prüfen.
Empfänger: ausschließlich Pia. Fälligkeit beim Start wählen, nicht als veraltetes festes Datum speichern.
Optionaler Termin: TEST – Rücksprache zur Lieferung, 15 Minuten; tatsächlichen Zeitpunkt beim Start festlegen.

## Abnahme
1. Ohne ausdrückliche Übergabe keine Aufgabe, Einladung oder Nachricht.
2. Ein Klick erzeugt genau eine Aufgabe mit Pia als alleiniger Verantwortlicher; Titel, Text, Fälligkeit und Plan zurücklesen.
3. Doppelklick, Reload und verlorene Antwort erzeugen keine Dublette.
4. Option aus: kein Kalendereintrag. Option an: genau eine Einladung an Pia, Kennung und Uhrzeit zurückgelesen.
5. Pia bestätigt tatsächliche Sichtbarkeit in ihrem eigenen Konto; ihre Antworten nicht simulieren.
6. Rückfrage, Martins Antwort und Pias Erledigung erscheinen nachvollziehbar am gleichen Vorgang, nachdem Rücklauf implementiert wurde.
7. Teilfehler führen zu konkreter Fehlermeldung, nicht zu pauschalem „erfolgreich“.

## Offene Zugriffe und Entscheidungen
- Kein pauschaler Admin-Consent erforderlich/angefordert. Martins bestehende Adminsitzung funktioniert.
- Testgruppe/Plan noch nicht angelegt. Zugang nur zu synthetischen Testdaten; keine Erweiterung auf echte CEO-Daten erforderlich.
- Outlook-Verbindung im Bridge-Flow fehlt. Falls Microsoft beim Hinzufügen Zustimmung fordert, genaue Berechtigungen vorlegen; keine tenantweiten Graph-Schreibrechte vorsorglich erteilen.
- Pias tatsächliche Anmeldung und Annahme/Rückmeldung können nur Pia bestätigen; bisher nicht getestet.
- Risikohinweis getrennt aufklären; kein Kennwortwechsel, Session-Widerruf oder Sicherheitsfreigabe vorgenommen.

Es wurden keine Testaufgabe, Nachricht oder Einladung an Pia gesendet, keine Lizenz gekauft und keine Mitgliedschaft geändert.
