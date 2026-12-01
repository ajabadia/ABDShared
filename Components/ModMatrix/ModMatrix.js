/**
 * ABDShared — Components/ModMatrix/ModMatrix.js
 * Shared 8/32-slot Modulation Matrix with List + Bezier Graph Canvas + Inline Edit + Live telemetry.
 * Strictly < 195 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { buildMatrixChrome, buildMatrixColHead, compactRoutes, isRouteLive, normalizeRoute } from './modMatrixHelpers.js';
import { ModMatrixGraphCanvas } from './modMatrixGraphCanvas.js';
import { buildEditableRow, buildReadonlyRow, paintFlowStrip, paintLiveBar, paintMatrixRow } from './modMatrixRows.js';

export class ModMatrix {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('ModMatrix: el contenedor no existe');

    this.contract = options.contract ?? { slots: 8, sources: [], destinations: [] };
    this.sources = this.contract.sources ?? [];
    this.destinations = this.contract.destinations ?? [];
    this.slotCount = options.slots ?? this.contract.slots ?? 8;
    this.visibleSlots = options.visibleSlots ?? Math.min(this.slotCount, 8);
    this.editable = options.editable ?? Boolean(options.onRouteChange);
    this.depthMode = options.depthMode || 'unit';
    this.depthRange = options.depthRange ?? null;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.rowClassName = options.rowClassName ?? '';
    Object.assign(this, {
      onSelectSlot: options.onSelectSlot ?? null, onCompact: options.onCompact ?? null,
      onRouteChange: options.onRouteChange ?? null, onReset: options.onReset ?? null, onAnnounce: options.onAnnounce ?? null,
      showCompact: options.compact ?? this.slotCount > this.visibleSlots, showGraphToggle: options.showGraphToggle ?? true,
      viewMode: options.viewMode === 'graph' ? 'graph' : 'list', currentPage: 0,
      routes: [], live: new Map(), rowElements: [],
    });
    this.#build();
  }

  #build() {
    this.graphCanvas?.destroy();
    this.rowElements = [];
    const root = document.createElement('div');
    root.className = 'mod-matrix';
    root.dataset.viewMode = this.viewMode;
    const chrome = buildMatrixChrome({
      locale: this.locale, showGraphToggle: this.showGraphToggle,
      showCompact: this.showCompact && (this.onCompact || this.editable),
      showReset: Boolean(this.onReset || this.editable),
      pageCount: Math.ceil(this.slotCount / this.visibleSlots),
      onViewMode: (m) => this.setViewMode(m), onCompact: () => this.#handleCompact(),
      onReset: () => this.reset(), onPage: (p) => this.setPage(p),
    });
    Object.assign(this, {
      countElement: chrome.countElement, viewBtns: chrome.viewBtns,
      compactButton: chrome.compactButton, resetButton: chrome.resetButton, pageButtons: chrome.pageButtons,
    });
    root.appendChild(chrome.header);
    if (chrome.pagesElement) root.appendChild(chrome.pagesElement);
    this.colHead = this.editable ? buildMatrixColHead(this.locale) : null;
    if (this.colHead) root.appendChild(this.colHead);
    this.listElement = document.createElement('div');
    this.listElement.className = 'mod-matrix__list';
    this.listElement.setAttribute('role', 'list');
    for (let i = 0; i < this.visibleSlots; i++) {
      const el = this.editable
        ? buildEditableRow(this.sources, this.destinations, this.depthMode, (idx, r) => this.#onRowEdit(idx, r), this.rowClassName, this.depthRange)
        : buildReadonlyRow(this.onSelectSlot, this.rowClassName);
      this.listElement.appendChild(el.row);
      this.rowElements.push(el);
    }
    this.graphWrap = document.createElement('div');
    this.graphWrap.className = 'mod-matrix__graph-wrap';
    this.graphCanvas = new ModMatrixGraphCanvas(this.graphWrap, {
      sources: this.sources, destinations: this.destinations, pageSize: this.visibleSlots,
      depthMode: this.depthMode, depthRange: this.depthRange, onSelectSlot: (slotIdx) => this.onSelectSlot?.(slotIdx + 1),
    });
    this.flowElement = document.createElement('div');
    this.flowElement.className = 'mod-matrix__flow';
    this.flowElement.setAttribute('aria-hidden', 'true');
    root.append(this.listElement, this.graphWrap, this.flowElement);
    this.container.replaceChildren(root);
    this.rootElement = root;
    this.setViewMode(this.viewMode);
    this.#renderAll();
  }

  #onRowEdit(slotIdx, payload) {
    const norm = normalizeRoute(payload, this.depthMode, this.depthRange);
    this.routes[slotIdx] = norm;
    const localIdx = slotIdx - this.currentPage * this.visibleSlots;
    if (this.rowElements[localIdx]) paintMatrixRow(this.rowElements[localIdx], slotIdx, norm, this);
    this.#paintMeta();
    this.onRouteChange?.(slotIdx, norm);
  }

  #handleCompact() {
    if (this.onCompact) {
      this.onCompact();
    } else if (this.editable) {
      compactRoutes(this.routes, this.slotCount, this.sources, this.destinations, this.depthMode, this.depthRange).forEach((r, i) => {
        const prev = normalizeRoute(this.routes[i], this.depthMode, this.depthRange);
        if (prev.source !== r.source || prev.destination !== r.destination || prev.depth !== r.depth) {
          this.routes[i] = r;
          this.onRouteChange?.(i, r);
        }
      });
      this.#renderAll();
    }
    this.onAnnounce?.('Rutas compactadas');
  }

  reset() {
    if (this.onReset) { this.onReset(); return; }
    for (let i = 0; i < this.slotCount; i++) {
      this.routes[i] = { source: 0, destination: 0, amount: 0, depth: 0 };
      this.onRouteChange?.(i, this.routes[i]);
    }
    this.#renderAll();
  }

  setPage(pageIndex) {
    const pageCount = Math.max(1, Math.ceil(this.slotCount / this.visibleSlots));
    this.currentPage = Math.min(pageCount - 1, Math.max(0, Number(pageIndex) || 0));
    this.#renderAll();
  }

  setSlotCount(nextCount) {
    const n = Math.max(1, Number(nextCount) || 8);
    if (n === this.slotCount) return;
    this.slotCount = n;
    this.showCompact = n > this.visibleSlots;
    this.currentPage = 0;
    this.#build();
  }

  setViewMode(mode) {
    this.viewMode = mode === 'graph' ? 'graph' : 'list';
    if (this.rootElement) this.rootElement.dataset.viewMode = this.viewMode;
    if (this.colHead) this.colHead.hidden = this.viewMode === 'graph';
    this.listElement.hidden = this.viewMode === 'graph';
    this.graphWrap.hidden = this.viewMode !== 'graph';
    for (const b of this.viewBtns ?? []) {
      const active = b.dataset.view === this.viewMode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
    if (this.viewMode === 'graph') this.graphCanvas?.resize();
    this.#paintMeta();
  }

  paint(routes = []) {
    this.routes = Array.isArray(routes) ? routes.slice(0, this.slotCount) : [];
    this.#renderAll();
  }

  setLive(contributions = {}) {
    const entries = contributions instanceof Map ? [...contributions.entries()]
      : (contributions && typeof contributions === 'object' ? Object.entries(contributions) : []);
    this.live = new Map(entries.map(([k, v]) => [Number(k), Number(v)]));
    for (const { row, bar } of this.rowElements) {
      const dst = Number(row.dataset.destination ?? -1);
      paintLiveBar(bar, dst >= 0 ? this.live.get(dst) : undefined);
    }
  }

  #renderAll() {
    const offset = this.currentPage * this.visibleSlots;
    this.rowElements.forEach((el, localIdx) => paintMatrixRow(el, offset + localIdx, this.routes[offset + localIdx], this));
    this.#paintMeta();
    this.setLive(this.live);
  }

  #paintMeta() {
    const offset = this.currentPage * this.visibleSlots;
    const isLive = (r) => isRouteLive(normalizeRoute(r, this.depthMode, this.depthRange), this.sources, this.destinations);
    const liveAll = this.routes.filter(isLive).length;
    this.countElement.textContent = `${liveAll} / ${this.slotCount} ${this.locale === 'es' ? 'rutas' : 'routes'}`;
    this.pageButtons.forEach((btn, p) => {
      const s0 = p * this.visibleSlots;
      const count = this.routes.slice(s0, s0 + this.visibleSlots).filter(isLive).length;
      btn.textContent = count > 0 ? `B${p + 1} (${count})` : `B${p + 1}`;
      btn.classList.toggle('is-active', p === this.currentPage);
      btn.setAttribute('aria-pressed', String(p === this.currentPage));
    });
    paintFlowStrip(this.flowElement, this.routes.slice(offset, offset + this.visibleSlots), this.sources, this.destinations);
    if (this.viewMode === 'graph') {
      this.graphCanvas?.update({ routes: this.routes, pageOffset: offset, totalSlots: this.slotCount, activeCount: liveAll });
    }
  }

  destroy() {
    this.graphCanvas?.destroy();
    this.container?.replaceChildren();
    Object.assign(this, { rowElements: [], routes: [], live: new Map() });
  }
}

export default ModMatrix;
