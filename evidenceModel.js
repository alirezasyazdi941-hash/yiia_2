/* YIIA — Evidence Statuses, Duplicate Claim Detection & Independence Helpers */

export const EVIDENCE_STATUSES = [
  'UNVERIFIED',
  'SUPPORTED',
  'PARTIALLY_SUPPORTED',
  'CONTRADICTED',
  'OUTDATED',
  'INSUFFICIENT_EVIDENCE'
];

export function statusToneClass(status) {
  switch (status) {
    case 'SUPPORTED':
      return 'tone-supported';
    case 'PARTIALLY_SUPPORTED':
      return 'tone-partial';
    case 'CONTRADICTED':
      return 'tone-contradicted';
    case 'OUTDATED':
      return 'tone-outdated';
    case 'INSUFFICIENT_EVIDENCE':
      return 'tone-accent';
    default:
      return 'tone-muted';
  }
}

export function detectDuplicateClaim(claims, candidate) {
  const norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const key = `${norm(candidate.subject)}|${norm(candidate.predicate)}|${norm(candidate.object)}`;
  return claims.find(
    (c) =>
      c.id !== candidate.id &&
      `${norm(c.subject)}|${norm(c.predicate)}|${norm(c.object)}` === key
  ) || null;
}

export function countIndependentSources(sourceIds, allSources) {
  const map = new Map(allSources.map((s) => [s.id, s]));
  const groups = new Set();
  let syndicatedCount = 0;

  for (const id of sourceIds || []) {
    const src = map.get(id);
    if (!src) continue;
    if (src.isSyndicated) {
      syndicatedCount += 1;
      continue;
    }
    const groupKey = src.syndicationGroup || src.domain || src.id;
    groups.add(groupKey);
  }
  return {
    independentCount: groups.size,
    syndicatedCount
  };
}
