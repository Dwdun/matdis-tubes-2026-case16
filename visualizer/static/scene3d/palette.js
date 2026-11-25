/**
 * visualizer/static/scene3d/palette.js
 * Palet warna sesi, gaya bangunan, injeksi CSS overlay, dan tekstur prosedural ringan.
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  const SESSION_PALETTE = [
    { index: 1, hex: '#f59e0b', name: 'Amber Gold' },
    { index: 2, hex: '#8b5cf6', name: 'Royal Violet' },
    { index: 3, hex: '#0ea5e9', name: 'Sky Cerulean' },
    { index: 4, hex: '#ef4444', name: 'Crimson Alert' },
    { index: 5, hex: '#10b981', name: 'Emerald Green' },
    { index: 6, hex: '#f97316', name: 'Tangerine Coral' },
    { index: 7, hex: '#ec4899', name: 'Magenta Rose' },
    { index: 8, hex: '#3b82f6', name: 'Cobalt Blue' }
  ];

  const BUILDING_PALETTES = [
    { wall: '#ebe5dc', trim: '#c85a32', roof: '#8c4328', plinth: '#6e6a64' },
    { wall: '#e4e8ec', trim: '#3b6e8c', roof: '#4a5560', plinth: '#626870' },
    { wall: '#f2eadf', trim: '#2e6f56', roof: '#355e4b', plinth: '#6b655e' },
    { wall: '#ede0d4', trim: '#b87d3b', roof: '#6e5239', plinth: '#5e5852' }
  ];

  const STYLE_PALETTES = {
    'hdb-red':    { wall: '#a83a36', trim: '#e2e8f0', roof: '#7cb9e8', plinth: '#7f1d1d' },
    'hdb-white':  { wall: '#eceae4', trim: '#cbd5e1', roof: '#94a3b8', plinth: '#64748b' },
    'market':     { wall: '#e5ddd0', trim: '#b9382c', roof: '#c94a38', plinth: '#78716c' },
    'mosque':     { wall: '#e8d79c', trim: '#0f766e', roof: '#d4c385', plinth: '#92400e' },
    'utility':    { wall: '#7c828a', trim: '#4b5563', roof: '#525861', plinth: '#374151' },
    'commercial': { wall: '#e6dfd5', trim: '#94a3b8', roof: '#7c8591', plinth: '#57534e' }
  };

  const UNCOLORED_HEX = '#78716c';
  const GOAL_HEX = '#10b981';
  const HAZARD_HEX = '#dc2626';
  const DEFAULT_BUILDING_HEIGHT = 12.0;

  function colorForIndex(idx) {
    if (!idx || idx <= 0) return UNCOLORED_HEX;
    const preset = SESSION_PALETTE[(idx - 1) % SESSION_PALETTE.length];
    return preset ? preset.hex : UNCOLORED_HEX;
  }

  function nameForColorIndex(idx) {
    if (!idx || idx <= 0) return 'Belum terjadwal';
    const preset = SESSION_PALETTE[(idx - 1) % SESSION_PALETTE.length];
    return preset ? preset.name : `Sesi #${idx}`;
  }

  let stylesInjected = false;
  function injectScene3DStyles() {
    if (stylesInjected || typeof document === 'undefined' || !document.head) return;
    stylesInjected = true;
    const style = document.createElement('style');
    style.id = 'scene3d-realistic-styles';
    style.textContent = `
      .scene3d-root {
        position: relative;
        width: 100%;
        height: 100%;
        min-height: 360px;
        overflow: hidden;
        background: linear-gradient(180deg, #8ec5fc 0%, #d4e8f8 55%, #c8d6c2 100%);
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        color: #0f172a;
        user-select: none;
      }
      .scene3d-canvas-wrap, .scene3d-canvas-wrap canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
      .scene3d-badges {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 3;
        overflow: hidden;
      }
      .scene3d-badge {
        position: absolute;
        transform: translate(-50%, -100%);
        padding: 4px 9px 4px 8px;
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(6px);
        border: 1px solid rgba(15, 23, 42, 0.14);
        border-left: 5px solid var(--badge-color, #64748b);
        border-radius: 6px;
        color: #0f172a;
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.15);
        pointer-events: none;
      }
      .scene3d-badge.is-recolored {
        background: #fef2f2;
        border-color: #ef4444;
        color: #991b1b;
        box-shadow: 0 0 14px rgba(239, 68, 68, 0.45);
      }
      .scene3d-badge.is-highlighted {
        border-color: #f59e0b;
        box-shadow: 0 0 16px rgba(245, 158, 11, 0.55);
      }
      .scene3d-badge.is-goal {
        background: #ecfdf5;
        border-color: #10b981;
        border-left-color: #059669;
        color: #065f46;
      }
      .scene3d-badge.is-hazard {
        border-color: #ef4444;
        border-left-color: #dc2626;
        background: #fef2f2;
        color: #991b1b;
      }
      .scene3d-legend {
        position: absolute;
        top: 16px;
        left: 16px;
        z-index: 4;
        background: rgba(255, 255, 255, 0.68);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.72);
        border-radius: 14px;
        padding: 12px 15px;
        width: 280px;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.1);
        color: #0f172a;
        pointer-events: auto;
      }
      .scene3d-legend-title {
        font-size: 11.5px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #1e40af;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        padding-bottom: 6px;
        margin-bottom: 8px;
        font-weight: 800;
      }
      .scene3d-legend-items {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        font-size: 12.5px;
        font-weight: 600;
      }
      .scene3d-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: #1e293b;
      }
      .scene3d-swatch {
        width: 12px;
        height: 12px;
        border-radius: 3px;
        border: 1px solid rgba(15, 23, 42, 0.2);
        display: inline-block;
      }
      .scene3d-evac-ticker {
        position: absolute;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 5;
        display: none;
        align-items: center;
        gap: 10px;
        background: rgba(255, 255, 255, 0.78);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.75);
        border-radius: 999px;
        padding: 8px 18px;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.14);
        color: #0f172a;
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
        pointer-events: none;
      }
      .scene3d-evac-ticker.is-visible { display: inline-flex; }
      .scene3d-evac-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #dc2626;
        box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.22);
      }
      .scene3d-evac-dot.is-done {
        background: #059669;
        box-shadow: 0 0 0 4px rgba(5, 150, 105, 0.22);
      }
      .scene3d-wave-tag {
        position: absolute;
        transform: translate(-50%, -100%);
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.92);
        border: 1.5px solid var(--wave-color, #2563eb);
        color: #0f172a;
        font-size: 11px;
        font-weight: 800;
        white-space: nowrap;
        box-shadow: 0 3px 10px rgba(15, 23, 42, 0.18);
        pointer-events: none;
        display: none;
      }
      .scene3d-tooltip {
        position: absolute;
        z-index: 8;
        pointer-events: none;
        display: none;
        min-width: 285px;
        max-width: 375px;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(12px);
        border: 1px solid #cbd5e1;
        border-top: 4px solid #2563eb;
        border-radius: 12px;
        padding: 14px 16px;
        box-shadow: 0 16px 36px rgba(15, 23, 42, 0.22);
        color: #0f172a;
      }
      .scene3d-tooltip-kicker {
        font-size: 11.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #2563eb;
        margin-bottom: 3px;
      }
      .scene3d-tooltip-head {
        font-size: 16.5px;
        font-weight: 800;
        color: #0f172a;
        margin-bottom: 9px;
        border-bottom: 1px solid #e2e8f0;
        padding-bottom: 7px;
      }
      .scene3d-tooltip-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 14px;
        font-size: 13.5px;
        line-height: 1.65;
        color: #475569;
      }
      .scene3d-tooltip-row strong { color: #0f172a; font-weight: 700; text-align: right; }
      .scene3d-tooltip-xray {
        margin-top: 8px;
        padding: 6px 9px;
        border-radius: 7px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.45;
      }
      .scene3d-tooltip-attribution {
        position: absolute;
        right: 12px;
        bottom: 10px;
        z-index: 4;
        background: rgba(255, 255, 255, 0.85);
        border: 1px solid rgba(15, 23, 42, 0.12);
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 11.5px;
        color: #334155;
      }
      .scene3d-fallback {
        position: absolute;
        inset: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        background: rgba(255, 255, 255, 0.96);
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 24px;
        color: #0f172a;
        font-size: 14px;
        z-index: 10;
      }
    `;
    document.head.appendChild(style);
  }

  function createBuildingFacadeTexture(THREE, palette) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = palette.wall;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 4, 256);

    const floors = 8;
    const bays = 4;
    const floorH = 256 / floors;
    const bayW = 256 / bays;
    let seed = 101;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let f = 0; f < floors; f++) {
      const y = f * floorH;
      ctx.fillStyle = palette.trim;
      ctx.fillRect(0, y, 256, 4);
      for (let b = 0; b < bays; b++) {
        const x = b * bayW;
        const winX = x + 8;
        const winY = y + 8;
        const winW = bayW - 16;
        const winH = floorH - 13;
        ctx.fillStyle = '#475569';
        ctx.fillRect(winX - 1, winY - 1, winW + 2, winH + 2);
        ctx.fillStyle = rand() > 0.85 ? '#fef3c7' : '#6488a8';
        ctx.fillRect(winX, winY, winW, winH);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(winX + winW * 0.5 - 1, winY, 2, winH);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(winX + winW - 8, winY + winH - 5, 7, 5);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.RepeatWrapping) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    return tex;
  }

  function createParkGroundTexture(THREE) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#658854';
    ctx.fillRect(0, 0, 256, 256);

    let seed = 77;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#739960' : '#577747';
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      if (ctx.arc) ctx.arc(rand() * 256, rand() * 256, 2 + rand() * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.RepeatWrapping) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (tex.repeat) tex.repeat.set(16, 16);
    }
    return tex;
  }

  let cachedShadowTex = null;
  function createContactShadowTexture(THREE) {
    if (cachedShadowTex) return cachedShadowTex;
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    cachedShadowTex = new THREE.CanvasTexture(canvas);
    return cachedShadowTex;
  }

  NS.palette = {
    SESSION_PALETTE,
    BUILDING_PALETTES,
    STYLE_PALETTES,
    UNCOLORED_HEX,
    GOAL_HEX,
    HAZARD_HEX,
    DEFAULT_BUILDING_HEIGHT,
    colorForIndex,
    nameForColorIndex,
    injectScene3DStyles,
    createBuildingFacadeTexture,
    createParkGroundTexture,
    createContactShadowTexture
  };
})(typeof window !== 'undefined' ? window : globalThis);

