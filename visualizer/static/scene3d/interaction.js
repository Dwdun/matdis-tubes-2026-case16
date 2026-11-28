/**
 * visualizer/static/scene3d/interaction.js
 * Operator Interaksi & Overlay UI: DOM overlay, raycasting hover, cutaway interior gedung, tooltip, dan legenda.
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  function buildDOM(ctx) {
    ctx._rootEl = document.createElement('div');
    ctx._rootEl.className = 'scene3d-root';

    ctx._canvasWrapEl = document.createElement('div');
    ctx._canvasWrapEl.className = 'scene3d-canvas-wrap';

    ctx._badgesEl = document.createElement('div');
    ctx._badgesEl.className = 'scene3d-badges';

    ctx._legendEl = document.createElement('div');
    ctx._legendEl.className = 'scene3d-legend';
    ctx._legendEl.innerHTML = `
      <div class="scene3d-legend-title">Jadwal Sesi Evakuasi</div>
      <div class="scene3d-legend-items"></div>
    `;

    ctx._evacTickerEl = document.createElement('div');
    ctx._evacTickerEl.className = 'scene3d-evac-ticker';

    ctx._tooltipEl = document.createElement('div');
    ctx._tooltipEl.className = 'scene3d-tooltip';

    ctx._attributionEl = document.createElement('div');
    ctx._attributionEl.className = 'scene3d-tooltip-attribution';
    ctx._attributionEl.textContent = '© OpenStreetMap contributors';

    ctx._rootEl.appendChild(ctx._canvasWrapEl);
    ctx._rootEl.appendChild(ctx._badgesEl);
    ctx._rootEl.appendChild(ctx._legendEl);
    ctx._rootEl.appendChild(ctx._evacTickerEl);
    ctx._rootEl.appendChild(ctx._tooltipEl);
    ctx._rootEl.appendChild(ctx._attributionEl);
    ctx.container.appendChild(ctx._rootEl);
  }

  function showFallback(ctx, msg) {
    const fb = document.createElement('div');
    fb.className = 'scene3d-fallback';
    fb.innerHTML = `<strong style="color:#1e40af;margin-bottom:8px;">Mode 3D Tidak Tersedia</strong><div>${msg}</div>`;
    ctx._rootEl.appendChild(fb);
  }

  function setHoveredBuilding(ctx, buildingMesh) {
    // Hanya gedung yang berisi node/warga (containedNodes.length > 0) yang dibuat transparan; sisanya tetap solid
    const canCutaway = Boolean(
      buildingMesh &&
      buildingMesh.userData &&
      Array.isArray(buildingMesh.userData.containedNodes) &&
      buildingMesh.userData.containedNodes.length > 0
    );
    const targetMesh = canCutaway ? buildingMesh : null;
    if (ctx._hoveredBuilding === targetMesh) return;

    if (ctx._hoveredBuilding && ctx._hoveredBuilding.userData) {
      const prev = ctx._hoveredBuilding.userData;
      for (const mat of (prev.xrayMaterials || [])) {
        mat.transparent = false;
        mat.opacity = 1.0;
        mat.depthWrite = true;
        mat.needsUpdate = true;
      }
      if (prev.interiorGroup) prev.interiorGroup.visible = false;
    }
    ctx._hoveredBuilding = targetMesh;
    if (ctx._hoveredBuilding && ctx._hoveredBuilding.userData) {
      const next = ctx._hoveredBuilding.userData;
      for (const mat of (next.xrayMaterials || [])) {
        mat.transparent = true;
        mat.opacity = 0.44;
        mat.depthWrite = false;
        mat.needsUpdate = true;
      }
      if (next.interiorGroup) next.interiorGroup.visible = true;
    }
    ctx._renderOnce();
  }

  function handleHover(ctx, clientX, clientY) {
    if (!ctx._webglAvailable || !ctx._raycaster || !ctx.camera) return;
    ctx._raycaster.setFromCamera(ctx._pointerNDC, ctx.camera);
    const hits = ctx._raycaster.intersectObjects(ctx._interactables, false);
    if (!hits || hits.length === 0) {
      ctx._tooltipEl.style.display = 'none';
      setHoveredBuilding(ctx, null);
      return;
    }

    const hit = hits[0].object;
    const data = hit.userData || {};

    if (data.kind === 'building') {
      setHoveredBuilding(ctx, hit);
    } else if (data.kind === 'zone' || data.kind === 'tujuan') {
      const containerMesh = ctx._buildingMeshes.find(
        (bm) => bm.userData && Array.isArray(bm.userData.containedNodes) && bm.userData.containedNodes.includes(data.id)
      );
      setHoveredBuilding(ctx, containerMesh || null);
    } else {
      setHoveredBuilding(ctx, null);
    }

    ctx._tooltipEl.style.display = 'block';
    const maxW = ctx.container.clientWidth || 800;
    ctx._tooltipEl.style.left = `${(clientX + 390 > maxW) ? Math.max(12, clientX - 370) : (clientX + 18)}px`;
    ctx._tooltipEl.style.top = `${Math.max(clientY - 16, 12)}px`;

    if (data.kind === 'zone' || data.kind === 'tujuan') {
      const rec = ctx._nodeRecords.get(data.id);
      const cIdx = rec ? rec.colorIndex : 0;
      const status = rec && rec.isGoal ? 'Titik Kumpul Aman' : (rec && rec.isRecolored ? 'Berganti Warna (Recolored)' : 'Stabil');
      ctx._tooltipEl.innerHTML = `
        <div class="scene3d-tooltip-kicker">Info Zona &bull; ${data.id}</div>
        <div class="scene3d-tooltip-head">${data.label}</div>
        <div class="scene3d-tooltip-row"><span>Nomor Warna:</span><strong>${cIdx > 0 ? '#' + cIdx + ' (' + ctx._pal.nameForColorIndex(cIdx) + ')' : (rec && rec.isGoal ? 'Tujuan' : 'Belum diwarnai')}</strong></div>
        <div class="scene3d-tooltip-row"><span>Jarak ke Sarang:</span><strong>${Number(data.distanceToHazard).toFixed(2)} m</strong></div>
        <div class="scene3d-tooltip-row"><span>Koordinat (x,y):</span><strong>(${data.pos[0]} m, ${data.pos[1]} m)</strong></div>
        ${data.onBuilding ? `<div class="scene3d-tooltip-row"><span>Di Dalam Gedung:</span><strong>${data.onBuilding}</strong></div>` : ''}
        <div class="scene3d-tooltip-row"><span>Status Step:</span><strong>${status}</strong></div>
      `;
    } else if (data.kind === 'hazard') {
      ctx._tooltipEl.innerHTML = `
        <div class="scene3d-tooltip-kicker">Titik Bahaya &bull; ${data.id}</div>
        <div class="scene3d-tooltip-head">${data.label}</div>
        <div class="scene3d-tooltip-row"><span>Posisi Acuan:</span><strong>(0.0 m, 0.0 m)</strong></div>
        <div class="scene3d-tooltip-row"><span>Radius Aktif:</span><strong>${ctx._currentRadius ? ctx._currentRadius.toFixed(1) + ' m' : 'Tidak aktif'}</strong></div>
      `;
    } else if (data.kind === 'building') {
      const floorsText = data.levels ? `${data.levels} lantai` : `~${Math.max(1, Math.round(data.height / 3))} lantai`;
      const dimText = (data.width && data.depth) ? `${Number(data.width).toFixed(1)} m × ${Number(data.depth).toFixed(1)} m` : '-';
      const areaText = data.area_m2 ? `${Number(data.area_m2).toFixed(0)} m²` : null;
      let insideHtml = '';
      if (Array.isArray(data.containedNodes) && data.containedNodes.length > 0) {
        const tags = data.containedNodes.map((nid) => {
          const nr = ctx._nodeRecords.get(nid);
          if (!nr) return nid;
          return nr.isGoal ? `${nid} (Tujuan Aman)` : (nr.colorIndex > 0 ? `${nid} (#${nr.colorIndex})` : nid);
        }).join(', ');
        insideHtml = `<div class="scene3d-tooltip-xray">👁 Interior Aktif<br/>Isi gedung: <strong>${tags}</strong></div>`;
      }
      ctx._tooltipEl.innerHTML = `
        <div class="scene3d-tooltip-kicker">Bangunan OSM &bull; ${data.id}</div>
        <div class="scene3d-tooltip-head">${data.name}</div>
        <div class="scene3d-tooltip-row"><span>Ukuran Tapak:</span><strong>${dimText}</strong></div>
        <div class="scene3d-tooltip-row"><span>Tinggi Gedung:</span><strong>${Number(data.height).toFixed(1)} m (${floorsText})</strong></div>
        ${areaText ? `<div class="scene3d-tooltip-row"><span>Luas Tapak:</span><strong>${areaText}</strong></div>` : ''}
        ${insideHtml}
      `;
    }
  }

  function bindEvents(ctx) {
    const dom = ctx.renderer && ctx.renderer.domElement;
    if (!dom) return;
    dom.addEventListener('mousemove', (ev) => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ctx._pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ctx._pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      handleHover(ctx, ev.clientX - rect.left, ev.clientY - rect.top);
    });
    dom.addEventListener('mouseleave', () => {
      ctx._tooltipEl.style.display = 'none';
      setHoveredBuilding(ctx, null);
    });
    if (typeof ResizeObserver !== 'undefined') {
      ctx._resizeObserver = new ResizeObserver(() => ctx.resize());
      ctx._resizeObserver.observe(ctx.container);
    } else if (global.addEventListener) {
      global.addEventListener('resize', () => ctx.resize());
    }
  }

  function updateLegend(ctx, frame) {
    const items = ctx._legendEl && ctx._legendEl.querySelector('.scene3d-legend-items');
    if (!items) return;
    const used = new Set();
    if (frame && frame.colors) {
      for (const v of Object.values(frame.colors)) if (Number(v) > 0) used.add(Number(v));
    }
    const order = (frame && Array.isArray(frame.order) && frame.order.length > 0)
      ? frame.order
      : Array.from(used).sort((a, b) => a - b);
    if (order.length === 0) {
      items.innerHTML = '<span style="color:#64748b;">Belum ada sesi aktif</span>';
      return;
    }
    items.innerHTML = order.map((cIdx, i) => `
      <span class="scene3d-legend-item" title="${ctx._pal.nameForColorIndex(cIdx)}">
        <span class="scene3d-swatch" style="background:${ctx._pal.colorForIndex(cIdx)};"></span>
        <span>G${i + 1} (#${cIdx})</span>
      </span>
    `).join('');
  }

  NS.interaction = {
    buildDOM,
    showFallback,
    setHoveredBuilding,
    handleHover,
    bindEvents,
    updateLegend
  };
})(typeof window !== 'undefined' ? window : globalThis);

