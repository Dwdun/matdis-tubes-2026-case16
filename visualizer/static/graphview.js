/**
 * visualizer/static/graphview.js
 * Komponen Graf 2D (SVG) sesuai antarmuka bersama:
 *   const view = new GraphView(containerEl);
 *   view.setScenario(scenarioJson, osmJson);
 *   view.setFrame(frame);
 *   view.setRadius(r);
 *   view.highlight(nodeIds);
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Palet tetap >= 8 warna dengan kontras teks yang jelas
  const PALETTE = [
    { bg: '#0D99FF', fg: '#FFFFFF' }, // 1: Biru Figma
    { bg: '#F24822', fg: '#FFFFFF' }, // 2: Merah oranye
    { bg: '#14AE5C', fg: '#FFFFFF' }, // 3: Hijau
    { bg: '#FFCD29', fg: '#1E1E1E' }, // 4: Kuning
    { bg: '#9747FF', fg: '#FFFFFF' }, // 5: Ungu
    { bg: '#FF7262', fg: '#1E1E1E' }, // 6: Koral
    { bg: '#00B6B6', fg: '#FFFFFF' }, // 7: Teal
    { bg: '#EC4899', fg: '#FFFFFF' }, // 8: Magenta
    { bg: '#6366F1', fg: '#FFFFFF' }, // 9: Indigo
    { bg: '#84CC16', fg: '#1E1E1E' }, // 10: Lime
  ];

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function colorForSession(num) {
    if (num == null || num <= 0) return { bg: '#E5E7EB', fg: '#374151' };
    return PALETTE[(num - 1) % PALETTE.length];
  }

  class GraphView {
    constructor(containerEl) {
      if (!containerEl) {
        throw new Error('GraphView membutuhkan elemen kontainer (containerEl).');
      }
      this.container = containerEl;
      this._scenario = null;
      this._osm = null;
      this._frame = null;
      this._radius = null;
      this._highlighted = new Set();

      this._nodeMap = new Map();
      this._hazard = null;
      this._goalId = null;
      this._bounds = { minX: -50, maxX: 50, minY: -50, maxY: 50 };
      this._transform = { x: 0, y: 0, k: 1 };
      this._dragging = false;
      this._dragStart = { x: 0, y: 0 };

      this._buildDOM();
    }

    _buildDOM() {
      this.container.innerHTML = '';
      this._root = document.createElement('div');
      this._root.className = 'gv-root';

      this._svg = createSvgEl('svg', {
        class: 'gv-svg',
        viewBox: '0 0 800 560',
        preserveAspectRatio: 'xMidYMid meet',
      });

      const defs = createSvgEl('defs');
      const pattern = createSvgEl('pattern', {
        id: 'gv-figma-grid-' + Math.random().toString(36).slice(2, 8),
        width: '24',
        height: '24',
        patternUnits: 'userSpaceOnUse',
      });
      pattern.appendChild(
        createSvgEl('path', {
          d: 'M 24 0 L 0 0 0 24',
          fill: 'none',
          stroke: '#E4E7EC',
          'stroke-width': '1',
        })
      );
      defs.appendChild(pattern);
      this._gridPatternId = pattern.getAttribute('id');
      this._svg.appendChild(defs);

      // Latar grid Figma
      this._bgRect = createSvgEl('rect', {
        x: -5000,
        y: -5000,
        width: 10000,
        height: 10000,
        fill: `url(#${this._gridPatternId})`,
      });
      this._svg.appendChild(this._bgRect);

      this._viewport = createSvgEl('g', { class: 'gv-viewport' });
      this._layerBuildings = createSvgEl('g', { class: 'gv-layer-buildings' });
      this._layerRadius = createSvgEl('g', { class: 'gv-layer-radius' });
      this._layerEdges = createSvgEl('g', { class: 'gv-layer-edges' });
      this._layerAddedEdges = createSvgEl('g', { class: 'gv-layer-added-edges' });
      this._layerNodes = createSvgEl('g', { class: 'gv-layer-nodes' });

      this._viewport.appendChild(this._layerBuildings);
      this._viewport.appendChild(this._layerRadius);
      this._viewport.appendChild(this._layerEdges);
      this._viewport.appendChild(this._layerAddedEdges);
      this._viewport.appendChild(this._layerNodes);
      this._svg.appendChild(this._viewport);

      this._legendEl = document.createElement('div');
      this._legendEl.className = 'gv-legend';

      this._tooltipEl = document.createElement('div');
      this._tooltipEl.className = 'gv-tooltip';

      this._root.appendChild(this._svg);
      this._root.appendChild(this._legendEl);
      this._root.appendChild(this._tooltipEl);
      this.container.appendChild(this._root);

      this._bindPanZoom();
    }

    _bindPanZoom() {
      this._svg.addEventListener('mousedown', (e) => {
        if (e.target.closest && e.target.closest('.gv-node')) return;
        this._dragging = true;
        this._dragStart = { x: e.clientX - this._transform.x, y: e.clientY - this._transform.y };
      });
      global.addEventListener('mousemove', (e) => {
        if (!this._dragging) return;
        this._transform.x = e.clientX - this._dragStart.x;
        this._transform.y = e.clientY - this._dragStart.y;
        this._applyTransform();
      });
      global.addEventListener('mouseup', () => {
        this._dragging = false;
      });
      this._svg.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.08 : 0.92;
          const nextK = Math.max(0.5, Math.min(4.0, this._transform.k * factor));
          this._transform.k = nextK;
          this._applyTransform();
        },
        { passive: false }
      );
    }

    _applyTransform() {
      const { x, y, k } = this._transform;
      this._viewport.setAttribute('transform', `translate(${x}, ${y}) scale(${k})`);
    }

    resetView() {
      this._transform = { x: 0, y: 0, k: 1 };
      this._applyTransform();
    }

    setScenario(scenarioJson, osmJson) {
      this._scenario = scenarioJson || null;
      this._osm = osmJson || null;
      this._nodeMap.clear();
      this._hazard = null;
      this._goalId = this._scenario ? this._scenario.goal_node : null;

      if (!this._scenario) {
        this._renderAll();
        return;
      }

      const nodes = this._scenario.nodes || [];
      const hazards = this._scenario.hazards || [];
      this._hazard = hazards.length > 0 ? hazards[0] : null;

      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;

      const expand = (pos) => {
        if (!pos || pos.length < 2) return;
        minX = Math.min(minX, pos[0]);
        maxX = Math.max(maxX, pos[0]);
        minY = Math.min(minY, pos[1]);
        maxY = Math.max(maxY, pos[1]);
      };

      for (const n of nodes) {
        this._nodeMap.set(n.id, n);
        expand(n.pos);
      }
      if (this._hazard) expand(this._hazard.pos);

      if (!Number.isFinite(minX)) {
        minX = -50;
        maxX = 50;
        minY = -50;
        maxY = 50;
      }
      const pad = Math.max(12, Math.max(maxX - minX, maxY - minY) * 0.16);
      this._bounds = {
        minX: minX - pad,
        maxX: maxX + pad,
        minY: minY - pad,
        maxY: maxY + pad,
      };
      this.resetView();
      this._renderAll();
    }

    setFrame(frame) {
      this._frame = frame || null;
      this._renderAddedEdges();
      this._renderNodes();
      this._renderLegend();
    }

    setRadius(r) {
      this._radius = r == null || Number.isNaN(Number(r)) ? null : Number(r);
      this._renderRadius();
    }

    highlight(nodeIds) {
      this._highlighted = new Set(Array.isArray(nodeIds) ? nodeIds : []);
      this._renderNodes();
    }

    _toSvgPoint(pos) {
      const W = 800;
      const H = 560;
      const pad = 44;
      const { minX, maxX, minY, maxY } = this._bounds;
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
      const offsetX = (W - spanX * scale) / 2;
      const offsetY = (H - spanY * scale) / 2;
      return {
        x: offsetX + (pos[0] - minX) * scale,
        y: offsetY + (pos[1] - minY) * scale,
        scale,
      };
    }

    _distanceToHazard(pos) {
      if (!this._hazard || !this._hazard.pos || !pos) return null;
      const dx = pos[0] - this._hazard.pos[0];
      const dy = pos[1] - this._hazard.pos[1];
      return Math.hypot(dx, dy);
    }

    _renderAll() {
      this._renderBuildings();
      this._renderRadius();
      this._renderEdges();
      this._renderAddedEdges();
      this._renderNodes();
      this._renderLegend();
    }

    _renderBuildings() {
      this._layerBuildings.innerHTML = '';
      if (!this._osm || !Array.isArray(this._osm.buildings)) return;
      for (const b of this._osm.buildings) {
        if (!Array.isArray(b.polygon) || b.polygon.length < 3) continue;
        const pts = b.polygon
          .map((pt) => {
            const p = this._toSvgPoint(pt);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        this._layerBuildings.appendChild(
          createSvgEl('polygon', {
            points: pts,
            fill: 'rgba(148, 163, 184, 0.14)',
            stroke: 'rgba(148, 163, 184, 0.35)',
            'stroke-width': '1',
          })
        );
      }
    }

    _renderRadius() {
      this._layerRadius.innerHTML = '';
      if (!this._hazard || !this._hazard.pos || !this._radius || this._radius <= 0) return;
      const center = this._toSvgPoint(this._hazard.pos);
      const rPx = this._radius * center.scale;
      this._layerRadius.appendChild(
        createSvgEl('circle', {
          class: 'gv-radius-circle',
          cx: center.x.toFixed(1),
          cy: center.y.toFixed(1),
          r: rPx.toFixed(1),
        })
      );
      const lbl = createSvgEl('text', {
        class: 'gv-radius-label',
        x: center.x.toFixed(1),
        y: (center.y - rPx - 6).toFixed(1),
        'text-anchor': 'middle',
      });
      lbl.textContent = `R = ${this._radius} m`;
      this._layerRadius.appendChild(lbl);
    }

    _renderEdges() {
      this._layerEdges.innerHTML = '';
      if (!this._scenario) return;

      const conflictSet = new Set();
      for (const c of this._scenario.conflict || []) {
        const key = [c.a, c.b].sort().join('|');
        conflictSet.add(key);
      }

      const drawn = new Set();
      for (const e of this._scenario.edges || []) {
        const na = this._nodeMap.get(e.a);
        const nb = this._nodeMap.get(e.b);
        if (!na || !nb) continue;
        const pa = this._toSvgPoint(na.pos);
        const pb = this._toSvgPoint(nb.pos);
        const isNarrow = e.narrow === 'ya' || e.narrow === true || conflictSet.has([e.a, e.b].sort().join('|'));
        drawn.add([e.a, e.b].sort().join('|'));
        this._layerEdges.appendChild(
          createSvgEl('line', {
            class: isNarrow ? 'gv-edge-narrow' : 'gv-edge-wide',
            x1: pa.x.toFixed(1),
            y1: pa.y.toFixed(1),
            x2: pb.x.toFixed(1),
            y2: pb.y.toFixed(1),
          })
        );
      }

      // Pastikan sisi di conflict[] tetap tergambar bila tidak ada di edges[]
      for (const c of this._scenario.conflict || []) {
        const key = [c.a, c.b].sort().join('|');
        if (drawn.has(key)) continue;
        const na = this._nodeMap.get(c.a);
        const nb = this._nodeMap.get(c.b);
        if (!na || !nb) continue;
        const pa = this._toSvgPoint(na.pos);
        const pb = this._toSvgPoint(nb.pos);
        this._layerEdges.appendChild(
          createSvgEl('line', {
            class: 'gv-edge-narrow',
            x1: pa.x.toFixed(1),
            y1: pa.y.toFixed(1),
            x2: pb.x.toFixed(1),
            y2: pb.y.toFixed(1),
          })
        );
      }
    }

    _renderAddedEdges() {
      this._layerAddedEdges.innerHTML = '';
      if (!this._frame || !Array.isArray(this._frame.edges_added)) return;
      for (const pair of this._frame.edges_added) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const na = this._nodeMap.get(pair[0]);
        const nb = this._nodeMap.get(pair[1]);
        if (!na || !nb) continue;
        const pa = this._toSvgPoint(na.pos);
        const pb = this._toSvgPoint(nb.pos);
        this._layerAddedEdges.appendChild(
          createSvgEl('line', {
            class: 'gv-edge-added',
            x1: pa.x.toFixed(1),
            y1: pa.y.toFixed(1),
            x2: pb.x.toFixed(1),
            y2: pb.y.toFixed(1),
          })
        );
      }
    }

    _renderNodes() {
      this._layerNodes.innerHTML = '';
      if (!this._scenario) return;

      const colors = (this._frame && this._frame.colors) || {};
      const recolored = new Set((this._frame && this._frame.recolored) || []);

      for (const n of this._scenario.nodes || []) {
        const p = this._toSvgPoint(n.pos);
        const g = createSvgEl('g', {
          class: 'gv-node',
          transform: `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`,
          'data-id': n.id,
        });

        const isGoal = n.kind === 'tujuan' || n.id === this._goalId;
        const isHighlighted = this._highlighted.has(n.id);
        const isRecolored = recolored.has(n.id);

        if (isGoal) {
          if (isHighlighted) {
            g.appendChild(
              createSvgEl('rect', {
                class: 'gv-node-highlight-ring',
                x: -17,
                y: -17,
                width: 34,
                height: 34,
                rx: 7,
              })
            );
          }
          g.appendChild(
            createSvgEl('rect', {
              class: 'gv-node-goal',
              x: -12,
              y: -12,
              width: 24,
              height: 24,
            })
          );
          const txt = createSvgEl('text', {
            class: 'gv-node-num',
            fill: '#FFFFFF',
            y: 0,
          });
          txt.textContent = 'T';
          g.appendChild(txt);
        } else {
          const cNum = colors[n.id];
          const pal = colorForSession(cNum);
          if (isRecolored) {
            g.appendChild(
              createSvgEl('circle', {
                class: 'gv-node-recolored-ring',
                cx: 0,
                cy: 0,
                r: 18,
              })
            );
          }
          if (isHighlighted) {
            g.appendChild(
              createSvgEl('circle', {
                class: 'gv-node-highlight-ring',
                cx: 0,
                cy: 0,
                r: 21,
              })
            );
          }
          g.appendChild(
            createSvgEl('circle', {
              class: 'gv-node-circle',
              cx: 0,
              cy: 0,
              r: 13.5,
              fill: pal.bg,
            })
          );
          const txt = createSvgEl('text', {
            class: 'gv-node-num',
            fill: pal.fg,
            y: 0,
          });
          txt.textContent = cNum != null ? String(cNum) : '-';
          g.appendChild(txt);
        }

        const idLbl = createSvgEl('text', {
          class: 'gv-node-id',
          x: 0,
          y: 25,
        });
        idLbl.textContent = n.id;
        g.appendChild(idLbl);

        g.addEventListener('mouseenter', (e) => this._showTooltip(e, n, colors[n.id], isRecolored, isGoal));
        g.addEventListener('mousemove', (e) => this._moveTooltip(e));
        g.addEventListener('mouseleave', () => this._hideTooltip());

        this._layerNodes.appendChild(g);
      }

      // Gambar sarang (hazard) sebagai tanda khusus belah ketupat
      if (this._hazard && this._hazard.pos) {
        const hp = this._toSvgPoint(this._hazard.pos);
        const hg = createSvgEl('g', {
          class: 'gv-node',
          transform: `translate(${hp.x.toFixed(1)}, ${hp.y.toFixed(1)})`,
        });
        hg.appendChild(
          createSvgEl('polygon', {
            class: 'gv-hazard-shape',
            points: '0,-14 14,0 0,14 -14,0',
          })
        );
        const hTxt = createSvgEl('text', {
          class: 'gv-node-num',
          fill: '#FFFFFF',
          y: 0,
        });
        hTxt.textContent = '!';
        hg.appendChild(hTxt);

        const hLbl = createSvgEl('text', {
          class: 'gv-node-id',
          x: 0,
          y: 25,
        });
        hLbl.textContent = this._hazard.id || 'H01';
        hg.appendChild(hLbl);

        hg.addEventListener('mouseenter', (e) =>
          this._showTooltip(e, { id: this._hazard.id || 'H01', label: 'Sarang Tawon (Hazard)', pos: this._hazard.pos }, null, false, false, true)
        );
        hg.addEventListener('mousemove', (e) => this._moveTooltip(e));
        hg.addEventListener('mouseleave', () => this._hideTooltip());
        this._layerNodes.appendChild(hg);
      }
    }

    _renderLegend() {
      if (!this._legendEl) return;
      const colors = (this._frame && this._frame.colors) || {};
      const used = Array.from(new Set(Object.values(colors).filter((v) => v != null))).sort((a, b) => a - b);
      const count = Math.max(used.length, 0);

      let html = '';
      if (count > 0) {
        html += '<div class="gv-legend-row">';
        for (const num of used) {
          const pal = colorForSession(num);
          html += `<span class="gv-legend-item"><span class="gv-swatch" style="background:${pal.bg};color:${pal.fg}">${num}</span>Sesi ${num}</span>`;
        }
        html += '</div>';
      }
      html += `
        <div class="gv-legend-row">
          <span class="gv-legend-item"><span class="gv-line-sample gv-line-narrow"></span>Jalur sempit (konflik)</span>
          <span class="gv-legend-item"><span class="gv-line-sample gv-line-wide"></span>Jalur lebar</span>
          <span class="gv-legend-item"><span class="gv-line-sample gv-line-added"></span>Sisi event</span>
          <span class="gv-legend-item"><span class="gv-swatch" style="background:#14AE5C;color:#fff;border-radius:4px">T</span>Tujuan</span>
          <span class="gv-legend-item"><span class="gv-swatch" style="background:#F24822;color:#fff;transform:rotate(45deg);border-radius:2px"><span style="transform:rotate(-45deg)">!</span></span>Sarang</span>
        </div>
      `;
      this._legendEl.innerHTML = html;
    }

    _showTooltip(e, node, colorNum, isRecolored, isGoal, isHazard) {
      const dist = this._distanceToHazard(node.pos);
      const distStr = dist != null ? `${dist.toFixed(1)} m` : '-';
      let statusLine = '';
      if (isHazard) {
        statusLine = 'Titik acuan bahaya';
      } else if (isGoal) {
        statusLine = 'Tujuan evakuasi (tidak diwarnai)';
      } else {
        statusLine = colorNum != null ? `Sesi / Warna: ${colorNum}` : 'Belum diwarnai';
        if (isRecolored) statusLine += ' (diwarnai ulang)';
      }
      this._tooltipEl.innerHTML = `
        <div class="gv-tooltip-title">${node.id} — ${node.label || ''}</div>
        <div class="gv-tooltip-meta">${statusLine}</div>
        <div class="gv-tooltip-meta">Jarak ke sarang: ${distStr}</div>
      `;
      this._tooltipEl.classList.add('visible');
      this._moveTooltip(e);
    }

    _moveTooltip(e) {
      const rect = this._root.getBoundingClientRect();
      const x = Math.min(rect.width - 180, Math.max(10, e.clientX - rect.left + 12));
      const y = Math.min(rect.height - 80, Math.max(10, e.clientY - rect.top + 12));
      this._tooltipEl.style.left = `${x}px`;
      this._tooltipEl.style.top = `${y}px`;
    }

    _hideTooltip() {
      this._tooltipEl.classList.remove('visible');
    }
  }

  global.GraphView = GraphView;
})(window);
