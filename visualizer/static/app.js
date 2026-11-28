/**
 * visualizer/static/app.js
 * Pengendali utama halaman web: menyinkronkan GraphView (Greedy & DSATUR)
 * dan Scene3D pada frame, skenario, radius, dan highlight yang sama.
 */
(function (global) {
  'use strict';

  const SESSION_COLORS = [
    { bg: '#0D99FF', fg: '#FFFFFF' },
    { bg: '#F24822', fg: '#FFFFFF' },
    { bg: '#14AE5C', fg: '#FFFFFF' },
    { bg: '#FFCD29', fg: '#1E1E1E' },
    { bg: '#9747FF', fg: '#FFFFFF' },
    { bg: '#FF7262', fg: '#1E1E1E' },
    { bg: '#00B6B6', fg: '#FFFFFF' },
    { bg: '#EC4899', fg: '#FFFFFF' },
  ];

  const state = {
    scenariosMeta: [],
    scenarioData: null,
    osmData: null,
    selectedScenario: 'S1',
    selectedPolicy: 'local_repair',
    selectedAlgo: 'dsatur',
    mode: '2d',
    traces: { greedy: null, dsatur: null },
    stepIndex: 0,
    timerId: null,
    activeSessionFilter: null,
  };

  const viewGreedy = new global.GraphView(document.getElementById('graph-greedy'));
  const viewDsatur = new global.GraphView(document.getElementById('graph-dsatur'));
  let scene3d = null;

  const els = {
    selScenario: document.getElementById('sel-scenario'),
    selPolicy: document.getElementById('sel-policy'),
    selAlgo: document.getElementById('sel-algo'),
    btnMode2d: document.getElementById('btn-mode-2d'),
    btnMode3d: document.getElementById('btn-mode-3d'),
    btnInspector: document.getElementById('btn-toggle-inspector'),
    btnSaveImg: document.getElementById('btn-save-img'),
    stage2d: document.getElementById('stage-2d'),
    stage3d: document.getElementById('stage-3d'),
    scene3dContainer: document.getElementById('scene3d-container'),
    inspector: document.getElementById('inspector-panel'),
    badgeGreedy: document.getElementById('badge-greedy'),
    badgeDsatur: document.getElementById('badge-dsatur'),
    metricsTag: document.getElementById('metrics-scenario-tag'),
    metricsBody: document.getElementById('metrics-tbody'),
    orderAlgoLabel: document.getElementById('order-algo-label'),
    orderList: document.getElementById('order-list'),
    btnClearHl: document.getElementById('btn-clear-hl'),
    eventLog: document.getElementById('event-log'),
    btnPlay: document.getElementById('btn-play'),
    btnPause: document.getElementById('btn-pause'),
    stepSlider: document.getElementById('step-slider'),
    stepBadge: document.getElementById('step-badge'),
  };

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Gagal memuat ${url}: ${res.status}`);
    return res.json();
  }

  function ensureScene3D() {
    if (scene3d) return scene3d;
    if (typeof global.Scene3D === 'function') {
      scene3d = new global.Scene3D(els.scene3dContainer);
      if (state.scenarioData) {
        scene3d.setScenario(state.scenarioData, state.osmData);
      }
    }
    return scene3d;
  }

  function getScenarioRadius(scenarioId) {
    if (!state.scenarioData) return null;
    const sc = (state.scenarioData.scenarios || []).find((s) => String(s.id) === String(scenarioId));
    if (!sc) return null;
    if (sc.radius != null) return Number(sc.radius);
    const evIds = sc.events || [];
    if (evIds.length === 0) return null;
    const ev = (state.scenarioData.events || []).find((e) => e.id === evIds[0]);
    return ev && ev.radius != null ? Number(ev.radius) : null;
  }

  function computeSessionOrder(frame) {
    if (!frame || !frame.colors || !state.scenarioData) return [];
    const hazard = (state.scenarioData.hazards || [])[0];
    const hPos = hazard && hazard.pos ? hazard.pos : [0, 0];
    const posMap = new Map();
    for (const n of state.scenarioData.nodes || []) {
      posMap.set(n.id, n.pos);
    }

    const groups = new Map();
    for (const [zid, cNum] of Object.entries(frame.colors)) {
      if (!groups.has(cNum)) groups.set(cNum, []);
      const p = posMap.get(zid);
      const dist = p ? Math.hypot(p[0] - hPos[0], p[1] - hPos[1]) : Infinity;
      groups.get(cNum).push({ id: zid, dist });
    }

    const sessions = Array.from(groups.entries()).map(([colorNum, members]) => {
      const dists = members.map((m) => m.dist);
      const minDist = Math.min(...dists);
      const avgDist = dists.reduce((a, b) => a + b, 0) / dists.length;
      return { colorNum: Number(colorNum), members, minDist, avgDist };
    });

    sessions.sort((a, b) => {
      if (a.minDist !== b.minDist) return a.minDist - b.minDist;
      if (a.avgDist !== b.avgDist) return a.avgDist - b.avgDist;
      return a.colorNum - b.colorNum;
    });
    return sessions;
  }

  function computeWaitMetrics(trace, frame, radius) {
    const summary = (trace && trace.summary) || {};
    if (summary.tunggu_terdekat != null && summary.tunggu_zona_bahaya != null) {
      return {
        tungguTerdekat: summary.tunggu_terdekat,
        tungguBahaya: Number(summary.tunggu_zona_bahaya).toFixed(2),
      };
    }
    const sessions = computeSessionOrder(frame);
    if (sessions.length === 0) return { tungguTerdekat: '-', tungguBahaya: '-' };

    let nearestRank = 1;
    let bestMin = Infinity;
    sessions.forEach((s, idx) => {
      if (s.minDist < bestMin) {
        bestMin = s.minDist;
        nearestRank = idx + 1;
      }
    });

    if (!radius || radius <= 0) {
      return { tungguTerdekat: nearestRank, tungguBahaya: '-' };
    }
    const dangerRanks = [];
    sessions.forEach((s, idx) => {
      const rank = idx + 1;
      for (const m of s.members) {
        if (m.dist <= radius) dangerRanks.push(rank);
      }
    });
    const avgDanger =
      dangerRanks.length > 0
        ? (dangerRanks.reduce((a, b) => a + b, 0) / dangerRanks.length).toFixed(2)
        : '-';
    return { tungguTerdekat: nearestRank, tungguBahaya: avgDanger };
  }

  function applyStep(idx) {
    const gSteps = (state.traces.greedy && state.traces.greedy.steps) || [];
    const dSteps = (state.traces.dsatur && state.traces.dsatur.steps) || [];
    const maxLen = Math.max(gSteps.length, dSteps.length, 1);
    state.stepIndex = Math.max(0, Math.min(idx, maxLen - 1));

    const gFrame = gSteps[Math.min(state.stepIndex, gSteps.length - 1)] || null;
    const dFrame = dSteps[Math.min(state.stepIndex, dSteps.length - 1)] || null;
    const activeFrame = state.selectedAlgo === 'greedy' ? gFrame : dFrame;

    const hasEvent = Boolean(activeFrame && activeFrame.event);
    const radius = hasEvent ? getScenarioRadius(state.selectedScenario) : null;

    viewGreedy.setFrame(gFrame);
    viewGreedy.setRadius(radius);
    viewDsatur.setFrame(dFrame);
    viewDsatur.setRadius(radius);

    if (scene3d && state.mode === '3d') {
      scene3d.setFrame(activeFrame);
      scene3d.setRadius(radius);
    }

    els.stepSlider.max = String(Math.max(0, maxLen - 1));
    els.stepSlider.value = String(state.stepIndex);
    const stepNum = activeFrame ? activeFrame.step : state.stepIndex;
    els.stepBadge.textContent = `Step ${stepNum} (${state.stepIndex + 1}/${maxLen})`;

    els.badgeGreedy.textContent = gFrame ? `n_colors: ${gFrame.n_colors} · valid: ${gFrame.valid}` : '-';
    els.badgeDsatur.textContent = dFrame ? `n_colors: ${dFrame.n_colors} · valid: ${dFrame.valid}` : '-';

    renderMetrics(gFrame, dFrame, radius);
    renderOrderList(activeFrame);
    renderEventLog(activeFrame, radius);
  }

  function renderMetrics(gFrame, dFrame, radius) {
    els.metricsTag.textContent = `${state.selectedScenario} · ${state.selectedPolicy}`;
    const gWait = computeWaitMetrics(state.traces.greedy, gFrame, radius);
    const dWait = computeWaitMetrics(state.traces.dsatur, dFrame, radius);

    const rows = [
      ['n_colors', gFrame ? gFrame.n_colors : '-', dFrame ? dFrame.n_colors : '-'],
      ['recolored', gFrame ? gFrame.recolored.length : '-', dFrame ? dFrame.recolored.length : '-'],
      ['ms', gFrame ? Number(gFrame.ms).toFixed(2) : '-', dFrame ? Number(dFrame.ms).toFixed(2) : '-'],
      ['tunggu_terdekat', gWait.tungguTerdekat, dWait.tungguTerdekat],
      ['tunggu_zona_bahaya', gWait.tungguBahaya, dWait.tungguBahaya],
    ];

    els.metricsBody.innerHTML = rows
      .map(([k, gv, dv]) => `<tr><td>${k}</td><td>${gv}</td><td>${dv}</td></tr>`)
      .join('');
  }

  function renderOrderList(frame) {
    els.orderAlgoLabel.textContent = state.selectedAlgo.toUpperCase();
    const sessions = computeSessionOrder(frame);
    if (sessions.length === 0) {
      els.orderList.innerHTML = '<div class="event-log">Belum ada data pewarnaan.</div>';
      return;
    }

    els.orderList.innerHTML = '';
    sessions.forEach((s, idx) => {
      const pal = SESSION_COLORS[(s.colorNum - 1) % SESSION_COLORS.length];
      const chip = document.createElement('div');
      chip.className = 'order-chip' + (state.activeSessionFilter === s.colorNum ? ' active' : '');
      const ids = s.members.map((m) => m.id);
      chip.innerHTML = `
        <span>
          <span class="order-swatch" style="background:${pal.bg};color:${pal.fg}">${s.colorNum}</span>
          <strong>Urutan #${idx + 1}</strong> · ${ids.length} zona
        </span>
        <span class="graph-card-sub">min ${s.minDist.toFixed(1)} m</span>
      `;
      chip.onclick = () => {
        state.activeSessionFilter = state.activeSessionFilter === s.colorNum ? null : s.colorNum;
        const hl = state.activeSessionFilter ? ids : [];
        viewGreedy.highlight(hl);
        viewDsatur.highlight(hl);
        if (scene3d) scene3d.highlight(hl);
        renderOrderList(frame);
      };
      els.orderList.appendChild(chip);
    });
  }

  function renderEventLog(frame, radius) {
    if (!frame) {
      els.eventLog.textContent = 'Tidak ada frame.';
      return;
    }
    const isEvent = Boolean(frame.event);
    const pill = isEvent
      ? `<span class="event-pill alert">EVENT ${frame.event} (R=${radius ?? '-'} m)</span>`
      : `<span class="event-pill calm">KONDISI AWAL / TENANG</span>`;
    const added = (frame.edges_added || []).length;
    const rec = (frame.recolored || []).length > 0 ? frame.recolored.join(', ') : 'tidak ada';
    els.eventLog.innerHTML = `
      <div style="margin-bottom:6px;">${pill}</div>
      <div>Sisi baru ditambahkan: <strong>${added}</strong></div>
      <div>Zona diwarnai ulang: <strong>${rec}</strong></div>
    `;
  }

  async function loadTracesForSelection() {
    stopPlayback();
    const sc = state.selectedScenario;
    const pol = state.selectedPolicy;
    const [gTrace, dTrace] = await Promise.all([
      fetchJson(`/api/trace/${sc}__greedy__${pol}`).catch(() => null),
      fetchJson(`/api/trace/${sc}__dsatur__${pol}`).catch(() => null),
    ]);
    state.traces.greedy = gTrace;
    state.traces.dsatur = dTrace;
    state.activeSessionFilter = null;
    viewGreedy.highlight([]);
    viewDsatur.highlight([]);
    applyStep(0);
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    const is3d = nextMode === '3d';
    els.btnMode2d.classList.toggle('active', !is3d);
    els.btnMode3d.classList.toggle('active', is3d);
    els.stage2d.classList.toggle('is-visible', !is3d);
    els.stage2d.classList.toggle('is-hidden', is3d);
    els.stage3d.classList.toggle('is-visible', is3d);
    els.stage3d.classList.toggle('is-hidden', !is3d);

    if (is3d) {
      const s3 = ensureScene3D();
      if (s3) {
        if (typeof s3.resize === 'function') s3.resize();
        applyStep(state.stepIndex);
      }
    }
  }

  function startPlayback() {
    if (state.timerId) return;
    const steps = (state.traces[state.selectedAlgo] && state.traces[state.selectedAlgo].steps) || [];
    if (steps.length <= 1) return;
    state.timerId = setInterval(() => {
      const next = (state.stepIndex + 1) % steps.length;
      applyStep(next);
    }, 1500);
  }

  function stopPlayback() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function saveSnapshot() {
    if (state.mode === '3d' && scene3d && scene3d.renderer && scene3d.renderer.domElement) {
      const url = scene3d.renderer.domElement.toDataURL('image/png');
      triggerDownload(url, `case16_3d_${state.selectedScenario}_${state.selectedAlgo}.png`);
      return;
    }
    const targetId = state.selectedAlgo === 'greedy' ? 'graph-greedy' : 'graph-dsatur';
    const svg = document.querySelector(`#${targetId} svg`);
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f5f6f8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      triggerDownload(canvas.toDataURL('image/png'), `case16_2d_${state.selectedScenario}_${state.selectedAlgo}.png`);
    };
    img.src = url;
  }

  function triggerDownload(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function init() {
    const [scenariosList, case16Data, osmData] = await Promise.all([
      fetchJson('/api/scenarios'),
      fetchJson('/api/scenario/case16'),
      fetchJson('/api/osm').catch(() => null),
    ]);

    state.scenariosMeta = scenariosList;
    state.scenarioData = case16Data;
    state.osmData = osmData;

    const caseEntry = scenariosList.find((s) => s.name === 'case16') || scenariosList[0];
    const scIds = (caseEntry && caseEntry.scenarios) || ['S0', 'S1', 'S2'];
    els.selScenario.innerHTML = scIds.map((id) => `<option value="${id}">${id}</option>`).join('');
    state.selectedScenario = scIds.includes('S1') ? 'S1' : scIds[0];
    els.selScenario.value = state.selectedScenario;

    viewGreedy.setScenario(case16Data, osmData);
    viewDsatur.setScenario(case16Data, osmData);

    els.selScenario.onchange = () => {
      state.selectedScenario = els.selScenario.value;
      loadTracesForSelection();
    };
    els.selPolicy.onchange = () => {
      state.selectedPolicy = els.selPolicy.value;
      loadTracesForSelection();
    };
    els.selAlgo.onchange = () => {
      state.selectedAlgo = els.selAlgo.value;
      applyStep(state.stepIndex);
    };
    els.btnMode2d.onclick = () => setMode('2d');
    els.btnMode3d.onclick = () => setMode('3d');
    els.btnToggleInspector?.addEventListener('click', () => {});
    els.btnInspector.onclick = () => els.inspector.classList.toggle('collapsed');
    els.btnSaveImg.onclick = saveSnapshot;
    els.btnPlay.onclick = startPlayback;
    els.btnPause.onclick = stopPlayback;
    els.stepSlider.oninput = () => {
      stopPlayback();
      applyStep(Number(els.stepSlider.value));
    };
    els.btnClearHl.onclick = () => {
      state.activeSessionFilter = null;
      viewGreedy.highlight([]);
      viewDsatur.highlight([]);
      if (scene3d) scene3d.highlight([]);
      const steps = (state.traces[state.selectedAlgo] && state.traces[state.selectedAlgo].steps) || [];
      renderOrderList(steps[state.stepIndex]);
    };

    await loadTracesForSelection();
  }

  init().catch((err) => {
    console.error(err);
    els.eventLog.textContent = `Gagal memuat: ${err.message}`;
  });
})(window);
