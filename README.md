# YIIA — Yazdi Internet Intelligence Agent (v0.1)

Browser-native Jet Black intelligence workstation built with **pure HTML5, CSS3, and Vanilla JavaScript (ES Modules)**. Designed as the external knowledge acquisition and research workbench for **Yazdi LM**.

## Core Principles

- **Zero mandatory build tools** — runs directly in any modern browser over HTTP/HTTPS with native ES Modules.
- **No fabricated live access** — `MockSearchProvider` and `DeterministicMockYazdiLM` are explicitly labeled `DEMO / NOT CONNECTED` and `LOCAL MOCK ADAPTER`.
- **Untrusted web data boundary** — HTML sanitization, URL scheme checks (`http:`/`https:` only), prompt-injection pattern detection, no `eval()`, no `new Function()`, and zero API secrets in browser storage.
- **Persistent local storage** — IndexedDB stores sources, claims, sessions, activity logs, and query history. `localStorage` stores lightweight preferences only.
- **Bilingual RTL/LTR** — Native English (LTR) and Persian (RTL, `Vazirmatn`) support via CSS logical properties.
- **PWA ready** — Web App Manifest, PNG icons (192x192, 512x512, maskable 512x512, 180x180 Apple touch icon), offline service worker shell, and in-app install UI.

## Running Standalone (Zero Build Tools)

Serve the directory over localhost using any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`. (ES Modules and Service Workers require HTTP/HTTPS rather than `file://`.)

For AI Studio / Vite environments, `npm run dev` and `npm run build` are also fully supported because `index.html` links `./*.css` and `./app.js` directly.

## Workspace Modules

1. **Intelligence** — Command center, honest connection matrix, live IndexedDB counts, recent sessions, and activity.
2. **Live Search** — Modular `SearchProvider` architecture, query history, URL normalization/deduplication, domain/language/date filters, pagination, and Save to Library.
3. **Research Agent** — 14-stage research workflow with transparent execution states (`completed`, `pending`, `failed`, `unavailable`) and structured JSON research package export.
4. **Knowledge Explorer** — Interactive lightweight SVG graph of entities, predicates, and source provenance with drag-pan, zoom, and focus mode.
5. **Evidence Lab** — Claim examination with 6 verification statuses (`UNVERIFIED`, `SUPPORTED`, `PARTIALLY_SUPPORTED`, `CONTRADICTED`, `OUTDATED`, `INSUFFICIENT_EVIDENCE`), duplicate detection, and independent vs. syndicated source counting.
6. **Source Library** — Full-text IndexedDB repository and 3-tab document reader (`Original Content`, `Normalized Content`, `Extracted Structure`) supporting local HTML/Markdown/Text/PDF import and CORS-aware remote URL fetching.
7. **Agent Activity** — Transparent append-only log filterable by module and session.
8. **Settings** — Language/direction toggle, Search & Yazdi LM HTTP proxy configuration, JSON backup/restore, dataset reset, and PWA installation.
