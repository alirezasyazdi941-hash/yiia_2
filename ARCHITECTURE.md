# YIIA v0.1 — Technical Architecture

## Directory Map

```text
/index.html
/css/
  tokens.css          # Jet Black design tokens, typography, RTL variables
  layout.css          # Persistent desktop rail, sticky header, grids
  components.css      # Panels, forms, zero-pill metadata, SVG graph, modals
  responsive.css      # Mobile-first breakpoints & iPhone Safari safe areas
/js/
  app.js              # ES Module bootstrapper & lazy view loader
  router.js           # Hash-based SPA router
  state.js            # Pub/sub store, IndexedDB hydration, localStorage prefs
  database.js         # IndexedDB CRUD, local search, backup/restore
  seed.js             # Labeled sample dataset (sampleData: true)
  i18n.js             # English LTR & Persian RTL dictionary
  security.js         # Sanitization, URL checks, prompt-injection scan, timeout fetch
  pwa.js              # Service worker registration, install prompt, online monitor
  /search/providers.js
  /reader/documentReader.js
  /adapters/yazdiLmAdapter.js
  /agent/researchAgent.js
  /knowledge/graphModel.js
  /evidence/evidenceModel.js
  /ui/
    icons.js
    toast.js
    /views/
      intelligenceView.js
      searchView.js
      agentView.js
      explorerView.js
      evidenceView.js
      libraryView.js
      activityView.js
      settingsView.js
/public/
  manifest.webmanifest
  sw.js
  icon.svg
  pwa-192x192.png
  pwa-512x512.png
  pwa-maskable-512x512.png
  apple-touch-icon.png
```

## Claim Schema

```json
{
  "id": "clm-unique-id",
  "subject": "Router z-loss",
  "predicate": "reduces",
  "object": "logit divergence spikes",
  "source_id": "src-sample-001",
  "evidence_text": "Exact passage excerpt",
  "document_date": "2026-01-14",
  "retrieved_at": "2026-12-20T09:15:00.000Z",
  "confidence": 0.72,
  "verification_status": "SUPPORTED"
}
```
