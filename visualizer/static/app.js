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
    playbackMode: 'coloring',
    trace: null,
    otherTrace: null,
    timeline: [],
    substepIdx: 0,
    playing: false,
    timerId: null,
    activeSessionFilter: null,
    showCompare: false,
    activePovZone: '',
  };

  const graphView = new global.GraphView(document.getElementById('graph-canvas'));

  const els = {
    stage2d: document.getElementById('stage-2d'),
    stage3d: document.getElementById('stage-3d'),
    scene3dContainer: document.getElementById('scene3d-container'),
    selAlgoPolicy: document.getElementById('sel-algo-policy'),
    scBtns: Array.from(document.querySelectorAll('.sc-btn')),
    btnMode2d: document.getElementById('btn-mode-2d'),
    btnMode3d: document.getElementById('btn-mode-3d'),
    btnPlayMain: document.getElementById('btn-play-main'),
    playbackModePill: document.getElementById('playback-mode-pill'),
    btnPbColoring: document.getElementById('btn-pb-coloring'),
    btnPbMovie: document.getElementById('btn-pb-movie'),
    btnResetColoring: document.getElementById('btn-reset-coloring'),
    btnResetView: document.getElementById('btn-reset-view'),
    btnPov: document.getElementById('btn-pov'),
    btnMute: document.getElementById('btn-mute'),
    povPopover: document.getElementById('pov-popover'),
    directorBanner: document.getElementById('director-banner'),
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

  let director = null;

  const ICON_PLAY_FILM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const ICON_STOP_FILM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>';
  const ICON_MUTE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const ICON_MUTE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';

  function setTopDown3DCamera() {
    const v3 = bridge.view3D;
    if (!v3 || !v3.camera || !v3.controls) return;
    const t = v3.controls.target;
    v3.camera.position.set(t.x, t.y + 265, t.z + 32);
    v3.controls.update();
  }

  let bannerHideTimer = null;
  if (els.directorBanner && typeof MutationObserver === 'function') {
    const obs = new MutationObserver(() => {
      if (bannerHideTimer) {
        clearTimeout(bannerHideTimer);
        bannerHideTimer = null;
      }
      const txt = els.directorBanner.textContent || '';
      if (txt.includes('EVAKUASI SELESAI')) {
        bannerHideTimer = setTimeout(() => {
          els.directorBanner.classList.remove('is-visible');
        }, 3500);
      }
    });
    obs.observe(els.directorBanner, { childList: true, subtree: true, characterData: true });
  }

  const bridge = new global.Scene3DBridge({
    container2D: els.stage2d,
    container3D: els.scene3dContainer,
    view2D: graphView,
    defaultMode: '2d',
    onModeChange: (mode) => {
      state.mode = mode;
      const is3d = mode === '3d';
      els.btnMode2d.classList.toggle('active', !is3d);
      els.btnMode3d.classList.toggle('active', is3d);
      els.stage2d.classList.toggle('is-visible', !is3d);
      els.stage2d.classList.toggle('is-hidden', is3d);
      els.stage3d.classList.toggle('is-visible', is3d);
      els.stage3d.classList.toggle('is-hidden', !is3d);
      els.btnPov.disabled = !is3d;
      els.btnMute.disabled = !is3d;
      if (els.playbackModePill) {
        els.playbackModePill.classList.toggle('is-hidden-2d', !is3d);
      }
      if (!is3d) {
        setPlaybackMode('coloring');
        els.povPopover.classList.remove('is-open');
        els.directorBanner.classList.remove('is-visible');
        if (director) director.stopMovie();
      } else {
        global.requestAnimationFrame(() => {
          if (bridge.view3D && typeof bridge.view3D.resize === 'function') {
            bridge.view3D.resize();
          }
          setTopDown3DCamera();
          if (director && state.timeline[state.substepIdx]) {
            director.onFrameApplied(state.timeline[state.substepIdx].frame, getScenarioForDirector(), false);
          }
        });
      }
    },
  });

  const directorViewProxy = {
    highlight: (ids) => bridge.highlight(ids),
    getWaveSchedule: () =>
      bridge.view3D && typeof bridge.view3D.getWaveSchedule === 'function'
        ? bridge.view3D.getWaveSchedule()
        : [],
    activateWave: (waveIdx) => {
      if (bridge.view3D && typeof bridge.view3D.activateWave === 'function') {
        bridge.view3D.activateWave(waveIdx);
      }
    },
    setTagFocusOnly: (enabled) => {
      if (bridge.view3D && typeof bridge.view3D.setTagFocusOnly === 'function') {
        bridge.view3D.setTagFocusOnly(enabled);
      }
    },
  };

  async function handleMovieStep(stepIdx, triggerAudio) {
    const targetSc = stepIdx === 0 ? 'S0' : (state.selectedScenario === 'S0' ? 'S1' : state.selectedScenario);
    if (state.selectedScenario !== targetSc) {
      state.selectedScenario = targetSc;
      await loadSelection();
    }
    const evacIdx = Math.max(0, state.timeline.length - 1);
    state.substepIdx = evacIdx;
    const entry = state.timeline[evacIdx];
    if (!entry) return;
    const frame = entry.frame;
    bridge.setFrame(frame);
    bridge.setRadius(entry.radius);
    bridge.highlight([]);
    if (entry.evacuate && state.mode === '3d') {
      bridge.replayEvacuation();
    }
    renderHud(entry, frame);
    if (director && triggerAudio) {
      return director.onFrameApplied(frame, getScenarioForDirector(), true);
    }
  }

  function syncPlayButton() {
    if (!els.btnPlayMain) return;
    const isMoviePlaying = Boolean(director && director._playingMovie);
    if (state.playing) {
      els.btnPlayMain.innerHTML = ICON_PAUSE;
      els.btnPlayMain.setAttribute('data-tip', 'Jeda Coloring');
      els.btnPlayMain.classList.remove('is-film-playing');
    } else if (isMoviePlaying) {
      els.btnPlayMain.innerHTML = ICON_STOP_FILM;
      els.btnPlayMain.setAttribute('data-tip', 'Stop Movie');
      els.btnPlayMain.classList.add('is-film-playing');
    } else {
      els.btnPlayMain.innerHTML = ICON_PLAY_FILM;
      els.btnPlayMain.setAttribute('data-tip', state.playbackMode === 'movie' ? 'Putar Movie 3D' : 'Putar Coloring');
      els.btnPlayMain.classList.remove('is-film-playing');
    }
  }

  function setPlaybackMode(nextPb) {
    state.playbackMode = nextPb === 'movie' && state.mode === '3d' ? 'movie' : 'coloring';
    if (els.btnPbColoring) els.btnPbColoring.classList.toggle('active', state.playbackMode === 'coloring');
    if (els.btnPbMovie) els.btnPbMovie.classList.toggle('active', state.playbackMode === 'movie');
    syncPlayButton();
  }

  director =
    global.Scene3DModules && global.Scene3DModules.director
      ? new global.Scene3DModules.director.Scene3DDirector({
          view: directorViewProxy,
          bannerEl: els.directorBanner,
          onStepRequest: handleMovieStep,
          onStateChange: ({ muted }) => {
            els.btnMute.innerHTML = muted ? ICON_MUTE_OFF : ICON_MUTE_ON;
            els.btnMute.classList.toggle('active-blue', !muted);
            syncPlayButton();
          },
        })
      : null;

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Gagal memuat ${url}: ${res.status}`);
    return res.json();
  }

  async function fetchWithStaticFallback(apiUrl, staticUrl) {
    try {
      return await fetchJson(apiUrl);
    } catch (_err) {
      return await fetchJson(staticUrl);
    }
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

  function getScenarioForDirector() {
    if (!state.scenarioData) return null;
    const r = getScenarioRadius(state.selectedScenario);
    if (r == null) return state.scenarioData;
    return {
      ...state.scenarioData,
      events: (state.scenarioData.events || []).map((ev) => ({ ...ev, radius: r })),
    };
  }

  /**
   * Bangun timeline sub-step:
   *   1) Belum diwarnai
   *   2) Pewarnaan simpul satu per satu (step 0) sesuai urutan asli algoritma
   *   3) Event gangguan sarang & perbaikan warna satu per satu (jika ada step event)
   *   4) Tahap alur evakuasi bergelombang
   */
  function buildTimeline(trace) {
    if (!trace || !Array.isArray(trace.steps) || trace.steps.length === 0) return [];
    const frames = [];
    const step0 = trace.steps[0];
    // Urutan penyisipan key pada step0.colors merekam urutan asli pemilihan simpul (Greedy vs DSATUR)
    const colorKeys = Object.keys(step0.colors || {});
    const order0 =
      colorKeys.length > 0
        ? colorKeys
        : Array.isArray(step0.order)
          ? step0.order
          : [];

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
        triggerDirector: false,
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
      triggerDirector: true,
      frame: {
        ...latestFrame,
        order: finalSessions.map((s) => s.colorNum),
      },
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

    const hlIds = state.activeSessionFilter ? getSessionMembers(frame, state.activeSessionFilter) : entry.highlight;
    bridge.setFrame(frame);
    bridge.setRadius(entry.radius);
    bridge.highlight(hlIds);
    if (entry.evacuate && state.mode === '3d') {
      bridge.replayEvacuation();
    }
    if (director && state.mode === '3d' && entry.triggerDirector) {
      director.onFrameApplied(frame, getScenarioForDirector(), true);
    }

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
      fetchWithStaticFallback(`/api/trace/${sc}__${algo}__${pol}`, `./data/traces/${sc}__${algo}__${pol}.json`),
      fetchWithStaticFallback(`/api/trace/${sc}__${otherAlgo}__${pol}`, `./data/traces/${sc}__${otherAlgo}__${pol}.json`).catch(() => null),
    ]);

    state.trace = mainTrace;
    state.otherTrace = otherTrace;
    state.activeSessionFilter = null;
    state.timeline = buildTimeline(mainTrace);

    els.scBtns.forEach((b) => b.classList.toggle('active', b.dataset.sc === sc));
    applySubstep(0);
  }

  function getColoringEndIdx() {
    if (state.timeline.length <= 1) return 0;
    const evacIdx = state.timeline.findIndex((e) => e.evacuate);
    return evacIdx > 0 ? evacIdx - 1 : state.timeline.length - 1;
  }

  function startColoring() {
    if (state.playing || state.timeline.length <= 1) return;
    if (director) director.stopMovie();
    if (bridge.view3D && typeof bridge.view3D.setTagFocusOnly === 'function') {
      bridge.view3D.setTagFocusOnly(false);
    }
    state.playing = true;
    syncPlayButton();

    const endIdx = getColoringEndIdx();
    if (state.substepIdx >= endIdx) {
      applySubstep(0);
    }

    const algoLabel = state.selectedAlgo === 'dsatur' ? 'DSATUR' : 'Greedy';
    const polLabel = state.selectedPolicy === 'local_repair' ? 'Local Repair' : 'Full Recolor';
    if (director && typeof director.speakCue === 'function') {
      director.speakCue(
        `Memulai proses pewarnaan graf menggunakan algoritma ${algoLabel} dengan kebijakan ${polLabel} pada skenario ${state.selectedScenario}.`,
        {
          tone: 'calm',
          badge: `COLORING · ${state.selectedScenario}`,
          title: `Proses Pewarnaan Graf (${algoLabel})`,
          subtitle: 'Mewarnai simpul zona satu per satu agar tidak ada konflik sesi.',
          queue: `Kebijakan: ${polLabel}`
        }
      );
    }

    state.timerId = setInterval(() => {
      if (state.substepIdx >= endIdx) {
        stopPlay();
        const doneEntry = state.timeline[endIdx];
        const nColors = doneEntry && doneEntry.frame ? doneEntry.frame.n_colors : 0;
        if (director && typeof director.speakCue === 'function') {
          director.speakCue(
            `Proses pewarnaan selesai. Terbentuk ${nColors} sesi evakuasi tanpa konflik.`,
            {
              tone: 'safe',
              badge: `COLORING SELESAI · ${nColors} SESI`,
              title: `Pewarnaan ${algoLabel} Selesai`,
              subtitle: `Seluruh zona sudah mendapat sesi (${nColors} warna). Klik Putar Film untuk simulasi evakuasi.`,
              queue: 'Siap menjalankan film simulasi evakuasi 3D'
            }
          );
        }
        return;
      }
      applySubstep(state.substepIdx + 1);
    }, 360);
  }

  function stopPlay() {
    state.playing = false;
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    syncPlayButton();
  }

  function handleMainPlayClick() {
    if (state.playbackMode === 'movie' && state.mode === '3d') {
      if (!director) return;
      if (director._playingMovie) {
        director.stopMovie();
        return;
      }
      stopPlay();
      state.activeSessionFilter = null;
      director.playMovie(2);
      return;
    }
    if (state.playing) {
      stopPlay();
    } else {
      startColoring();
    }
  }

  function setMode(nextMode) {
    bridge.setMode(nextMode);
  }

  function buildPovMenu() {
    const options = [
      { id: '', label: 'Kamera Bebas (Orbit)' },
      { id: 'Z25', label: 'POV Z25 · Halte (Gelombang 1)' },
      { id: 'Z01', label: 'POV Z01 · Gedung 682 Utara' },
      { id: 'Z08', label: 'POV Z08 · Koridor Beratap' },
      { id: 'Z02', label: 'POV Z02 · SPBU Shell Barat' },
    ];
    els.povPopover.innerHTML = options
      .map(
        (opt) =>
          `<button type="button" class="pov-item${state.activePovZone === opt.id ? ' is-selected' : ''}" data-pov="${opt.id}">${opt.label}</button>`
      )
      .join('');
    els.povPopover.querySelectorAll('.pov-item').forEach((item) => {
      item.onclick = () => {
        state.activePovZone = item.getAttribute('data-pov') || '';
        bridge.setPov(state.activePovZone || null);
        els.btnPov.classList.toggle('active-blue', Boolean(state.activePovZone));
        els.povPopover.classList.remove('is-open');
        buildPovMenu();
      };
    });
  }

  async function init() {
    const [case16Data, osm3dData, osm2dData] = await Promise.all([
      fetchWithStaticFallback('/api/scenario/case16', './data/scenario_case16.json'),
      fetchJson('./scene3d/redhill_osm.json').catch(() => fetchWithStaticFallback('/api/osm', './data/osm_redhill.json').catch(() => null)),
      fetchWithStaticFallback('/api/osm', './data/osm_redhill.json').catch(() => null),
    ]);
    state.scenarioData = case16Data;
    state.osmData = osm3dData;
    bridge.setScenario(case16Data, osm3dData);
    if (osm2dData) {
      graphView.setScenario(case16Data, osm2dData);
    }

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
    els.btnPlayMain.onclick = () => handleMainPlayClick();
    els.btnPbColoring.onclick = () => setPlaybackMode('coloring');
    els.btnPbMovie.onclick = () => setPlaybackMode('movie');
    els.btnResetColoring.onclick = () => {
      stopPlay();
      if (director) director.stopMovie();
      state.activeSessionFilter = null;
      applySubstep(0);
    };
    els.btnResetView.onclick = () => {
      if (state.mode === '2d') {
        graphView.resetView();
      } else if (bridge.view3D) {
        if (typeof bridge.view3D.resetCamera === 'function') bridge.view3D.resetCamera();
        setTopDown3DCamera();
      }
    };
    els.btnPov.onclick = () => {
      if (state.mode !== '3d') return;
      buildPovMenu();
      els.povPopover.classList.toggle('is-open');
    };
    els.btnMute.onclick = () => {
      if (director) director.setMuted(!director.isMuted());
    };
    global.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.activePovZone) {
        state.activePovZone = '';
        bridge.setPov(null);
        els.btnPov.classList.remove('active-blue');
        els.povPopover.classList.remove('is-open');
      }
    });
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
