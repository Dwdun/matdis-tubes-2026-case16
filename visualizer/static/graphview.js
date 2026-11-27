(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const W = 800, H = 560, PAD = 50;
  // Palet Okabe-Ito (ramah buta warna). Lebih dari 8 sesi: berulang.
  const PALETTE = ['#E69F00', '#56B4E9', '#009E73', '#F0E442',
                   '#0072B2', '#D55E00', '#CC79A7', '#999999'];
  const colorOf = (n) => PALETTE[(n - 1) % PALETTE.length];

  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  class GraphView {
    constructor(container) {
      this.container = container;
      container.classList.add('gv-wrap');
      this.svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'gv-svg' }, container);
      // urutan lapisan: bawah ke atas
      this.gRadius = svgEl('g', {}, this.svg);
      this.gHazard = svgEl('g', {}, this.svg);
      this.gEdges = svgEl('g', {}, this.svg);
      this.gAdded = svgEl('g', {}, this.svg);
      this.gNodes = svgEl('g', {}, this.svg);

      this.tooltip = document.createElement('div');
      this.tooltip.className = 'gv-tooltip';
      container.appendChild(this.tooltip);
      this.legend = document.createElement('div');
      this.legend.className = 'gv-legend';
      container.appendChild(this.legend);

      this.nodes = [];
      this.hazards = [];
      this.nodeEls = new Map();
      this.pos = new Map();
    }

    // ---- koordinat meter -> piksel (sumbu y ke selatan = ke bawah di SVG) ----
    _fit() {
      const pts = this.nodes.map((n) => n.pos).concat(this.hazards.map((h) => h.pos));
      if (!pts.length) { this.scale = 1; this.ox = W / 2; this.oy = H / 2; return; }
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const w = Math.max(maxX - minX, 1), h = Math.max(maxY - minY, 1);
      this.scale = Math.min((W - 2 * PAD) / w, (H - 2 * PAD) / h);
      this.ox = (W - w * this.scale) / 2 - minX * this.scale;
      this.oy = (H - h * this.scale) / 2 - minY * this.scale;
    }
    _px(p) { return [p[0] * this.scale + this.ox, p[1] * this.scale + this.oy]; }

    _dist(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }

    setScenario(scenario, osm) {
      const sc = scenario || {};
      this.nodes = sc.nodes || [];
      this.hazards = sc.hazards || [];
      this.edges = sc.edges || [];
      for (const g of [this.gRadius, this.gHazard, this.gEdges, this.gAdded, this.gNodes]) {
        g.textContent = '';
      }
      this.nodeEls.clear();
      this.pos.clear();
      this.legend.textContent = '';
      this._fit();
      for (const n of this.nodes) this.pos.set(n.id, this._px(n.pos));

      // jalur fisik: sempit = tebal, lebar = tipis putus-putus
      for (const e of this.edges) {
        const a = this.pos.get(e.a), b = this.pos.get(e.b);
        if (!a || !b) continue;
        svgEl('line', {
          x1: a[0], y1: a[1], x2: b[0], y2: b[1],
          class: e.narrow === 'ya' ? 'gv-edge-narrow' : 'gv-edge-wide'
        }, this.gEdges);
      }

      // sarang
      for (const h of this.hazards) {
        const [x, y] = this._px(h.pos);
        svgEl('circle', { cx: x, cy: y, r: 11, class: 'gv-hazard' }, this.gHazard);
        const t = svgEl('text', { x: x, y: y, class: 'gv-hazard-txt' }, this.gHazard);
        t.textContent = '!';
      }

      // node
      for (const n of this.nodes) this._drawNode(n);
    }

    _drawNode(n) {
      const [x, y] = this.pos.get(n.id);
      const g = svgEl('g', {}, this.gNodes);
      let shape;
      if (n.kind === 'tujuan') {
        shape = svgEl('rect', { x: x - 14, y: y - 14, width: 28, height: 28, class: 'gv-shape' }, g);
      } else {
        shape = svgEl('circle', { cx: x, cy: y, r: 15, class: 'gv-shape' }, g);
      }
      svgEl('circle', { cx: x, cy: y, r: 21, class: 'gv-ring' }, g);
      const num = svgEl('text', { x: x, y: y, class: 'gv-num' }, g);

      g.addEventListener('mouseenter', (ev) => this._showTip(n, ev));
      g.addEventListener('mousemove', (ev) => this._moveTip(ev));
      g.addEventListener('mouseleave', () => { this.tooltip.style.display = 'none'; });

      this.nodeEls.set(n.id, { g, shape, num });
    }

    _showTip(n, ev) {
      this.tooltip.textContent = '';
      const lines = [n.id, n.label || ''];
      if (this.hazards.length) {
        const d = this._dist(n.pos, this.hazards[0].pos);
        lines.push('Jarak ke sarang: ' + d.toFixed(1) + ' m');
      }
      for (const t of lines) {
        const d = document.createElement('div');
        d.textContent = t;
        this.tooltip.appendChild(d);
      }
      this.tooltip.style.display = 'block';
      this._moveTip(ev);
    }
    _moveTip(ev) {
      const r = this.container.getBoundingClientRect();
      this.tooltip.style.left = (ev.clientX - r.left + 12) + 'px';
      this.tooltip.style.top = (ev.clientY - r.top + 12) + 'px';
    }

    setFrame(frame) {
      const colors = (frame && frame.colors) || {};
      const recolored = new Set((frame && frame.recolored) || []);

      for (const [id, rec] of this.nodeEls) {
        const c = colors[id];
        if (c == null) {
          rec.shape.style.fill = '#fff';
          rec.num.textContent = '';
        } else {
          rec.shape.style.fill = colorOf(c);
          rec.num.textContent = c;
        }
        rec.g.classList.toggle('gv-recolored', recolored.has(id));
      }

      // sisi baru dari event (hanya milik frame ini)
      this.gAdded.textContent = '';
      for (const [a, b] of ((frame && frame.edges_added) || [])) {
        const p = this.pos.get(a), q = this.pos.get(b);
        if (!p || !q) continue;
        svgEl('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'gv-edge-added' }, this.gAdded);
      }

      this._drawLegend(colors, frame && frame.n_colors);
    }

    _drawLegend(colors, nColors) {
      const used = Object.values(colors);
      const max = nColors || (used.length ? Math.max(...used) : 0);
      this.legend.textContent = '';
      for (let i = 1; i <= max; i++) {
        const item = document.createElement('span');
        item.className = 'gv-legend-item';
        const sw = document.createElement('span');
        sw.className = 'gv-swatch';
        sw.style.background = colorOf(i);
        item.appendChild(sw);
        item.appendChild(document.createTextNode('Sesi ' + i));
        this.legend.appendChild(item);
      }
    }

    setRadius(r) {
      this.gRadius.textContent = '';
      if (r == null || !this.hazards.length) return;
      const [x, y] = this._px(this.hazards[0].pos);
      svgEl('circle', { cx: x, cy: y, r: r * this.scale, class: 'gv-radius' }, this.gRadius);
    }

    highlight(ids) {
      const set = new Set(ids || []);
      for (const [id, rec] of this.nodeEls) rec.g.classList.toggle('gv-hl', set.has(id));
    }
  }

  global.GraphView = GraphView;
})(window);