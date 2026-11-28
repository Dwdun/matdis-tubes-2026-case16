/**
 * visualizer/static/app.js
 * Pengendali terpadu 2D (GraphView) & 3D (Scene3D) dengan animasi step-by-step
 * pewarnaan simpul satu per satu lalu lanjut ke event dan alur evakuasi.
 */
(function (global) {
  'use strict';

  // Palet sama persis dengan scene3d/palette.js
  const SESSION_HEX = [
    '#f59e0b', // 1
    '#8b5cf6', // 2
    '#0ea5e9', // 3
    '#ef4444', // 4
    '#10b981', // 5
    '#f97316', // 6
    '#ec4899', // 7
    '#3b82f6', // 8
  ];

  const state = {
    scenarioData: null,
    osmData: null,
    selectedScenario: 'S1',
    selectedAlgo: 'dsatur',
    selectedPolicy: 'local_repair',
    mode: '2d',
    trace: null,
    otherTrace: null,
    timeline: [],
    substepIdx: 0,
    playing: false,
    timerId: null,
    activeSessionFilter: null,
    showCompare: false,
  };

  const graphView = new global.GraphView(document.getElementById('graph-canvas'));
  let scene3d = null;

  const els = {
    stage2d: document.getElementById('stage-2d'),
    stage3d: document.getElementById('stage-3d'),
    scene3dContainer: document.getElementById('scene3d-container'),
    selAlgoPolicy: document.getElementById('sel-algo-policy'),
    scBtns: Array.from(document.querySelectorAll('.sc-btn')),
    btnMode2d: document.getElementById('btn-mode-2d'),
    btnMode3d: document.getElementById('btn-mode-3d'),
    btnPlay: document.getElementById('btn-play'),
    stepSlider: document.getElementById('step-slider'),
    stepBadge: document.getElementById('step-badge'),
    btnResetView: document.getElementById('btn-reset-view'),
    btnSaveImg: document.getElementById('btn-save-img'),
    hudScenarioPill: document.getElementById('hud-scenario-pill'),
    sessionPills: document.getElementById('session-pills'),
    telAlgo: document.getElementById('tel-algo'),
    telPhase: document.getElementById('tel-phase'),
    telColors: document.getElementById('tel-colors'),
    telEdges: document.getElementById('tel-edges'),
    telRecolored: document.getElementById('tel-recolored'),
    telWait: document.getElementById('tel-wait'),
    stepNarration: document.getElementById('step-narration'),
    btnToggleCompare: document.getElementById('btn-toggle-compare'),
    compareBox: document.getElementById('compare-box'),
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

  function getScenarioRadius(scId) {
    if (!state.scenarioData) return null;
    const sc = (state.scenarioData.scenarios || []).find((s) => String(s.id) === String(scId));
    if (!sc) return null;
    if (sc.radius != null) return Number(sc.radius);
    const evIds = sc.events || [];
    if (evIds.length === 0) return null;
    const ev = (state.scenarioData.events || []).find((e) => e.id === evIds[0]);
    return ev && ev.radius != null ? Number(ev.radius) : null;
  }

  /**
   * Bangun timeline sub-step:
   *   1) Belum diwarnai
   *   2) Pewarnaan simpul satu per satu (step 0)
   *   3) Event gangguan sarang & perbaikan warna satu per satu (jika ada step event)
   *   4) Tahap alur evakuasi bergelombang
   */
  function buildTimeline(trace) {
    if (!trace || !Array.isArray(trace.steps) || trace.steps.length === 0) return [];
    const frames = [];
    const step0 = trace.steps[0];
    const order0 =
      Array.isArray(step0.order) && step0.order.length > 0
        ? step0.order
        : Object.keys(step0.colors || {}).sort();

    // 0. Kondisi awal sebelum pewarnaan
    frames.push({
      phase: 'Inisialisasi',
      narration: 'Graf konflik awal (Aturan 1: jalur sempit). Simpul belum diwarnai.',
      radius: null,
      highlight: [],
      evacuate: false,
      frame: {
        step: 0,
        event: null,
        edges_added: [],
        colors: {},
        n_colors: 0,
        recolored: [],
        valid: true,
        ms: 0,
      },
    });

    // 1..N. Pewarnaan simpul satu per satu
    const partialColors = {};
    for (let i = 0; i < order0.length; i++) {
      const zid = order0[i];
      const c = step0.colors[zid];
      partialColors[zid] = c;
      frames.push({
        phase: `Pewarnaan (${i + 1}/${order0.length})`,
        narration: `Simpul ${zid} diberi warna Sesi ${c}.`,
        radius: null,
        highlight: [zid],
        evacuate: false,
        frame: {
          step: 0,
          event: null,
          edges_added: [],
          colors: { ...partialColors },
          n_colors: new Set(Object.values(partialColors)).size,
          recolored: [],
          valid: true,
          ms: step0.ms,
        },
      });
    }

    // Jika ada step event (S1 / S2)
    let latestFrame = step0;
    const scRadius = getScenarioRadius(state.selectedScenario);

    for (let sIdx = 1; sIdx < trace.steps.length; sIdx++) {
      const evStep = trace.steps[sIdx];
      const addedCount = (evStep.edges_added || []).length;
      const recoloredList = evStep.recolored || [];

      // Tahap munculnya event + sisi konflik baru
      frames.push({
        phase: `Event ${evStep.event || 'EV1'}`,
        narration: `Sarang terganggu (R = ${scRadius ?? '-'} m): ${addedCount} sisi konflik baru muncul.`,
        radius: scRadius,
        highlight: recoloredList,
        evacuate: false,
        frame: {
          step: evStep.step,
          event: evStep.event,
          edges_added: evStep.edges_added || [],
          colors: { ...latestFrame.colors },
          n_colors: latestFrame.n_colors,
          recolored: recoloredList,
          valid: false,
          ms: evStep.ms,
        },
      });

      // Pewarnaan ulang satu per satu simpul yang berubah
      const workingColors = { ...latestFrame.colors };
      if (recoloredList.length > 0) {
        for (let r = 0; r < recoloredList.length; r++) {
          const zid = recoloredList[r];
          workingColors[zid] = evStep.colors[zid];
          frames.push({
            phase: `Perbaikan (${r + 1}/${recoloredList.length})`,
            narration: `${zid} diperbarui menjadi Sesi ${evStep.colors[zid]} (${state.selectedPolicy}).`,
            radius: scRadius,
            highlight: [zid],
            evacuate: false,
            frame: {
              step: evStep.step,
              event: evStep.event,
              edges_added: evStep.edges_added || [],
              colors: { ...workingColors },
              n_colors: new Set(Object.values(workingColors)).size,
              recolored: recoloredList.slice(0, r + 1),
              valid: r === recoloredList.length - 1 ? evStep.valid : false,
              ms: evStep.ms,
            },
          });
        }
      }
      latestFrame = evStep;
    }

    // Tahap akhir: Alur Evakuasi Bergelombang
    const finalSessions = computeSessionOrder(latestFrame);
    const firstWave = finalSessions[0];
    frames.push({
      phase: 'Alur Evakuasi',
      narration: firstWave
        ? `Jadwal siap: ${finalSessions.length} sesi. Gelombang #1 (Sesi ${firstWave.colorNum}) terdekat sarang dievakuasi lebih dulu.`
        : 'Jadwal evakuasi siap.',
      radius: trace.steps.length > 1 ? scRadius : null,
      highlight: firstWave ? firstWave.members.map((m) => m.id) : [],
      evacuate: true,
      frame: latestFrame,
    });

    return frames;
  }

  function computeSessionOrder(frame) {
    if (!frame || !frame.colors || !state.scenarioData) return [];
    const hazard = (state.scenarioData.hazards || [])[0];
    const hPos = hazard && hazard.pos ? hazard.pos : [0, 0];
    const posMap = new Map();
    for (const n of state.scenarioData.nodes || []) posMap.set(n.id, n.pos);

    const groups = new Map();
    for (const [zid, cNum] of Object.entries(frame.colors)) {
      if (!groups.has(cNum)) groups.set(cNum, []);
      const p = posMap.get(zid);
      const dist = p ? Math.hypot(p[0] - hPos[0], p[1] - hPos[1]) : Infinity;
      groups.get(cNum).push({ id: zid, dist });
    }

    const sessions = Array.from(groups.entries()).map(([colorNum, members]) => {
      const dists = members.map((m) => m.dist);
      return {
        colorNum: Number(colorNum),
        members,
        minDist: Math.min(...dists),
        avgDist: dists.reduce((a, b) => a + b, 0) / dists.length,
      };
    });

    sessions.sort((a, b) => {
      if (a.minDist !== b.minDist) return a.minDist - b.minDist;
      if (a.avgDist !== b.avgDist) return a.avgDist - b.avgDist;
      return a.colorNum - b.colorNum;
    });
    return sessions;
  }

  function applySubstep(idx) {
    if (state.timeline.length === 0) return;
    state.substepIdx = Math.max(0, Math.min(idx, state.timeline.length - 1));
    const entry = state.timeline[state.substepIdx];
    const frame = entry.frame;

    graphView.setFrame(frame);
    graphView.setRadius(entry.radius);
    graphView.highlight(state.activeSessionFilter ? getSessionMembers(frame, state.activeSessionFilter) : entry.highlight);

    if (scene3d && state.mode === '3d') {
      scene3d.setFrame(frame);
      scene3d.setRadius(entry.radius);
      scene3d.highlight(state.activeSessionFilter ? getSessionMembers(frame, state.activeSessionFilter) : entry.highlight);
      if (entry.evacuate && typeof scene3d.replayEvacuation === 'function') {
        scene3d.replayEvacuation();
      }
    }

    els.stepSlider.max = String(Math.max(0, state.timeline.length - 1));
    els.stepSlider.value = String(state.substepIdx);
    els.stepBadge.textContent = `${state.substepIdx} / ${state.timeline.length - 1}`;

    renderHud(entry, frame);
  }

  function getSessionMembers(frame, colorNum) {
    if (!frame || !frame.colors) return [];
    return Object.entries(frame.colors)
      .filter(([, c]) => Number(c) === Number(colorNum))
      .map(([id]) => id);
  }

  function renderHud(entry, frame) {
    els.hudScenarioPill.textContent = state.selectedScenario;
    const algoLabel = state.selectedAlgo === 'dsatur' ? 'DSATUR' : 'Greedy';
    const polLabel = state.selectedPolicy === 'local_repair' ? 'Local Repair' : 'Full Recolor';
    els.telAlgo.textContent = `${algoLabel} · ${polLabel}`;
    els.telPhase.textContent = entry.phase;
    els.telColors.textContent = `${frame.n_colors} sesi`;
    els.telEdges.textContent = `${(frame.edges_added || []).length} sisi`;
    els.telRecolored.textContent = `${(frame.recolored || []).length} zona`;
    els.stepNarration.textContent = entry.narration;

    const sessions = computeSessionOrder(frame);
    els.telWait.textContent = sessions.length > 0 ? `#1 (min ${sessions[0].minDist.toFixed(1)} m)` : '-';

    els.sessionPills.innerHTML = '';
    if (sessions.length === 0) {
      els.sessionPills.innerHTML = '<span style="font-size:11.5px;color:#64748b;">Belum ada sesi</span>';
    } else {
      sessions.forEach((s, i) => {
        const hex = SESSION_HEX[(s.colorNum - 1) % SESSION_HEX.length];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'session-pill' + (state.activeSessionFilter === s.colorNum ? ' active' : '');
        btn.innerHTML = `<span class="session-dot" style="background:${hex}"></span>G${i + 1} (#${s.colorNum})`;
        btn.title = `${s.members.length} zona · min ${s.minDist.toFixed(1)} m`;
        btn.onclick = () => {
          state.activeSessionFilter = state.activeSessionFilter === s.colorNum ? null : s.colorNum;
          applySubstep(state.substepIdx);
        };
        els.sessionPills.appendChild(btn);
      });
    }

    if (state.otherTrace && state.trace) {
      const aSum = state.trace.summary;
      const bSum = state.otherTrace.summary;
      const otherName = state.selectedAlgo === 'dsatur' ? 'Greedy' : 'DSATUR';
      els.compareBox.innerHTML = `
        <strong>${algoLabel}</strong>: ${aSum.max_colors} warna, ${aSum.total_recolored} recolored<br/>
        <strong>${otherName}</strong>: ${bSum.max_colors} warna, ${bSum.total_recolored} recolored
      `;
    }
  }

  async function loadSelection() {
    stopPlay();
    const sc = state.selectedScenario;
    const algo = state.selectedAlgo;
    const pol = state.selectedPolicy;
    const otherAlgo = algo === 'dsatur' ? 'greedy' : 'dsatur';

    const [mainTrace, otherTrace] = await Promise.all([
      fetchJson(`/api/trace/${sc}__${algo}__${pol}`),
      fetchJson(`/api/trace/${sc}__${otherAlgo}__${pol}`).catch(() => null),
    ]);

    state.trace = mainTrace;
    state.otherTrace = otherTrace;
    state.activeSessionFilter = null;
    state.timeline = buildTimeline(mainTrace);

    els.scBtns.forEach((b) => b.classList.toggle('active', b.dataset.sc === sc));
    applySubstep(0);
  }

  function startPlay() {
    if (state.playing || state.timeline.length <= 1) return;
    state.playing = true;
    els.btnPlay.textContent = '⏸ Jeda';
    if (state.substepIdx >= state.timeline.length - 1) {
      applySubstep(0);
    }
    state.timerId = setInterval(() => {
      if (state.substepIdx >= state.timeline.length - 1) {
        stopPlay();
        return;
      }
      applySubstep(state.substepIdx + 1);
    }, 340);
  }

  function stopPlay() {
    state.playing = false;
    els.btnPlay.textContent = '▶ Putar';
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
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
        applySubstep(state.substepIdx);
      }
    }
  }

  function saveSnapshot() {
    if (state.mode === '3d' && scene3d && scene3d.renderer && scene3d.renderer.domElement) {
      triggerDownload(
        scene3d.renderer.domElement.toDataURL('image/png'),
        `case16_3d_${state.selectedScenario}_${state.selectedAlgo}.png`
      );
      return;
    }
    const svg = document.querySelector('#graph-canvas svg');
    if (!svg) return;
    const svgStr = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 924;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f5f6f8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      triggerDownload(
        canvas.toDataURL('image/png'),
        `case16_2d_${state.selectedScenario}_${state.selectedAlgo}.png`
      );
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
    const [case16Data, osmData] = await Promise.all([
      fetchJson('/api/scenario/case16'),
      fetchJson('/api/osm').catch(() => null),
    ]);
    state.scenarioData = case16Data;
    state.osmData = osmData;
    graphView.setScenario(case16Data, osmData);

    els.selAlgoPolicy.onchange = () => {
      const [algo, pol] = els.selAlgoPolicy.value.split('__');
      state.selectedAlgo = algo;
      state.selectedPolicy = pol;
      loadSelection();
    };

    els.scBtns.forEach((btn) => {
      btn.onclick = () => {
        state.selectedScenario = btn.dataset.sc;
        loadSelection();
      };
    });

    els.btnMode2d.onclick = () => setMode('2d');
    els.btnMode3d.onclick = () => setMode('3d');
    els.btnPlay.onclick = () => (state.playing ? stopPlay() : startPlay());
    els.stepSlider.oninput = () => {
      stopPlay();
      applySubstep(Number(els.stepSlider.value));
    };
    els.btnResetView.onclick = () => {
      if (state.mode === '2d') {
        graphView.resetView();
      } else if (scene3d && typeof scene3d.resetCamera === 'function') {
        scene3d.resetCamera();
      }
    };
    els.btnSaveImg.onclick = saveSnapshot;
    els.btnToggleCompare.onclick = () => {
      state.showCompare = !state.showCompare;
      els.compareBox.style.display = state.showCompare ? 'block' : 'none';
      els.btnToggleCompare.classList.toggle('active-blue', state.showCompare);
    };

    await loadSelection();
  }

  init().catch((err) => {
    console.error(err);
    els.stepNarration.textContent = `Gagal memuat: ${err.message}`;
  });
})(window);
