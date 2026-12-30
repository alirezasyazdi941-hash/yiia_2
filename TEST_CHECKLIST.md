# YIIA v0.1 — Acceptance Test Checklist

| # | Test | Implementation Status |
|---|------|----------------------|
| 1 | Application loads without build tools (pure HTML5/CSS3/ES Modules) | Pass — `index.html` imports native `./*.css` and `./app.js` |
| 2 | Navigation works across all 8 workspace modules | Pass — hash router + desktop rail + mobile drawer |
| 3 | Persian (RTL, Vazirmatn) and English (LTR) layouts work | Pass — CSS logical properties + instant toggle |
| 4 | Search demo provider returns clearly labeled sample results | Pass — `MockSearchProvider` flags `DEMO / NOT CONNECTED` |
| 5 | Search results can be filtered (domain, language, date) & paginated | Pass — plus tracking-param duplicate URL removal |
| 6 | Local documents (HTML, Markdown, Text, PDF) can be imported | Pass — `documentReader.js` separates original/normalized/structure |
| 7 | Imported documents persist after refresh | Pass — stored in IndexedDB (`yiia_intelligence_db`) |
| 8 | Research sessions can be created | Pass — via Intelligence home input or Research Agent view |
| 9 | 14-stage research workflow state is visible | Pass — `completed`, `pending`, `failed`, `unavailable` |
| 10 | Claims can be created and associated with sources | Pass — Evidence Lab modal + duplicate triple warning |
| 11 | Evidence status can be updated across all 6 statuses | Pass — persisted immediately to IndexedDB & activity log |
| 12 | Knowledge records can be searched & explored | Pass — SVG graph + relation filter + provenance inspector |
| 13 | JSON backup export and restore work | Pass — strict schema validation before IndexedDB restore |
| 14 | Failed network / CORS requests are handled honestly | Pass — `fetchWithTimeout` reports exact HTTP/CORS error |
| 15 | Disconnected services are never presented as connected | Pass — explicit `DEMO / NOT CONNECTED` & `LOCAL MOCK ADAPTER` |
