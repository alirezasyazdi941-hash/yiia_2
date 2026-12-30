/* YIIA — Model-Independent YazdiLMAdapter Interface
 * Deterministic local mock implementation explicitly reports realModelConnected: false.
 */

import { fetchWithTimeout, safeId, sanitizeUrl } from './security.js';

export const YAZDI_LM_SCHEMA_VERSION = 'yiia.lm-adapter.v0.1';

export class YazdiLMAdapter {
  constructor(name, { isMock = true } = {}) {
    this.name = name;
    this.isMock = isMock;
  }

  async analyzeIntent() { throw new Error('Not implemented'); }
  async generateQueries() { throw new Error('Not implemented'); }
  async evaluateRelevance() { throw new Error('Not implemented'); }
  async extractClaims() { throw new Error('Not implemented'); }
  async analyzeEvidence() { throw new Error('Not implemented'); }
  async detectConflicts() { throw new Error('Not implemented'); }
  async synthesizeAnswer() { throw new Error('Not implemented'); }
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'on', 'with', 'is', 'are', 'does', 'do', 'how', 'why', 'what', 'when', 'where', 'can', 'by', 'from', 'at', 'as', 'that', 'this', 'into', 'without',
  'آیا', 'در', 'از', 'به', 'با', 'و', 'که', 'است', 'را', 'یک', 'این', 'آن', 'برای', 'چگونه', 'چرا', 'چه', 'می'
]);

function extractKeywords(text) {
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(tokens)).slice(0, 8);
}

export class DeterministicMockYazdiLM extends YazdiLMAdapter {
  constructor() {
    super('DeterministicMockYazdiLM (LOCAL MOCK)', { isMock: true });
  }

  async analyzeIntent({ question }) {
    const q = String(question || '').trim();
    const isComparative = /\b(vs|versus|compare|better|tradeoff|without|difference)\b|مقایسه|تفاوت/i.test(q);
    const isCausal = /\b(why|cause|effect|stabilize|improve|reduce|prevent)\b|چرا|اثر|باعث/i.test(q);
    const isPersian = /[\u0600-\u06FF]/.test(q);
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      intentType: isComparative ? 'comparative_evaluation' : isCausal ? 'causal_inquiry' : 'factual_survey',
      language: isPersian ? 'fa' : 'en',
      keywords: extractKeywords(q)
    };
  }

  async generateQueries({ question, intent }) {
    const kw = intent?.keywords?.length ? intent.keywords : extractKeywords(question);
    const primary = kw.slice(0, 4).join(' ') || String(question || '').trim();
    const queries = [primary];
    if (kw.length >= 2) {
      queries.push(`${kw.slice(0, 2).join(' ')} benchmark evidence`);
      queries.push(`${kw.slice(0, 3).join(' ')} contradiction limitations`);
    }
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      queries: Array.from(new Set(queries)).filter(Boolean)
    };
  }

  async evaluateRelevance({ question, results }) {
    const kw = extractKeywords(question);
    const ranked = (results || []).map((r) => {
      const hay = `${r.title} ${r.snippet} ${r.domain}`.toLowerCase();
      const hits = kw.filter((k) => hay.includes(k)).length;
      const score = kw.length > 0 ? Number((hits / kw.length).toFixed(2)) : r.relevanceScore ?? 0.3;
      return { ...r, relevanceScore: score };
    });
    ranked.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      ranked
    };
  }

  async extractClaims({ source }) {
    const text = String(source?.normalizedContent || source?.snippet || '').trim();
    if (!text) return { schema: YAZDI_LM_SCHEMA_VERSION, realModelConnected: false, claims: [] };

    const sentences = text
      .split(/(?<=[.!?؟])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 28)
      .slice(0, 2);

    const claims = sentences.map((sentence) => {
      const relMatch = sentence.match(/\b(reduces|lowers|improves|increases|eliminates|degrades|supports|requires|blocks|prevents)\b/i);
      const predicate = relMatch ? relMatch[1].toLowerCase() : 'states_about';
      const parts = relMatch ? sentence.split(relMatch[0]) : [source.title || 'Document', sentence];
      const subject = (parts[0] || source.title || 'Entity').trim().replace(/^[,;:\s]+/, '').split(/\s+/).slice(-5).join(' ');
      const object = (parts[1] || sentence).trim().split(/\s+/).slice(0, 6).join(' ').replace(/[.,;:]$/, '');
      return {
        id: safeId('clm'),
        subject: subject || 'Unknown subject',
        predicate,
        object: object || 'unspecified finding',
        source_id: source.id || 'unlinked',
        evidence_text: sentence.slice(0, 320),
        document_date: source.publishedAt || null,
        retrieved_at: new Date().toISOString(),
        confidence: null,
        verification_status: 'UNVERIFIED',
        supporting_source_ids: source.id ? [source.id] : [],
        contradicting_source_ids: [],
        sampleData: Boolean(source.sampleData)
      };
    });

    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      claims
    };
  }

  async analyzeEvidence({ claims, sources }) {
    const byId = new Map((sources || []).map((s) => [s.id, s]));
    const assessments = (claims || []).map((c) => {
      const src = byId.get(c.source_id);
      const isSyndicated = Boolean(src?.isSyndicated);
      return {
        claimId: c.id,
        independentSource: !isSyndicated,
        hasDate: Boolean(c.document_date),
        suggestedStatus: isSyndicated ? 'INSUFFICIENT_EVIDENCE' : 'UNVERIFIED',
        rationale: isSyndicated
          ? 'Associated source is marked as syndicated/mirrored; independent verification required.'
          : 'Extracted deterministically. Requires human or verified multi-source inspection before marking SUPPORTED.'
      };
    });
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      assessments
    };
  }

  async detectConflicts({ claims }) {
    const conflicts = [];
    const negPredicates = new Set(['eliminates', 'prevents', 'blocks', 'does_not_establish']);
    for (let i = 0; i < claims.length; i++) {
      for (let j = i + 1; j < claims.length; j++) {
        const a = claims[i];
        const b = claims[j];
        const sameDomain =
          String(a.subject).toLowerCase().includes('router') &&
          String(b.subject).toLowerCase().includes('router');
        const polarityClash =
          (negPredicates.has(a.predicate) && !negPredicates.has(b.predicate)) ||
          (negPredicates.has(b.predicate) && !negPredicates.has(a.predicate));
        if (sameDomain && polarityClash) {
          conflicts.push({
            claimA: a.id,
            claimB: b.id,
            reason: 'Opposite polarity predicates detected on overlapping subject terms (deterministic lexical check).'
          });
        }
      }
    }
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      conflicts
    };
  }

  async synthesizeAnswer({ question, claims, conflicts, isDemoSearch }) {
    const summaryLines = [
      `Deterministic local synthesis for: "${question}"`,
      `Sources inspected: ${new Set(claims.map((c) => c.source_id)).size}; candidate claims extracted: ${claims.length}; lexical conflicts flagged: ${conflicts.length}.`
    ];
    if (isDemoSearch) {
      summaryLines.push('No live Internet provider or external Yazdi LM endpoint was connected. Results are strictly sample/local.');
    }
    return {
      schema: YAZDI_LM_SCHEMA_VERSION,
      realModelConnected: false,
      summary: summaryLines.join(' '),
      followUpNeeded: true
    };
  }
}

export class HttpYazdiLMAdapter extends YazdiLMAdapter {
  constructor(endpoint, timeoutMs = 10000) {
    super('HttpYazdiLMAdapter', { isMock: false });
    this.endpoint = endpoint;
    this.timeoutMs = timeoutMs;
  }

  async call(method, payload) {
    if (!sanitizeUrl(this.endpoint)) {
      throw new Error('Invalid Yazdi LM endpoint URL. Use https:// or http:// pointing to your model gateway.');
    }
    const res = await fetchWithTimeout(
      this.endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schema: YAZDI_LM_SCHEMA_VERSION,
          method,
          payload
        })
      },
      this.timeoutMs
    );
    if (!res.ok) {
      throw new Error(`Yazdi LM endpoint returned HTTP ${res.status}.`);
    }
    return res.json();
  }

  analyzeIntent(payload) { return this.call('analyzeIntent', payload); }
  generateQueries(payload) { return this.call('generateQueries', payload); }
  evaluateRelevance(payload) { return this.call('evaluateRelevance', payload); }
  extractClaims(payload) { return this.call('extractClaims', payload); }
  analyzeEvidence(payload) { return this.call('analyzeEvidence', payload); }
  detectConflicts(payload) { return this.call('detectConflicts', payload); }
  synthesizeAnswer(payload) { return this.call('synthesizeAnswer', payload); }
}
