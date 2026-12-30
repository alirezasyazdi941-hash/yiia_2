/* YIIA — Knowledge Graph & Provenance Model (Pure SVG Geometry) */

export function buildKnowledgeGraph(claims, sources, { search = '', relation = 'all' } = {}) {
  const q = String(search || '').trim().toLowerCase();
  const relFilter = String(relation || 'all').toLowerCase();
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const filteredClaims = claims.filter((c) => {
    if (relFilter !== 'all' && String(c.predicate || '').toLowerCase() !== relFilter) return false;
    if (!q) return true;
    return [c.subject, c.predicate, c.object, c.evidence_text]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const nodesMap = new Map();
  const edges = [];

  const touchNode = (label, role) => {
    const key = String(label || '').trim().toLowerCase();
    if (!key) return null;
    if (!nodesMap.has(key)) {
      nodesMap.set(key, {
        id: key,
        label: String(label).trim(),
        role,
        claimIds: [],
        sourceIds: new Set(),
        statuses: new Set(),
        degree: 0
      });
    }
    return nodesMap.get(key);
  };

  for (const c of filteredClaims) {
    const subj = touchNode(c.subject, 'subject');
    const obj = touchNode(c.object, 'object');
    if (!subj || !obj) continue;
    subj.degree += 1;
    obj.degree += 1;
    subj.claimIds.push(c.id);
    obj.claimIds.push(c.id);
    subj.statuses.add(c.verification_status);
    obj.statuses.add(c.verification_status);
    if (c.source_id) {
      subj.sourceIds.add(c.source_id);
      obj.sourceIds.add(c.source_id);
    }
    edges.push({
      id: c.id,
      from: subj.id,
      to: obj.id,
      predicate: c.predicate || 'relates_to',
      status: c.verification_status || 'UNVERIFIED',
      source: sourceMap.get(c.source_id) || null,
      claim: c
    });
  }

  const nodes = Array.from(nodesMap.values());
  const width = 880;
  const height = 520;
  const cx = width / 2;
  const cy = height / 2;

  // Deterministic radial + staggered shell layout for crisp, zero-jitter readability
  nodes.forEach((node, index) => {
    const total = Math.max(nodes.length, 1);
    const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
    const radiusX = total <= 4 ? 190 : 300;
    const radiusY = total <= 4 ? 140 : 185;
    const wobble = (index % 2 === 0 ? 1 : 0.78);
    node.x = cx + Math.cos(angle) * radiusX * wobble;
    node.y = cy + Math.sin(angle) * radiusY * wobble;
  });

  const relations = Array.from(new Set(claims.map((c) => c.predicate).filter(Boolean))).sort();

  return {
    width,
    height,
    nodes,
    edges,
    relations
  };
}
