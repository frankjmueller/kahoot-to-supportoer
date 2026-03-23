# Kahoot → SupportOER

Browser-Extension zum Importieren von Kahoot-Quizzen in [SupportOER](https://github.com/frankjmueller/oer-prototype).

## Features

- Erkennt automatisch Quizze auf `create.kahoot.it`
- Importiert alle Fragetypen (Multiple Choice, Wahr/Falsch, Texteingabe, Puzzle, Umfrage, Schieberegler, Wortwolke)
- Ein-Klick-Import in jede SupportOER-Instanz
- Kein Login im Plugin nötig — nutzt die bestehende SupportOER-Session

## Installation (Entwicklermodus)

1. Repository klonen:
   ```bash
   git clone https://github.com/frankjmueller/kahoot-to-supportoer.git
   ```

2. Chrome: `chrome://extensions` öffnen → **Entwicklermodus** aktivieren → **Entpackte Erweiterung laden** → den Ordner auswählen

3. Firefox: `about:debugging#/runtime/this-firefox` → **Temporäres Add-on laden** → `manifest.json` auswählen

## Benutzung

1. **SupportOER-Instanz verbinden:** Im Plugin-Popup die URL eingeben (z.B. `https://bremen3.wintermeyer.de`)
2. **Quiz auf Kahoot öffnen:** Navigiere zu einem Quiz auf `create.kahoot.it` — das Plugin erkennt es automatisch
3. **Importieren:** Klicke auf **"An SupportOER senden"** — ein neuer Tab öffnet sich mit der Import-Vorschau
4. **Bestätigen:** In SupportOER die Vorschau prüfen und den Import bestätigen

## Architektur

```
┌──────────────────┐    postMessage     ┌──────────────────┐
│  Kahoot-Seite    │ ──── scrape ────→  │  Extension       │
│  (Content Script)│                     │  (Background +   │
└──────────────────┘                     │   Popup)         │
                                         └────────┬─────────┘
                                                   │ öffnet Tab +
                                                   │ postMessage
                                         ┌─────────▼─────────┐
                                         │  SupportOER        │
                                         │  /quiz-import      │
                                         │  (Bridge Script)   │
                                         └────────────────────┘
```

### Dateien

| Datei | Beschreibung |
|-------|-------------|
| `manifest.json` | Chrome Manifest V3 Konfiguration |
| `background/service-worker.js` | Zustandsverwaltung, Tab-Steuerung |
| `content/kahoot-scraper.js` | Scraping auf `create.kahoot.it` (API-Intercept + DOM-Fallback) |
| `content/supportoer-bridge.js` | postMessage-Brücke auf SupportOER-Seiten |
| `popup/popup.html` + `popup.js` | Popup-UI für Instanz-Verbindung und Import |

### postMessage-Protokoll

Extension → SupportOER:
```json
{
  "type": "SOER_QUIZ_IMPORT",
  "version": 1,
  "payload": {
    "source": "kahoot",
    "sourceId": "kahoot-uuid",
    "title": "Quiz-Titel",
    "questions": [{ "kahootType": "quiz", "question": "...", "choices": [...], "time": 20000 }],
    "metadata": { "originalUrl": "...", "questionCount": 10 }
  }
}
```

SupportOER → Extension (Bestätigung):
```json
{
  "type": "SOER_QUIZ_IMPORT_ACK",
  "status": "saved",
  "quizId": "kahoot-abc123"
}
```

## Fragetyp-Mapping

| Kahoot | SupportOER | Hinweis |
|--------|-----------|---------|
| Quiz (1 richtig) | multiChoice | Direkte Zuordnung |
| Quiz (mehrere richtig) | multiSelect | Automatische Erkennung |
| Wahr/Falsch | trueFalse | |
| Texteingabe | typeAnswer | |
| Puzzle | puzzle | Sortieraufgabe |
| Umfrage | poll | Keine richtige Antwort |
| Schieberegler | slider | Min/Max/Korrekt |
| Wortwolke | wordCloud | |
| Offene Frage | openEnded | |

## Lizenz

MIT — Prof. Dr. Frank J. Müller, Universität Bremen
