/**
 * visualizer/static/scene3d.js
 * Orkestrator modular Denah Kota 3D (Singapore HDB / Redhill Market + Pewarnaan Graf Dinamis).
 * Membutuhkan modul ringan: scene3d/palette.js, scene3d/geometry.js, scene3d/actors.js.
 *
 * Kontrak antarmuka bersama (kompatibel penuh dengan GraphView 2D & Scene3DBridge):
 *   const view = new Scene3D(containerEl);
 *   view.setScenario(scenarioJson, osmJson);
 *   view.setFrame(frame);
 *   view.setRadius(r);
 *   view.highlight(nodeIds);
 *   view.setPov(zoneId | null);
 *   view.replayEvacuation();
 *   view.pause() / view.resume() / view.dispose();
 */
(function (global) {
  'use strict';

  class Scene3D {
    constructor(containerEl) {
      if (!containerEl) {
        throw new Error('Scene3D membutuhkan elemen kontainer (containerEl).');
      }
      const mods = global.Scene3DModules || {};
      if (!mods.palette || !mods.geometry || !mods.actors) {
        throw new Error('Modul scene3d/palette.js, geometry.js, dan actors.js harus dimuat sebelum scene3d.js.');
      }
      this._pal = mods.palette;
      this._geom = mods.geometry;
      this._actors = mods.actors;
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

      this._buildDOM();
      this._initThree();
    }

    _buildDOM() {
      this._rootEl = document.createElement('div');
      this._rootEl.className = 'scene3d-root';

      this._canvasWrapEl = document.createElement('div');
      this._canvasWrapEl.className = 'scene3d-canvas-wrap';

      this._badgesEl = document.createElement('div');
      this._badgesEl.className = 'scene3d-badges';

      this._legendEl = document.createElement('div');
      this._legendEl.className = 'scene3d-legend';
      this._legendEl.innerHTML = `
        <div class="scene3d-legend-title">Jadwal Sesi Evakuasi</div>
        <div class="scene3d-legend-items"></div>
      `;

      this._evacTickerEl = document.createElement('div');
      this._evacTickerEl.className = 'scene3d-evac-ticker';

      this._tooltipEl = document.createElement('div');
      this._tooltipEl.className = 'scene3d-tooltip';

      this._attributionEl = document.createElement('div');
      this._attributionEl.className = 'scene3d-tooltip-attribution';
      this._attributionEl.textContent = '© OpenStreetMap contributors';

      this._rootEl.appendChild(this._canvasWrapEl);
      this._rootEl.appendChild(this._badgesEl);
      this._rootEl.appendChild(this._legendEl);
      this._rootEl.appendChild(this._evacTickerEl);
      this._rootEl.appendChild(this._tooltipEl);
      this._rootEl.appendChild(this._attributionEl);
      this.container.appendChild(this._rootEl);
    }

    _initThree() {
      const THREE = this.THREE;
      if (!THREE || !THREE.WebGLRenderer) {
        this._showFallback('Pustaka Three.js tidak ditemukan di visualizer/static/vendor/.');
        return;
      }

      try {
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        const w = this.container.clientWidth || 800;
        const h = this.container.clientHeight || 520;
        this.renderer.setSize(w, h);
        if (this.renderer.setPixelRatio) {
          this.renderer.setPixelRatio(Math.min((global.devicePixelRatio || 1), 1.5));
        }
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
        this._showFallback('WebGL tidak tersedia pada peramban ini. Gunakan tampilan Graf 2D sebagai cadangan.');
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
      this.scene.add(this._hemiLight);

      this._sunLight = new THREE.DirectionalLight(0xfff3d1, 1.78);
      this._sunLight.position.set(95, 112, 62);
      this._sunLight.castShadow = true;
      if (this._sunLight.shadow) {
        if (this._sunLight.shadow.mapSize) {
          this._sunLight.shadow.mapSize.width = 1024;
          this._sunLight.shadow.mapSize.height = 1024;
        }
        this._sunLight.shadow.bias = -0.0005;
        if ('normalBias' in this._sunLight.shadow) this._sunLight.shadow.normalBias = 0.04;
      }
      this.scene.add(this._sunLight);

      this._fillLight = new THREE.DirectionalLight(0xbae6fd, 0.62);
      this._fillLight.position.set(-85, 60, -75);
      this.scene.add(this._fillLight);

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

      this._bindEvents();
      this._startLoop();
    }

    _showFallback(msg) {
      const fb = document.createElement('div');
      fb.className = 'scene3d-fallback';
      fb.innerHTML = `<strong style="color:#1e40af;margin-bottom:8px;">Mode 3D Tidak Tersedia</strong><div>${msg}</div>`;
      this._rootEl.appendChild(fb);
    }

    _bindEvents() {
      const dom = this.renderer && this.renderer.domElement;
      if (!dom) return;
      dom.addEventListener('mousemove', (ev) => {
        const rect = dom.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this._pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        this._pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        this._handleHover(ev.clientX - rect.left, ev.clientY - rect.top);
      });
      dom.addEventListener('mouseleave', () => {
        this._tooltipEl.style.display = 'none';
        this._setHoveredBuilding(null);
      });
      if (typeof ResizeObserver !== 'undefined') {
        this._resizeObserver = new ResizeObserver(() => this.resize());
        this._resizeObserver.observe(this.container);
      } else if (global.addEventListener) {
        global.addEventListener('resize', () => this.resize());
      }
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
        const sh = Math.max(this._dioramaRadius * 1.15, 50);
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
      this._updateLegend(null);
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

    setFrame(frame) {
      this._currentFrame = frame || {};
      if (!this._webglAvailable) return;
      const THREE = this.THREE;
      const colors = (frame && frame.colors) || {};
      const recoloredSet = new Set(Array.isArray(frame && frame.recolored) ? frame.recolored : []);

      for (const [id, rec] of this._nodeRecords.entries()) {
        if (rec.isGoal) continue;
        const cIdx = Number(colors[id]) || 0;
        const hex = this._pal.colorForIndex(cIdx);
        rec.colorIndex = cIdx;
        rec.isRecolored = recoloredSet.has(id);

        this._colorTransitions.push({
          mat: rec.bodyMat,
          fromColor: rec.bodyMat.color.clone(),
          toColor: new THREE.Color(hex),
          startTime: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
          duration: 320
        });
        if (rec.badgeEl.style.setProperty) rec.badgeEl.style.setProperty('--badge-color', hex);
        else rec.badgeEl.style.borderLeftColor = hex;
        rec.badgeEl.textContent = cIdx > 0 ? `${id} · #${cIdx}` : `${id} · -`;
        rec.badgeEl.classList.toggle('is-recolored', rec.isRecolored);
        this._syncNodeRing(rec);
      }

      this._clearGroup(this._addedEdgeGroup);
      this._addedEdgeLines = [];
      const added = Array.isArray(frame && frame.edges_added) ? frame.edges_added : [];
      const s = this._sceneScale;
      for (const pair of added) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const recA = this._nodeRecords.get(pair[0]), recB = this._nodeRecords.get(pair[1]);
        if (!recA || !recB) continue;
        const curvePts = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          curvePts.push(new THREE.Vector3(
            recA.pos[0] + (recB.pos[0] - recA.pos[0]) * t,
            0.45 * s + Math.sin(t * Math.PI) * (2.2 * s),
            recA.pos[1] + (recB.pos[1] - recA.pos[1]) * t
          ));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curvePts), new THREE.LineBasicMaterial({ color: 0xff2e2e }));
        this._addedEdgeGroup.add(line);
        this._addedEdgeLines.push(line);
      }

      const wasEvac = this._evacActive;
      this._evacActive = Boolean(frame && frame.event);
      this._sessionWaveMap.clear();
      if (frame && Array.isArray(frame.order)) {
        frame.order.forEach((cNum, wIdx) => this._sessionWaveMap.set(Number(cNum), wIdx));
      }
      if (this._evacActive) {
        const nowTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        if (!wasEvac || frame.event !== this._lastEventId) {
          this._evacStartTime = nowTs;
          this._lastEventId = frame.event;
        }
      } else {
        this._lastEventId = null;
      }

      if (frame && frame.event && this._scenario && Array.isArray(this._scenario.events)) {
        const evObj = this._scenario.events.find((e) => e.id === frame.event);
        if (evObj && typeof evObj.radius === 'number' && evObj.radius > 0) this.setRadius(evObj.radius);
      }

      this._updateLegend(frame);
      this._renderOnce();
    }

    setRadius(r) {
      this._currentRadius = (typeof r === 'number' && r > 0) ? r : null;
      if (!this._webglAvailable) return;
      this._clearGroup(this._hazardRadiusGroup);
      if (!this._currentRadius) {
        this._hazardRadiusGroup.visible = false;
        this._renderOnce();
        return;
      }
      const THREE = this.THREE;
      const radius = this._currentRadius;
      const [hx, hz] = this._hazardPos;

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(hx, 0.08, hz);
      const border = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(radius - 0.22 * this._sceneScale, 0.1), radius, 48),
        new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(hx, 0.09, hz);
      this._hazardRadiusGroup.add(disc, border);
      this._hazardRadiusGroup.visible = true;
      this._renderOnce();
    }

    replayEvacuation() {
      if (!this._evacActive) return;
      this._evacStartTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      this._renderOnce();
    }

    setPov(zoneId) {
      if (this._povZoneId && this._nodeRecords.has(this._povZoneId)) {
        const prev = this._nodeRecords.get(this._povZoneId);
        if (prev && prev.citizens && prev.citizens[0]) prev.citizens[0].group.visible = true;
      }
      if (!zoneId) {
        this._povZoneId = null;
        if (this.camera) { this.camera.fov = 38; this.camera.updateProjectionMatrix(); }
        if (this.controls) {
          this.controls.enabled = true;
          if (this._savedCamState) {
            this.camera.position.copy(this._savedCamState.pos);
            this.controls.target.copy(this._savedCamState.target);
            this.controls.update();
          }
        }
        this._savedCamState = null;
        return;
      }
      if (!this._nodeRecords.has(zoneId)) return;
      if (!this._povZoneId && this.camera && this.controls) {
        this._savedCamState = { pos: this.camera.position.clone(), target: this.controls.target.clone() };
      }
      this._povZoneId = zoneId;
      const rec = this._nodeRecords.get(zoneId);
      if (rec && rec.citizens && rec.citizens[0]) rec.citizens[0].group.visible = false;
      if (this.camera) { this.camera.fov = 62; this.camera.updateProjectionMatrix(); }
      if (this.controls) this.controls.enabled = false;
    }

    highlight(nodeIds) {
      this._highlightedIds = new Set(Array.isArray(nodeIds) ? nodeIds : []);
      if (!this._webglAvailable) return;
      for (const [, rec] of this._nodeRecords.entries()) {
        rec.badgeEl.classList.toggle('is-highlighted', this._highlightedIds.has(rec.id));
        this._syncNodeRing(rec);
      }
      this._renderOnce();
    }

    _syncNodeRing(rec) {
      const active = rec.isRecolored || this._highlightedIds.has(rec.id);
      rec.ringMesh.visible = active;
      if (active) rec.ringMat.color.setHex(rec.isRecolored ? 0xef4444 : 0xfbbf24);
    }

    _updateLegend(frame) {
      const items = this._legendEl.querySelector('.scene3d-legend-items');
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
        <span class="scene3d-legend-item" title="${this._pal.nameForColorIndex(cIdx)}">
          <span class="scene3d-swatch" style="background:${this._pal.colorForIndex(cIdx)};"></span>
          <span>G${i + 1} (#${cIdx})</span>
        </span>
      `).join('');
    }

    _setHoveredBuilding(buildingMesh) {
      if (this._hoveredBuilding === buildingMesh) return;
      if (this._hoveredBuilding && this._hoveredBuilding.userData) {
        const prev = this._hoveredBuilding.userData;
        for (const mat of (prev.xrayMaterials || [])) {
          mat.transparent = false; mat.opacity = 1.0; mat.depthWrite = true; mat.needsUpdate = true;
        }
        if (prev.interiorGroup) prev.interiorGroup.visible = false;
      }
      this._hoveredBuilding = buildingMesh || null;
      if (this._hoveredBuilding && this._hoveredBuilding.userData) {
        const next = this._hoveredBuilding.userData;
        for (const mat of (next.xrayMaterials || [])) {
          mat.transparent = true; mat.opacity = 0.44; mat.depthWrite = false; mat.needsUpdate = true;
        }
        if (next.interiorGroup) next.interiorGroup.visible = true;
      }
      this._renderOnce();
    }

    _handleHover(clientX, clientY) {
      if (!this._webglAvailable || !this._raycaster || !this.camera) return;
      this._raycaster.setFromCamera(this._pointerNDC, this.camera);
      const hits = this._raycaster.intersectObjects(this._interactables, false);
      if (!hits || hits.length === 0) {
        this._tooltipEl.style.display = 'none';
        this._setHoveredBuilding(null);
        return;
      }
      const hit = hits[0].object;
      const data = hit.userData || {};

      if (data.kind === 'building') {
        this._setHoveredBuilding(hit);
      } else if (data.kind === 'zone' || data.kind === 'tujuan') {
        const containerMesh = this._buildingMeshes.find(
          (bm) => bm.userData && Array.isArray(bm.userData.containedNodes) && bm.userData.containedNodes.includes(data.id)
        );
        this._setHoveredBuilding(containerMesh || null);
      } else {
        this._setHoveredBuilding(null);
      }

      this._tooltipEl.style.display = 'block';
      const maxW = this.container.clientWidth || 800;
      this._tooltipEl.style.left = `${(clientX + 390 > maxW) ? Math.max(12, clientX - 370) : (clientX + 18)}px`;
      this._tooltipEl.style.top = `${Math.max(clientY - 16, 12)}px`;

      if (data.kind === 'zone' || data.kind === 'tujuan') {
        const rec = this._nodeRecords.get(data.id);
        const cIdx = rec ? rec.colorIndex : 0;
        const status = rec && rec.isGoal ? 'Titik Kumpul Aman' : (rec && rec.isRecolored ? 'Berganti Warna (Recolored)' : 'Stabil');
        this._tooltipEl.innerHTML = `
          <div class="scene3d-tooltip-kicker">Info Zona &bull; ${data.id}</div>
          <div class="scene3d-tooltip-head">${data.label}</div>
          <div class="scene3d-tooltip-row"><span>Nomor Warna:</span><strong>${cIdx > 0 ? '#' + cIdx + ' (' + this._pal.nameForColorIndex(cIdx) + ')' : (rec && rec.isGoal ? 'Tujuan' : 'Belum diwarnai')}</strong></div>
          <div class="scene3d-tooltip-row"><span>Jarak ke Sarang:</span><strong>${Number(data.distanceToHazard).toFixed(2)} m</strong></div>
          <div class="scene3d-tooltip-row"><span>Koordinat (x,y):</span><strong>(${data.pos[0]} m, ${data.pos[1]} m)</strong></div>
          ${data.onBuilding ? `<div class="scene3d-tooltip-row"><span>Di Dalam Gedung:</span><strong>${data.onBuilding}</strong></div>` : ''}
          <div class="scene3d-tooltip-row"><span>Status Step:</span><strong>${status}</strong></div>
        `;
      } else if (data.kind === 'hazard') {
        this._tooltipEl.innerHTML = `
          <div class="scene3d-tooltip-kicker">Titik Bahaya &bull; ${data.id}</div>
          <div class="scene3d-tooltip-head">${data.label}</div>
          <div class="scene3d-tooltip-row"><span>Posisi Acuan:</span><strong>(0.0 m, 0.0 m)</strong></div>
          <div class="scene3d-tooltip-row"><span>Radius Aktif:</span><strong>${this._currentRadius ? this._currentRadius.toFixed(1) + ' m' : 'Tidak aktif'}</strong></div>
        `;
      } else if (data.kind === 'building') {
        const floorsText = data.levels ? `${data.levels} lantai` : `~${Math.max(1, Math.round(data.height / 3))} lantai`;
        const dimText = (data.width && data.depth) ? `${Number(data.width).toFixed(1)} m × ${Number(data.depth).toFixed(1)} m` : '-';
        const areaText = data.area_m2 ? `${Number(data.area_m2).toFixed(0)} m²` : null;
        let insideHtml = '<div class="scene3d-tooltip-xray">👁 Interior Aktif (tidak ada node zona di dalam gedung ini)</div>';
        if (Array.isArray(data.containedNodes) && data.containedNodes.length > 0) {
          const tags = data.containedNodes.map((nid) => {
            const nr = this._nodeRecords.get(nid);
            if (!nr) return nid;
            return nr.isGoal ? `${nid} (Tujuan Aman)` : (nr.colorIndex > 0 ? `${nid} (#${nr.colorIndex})` : nid);
          }).join(', ');
          insideHtml = `<div class="scene3d-tooltip-xray">👁 Interior Aktif<br/>Isi gedung: <strong>${tags}</strong></div>`;
        }
        this._tooltipEl.innerHTML = `
          <div class="scene3d-tooltip-kicker">Bangunan OSM &bull; ${data.id}</div>
          <div class="scene3d-tooltip-head">${data.name}</div>
          <div class="scene3d-tooltip-row"><span>Ukuran Tapak:</span><strong>${dimText}</strong></div>
          <div class="scene3d-tooltip-row"><span>Tinggi Gedung:</span><strong>${Number(data.height).toFixed(1)} m (${floorsText})</strong></div>
          ${areaText ? `<div class="scene3d-tooltip-row"><span>Luas Tapak:</span><strong>${areaText}</strong></div>` : ''}
          ${insideHtml}
        `;
      }
    }

    _updateBadgesAndAnimations(now) {
      if (!this._webglAvailable || !this.camera) return;

      for (let i = this._colorTransitions.length - 1; i >= 0; i--) {
        const tr = this._colorTransitions[i];
        const t = Math.min(1, Math.max(0, (now - tr.startTime) / tr.duration));
        tr.mat.color.lerpColors(tr.fromColor, tr.toColor, t);
        tr.mat.emissive.copy(tr.mat.color).multiplyScalar(0.24);
        if (t >= 1) this._colorTransitions.splice(i, 1);
      }

      const pulse = 1 + Math.sin(now * 0.006) * 0.14;
      if (this._hazardMesh) this._hazardMesh.rotation.y = now * 0.0018;

      const [hx, hz] = this._hazardPos;
      const activeR = this._currentRadius ? Math.max(this._currentRadius * 0.88, 2.5 * this._sceneScale) : 2.2 * this._sceneScale;
      const speedMult = this._currentRadius ? 1.85 : 1.0;
      for (const h of this._hornetSwarm) {
        const t = now * h.speed * speedMult + h.phase;
        const rOrbit = activeR * h.radialFactor;
        h.group.position.set(
          hx + Math.cos(t) * rOrbit + Math.sin(t * 2.1) * (0.45 * this._sceneScale),
          h.baseHeight + Math.sin(t * 3.2) * (0.4 * this._sceneScale),
          hz + Math.sin(t) * rOrbit + Math.cos(t * 1.7) * (0.45 * this._sceneScale)
        );
        h.group.rotation.y = -t + Math.PI;
        const flap = Math.sin(now * 0.065 + h.phase) * 0.65;
        h.leftWing.rotation.z = flap;
        h.rightWing.rotation.z = -flap;
      }

      const samplePathAt = (pathObj, dist) => {
        const { pts, cumDist, totalLen } = pathObj;
        const d = Math.max(0, Math.min(dist, totalLen));
        for (let i = 1; i < pts.length; i++) {
          if (d <= cumDist[i] || i === pts.length - 1) {
            const segLen = Math.max(cumDist[i] - cumDist[i - 1], 1e-4);
            const t = (d - cumDist[i - 1]) / segLen;
            return {
              x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
              z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
              dx: pts[i][0] - pts[i - 1][0],
              dz: pts[i][1] - pts[i - 1][1]
            };
          }
        }
        return { x: pts[0][0], z: pts[0][1], dx: 0, dz: 1 };
      };

      if (this._evacWaveBadges.length === 0 && this._badgesEl) {
        for (const [id, rec] of this._nodeRecords.entries()) {
          if (rec.isGoal) continue;
          const tagEl = document.createElement('div');
          tagEl.className = 'scene3d-wave-tag';
          this._badgesEl.appendChild(tagEl);
          this._evacWaveBadges.push({ nodeId: id, el: tagEl });
          rec.waveTagEl = tagEl;
        }
      }

      const evacElapsedSec = this._evacActive ? Math.max(0, (now - this._evacStartTime) * 0.001) : 0;
      let totalEvacuees = 0, arrivedCount = 0;
      const activeWaves = new Set();
      let povLead = null;

      for (const [, rec] of this._nodeRecords.entries()) {
        if (rec.ringMesh.visible) rec.ringMesh.scale.set(pulse, pulse, 1);
        if (!Array.isArray(rec.citizens)) continue;

        const waveIdx = this._sessionWaveMap.has(rec.colorIndex) ? this._sessionWaveMap.get(rec.colorIndex) : Math.max(0, (rec.colorIndex || 1) - 1);
        const waveNum = waveIdx + 1;
        const hex = this._pal.colorForIndex(rec.colorIndex);
        let zoneMovingLead = null;

        for (const c of rec.citizens) {
          if (rec.isGoal) {
            const ang = c.baseAngle + now * 0.00055;
            c.group.position.set(c.homePos[0] + Math.cos(ang) * c.orbitRadius, 0.14 + Math.abs(Math.sin(now * 0.004 + c.phase)) * (0.04 * this._sceneScale), c.homePos[1] + Math.sin(ang) * c.orbitRadius);
            c.group.rotation.y = -ang;
            const sw = Math.sin(now * 0.004 + c.phase) * 0.24;
            c.leftLeg.rotation.x = sw; c.rightLeg.rotation.x = -sw; c.leftArm.rotation.x = -sw; c.rightArm.rotation.x = sw;
            continue;
          }

          if (this._evacActive && c.evacPath) {
            totalEvacuees++;
            const waveDelaySec = waveIdx * 2.2 + c.citizenIdx * 0.35;
            const speedMps = (rec.isRecolored ? 12.0 : 9.0) * Math.max(this._sceneScale * 0.72, 0.55);
            const activeTime = evacElapsedSec - waveDelaySec;
            const travelDur = c.evacPath.totalLen / speedMps;

            if (activeTime <= 0) {
              const wx = c.homePos[0] + Math.cos(c.baseAngle) * c.orbitRadius;
              const wz = c.homePos[1] + Math.sin(c.baseAngle) * c.orbitRadius;
              c.group.position.set(wx, 0.08, wz);
              const firstSeg = samplePathAt(c.evacPath, 0.5);
              c.group.rotation.y = Math.atan2(firstSeg.dx, firstSeg.dz);
              c.leftLeg.rotation.x = 0; c.rightLeg.rotation.x = 0; c.leftArm.rotation.x = 0.18; c.rightArm.rotation.x = -0.18;
              if (c.citizenIdx === 0 && rec.id === this._povZoneId) povLead = { x: wx, y: 0.08, z: wz, dx: firstSeg.dx, dz: firstSeg.dz };
            } else if (activeTime < travelDur) {
              activeWaves.add(`G${waveNum} (#${rec.colorIndex})`);
              const pt = samplePathAt(c.evacPath, activeTime * speedMps);
              const dirLen = Math.hypot(pt.dx, pt.dz) || 1;
              const wx = pt.x + (-pt.dz / dirLen) * c.laneOffset;
              const wz = pt.z + (pt.dx / dirLen) * c.laneOffset;
              const wy = 0.08 + Math.abs(Math.sin(now * 0.015 + c.phase)) * (0.12 * this._sceneScale);
              c.group.position.set(wx, wy, wz);
              c.group.rotation.y = Math.atan2(pt.dx, pt.dz);
              const swing = Math.sin(now * 0.015 + c.phase) * (rec.isRecolored ? 0.82 : 0.62);
              c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing * 1.15; c.rightArm.rotation.x = swing * 1.15;
              if (c.citizenIdx === 0) {
                zoneMovingLead = { x: wx, y: wy + 2.3 * this._sceneScale, z: wz };
                if (rec.id === this._povZoneId) povLead = { x: wx, y: wy, z: wz, dx: pt.dx, dz: pt.dz };
              }
            } else {
              arrivedCount++;
              const endPt = c.evacPath.pts[c.evacPath.pts.length - 1];
              const spreadAng = (c.phase * 1.9) % (Math.PI * 2);
              const spreadR = 0.8 + ((c.citizenIdx + waveIdx) % 4) * 0.75;
              const wx = endPt[0] + Math.cos(spreadAng) * spreadR;
              const wz = endPt[1] + Math.sin(spreadAng) * spreadR;
              c.group.position.set(wx, 0.16, wz);
              c.group.rotation.y = spreadAng + Math.PI;
              c.leftLeg.rotation.x = 0; c.rightLeg.rotation.x = 0; c.leftArm.rotation.x = 0; c.rightArm.rotation.x = 0;
              if (c.citizenIdx === 0 && rec.id === this._povZoneId) povLead = { x: wx, y: 0.16, z: wz, dx: -Math.cos(spreadAng), dz: -Math.sin(spreadAng) };
            }
          } else if (c.strollNeighbor) {
            const dx = c.strollNeighbor[0] - c.homePos[0], dz = c.strollNeighbor[1] - c.homePos[1];
            const segLen = Math.hypot(dx, dz) || 1;
            const cycle = (now * 0.00032 + c.phase * 0.35) % 2.0;
            const goingOut = cycle < 1.0;
            const frac = (goingOut ? cycle : (2.0 - cycle)) * 0.48;
            const wx = c.homePos[0] + dx * frac + (-dz / segLen) * c.laneOffset;
            const wz = c.homePos[1] + dz * frac + (dx / segLen) * c.laneOffset;
            const walkY = 0.08 + Math.abs(Math.sin(now * 0.0065 + c.phase)) * (0.07 * this._sceneScale);
            const fdx = goingOut ? dx : -dx, fdz = goingOut ? dz : -dz;
            c.group.position.set(wx, walkY, wz);
            c.group.rotation.y = Math.atan2(fdx, fdz);
            const swing = Math.sin(now * 0.0065 + c.phase) * 0.42;
            c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing * 1.05; c.rightArm.rotation.x = swing * 1.05;
            if (c.citizenIdx === 0 && rec.id === this._povZoneId) povLead = { x: wx, y: walkY, z: wz, dx: fdx, dz: fdz };
          } else {
            const ang = c.baseAngle + now * 0.00065;
            const wx = c.homePos[0] + Math.cos(ang) * c.orbitRadius, wz = c.homePos[1] + Math.sin(ang) * c.orbitRadius;
            c.group.position.set(wx, 0.08, wz);
            c.group.rotation.y = -ang;
            const swing = Math.sin(now * 0.0045 + c.phase) * 0.36;
            c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing; c.rightArm.rotation.x = swing;
            if (c.citizenIdx === 0 && rec.id === this._povZoneId) povLead = { x: wx, y: 0.08, z: wz, dx: -Math.sin(ang), dz: Math.cos(ang) };
          }
        }

        if (rec.waveTagEl) {
          if (this._evacActive && zoneMovingLead) {
            rec.waveTagEl.style.setProperty('--wave-color', hex);
            rec.waveTagEl.textContent = `G${waveNum} · ${rec.id} → T01`;
            rec._waveWorldPos = zoneMovingLead;
          } else {
            rec.waveTagEl.style.display = 'none';
            rec._waveWorldPos = null;
          }
        }
      }

      if (this._povZoneId && povLead && this.camera) {
        const dLen = Math.hypot(povLead.dx, povLead.dz) || 1;
        const fx = povLead.dx / dLen, fz = povLead.dz / dLen;
        const eyeY = povLead.y + 1.52 * (this._sceneScale * 0.52);
        this.camera.position.lerp(new this.THREE.Vector3(povLead.x + fx * 0.25, eyeY, povLead.z + fz * 0.25), 0.22);
        this.camera.lookAt(povLead.x + fx * 18, eyeY - 0.15, povLead.z + fz * 18);
      }

      if (this._evacTickerEl) {
        if (this._evacActive && totalEvacuees > 0) {
          this._evacTickerEl.classList.add('is-visible');
          if (arrivedCount >= totalEvacuees) {
            this._evacTickerEl.innerHTML = `<span class="scene3d-evac-dot is-done"></span><span>Evakuasi Selesai — Seluruh ${totalEvacuees} warga tiba aman di T01</span>`;
          } else {
            const waveList = Array.from(activeWaves).slice(0, 3).join(', ');
            this._evacTickerEl.innerHTML = `<span class="scene3d-evac-dot"></span><span>Bergerak: ${waveList || 'Persiapan G1'} → T01</span><span style="color:#64748b;">|</span><span style="color:#059669;">Tiba: ${arrivedCount}/${totalEvacuees}</span>`;
          }
        } else {
          this._evacTickerEl.classList.remove('is-visible');
        }
      }

      const width = this.container.clientWidth || 800;
      const height = this.container.clientHeight || 520;
      const tempVec = new this.THREE.Vector3();
      const projectBadge = (worldPos, el) => {
        tempVec.copy(worldPos).project(this.camera);
        if (tempVec.z > 1) { el.style.display = 'none'; return; }
        el.style.display = 'block';
        el.style.left = `${((tempVec.x * 0.5 + 0.5) * width).toFixed(1)}px`;
        el.style.top = `${((-tempVec.y * 0.5 + 0.5) * height).toFixed(1)}px`;
      };
      for (const [, rec] of this._nodeRecords.entries()) {
        projectBadge(rec.badgeWorldPos, rec.badgeEl);
        if (rec.waveTagEl && rec._waveWorldPos) {
          projectBadge(new this.THREE.Vector3(rec._waveWorldPos.x, rec._waveWorldPos.y, rec._waveWorldPos.z), rec.waveTagEl);
        }
      }
      if (this._hazardBadge) projectBadge(this._hazardBadge.worldPos, this._hazardBadge.el);
    }

    _renderOnce() {
      if (!this._webglAvailable || !this.renderer || !this.scene || !this.camera) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this.controls && !this._povZoneId) this.controls.update();
      this._updateBadgesAndAnimations(now);
      this.renderer.render(this.scene, this.camera);
    }

    _startLoop() {
      if (!this._webglAvailable || this._paused || typeof requestAnimationFrame === 'undefined') return;
      const tick = (now) => {
        if (this._paused) return;
        this._animFrameId = requestAnimationFrame(tick);
        if (this.controls && !this._povZoneId) this.controls.update();
        this._updateBadgesAndAnimations(now || Date.now());
        this.renderer.render(this.scene, this.camera);
      };
      this._animFrameId = requestAnimationFrame(tick);
    }
  }

  global.Scene3D = Scene3D;
})(typeof window !== 'undefined' ? window : globalThis);
