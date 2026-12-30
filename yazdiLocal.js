/* YIIA — Alireza Yazdi LM running on this device (llm-worker.js + alireza-yazdi-mini).
 * Retrieval, claim extraction and evidence checks are deterministic. The neural model only drafts an answer. */

import { DeterministicMockYazdiLM, YAZDI_LM_SCHEMA_VERSION } from './yazdiLmAdapter.js';
import { bm25, rankOf, tokenize, normalizeFa } from './textrank.js';
import { safeId } from './security.js';

let worker = null;
let ready = null;
let nextId = 0;
const pending = new Map();

function stop(error) {
  worker?.terminate();
  worker = null;
  ready = null;
  for (const p of pending.values()) p.reject(error);
  pending.clear();
}

function call(message, timeoutMs = 90000) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => stop(new Error('Model timed out')), timeoutMs);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); }
    });
    worker.postMessage({ ...message, id });
  });
}

export function loadYazdiModel() {
  if (!ready) {
    ready = (async () => {
      const get = async (file) => {
        const res = await fetch(`./${file}`);
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res;
      };
      const meta = await (await get('alireza-yazdi-mini.json')).json();
      const buf = await (await get('alireza-yazdi-mini.bin')).arrayBuffer();
      worker = new Worker('./llm-worker.js');
      worker.onmessage = ({ data }) => {
        if (data.partial !== undefined) return;
        const p = pending.get(data.id);
        if (!p) return;
        pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error));
        else p.resolve(data);
      };
      worker.onerror = () => stop(new Error('Model worker failed'));
      await call({ cmd: 'load', meta, buf, maxCtx: 768 });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

// Tested settings: the model answers best from the question alone (no source text, no copy mechanism).
export async function generateAnswer(question) {
  await loadYazdiModel();
  const out = await call({ cmd: 'gen', prompt: `پرسش: ${question}\nپاسخ:`, max: 100, temp: 0, mem: '', lam: 0, maxCtx: 768 });
  return String(out.text || '').trim();
}

export function splitSentences(text) {
  return String(text || '').split(/(?<=[.!?؟])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 20);
}

/** پاسخی که هیچ واژهٔ محتوایی پرسش را ندارد، بی‌ربط فرض می‌شود. */
export function isOnTopic(question, answer) {
  const asked = new Set(tokenize(question).filter((w) => !['چیست', 'کجاست', 'کیست', 'چیه', 'چگونه', 'چرا'].includes(w)));
  return tokenize(answer).some((w) => asked.has(w));
}

export class LocalYazdiLM extends DeterministicMockYazdiLM {
  constructor({ generate = generateAnswer } = {}) {
    super();
    this.name = 'Alireza Yazdi LM (on-device)';
    this.isMock = false;
    this.generate = generate;
    this.question = '';
  }

  async analyzeIntent(payload) {
    const base = await super.analyzeIntent(payload);
    this.question = String(payload.question || '').trim();
    return { ...base, keywords: [...new Set(tokenize(this.question))].slice(0, 8) };
  }

  async generateQueries({ question, intent }) {
    const q = String(question || '').replace(/[?؟]/g, '').trim();
    const keywords = (intent?.keywords || []).slice(0, 5).join(' ');
    return { schema: YAZDI_LM_SCHEMA_VERSION, queries: [...new Set([q, keywords].filter(Boolean))] };
  }

  async evaluateRelevance({ question, results }) {
    const scores = bm25(question, results.map((r) => `${r.title} ${r.snippet}`));
    const ranked = results.map((r, i) => ({ ...r, relevanceScore: scores[i] })).sort((a, b) => b.relevanceScore - a.relevanceScore);
    return { schema: YAZDI_LM_SCHEMA_VERSION, ranked };
  }

  async extractClaims({ source }) {
    const sentences = splitSentences(source?.normalizedContent || source?.snippet);
    // عنوان منبع هم در تطبیق دخیل است؛ خود جملهٔ شاهد دست‌نخورده می‌ماند.
    const best = rankOf(bm25(this.question, sentences.map((s) => `${source.title || ''} ${s}`))).slice(0, 2);
    const claims = best.map((i) => ({
      id: safeId('clm'),
      subject: source.title || 'Document',
      predicate: 'states_about',
      object: sentences[i].split(/\s+/).slice(0, 8).join(' '),
      source_id: source.id || 'unlinked',
      evidence_text: sentences[i].slice(0, 320),
      document_date: source.publishedAt || null,
      retrieved_at: new Date().toISOString(),
      confidence: null,
      verification_status: 'UNVERIFIED',
      supporting_source_ids: source.id ? [source.id] : [],
      contradicting_source_ids: [],
      sampleData: Boolean(source.sampleData)
    }));
    return { schema: YAZDI_LM_SCHEMA_VERSION, claims };
  }

  async synthesizeAnswer({ question, claims }) {
    const fa = /[\u0600-\u06FF]/.test(question);
    const result = (summary, used) => ({ schema: YAZDI_LM_SCHEMA_VERSION, realModelConnected: used, summary, followUpNeeded: true });
    const scores = bm25(question, claims.map((c) => `${c.subject} ${c.evidence_text}`));
    const seen = new Set();
    const top = rankOf(scores).map((i) => claims[i]).filter((c) => {
      const key = normalizeFa(c.evidence_text);
      return seen.has(key) ? false : seen.add(key);
    }).slice(0, 4);

    if (!top.length) {
      return result(fa ? 'نمی‌دانم: در منابع بازیابی‌شده جملهٔ مرتبطی پیدا نشد.' : 'I do not know: no relevant sentence was found in the retrieved sources.', false);
    }

    const evidence = top.map((c, i) => `[${i + 1}] ${c.evidence_text} — ${c.subject}`).join('\n');
    const head = fa ? 'شواهد از منابع (نقل مستقیم):' : 'Evidence from sources (verbatim):';
    let draft = '';
    let used = false;
    // مدل فارسی آموزش دیده است.
    if (fa) {
      try {
        const answer = await this.generate(question);
        used = true;
        draft = answer && isOnTopic(question, answer)
          ? `\n\nپاسخ Yazdi LM از حافظهٔ خود مدل (بدون استناد؛ بررسی کنید):\n${answer}`
          : '\n\nYazdi LM برای این پرسش پاسخ مرتبطی نداشت.';
      } catch (err) {
        draft = `\n\nمدل Yazdi LM اجرا نشد: ${err.message}`;
      }
    }
    return result(`${head}\n${evidence}${draft}`, used);
  }
}
