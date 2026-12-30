/* YIIA — View 4: Knowledge Explorer (Interactive Lightweight SVG Graph) */

import { t } from './i18n.js';
import { escapeHtml, sanitizeUrl } from './security.js';
import { buildKnowledgeGraph } from './graphModel.js';
import { statusToneClass } from './evidenceModel.js';
import { navigateTo } from './router.js';

const viewState = {
  search: '',
  relation: 'all',
  selectedNodeId: null,
  focusConnected: false,
  zoom: 1,
  panX: 0,
  panY: 0
};

export function renderExplorerView(container, store) {
  const lang = store.prefs.lang;
  const graph = buildKnowledgeGraph(store.claims, store.sources, {
    search: viewState.search,
    relation: viewState.relation
  });

  const selectedNode = graph.nodes.find((n) => n.id === viewState.selectedNodeId) || null;
  const connectedIds = new Set();
  if (selectedNode) {
    connectedIds.add(selectedNode.id);
    for (const edge of graph.edges) {
      if (edge.from === selectedNode.id) connectedIds.add(edge.to);
      if (edge.to === selectedNode.id) connectedIds.add(edge.from);
    }
  }

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const vbW = graph.width / viewState.zoom;
  const vbH = graph.height / viewState.zoom;
  const vbX = (graph.width - vbW) / 2 - viewState.panX;
  const vbY = (graph.height - vbH) / 2 - viewState.panY;

  const selectedClaims = selectedNode
    ? store.claims.filter((c) => selectedNode.claimIds.includes(c.id))
    : [];
  const sourceById = new Map(store.sources.map((s) => [s.id, s]));

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'explorer.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'explorer.subtitle'))}</p>
      </div>
      <div class="meta-line">
        <span class="tabular">${graph.nodes.length} ${escapeHtml(lang === 'fa' ? 'گره' : 'nodes')}</span>
        <span class="meta-sep">·</span>
        <span class="tabular">${graph.edges.length} ${escapeHtml(lang === 'fa' ? 'یال' : 'edges')}</span>
      </div>
    </div>

    <div class="panel" style="margin-bottom:20px;">
      <div class="field-grid">
        <label class="field">
          <span class="field-label">${escapeHtml(t(lang, 'common.search'))}</span>
          <input type="text" id="explorer-search" class="input" value="${escapeHtml(viewState.search)}" placeholder="${escapeHtml(t(lang, 'explorer.searchEntity'))}" />
        </label>
        <label class="field">
          <span class="field-label">${escapeHtml(t(lang, 'explorer.filterRelation'))}</span>
          <select id="explorer-relation" class="select">
            <option value="all" ${viewState.relation === 'all' ? 'selected' : ''}>${escapeHtml(t(lang, 'common.all'))}</option>
            ${graph.relations
              .map((rel) => `<option value="${escapeHtml(rel)}" ${viewState.relation === rel ? 'selected' : ''}>${escapeHtml(rel)}</option>`)
              .join('')}
          </select>
        </label>
      </div>
    </div>

    <div class="split-grid">
      <div class="graph-canvas-wrap">
        <div class="graph-hud">
          <button type="button" class="btn btn-sm" id="graph-zoom-in">+</button>
          <button type="button" class="btn btn-sm" id="graph-zoom-out">−</button>
          <button type="button" class="btn btn-sm" id="graph-focus-btn" ${!selectedNode ? 'disabled' : ''}>${escapeHtml(t(lang, 'explorer.expand'))}</button>
          <button type="button" class="btn btn-sm" id="graph-reset-btn">${escapeHtml(t(lang, 'explorer.resetView'))}</button>
        </div>

        ${
          graph.nodes.length === 0
            ? `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-secondary);font-size:13px;">${escapeHtml(t(lang, 'explorer.empty'))}</div>`
            : `<svg class="graph-svg" id="knowledge-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="Knowledge graph">
                <defs>
                  <marker id="arrow" markerWidth="8" markerHeight="8" refX="20" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#4A5568"></path>
                  </marker>
                  <marker id="arrow-active" markerWidth="8" markerHeight="8" refX="20" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#8ABEFF"></path>
                  </marker>
                </defs>
                ${graph.edges
                  .map((edge) => {
                    const a = nodeById.get(edge.from);
                    const b = nodeById.get(edge.to);
                    if (!a || !b) return '';
                    const isSelectedEdge =
                      selectedNode && (edge.from === selectedNode.id || edge.to === selectedNode.id);
                    const dimmed = viewState.focusConnected && selectedNode && !isSelectedEdge;
                    const midX = (a.x + b.x) / 2;
                    const midY = (a.y + b.y) / 2 - 6;
                    const strokeColor =
                      edge.status === 'CONTRADICTED'
                        ? '#E58D8D'
                        : isSelectedEdge
                          ? '#8ABEFF'
                          : '#2E2E2E';
                    return `
                      <g style="opacity:${dimmed ? 0.14 : 1};transition:opacity 150ms ease;">
                        <line
                          x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
                          stroke="${strokeColor}" stroke-width="${isSelectedEdge ? 1.8 : 1.1}"
                          ${edge.status === 'CONTRADICTED' ? 'stroke-dasharray="4 3"' : ''}
                          marker-end="${isSelectedEdge ? 'url(#arrow-active)' : 'url(#arrow)'}"
                        />
                        <text x="${midX}" y="${midY}" text-anchor="middle" fill="${isSelectedEdge ? '#C8DFFF' : '#6E6E6E'}" font-size="10" font-family="ui-monospace, monospace">
                          ${escapeHtml(edge.predicate)}
                        </text>
                      </g>
                    `;
                  })
                  .join('')}

                ${graph.nodes
                  .map((node) => {
                    const isSelected = selectedNode?.id === node.id;
                    const isNeighbor = selectedNode && connectedIds.has(node.id);
                    const dimmed = viewState.focusConnected && selectedNode && !isNeighbor;
                    const radius = 10 + Math.min(node.degree * 2, 10);
                    return `
                      <g
                        data-node-id="${escapeHtml(node.id)}"
                        style="cursor:pointer;opacity:${dimmed ? 0.18 : 1};transition:opacity 150ms ease;"
                        transform="translate(${node.x},${node.y})"
                      >
                        <circle
                          r="${radius}"
                          fill="${isSelected ? '#132235' : '#0D0D0D'}"
                          stroke="${isSelected ? '#8ABEFF' : isNeighbor ? '#6A92C4' : '#3A3A3A'}"
                          stroke-width="${isSelected ? 2 : 1.2}"
                        />
                        <circle r="2.5" fill="${isSelected ? '#8ABEFF' : '#858585'}" />
                        <text
                          y="${radius + 16}"
                          text-anchor="middle"
                          fill="${isSelected ? '#F2F2F2' : '#B8B8B8'}"
                          font-size="11"
                        >${escapeHtml(node.label.length > 26 ? `${node.label.slice(0, 25)}…` : node.label)}</text>
                      </g>
                    `;
                  })
                  .join('')}
              </svg>`
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'explorer.inspector'))}</h3>
        </div>
        ${
          !selectedNode
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'explorer.selectNode'))}</p></div>`
            : `
              <h4 style="margin:0 0 6px;font-size:16px;font-weight:500;">${escapeHtml(selectedNode.label)}</h4>
              <div class="meta-line" style="margin-bottom:16px;">
                <span class="tabular">${selectedNode.degree} ${escapeHtml(lang === 'fa' ? 'ارتباط' : 'link(s)')}</span>
                <span class="meta-sep">·</span>
                <span class="tabular">${selectedNode.sourceIds.size} ${escapeHtml(lang === 'fa' ? 'منبع' : 'source(s)')}</span>
              </div>
              <div class="list-ledger">
                ${selectedClaims
                  .map((c) => {
                    const src = sourceById.get(c.source_id);
                    const href = src ? sanitizeUrl(src.url) : null;
                    return `
                      <div class="ledger-row">
                        <div style="font-size:13px;color:var(--text-primary);">
                          ${escapeHtml(c.subject)}
                          <span class="mono" style="color:var(--accent);padding-inline:4px;">${escapeHtml(c.predicate)}</span>
                          ${escapeHtml(c.object)}
                        </div>
                        <div class="meta-line" style="margin-top:6px;">
                          <span class="mono ${statusToneClass(c.verification_status)}">${escapeHtml(c.verification_status)}</span>
                          <span class="meta-sep">·</span>
                          <span>${escapeHtml(src?.domain || c.source_id)}</span>
                        </div>
                        <p class="ledger-row-body">${escapeHtml(c.evidence_text)}</p>
                        <div style="display:flex;gap:10px;font-size:12px;">
                          <button type="button" class="btn btn-sm btn-ghost" data-inspect-evidence>${escapeHtml(t(lang, 'nav.evidence'))}</button>
                          ${
                            src
                              ? `<button type="button" class="btn btn-sm btn-ghost" data-open-source="${escapeHtml(src.id)}">${escapeHtml(t(lang, 'common.readDocument'))}</button>`
                              : ''
                          }
                          ${
                            href
                              ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="align-self:center;">${escapeHtml(t(lang, 'common.openSource'))}</a>`
                              : ''
                          }
                        </div>
                      </div>`;
                  })
                  .join('')}
              </div>
            `
        }
      </div>
    </div>
  `;

  container.querySelector('#explorer-search')?.addEventListener('input', (e) => {
    viewState.search = e.target.value;
    renderExplorerView(container, store);
  });
  container.querySelector('#explorer-relation')?.addEventListener('change', (e) => {
    viewState.relation = e.target.value;
    renderExplorerView(container, store);
  });
  container.querySelector('#graph-zoom-in')?.addEventListener('click', () => {
    viewState.zoom = Math.min(2.2, Number((viewState.zoom + 0.2).toFixed(2)));
    renderExplorerView(container, store);
  });
  container.querySelector('#graph-zoom-out')?.addEventListener('click', () => {
    viewState.zoom = Math.max(0.6, Number((viewState.zoom - 0.2).toFixed(2)));
    renderExplorerView(container, store);
  });
  container.querySelector('#graph-focus-btn')?.addEventListener('click', () => {
    viewState.focusConnected = !viewState.focusConnected;
    renderExplorerView(container, store);
  });
  container.querySelector('#graph-reset-btn')?.addEventListener('click', () => {
    viewState.zoom = 1;
    viewState.panX = 0;
    viewState.panY = 0;
    viewState.focusConnected = false;
    viewState.selectedNodeId = null;
    renderExplorerView(container, store);
  });

  container.querySelectorAll('[data-node-id]').forEach((nodeEl) => {
    nodeEl.addEventListener('click', () => {
      viewState.selectedNodeId = nodeEl.dataset.nodeId;
      renderExplorerView(container, store);
    });
  });

  container.querySelectorAll('[data-inspect-evidence]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('evidence'));
  });
  container.querySelectorAll('[data-open-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.selectedSourceId = btn.dataset.openSource;
      navigateTo('library');
    });
  });

  // Lightweight drag panning on SVG background
  const svg = container.querySelector('#knowledge-svg');
  if (svg) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    svg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-node-id]')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = (e.clientX - startX) / viewState.zoom;
      const dy = (e.clientY - startY) / viewState.zoom;
      startX = e.clientX;
      startY = e.clientY;
      viewState.panX += dx;
      viewState.panY += dy;
      const newW = graph.width / viewState.zoom;
      const newH = graph.height / viewState.zoom;
      svg.setAttribute(
        'viewBox',
        `${(graph.width - newW) / 2 - viewState.panX} ${(graph.height - newH) / 2 - viewState.panY} ${newW} ${newH}`
      );
    });
    svg.addEventListener('pointerup', () => {
      dragging = false;
    });
  }
}
