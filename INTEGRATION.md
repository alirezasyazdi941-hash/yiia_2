# YIIA v0.1 — External Search & Yazdi LM Integration Guide

## Security Rule

Never store third-party API keys inside browser JavaScript, HTML, or `localStorage`. All authenticated providers (Brave Search, Exa, Tavily, or a private Yazdi LM model gateway) must sit behind a server-side HTTP proxy you control.

## 1. Search Proxy Contract (`HttpSearchAdapter`)

`POST <externalSearchEndpoint>`

Request payload:

```json
{
  "vendor": "brave",
  "query": "sparse mixture of experts router z-loss",
  "page": 1,
  "pageSize": 10,
  "filters": {
    "domain": null,
    "language": "en",
    "publishedAfter": "2025-01-01"
  }
}
```

Expected JSON response:

```json
{
  "total": 42,
  "results": [
    {
      "title": "Document Title",
      "url": "https://example.org/paper",
      "domain": "example.org",
      "snippet": "Concise excerpt",
      "publishedAt": "2026-01-14",
      "retrievedAt": "2026-12-30T08:00:00.000Z",
      "provider": "brave",
      "relevanceScore": 0.87,
      "retrievalStatus": "fetched_live",
      "language": "en"
    }
  ]
}
```

## 2. Yazdi LM Adapter Contract (`HttpYazdiLMAdapter`)

Schema version: `yiia.lm-adapter.v0.1`

`POST <yazdiLmEndpoint>`

Request envelope:

```json
{
  "schema": "yiia.lm-adapter.v0.1",
  "method": "analyzeIntent | generateQueries | evaluateRelevance | extractClaims | analyzeEvidence | detectConflicts | synthesizeAnswer",
  "payload": {}
}
```

Each method returns a JSON object conforming to the structures implemented in `./yazdiLmAdapter.js`.
