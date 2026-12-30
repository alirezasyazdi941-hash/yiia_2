/* YIIA — Clearly Labeled Demonstration Seed Dataset
 * Every record carries sampleData: true so the UI never presents demo content as live Internet intelligence.
 */

export function createSeedDataset() {
  const retrievedAt = '2026-12-20T09:15:00.000Z';

  const sources = [
    {
      id: 'src-sample-001',
      title: 'Sparse Mixture-of-Experts Routing Stability Notes',
      url: 'https://arxiv.example.org/abs/2601.00412',
      domain: 'arxiv.example.org',
      author: 'H. Rahimi, M. Kiani',
      publisher: 'Sample Preprint Archive',
      documentType: 'paper',
      collection: 'model-architecture',
      language: 'en',
      tags: ['MoE', 'routing', 'stability', 'sample'],
      publishedAt: '2026-01-14',
      retrievedAt,
      syndicationGroup: 'moe-stability-2026',
      isSyndicated: false,
      sampleData: true,
      retrievalStatus: 'sample_local',
      originalContent:
        '<h1>Sparse Mixture-of-Experts Routing Stability Notes</h1>\n' +
        '<p>Load-balancing auxiliary loss reduces router collapse during early pretraining phases, yet excessive penalty weights can degrade token specialization across domain clusters.</p>\n' +
        '<h2>Observed Tradeoffs</h2>\n' +
        '<p>Independent ablations on 1.3B and 3B parameter checkpoints indicate that router z-loss stabilization lowers logit divergence spikes without requiring full-capacity overflow dropping.</p>\n' +
        '<table><tr><th>Configuration</th><th>Collapse Events</th><th>Specialization Index</th></tr><tr><td>No auxiliary loss</td><td>4</td><td>0.74</td></tr><tr><td>Router z-loss</td><td>0</td><td>0.79</td></tr></table>',
      normalizedContent:
        'Sparse Mixture-of-Experts Routing Stability Notes. Load-balancing auxiliary loss reduces router collapse during early pretraining phases, yet excessive penalty weights can degrade token specialization across domain clusters. Observed Tradeoffs: Independent ablations on 1.3B and 3B parameter checkpoints indicate that router z-loss stabilization lowers logit divergence spikes without requiring full-capacity overflow dropping.',
      structure: {
        headings: ['Sparse Mixture-of-Experts Routing Stability Notes', 'Observed Tradeoffs'],
        paragraphs: [
          'Load-balancing auxiliary loss reduces router collapse during early pretraining phases, yet excessive penalty weights can degrade token specialization across domain clusters.',
          'Independent ablations on 1.3B and 3B parameter checkpoints indicate that router z-loss stabilization lowers logit divergence spikes without requiring full-capacity overflow dropping.'
        ],
        tables: [
          [
            ['Configuration', 'Collapse Events', 'Specialization Index'],
            ['No auxiliary loss', '4', '0.74'],
            ['Router z-loss', '0', '0.79']
          ]
        ]
      }
    },
    {
      id: 'src-sample-002',
      title: 'Retrieval-Augmented Verification Benchmarks for Persian Technical QA',
      url: 'https://research.example.ir/reports/persian-rag-verification',
      domain: 'research.example.ir',
      author: 'S. Mousavi',
      publisher: 'Sample Language Lab Report',
      documentType: 'report',
      collection: 'evaluation',
      language: 'fa',
      tags: ['Persian', 'RAG', 'verification', 'sample'],
      publishedAt: '2026-04-08',
      retrievedAt,
      syndicationGroup: 'persian-rag-2026',
      isSyndicated: false,
      sampleData: true,
      retrievalStatus: 'sample_local',
      originalContent:
        '# Retrieval-Augmented Verification Benchmarks\n\n' +
        'در ارزیابی پرسش‌وپاسخ فنی فارسی، صرفِ افزایش تعداد اسناد بازیابی‌شده باعث افزایش دقت استناد نمی‌شود.\n\n' +
        '## یافته‌های کلیدی\n\n' +
        'تفکیک منابع مستقل از بازنشرهای خبری باعث کاهش چشمگیر تأییدهای کاذب در ادعاهای عددی شد.',
      normalizedContent:
        'Retrieval-Augmented Verification Benchmarks. در ارزیابی پرسش‌وپاسخ فنی فارسی، صرفِ افزایش تعداد اسناد بازیابی‌شده باعث افزایش دقت استناد نمی‌شود. یافته‌های کلیدی: تفکیک منابع مستقل از بازنشرهای خبری باعث کاهش چشمگیر تأییدهای کاذب در ادعاهای عددی شد.',
      structure: {
        headings: ['Retrieval-Augmented Verification Benchmarks', 'یافته‌های کلیدی'],
        paragraphs: [
          'در ارزیابی پرسش‌وپاسخ فنی فارسی، صرفِ افزایش تعداد اسناد بازیابی‌شده باعث افزایش دقت استناد نمی‌شود.',
          'تفکیک منابع مستقل از بازنشرهای خبری باعث کاهش چشمگیر تأییدهای کاذب در ادعاهای عددی شد.'
        ],
        tables: []
      }
    },
    {
      id: 'src-sample-003',
      title: 'Digest Mirror: Routing Collapse Eliminated Completely by Auxiliary Loss',
      url: 'https://digest-mirror.example.net/moe-auxiliary-loss-summary',
      domain: 'digest-mirror.example.net',
      author: 'Syndicated Feed Desk',
      publisher: 'Example Digest Mirror',
      documentType: 'url',
      collection: 'model-architecture',
      language: 'en',
      tags: ['MoE', 'syndicated', 'mirror', 'sample'],
      publishedAt: '2026-02-02',
      retrievedAt,
      syndicationGroup: 'moe-stability-2026',
      isSyndicated: true,
      sampleData: true,
      retrievalStatus: 'sample_local',
      originalContent:
        'Summary mirror claiming auxiliary load-balancing loss completely eliminates router collapse in all sparse models regardless of penalty weight. (Sample syndicated mirror contradicting nuanced findings.)',
      normalizedContent:
        'Summary mirror claiming auxiliary load-balancing loss completely eliminates router collapse in all sparse models regardless of penalty weight. (Sample syndicated mirror contradicting nuanced findings.)',
      structure: {
        headings: ['Digest Mirror: Routing Collapse Eliminated Completely by Auxiliary Loss'],
        paragraphs: [
          'Summary mirror claiming auxiliary load-balancing loss completely eliminates router collapse in all sparse models regardless of penalty weight.'
        ],
        tables: []
      }
    },
    {
      id: 'src-sample-004',
      title: 'IndexedDB Quotas and Offline Storage Constraints in Mobile Safari',
      url: 'https://webkit-notes.example.org/storage-eviction-2025',
      domain: 'webkit-notes.example.org',
      author: 'D. Lindholm',
      publisher: 'Sample Browser Engineering Notes',
      documentType: 'url',
      collection: 'browser-runtime',
      language: 'en',
      tags: ['IndexedDB', 'Safari', 'PWA', 'sample'],
      publishedAt: '2025-09-19',
      retrievedAt,
      syndicationGroup: 'safari-storage-2025',
      isSyndicated: false,
      sampleData: true,
      retrievalStatus: 'sample_local',
      originalContent:
        'Browser-local IndexedDB stores support persistent structured records, though portable JSON backup exports remain advisable for long-horizon research archives on mobile Safari.',
      normalizedContent:
        'Browser-local IndexedDB stores support persistent structured records, though portable JSON backup exports remain advisable for long-horizon research archives on mobile Safari.',
      structure: {
        headings: ['IndexedDB Quotas and Offline Storage Constraints in Mobile Safari'],
        paragraphs: [
          'Browser-local IndexedDB stores support persistent structured records, though portable JSON backup exports remain advisable for long-horizon research archives on mobile Safari.'
        ],
        tables: []
      }
    }
  ];

  // Exact schema required by Section 7 of specification
  const claims = [
    {
      id: 'clm-sample-001',
      subject: 'Router z-loss',
      predicate: 'reduces',
      object: 'logit divergence spikes',
      source_id: 'src-sample-001',
      evidence_text: 'Independent ablations on 1.3B and 3B parameter checkpoints indicate that router z-loss stabilization lowers logit divergence spikes without requiring full-capacity overflow dropping.',
      document_date: '2026-01-14',
      retrieved_at: retrievedAt,
      confidence: 0.72,
      verification_status: 'SUPPORTED',
      contradicting_source_ids: [],
      supporting_source_ids: ['src-sample-001'],
      sampleData: true
    },
    {
      id: 'clm-sample-002',
      subject: 'Auxiliary load-balancing loss',
      predicate: 'eliminates',
      object: 'all router collapse',
      source_id: 'src-sample-003',
      evidence_text: 'Summary mirror claiming auxiliary load-balancing loss completely eliminates router collapse in all sparse models regardless of penalty weight.',
      document_date: '2026-02-02',
      retrieved_at: retrievedAt,
      confidence: 0.25,
      verification_status: 'CONTRADICTED',
      contradicting_source_ids: ['src-sample-001'],
      supporting_source_ids: ['src-sample-003'],
      sampleData: true
    },
    {
      id: 'clm-sample-003',
      subject: 'Source count alone',
      predicate: 'does_not_establish',
      object: 'citation accuracy',
      source_id: 'src-sample-002',
      evidence_text: 'در ارزیابی پرسش‌وپاسخ فنی فارسی، صرفِ افزایش تعداد اسناد بازیابی‌شده باعث افزایش دقت استناد نمی‌شود.',
      document_date: '2026-04-08',
      retrieved_at: retrievedAt,
      confidence: 0.68,
      verification_status: 'PARTIALLY_SUPPORTED',
      contradicting_source_ids: [],
      supporting_source_ids: ['src-sample-002'],
      sampleData: true
    },
    {
      id: 'clm-sample-004',
      subject: 'Mobile Safari IndexedDB',
      predicate: 'benefits_from',
      object: 'JSON backup exports',
      source_id: 'src-sample-004',
      evidence_text: 'Browser-local IndexedDB stores support persistent structured records, though portable JSON backup exports remain advisable for long-horizon research archives on mobile Safari.',
      document_date: '2025-09-19',
      retrieved_at: retrievedAt,
      confidence: null,
      verification_status: 'UNVERIFIED',
      contradicting_source_ids: [],
      supporting_source_ids: ['src-sample-004'],
      sampleData: true
    },
    {
      id: 'clm-sample-005',
      subject: 'Excessive penalty weights',
      predicate: 'degrades',
      object: 'token specialization',
      source_id: 'src-sample-001',
      evidence_text: 'Yet excessive penalty weights can degrade token specialization across domain clusters.',
      document_date: '2026-01-14',
      retrieved_at: retrievedAt,
      confidence: 0.64,
      verification_status: 'SUPPORTED',
      contradicting_source_ids: [],
      supporting_source_ids: ['src-sample-001'],
      sampleData: true
    },
    {
      id: 'clm-sample-006',
      subject: 'Independent source separation',
      predicate: 'reduces',
      object: 'false confirmations',
      source_id: 'src-sample-002',
      evidence_text: 'تفکیک منابع مستقل از بازنشرهای خبری باعث کاهش چشمگیر تأییدهای کاذب در ادعاهای عددی شد.',
      document_date: '2026-04-08',
      retrieved_at: retrievedAt,
      confidence: 0.62,
      verification_status: 'PARTIALLY_SUPPORTED',
      contradicting_source_ids: [],
      supporting_source_ids: ['src-sample-002'],
      sampleData: true
    }
  ];

  const sessions = [
    {
      id: 'ses-sample-001',
      question: 'Does router z-loss stabilize sparse Mixture-of-Experts training without harming specialization?',
      createdAt: '2026-12-20T09:14:00.000Z',
      updatedAt: retrievedAt,
      provider: 'MockSearchProvider (DEMO)',
      lmAdapter: 'DeterministicMockYazdiLM',
      status: 'completed_sample',
      sampleData: true,
      subqueries: [
        'router z-loss sparse MoE logit divergence',
        'auxiliary load-balancing loss token specialization tradeoff',
        'router collapse syndicated mirror claims comparison'
      ],
      stages: [
        { step: 1, status: 'completed', detail: 'Sample research question captured.' },
        { step: 2, status: 'completed', detail: 'Intent classified as comparative technical evidence inquiry.' },
        { step: 3, status: 'completed', detail: 'Decomposed into 3 orthogonal subqueries.' },
        { step: 4, status: 'completed', detail: 'Search strategy generated (en, technical preprints + primary docs).' },
        { step: 5, status: 'completed', detail: 'MockSearchProvider returned 2 sample records (no live Internet call).' },
        { step: 6, status: 'completed', detail: 'URLs normalized; 0 duplicates removed.' },
        { step: 7, status: 'completed', detail: 'Selected src-sample-001 and src-sample-003 for inspection.' },
        { step: 8, status: 'completed', detail: 'Read local sample content without external fetch.' },
        { step: 9, status: 'completed', detail: 'Extracted 3 candidate claim triples.' },
        { step: 10, status: 'completed', detail: 'Linked exact supporting passages from original text.' },
        { step: 11, status: 'completed', detail: 'Flagged 1 contradiction between primary note and syndicated mirror.' },
        { step: 12, status: 'completed', detail: 'Marked syndicated mirror separately from independent primary source.' },
        { step: 13, status: 'unavailable', detail: 'Live follow-up retrieval unavailable without a connected search provider.' },
        { step: 14, status: 'completed', detail: 'Structured sample research package compiled.' }
      ],
      package: {
        schema: 'yiia.research-package.v0.1',
        sampleData: true,
        internetAccessUsed: false,
        realModelConnected: false,
        question: 'Does router z-loss stabilize sparse Mixture-of-Experts training without harming specialization?',
        sourcesCount: 2,
        claimsExtracted: 3,
        contradictionsDetected: 1,
        recommendedNextAction: 'Connect an external SearchProvider proxy and real Yazdi LM endpoint to replace sample evidence with live retrieval.',
        summary: 'Sample evidence package indicates router z-loss lowers divergence spikes while excessive auxiliary load-balancing weights risk specialization degradation. A syndicated mirror claim asserting total elimination across all models is flagged as contradicted.'
      }
    }
  ];

  const activity = [
    {
      id: 'act-sample-001',
      timestamp: '2026-12-20T09:14:02.000Z',
      module: 'agent',
      eventType: 'SESSION_INITIALIZED',
      sessionId: 'ses-sample-001',
      operation: 'Initialize sample research session',
      input: 'Does router z-loss stabilize sparse Mixture-of-Experts training?',
      outputSummary: 'Sample session created with DeterministicMockYazdiLM.',
      status: 'sample',
      error: null
    },
    {
      id: 'act-sample-002',
      timestamp: '2026-12-20T09:14:15.000Z',
      module: 'search',
      eventType: 'SEARCH_PROVIDER_QUERY',
      sessionId: 'ses-sample-001',
      operation: 'MockSearchProvider.search()',
      input: 'router z-loss sparse MoE',
      outputSummary: 'Returned clearly labeled sample records (no network request).',
      status: 'sample',
      error: null
    },
    {
      id: 'act-sample-003',
      timestamp: '2026-12-20T09:15:00.000Z',
      module: 'evidence',
      eventType: 'CONFLICT_FLAGGED',
      sessionId: 'ses-sample-001',
      operation: 'detectConflicts()',
      input: 'clm-sample-002 vs src-sample-001',
      outputSummary: 'Flagged syndicated mirror claim as CONTRADICTED against primary ablation note.',
      status: 'completed',
      error: null
    }
  ];

  const queries = [
    {
      id: 'qry-sample-001',
      query: 'sparse mixture of experts router z-loss',
      provider: 'MockSearchProvider',
      resultCount: 2,
      timestamp: '2026-12-20T09:14:15.000Z',
      sampleData: true
    }
  ];

  return { sources, claims, sessions, activity, queries };
}
