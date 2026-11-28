/**
 * visualizer/static/scene3d.js
 * Pure Orchestrator Denah 3D (Scene3D) — mendelegasikan operasi ke modul terpisah:
 *   - scene3d/palette.js     : palet warna, CSS overlay, tekstur prosedural
 *   - scene3d/geometry.js    : diorama melingkar, clipping OSM, bangunan & interior cutaway
 *   - scene3d/actors.js      : warga, tawon & sarang, node pipih, jaringan jalan + BFS, properti
 *   - scene3d/interaction.js : DOM overlay, raycasting hover, cutaway gedung, tooltip & legenda
 *   - scene3d/simulation.js  : pewarnaan frame, radius bahaya, animasi evakuasi & First-Person POV
 */
(function (global) {
  'use strict';

  class Scene3D {
    constructor(containerEl) {
      if (!containerEl) throw new Error('Scene3D membutuhkan elemen kontainer (containerEl).');
      const m = global.Scene3DModules || {};
      if (!m.palette || !m.geometry || !m.actors || !m.interaction || !m.simulation) {
        throw new Error('Semua modul scene3d/ (palette, geometry, actors, interaction, simulation) harus dimuat sebelum scene3d.js.');
      }

      this._pal = m.palette;
      this._geom = m.geometry;
      this._actors = m.actors;
      this._ui = m.interaction;
      this._sim = m.simulation;
      this._pal.injectScene3DStyles();

      this.container = containerEl;
      this.THREE = global.THREE;
      this._webglAvailable = false;
      this._paused = false;

      this._scenario = null;
      this._osm = null;
      this._currentFrame = null;
      this._currentRadius = null;
      this._highlightedIds = new Set();
      this._focusTagMode = false;

      this._buildingMeshes = [];
      this._roadMeshes = [];
      this._hornetSwarm = [];
      this._peopleGroups = [];
      this._nodeRecords = new Map();
      this._staticEdgeLines = [];
      this._addedEdgeLines = [];
      this._interactables = [];
      this._colorTransitions = [];

      this._hazardPos = [0.0, 0.0];
      this._sceneScale = 1.0;
      this._dioramaCenter = [0.0, 0.0];
      this._dioramaRadius = 40.0;
      this._roadGraph = new Map();
      this._evacPaths = new Map();
      this._evacActive = false;
      this._evacStartTime = 0;
      this._lastEventId = null;
      this._sessionWaveMap = new Map();
      this._hoveredBuilding = null;
      this._povZoneId = null;
      this._savedCamState = null;
      this._evacWaveBadges = [];
      this._sharedPersonCache = null;

      this._ui.buildDOM(this);
      this._initThree();
    }

    _initThree() {
      const THREE = this.THREE;
      if (!THREE || !THREE.WebGLRenderer) {
        this._ui.showFallback(this, 'Pustaka Three.js tidak ditemukan di visualizer/static/vendor/.');
        return;
      }

      try {
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        const w = this.container.clientWidth || 800;
        const h = this.container.clientHeight || 520;
        this.renderer.setSize(w, h);
        if (this.renderer.setPixelRatio) this.renderer.setPixelRatio(Math.min((global.devicePixelRatio || 1), 1.5));
        if (this.renderer.shadowMap) {
          this.renderer.shadowMap.enabled = true;
          if (THREE.PCFSoftShadowMap) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        if (THREE.ACESFilmicToneMapping) {
          this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
          this.renderer.toneMappingExposure = 1.08;
        }
        if (this.renderer.setClearColor) this.renderer.setClearColor(0xa8d0f0, 1);
        this._canvasWrapEl.appendChild(this.renderer.domElement);
        this._webglAvailable = true;
      } catch (_err) {
        this._webglAvailable = false;
        this._ui.showFallback(this, 'WebGL tidak tersedia pada peramban ini. Gunakan tampilan Graf 2D sebagai cadangan.');
        return;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xa8d0f0);
      this.scene.fog = new THREE.FogExp2(0xcbe2f6, 0.00075);

      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 520;
      this.camera = new THREE.PerspectiveCamera(38, w / Math.max(h, 1), 0.35, 2200);
      this.camera.position.set(28, 34, 42);

      if (THREE.OrbitControls && this.renderer.domElement) {
        if (!this.renderer.domElement.ownerDocument && typeof document !== 'undefined') {
          this.renderer.domElement.ownerDocument = document;
        }
        try {
          this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
          this.controls.enableDamping = true;
          this.controls.dampingFactor = 0.08;
          this.controls.maxPolarAngle = Math.PI * 0.47;
          this.controls.minDistance = 6;
          this.controls.maxDistance = 750;
        } catch (_e) {
          this.controls = null;
        }
      }

      this._hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x627350, 0.88);
      this._sunLight = new THREE.DirectionalLight(0xfff3d1, 1.78);
      this._sunLight.position.set(95, 112, 62);
      this._sunLight.castShadow = true;
      if (this._sunLight.shadow) {
        if (this._sunLight.shadow.mapSize) {
          this._sunLight.shadow.mapSize.width = 2048;
          this._sunLight.shadow.mapSize.height = 2048;
        }
        this._sunLight.shadow.bias = -0.0004;
        if ('normalBias' in this._sunLight.shadow) this._sunLight.shadow.normalBias = 0.03;
        if ('radius' in this._sunLight.shadow) this._sunLight.shadow.radius = 2.2;
      }
      this._fillLight = new THREE.DirectionalLight(0xbae6fd, 0.62);
      this._fillLight.position.set(-85, 60, -75);
      this.scene.add(this._hemiLight, this._sunLight, this._fillLight);

      this._worldGroup = new THREE.Group();
      this._groundGroup = new THREE.Group();
      this._osmEnvGroup = new THREE.Group();
      this._buildingGroup = new THREE.Group();
      this._edgeGroup = new THREE.Group();
      this._addedEdgeGroup = new THREE.Group();
      this._envPropGroup = new THREE.Group();
      this._nodeGroup = new THREE.Group();
      this._peopleWorldGroup = new THREE.Group();
      this._hazardGroup = new THREE.Group();
      this._hazardRadiusGroup = new THREE.Group();
      this._hazardRadiusGroup.visible = false;

      this._worldGroup.add(
        this._groundGroup, this._osmEnvGroup, this._edgeGroup, this._buildingGroup,
        this._envPropGroup, this._addedEdgeGroup, this._hazardGroup,
        this._hazardRadiusGroup, this._nodeGroup, this._peopleWorldGroup
      );
      this.scene.add(this._worldGroup);

      this._raycaster = new THREE.Raycaster();
      this._pointerNDC = new THREE.Vector2(-999, -999);

      this._ui.bindEvents(this);
      this._startLoop();
    }

    resize() {
      if (!this._webglAvailable || !this.renderer || !this.camera) return;
      const w = Math.max(this.container.clientWidth || 800, 100);
      const h = Math.max(this.container.clientHeight || 520, 100);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    pause() {
      this._paused = true;
      if (this._animFrameId && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this._animFrameId);
        this._animFrameId = null;
      }
    }

    resume() {
      if (!this._paused) return;
      this._paused = false;
      this._startLoop();
    }

    dispose() {
      this.pause();
      if (this._resizeObserver) this._resizeObserver.disconnect();
      if (this.renderer && this.renderer.dispose) this.renderer.dispose();
      if (this._rootEl && this._rootEl.parentNode) this._rootEl.parentNode.removeChild(this._rootEl);
    }

    _clearGroup(group) {
      if (!group) return;
      while (group.children.length > 0) group.remove(group.children[group.children.length - 1]);
    }

    _findContainingBuilding(x, z) {
      for (const bm of this._buildingMeshes) {
        const ud = bm.userData;
        if (!ud || !ud.bounds || !Array.isArray(ud.polygon)) continue;
        if (x < ud.bounds.minX || x > ud.bounds.maxX || z < ud.bounds.minZ || z > ud.bounds.maxZ) continue;
        if (this._geom.pointInPolygon(x, z, ud.polygon)) return ud;
      }
      return null;
    }

    _computeBounds(scenario) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      const inc = (x, y) => {
        if (typeof x !== 'number' || typeof y !== 'number' || Number.isNaN(x) || Number.isNaN(y)) return;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minZ) minZ = y; if (y > maxZ) maxZ = y;
      };
      for (const n of (Array.isArray(scenario.nodes) ? scenario.nodes : [])) {
        if (Array.isArray(n.pos) && n.pos.length >= 2) inc(Number(n.pos[0]), Number(n.pos[1]));
      }
      for (const h of (Array.isArray(scenario.hazards) ? scenario.hazards : [])) {
        if (Array.isArray(h.pos) && h.pos.length >= 2) inc(Number(h.pos[0]), Number(h.pos[1]));
      }
      if (!Number.isFinite(minX)) { minX = -10; maxX = 10; minZ = -10; maxZ = 10; }
      return { minX, maxX, minZ, maxZ, centerX: (minX + maxX) * 0.5, centerZ: (minZ + maxZ) * 0.5 };
    }

    setScenario(scenarioJson, osmJson) {
      this._scenario = scenarioJson || {};
      this._osm = osmJson || null;
      this._currentFrame = null;
      this._highlightedIds.clear();

      const attrRaw = osmJson && (osmJson.attribution || (osmJson.metadata && osmJson.metadata.attribution));
      this._attributionEl.textContent = attrRaw && attrRaw.includes('OpenStreetMap')
        ? attrRaw
        : '© OpenStreetMap contributors';

      if (!this._webglAvailable) return;

      for (const g of [
        this._groundGroup, this._osmEnvGroup, this._buildingGroup, this._edgeGroup,
        this._addedEdgeGroup, this._envPropGroup, this._nodeGroup, this._peopleWorldGroup,
        this._hazardGroup, this._hazardRadiusGroup
      ]) this._clearGroup(g);
      this._badgesEl.innerHTML = '';

      this._buildingMeshes = [];
      this._roadMeshes = [];
      this._hornetSwarm = [];
      this._peopleGroups = [];
      this._nodeRecords.clear();
      this._roadGraph.clear();
      this._evacPaths.clear();
      this._evacActive = false;
      this._lastEventId = null;
      this._sessionWaveMap.clear();
      this._evacWaveBadges = [];
      this._povZoneId = null;
      this._savedCamState = null;
      this._hoveredBuilding = null;
      this._staticEdgeLines = [];
      this._addedEdgeLines = [];
      this._interactables = [];
      this._colorTransitions = [];
      if (this.controls) this.controls.enabled = true;
      if (this.camera) { this.camera.fov = 38; this.camera.updateProjectionMatrix(); }
      if (this._evacTickerEl) this._evacTickerEl.classList.remove('is-visible');

      const focusBounds = this._computeBounds(this._scenario);
      const focusSpan = Math.max(focusBounds.maxX - focusBounds.minX, focusBounds.maxZ - focusBounds.minZ, 18);

      const dioramaCfg = this._osm && this._osm.diorama;
      this._dioramaCenter = (dioramaCfg && Array.isArray(dioramaCfg.center))
        ? [Number(dioramaCfg.center[0]), Number(dioramaCfg.center[1])]
        : [focusBounds.centerX, focusBounds.centerZ];
      this._dioramaRadius = (dioramaCfg && typeof dioramaCfg.radius === 'number' && dioramaCfg.radius > 0)
        ? dioramaCfg.radius
        : Math.max(focusSpan * 0.78, 22);
      this._sceneScale = Math.max(0.65, Math.min(0.85 + (focusSpan - 18) / 145, 1.75));

      if (this._sunLight && this._sunLight.shadow && this._sunLight.shadow.camera) {
        const sh = Math.min(Math.max(this._dioramaRadius * 0.88, 50), 130);
        Object.assign(this._sunLight.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 10, far: Math.max(sh * 4, 480) });
        if (this._sunLight.shadow.camera.updateProjectionMatrix) this._sunLight.shadow.camera.updateProjectionMatrix();
      }

      this._geom.buildGround(this);
      this._geom.buildOsmEnvironment(this, this._osm);
      this._geom.buildBuildings(this, this._osm);
      this._actors.buildHazards(this, this._scenario);
      this._actors.buildNodes(this, this._scenario);
      this._actors.buildStaticEdges(this, this._scenario);
      this._actors.buildRoadGraphAndPaths(this, this._scenario);
      this._actors.buildEnvironmentProps(this, focusBounds, focusSpan);

      this.setRadius(typeof this._scenario.radius === 'number' && this._scenario.radius > 0 ? this._scenario.radius : null);
      this._fitCamera(focusBounds, focusSpan);
      this._ui.updateLegend(this, null);
      this._renderOnce();
    }

    _fitCamera(bounds, span) {
      if (!this.camera) return;
      const dist = Math.max(span * 1.25, 24);
      this.camera.position.set(bounds.centerX + dist * 0.58, dist * 0.68, bounds.centerZ + dist * 0.78);
      if (this.controls) {
        this.controls.target.set(bounds.centerX, 0, bounds.centerZ);
        this.controls.update();
      } else {
        this.camera.lookAt(bounds.centerX, 0, bounds.centerZ);
      }
    }

    // --- Delegasi kontrak publik ke operator simulasi ---
    setFrame(frame) { this._sim.applyFrame(this, frame); }
    setRadius(r) { this._sim.applyRadius(this, r); }
    setPov(zoneId) { this._sim.setPov(this, zoneId); }
    replayEvacuation() { this._sim.replayEvacuation(this); }
    getWaveSchedule() { return Array.isArray(this._waveSchedule) ? this._waveSchedule : []; }
    activateWave(waveIdx) { if (this._sim.activateWave) this._sim.activateWave(this, waveIdx); }
    setTagFocusOnly(enabled) {
      this._focusTagMode = Boolean(enabled);
      this._renderOnce();
    }

    highlight(nodeIds) {
      this._highlightedIds = new Set(Array.isArray(nodeIds) ? nodeIds : []);
      if (!this._webglAvailable) return;
      for (const [, rec] of this._nodeRecords.entries()) {
        rec.badgeEl.classList.toggle('is-highlighted', this._highlightedIds.has(rec.id));
        this._sim.syncNodeRing(this, rec);
      }
      this._renderOnce();
    }

    _renderOnce() {
      if (!this._webglAvailable || !this.renderer || !this.scene || !this.camera) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this.controls && !this._povZoneId) this.controls.update();
      this._sim.tick(this, now);
      this.renderer.render(this.scene, this.camera);
    }

    _startLoop() {
      if (!this._webglAvailable || this._paused || typeof requestAnimationFrame === 'undefined') return;
      const tick = (now) => {
        if (this._paused) return;
        this._animFrameId = requestAnimationFrame(tick);
        if (this.controls && !this._povZoneId) this.controls.update();
        this._sim.tick(this, now || Date.now());
        this.renderer.render(this.scene, this.camera);
      };
      this._animFrameId = requestAnimationFrame(tick);
    }
  }

  global.Scene3D = Scene3D;
})(typeof window !== 'undefined' ? window : globalThis);
