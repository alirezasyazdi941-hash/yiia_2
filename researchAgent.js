/* YIIA — 14-Stage Autonomous Research Agent Workflow
 * Reports real completed / pending / failed / unavailable states per stage.
 */

import { createActiveSearchProvider, deduplicateResults } from './providers.js';
import { createActiveLmAdapter } from './lmFactory.js';
import { rrf } from './textrank.js';
import { safeId } from './security.js';
import { store } from './state.js';

export async function runResearchSession(question, { onProgress, signal } = {}) {
  const cleanQuestion = String(question || '').trim();
  if (!cleanQuestion) {
    throw new Error('Research question cannot be empty.');
  }

  const provider = createActiveSearchProvider(store.prefs, { sources: store.sources });
  const lm = createActiveLmAdapter(store.prefs);
  const sessionId = safeId('ses');
  const now = new Date().toISOString();

  const stages = Array.from({ length: 14 }, (_, idx) => ({
    step: idx + 1,
    status: 'pending',
    detail: 'Waiting to run.'
  }));

  const session = {
    id: sessionId,
    question: cleanQuestion,
    createdAt: now,
    updatedAt: now,
    provider: provider.displayName,
    lmAdapter: lm.name,
    status: 'running',
    sampleData: provider.mode === 'demo',
    subqueries: [],
    stages,
    package: null
  };

  const setStage = (step, status, detail) => {
    const s = stages[step - 1];
    s.status = status;
    s.detail = detail;
    session.updatedAt = new Date().toISOString();
    if (onProgress) onProgress(structuredClone(session));
  };

  const log = (eventType, operation, input, outputSummary, status = 'completed', error = null) =>
    store.logActivity({
      module: 'agent',
      eventType,
      sessionId,
      operation,
      input,
      outputSummary,
      status,
      error
    });

  await store.saveSession(session);
  await log('SESSION_CREATED', 'runResearchSession()', cleanQuestion, `Started with ${provider.displayName} and ${lm.name}.`, provider.mode === 'demo' ? 'sample' : 'completed');

  try {
    // 1. Receive question
    setStage(1, 'completed', `Captured inquiry (${cleanQuestion.length} chars).`);

    // 2. Analyze research intent
    const intent = await lm.analyzeIntent({ question: cleanQuestion });
    setStage(2, 'completed', `Intent: ${intent.intentType || 'survey'} · Language: ${intent.language || 'en'} · Terms: ${(intent.keywords || []).slice(0, 4).join(', ')}`);

    // 3. Decompose into subqueries
    const qResp = await lm.generateQueries({ question: cleanQuestion, intent });
    session.subqueries = Array.isArray(qResp.queries) ? qResp.queries : [cleanQuestion];
    setStage(3, 'completed', `Decomposed into ${session.subqueries.length} subqueries.`);

    // 4. Generate search strategies
    const strategyDesc = `Provider: ${provider.displayName} · Mode: ${{ demo: 'local sample corpus', fusion: 'federated web search + RRF' }[provider.mode] || 'external HTTP proxy'} · Timeout: ${store.prefs.requestTimeoutMs} ms`;
    setStage(4, 'completed', strategyDesc);

    // 5. Retrieve results from available provider
    let allRaw = [];
    const rankedLists = [];
    let failedQueries = 0;
    for (const sq of session.subqueries) {
      try {
        const res = await provider.search(sq, { page: 1, pageSize: 5, signal });
        allRaw.push(...res.results);
        rankedLists.push(res.results);
        await log(
          'SUBQUERY_EXECUTED',
          `${provider.displayName}.search()`,
          sq,
          `${res.results.length} records returned (${res.isDemo ? 'DEMO sample' : 'proxy response'}).`,
          res.isDemo ? 'sample' : 'completed'
        );
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        failedQueries += 1;
        await log('SUBQUERY_FAILED', `${provider.displayName}.search()`, sq, 'Retrieval failed.', 'failed', err.message);
      }
    }

    if (allRaw.length === 0 && failedQueries > 0) {
      setStage(5, 'failed', `All ${failedQueries} provider requests failed. Check endpoint settings or network access.`);
    } else if (provider.mode === 'demo') {
      setStage(5, 'completed', `MockSearchProvider returned ${allRaw.length} sample entries (no live Internet access used).`);
    } else {
      setStage(5, 'completed', `Retrieved ${allRaw.length} records (${failedQueries} failed subqueries).`);
    }

    // 6. Rank and deduplicate results
    const { unique, duplicatesRemoved } = deduplicateResults(allRaw);
    let ranked;
    if (provider.mode === 'fusion') {
      // Keep the fused ranking across subqueries instead of the mock re-ranker.
      const scores = rrf(rankedLists.map((list) => list.map((r) => r.normalizedKey)));
      ranked = [...unique].sort((a, b) => scores.get(b.normalizedKey) - scores.get(a.normalizedKey));
    } else {
      const rankedResp = await lm.evaluateRelevance({ question: cleanQuestion, results: unique });
      ranked = Array.isArray(rankedResp.ranked) ? rankedResp.ranked : unique;
    }
    setStage(6, 'completed', `${ranked.length} unique URLs kept; ${duplicatesRemoved} duplicate URLs removed.`);

    // 7. Select relevant documents
    const selectedDocs = ranked.slice(0, 3);
    if (selectedDocs.length === 0) {
      setStage(7, 'unavailable', 'No documents matched the active provider corpus.');
    } else {
      setStage(7, 'completed', `Selected ${selectedDocs.length} top-ranked records for inspection.`);
    }

    // 8. Read accessible content (matches local IndexedDB sources; never simulates live remote fetches)
    const readableSources = [];
    let blockedRemote = 0;
    for (const doc of selectedDocs) {
      const localMatch = store.sources.find((s) => s.url && doc.url && s.url.split('?')[0] === doc.url.split('?')[0]);
      if (localMatch) {
        readableSources.push(localMatch);
      } else {
        blockedRemote += 1;
        readableSources.push({
          id: safeId('src-meta'),
          title: doc.title,
          url: doc.url,
          domain: doc.domain,
          publishedAt: doc.publishedAt,
          retrievedAt: doc.retrievedAt,
          normalizedContent: doc.snippet,
          isSyndicated: doc.domain.includes('mirror'),
          sampleData: doc.sampleData,
          metadataOnly: true
        });
      }
    }
    setStage(
      8,
      blockedRemote > 0 && readableSources.every((s) => s.metadataOnly) ? 'unavailable' : 'completed',
      blockedRemote > 0
        ? `Inspected ${readableSources.length - blockedRemote} local full-text document(s); ${blockedRemote} remote URL(s) restricted to snippet metadata only (no direct CORS scrape simulated).`
        : `Read ${readableSources.length} local full-text document(s).`
    );

    // 9. Extract claims
    const extractedClaims = [];
    for (const src of readableSources) {
      const out = await lm.extractClaims({ source: src });
      if (Array.isArray(out.claims)) {
        for (const c of out.claims) {
          extractedClaims.push(c);
        }
      }
    }
    setStage(9, extractedClaims.length ? 'completed' : 'unavailable', `Extracted ${extractedClaims.length} unverified candidate claim(s).`);

    // 10. Identify supporting passages
    const withPassages = extractedClaims.filter((c) => Boolean(c.evidence_text));
    setStage(10, withPassages.length ? 'completed' : 'unavailable', `Linked ${withPassages.length} source passage(s).`);

    // 11. Identify contradictions
    const conflictResp = await lm.detectConflicts({ claims: extractedClaims });
    const conflicts = Array.isArray(conflictResp.conflicts) ? conflictResp.conflicts : [];
    setStage(11, 'completed', `${conflicts.length} contradiction candidate(s) flagged via lexical check.`);

    // 12. Evaluate evidence quality
    const evResp = await lm.analyzeEvidence({ claims: extractedClaims, sources: readableSources });
    const assessments = Array.isArray(evResp.assessments) ? evResp.assessments : [];
    setStage(12, 'completed', `Evaluated ${assessments.length} claim(s) for source independence and dating.`);

    // 13. Determine whether additional research is needed
    const needsMore = provider.mode === 'demo' || lm.isMock || blockedRemote > 0 || extractedClaims.length < 2;
    setStage(
      13,
      provider.mode === 'demo' ? 'unavailable' : 'completed',
      needsMore
        ? 'Additional verification needed: sources are limited to snippets or too few claims were found.'
        : 'Initial coverage threshold satisfied.'
    );

    // 14. Produce structured research package
    const synth = await lm.synthesizeAnswer({
      question: cleanQuestion,
      claims: extractedClaims,
      conflicts,
      isDemoSearch: provider.mode === 'demo'
    });

    session.package = {
      schema: 'yiia.research-package.v0.1',
      sessionId,
      generatedAt: new Date().toISOString(),
      question: cleanQuestion,
      sampleData: provider.mode === 'demo',
      internetAccessUsed: provider.mode !== 'demo' && failedQueries < session.subqueries.length,
      realModelConnected: synth.realModelConnected ?? !lm.isMock,
      provider: provider.displayName,
      lmAdapter: lm.name,
      subqueries: session.subqueries,
      sourcesCount: readableSources.length,
      claimsExtracted: extractedClaims.length,
      contradictionsDetected: conflicts.length,
      summary: synth.summary,
      claims: extractedClaims,
      conflicts,
      assessments,
      recommendedNextAction: needsMore
        ? 'Import full-text documents into Source Library or configure an authenticated search proxy in Settings.'
        : 'Review extracted claims in Evidence Lab before treating any statement as supported.'
    };
    session.status = failedQueries > 0 && readableSources.length === 0 ? 'failed' : provider.mode === 'demo' ? 'completed_sample' : 'completed';
    setStage(14, 'completed', 'Structured research package compiled and saved to IndexedDB.');

    await store.saveSession(session);
    await log('PACKAGE_READY', 'runResearchSession()', cleanQuestion, `Session ${sessionId} finished with status "${session.status}".`, session.sampleData ? 'sample' : 'completed');

    return session;
  } catch (err) {
    session.status = err.name === 'AbortError' ? 'cancelled' : 'failed';
    const runningStep = stages.find((s) => s.status === 'pending')?.step || 14;
    setStage(runningStep, 'failed', err.message || 'Execution interrupted.');
    await store.saveSession(session);
    await log('SESSION_ERROR', 'runResearchSession()', cleanQuestion, 'Session ended with error.', 'failed', err.message);
    throw err;
  }
}
