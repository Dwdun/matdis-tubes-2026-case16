/**
 * visualizer/static/scene3d/bridge.js
 * Penghubung Plug-and-Play antara Tampilan Graf 2D (GraphView / Orang 2) dan Denah 3D (Scene3D / Orang 1).
 *
 * Fitur utama:
 * - Satu antarmuka yang sama: setScenario(sc, osm), setFrame(frame), setRadius(r), highlight(ids)
 * - Lazy-init & Auto-pause: saat mode 2D aktif, render 3D berhenti total (0% beban GPU)
 * - Otomatis mengelola tombol saklar 2D <-> 3D dan sinkronisasi state terakhir saat berpindah mode
 */
(function (global) {
  'use strict';

  class Scene3DBridge {
    /**
     * @param {object} opts
     * @param {HTMLElement} opts.container2D - Elemen pembungkus tampilan 2D
     * @param {HTMLElement} opts.container3D - Elemen pembungkus kanvas 3D
     * @param {object|null} [opts.view2D]    - Instance GraphView (opsional)
     * @param {HTMLElement|null} [opts.toggleButton] - Tombol saklar 2D <-> 3D (opsional)
     * @param {'2d'|'3d'} [opts.defaultMode='2d']
     * @param {function} [opts.onModeChange] - Callback(mode: '2d'|'3d')
     */
    constructor(opts) {
      if (!opts || !opts.container3D) {
        throw new Error('Scene3DBridge membutuhkan minimal { container3D }.');
      }
      this.container2D = opts.container2D || null;
      this.container3D = opts.container3D;
      this.view2D = opts.view2D || null;
      this.toggleButton = opts.toggleButton || null;
      this.onModeChange = typeof opts.onModeChange === 'function' ? opts.onModeChange : null;

      this.view3D = null;
      this.mode = opts.defaultMode === '3d' ? '3d' : '2d';

      // Cache state terakhir agar saat user klik 2D -> 3D, tampilan 3D langsung sinkron
      this._state = {
        scenario: null,
        osm: null,
        frame: null,
        radius: null,
        highlighted: []
      };
      this._dirty3D = false;

      if (this.toggleButton) {
        this.toggleButton.addEventListener('click', () => this.toggle());
      }

      this.setMode(this.mode);
    }

    _ensure3D() {
      if (this.view3D) return this.view3D;
      if (typeof global.Scene3D !== 'function') {
        throw new Error('Scene3D belum dimuat. Pastikan scene3d.js dan modulnya sudah disertakan.');
      }
      this.view3D = new global.Scene3D(this.container3D);
      this._dirty3D = true;
      return this.view3D;
    }

    _sync3DIfNeeded() {
      if (!this.view3D || !this._dirty3D) return;
      if (this._state.scenario) {
        this.view3D.setScenario(this._state.scenario, this._state.osm);
      }
      if (this._state.frame) {
        this.view3D.setFrame(this._state.frame);
      }
      if (this._state.radius !== null) {
        this.view3D.setRadius(this._state.radius);
      }
      if (this._state.highlighted && this._state.highlighted.length > 0) {
        this.view3D.highlight(this._state.highlighted);
      }
      this._dirty3D = false;
    }

    setMode(mode) {
      this.mode = mode === '3d' ? '3d' : '2d';
      const is3D = this.mode === '3d';

      if (this.container2D) {
        this.container2D.style.display = is3D ? 'none' : '';
      }
      this.container3D.style.display = is3D ? '' : 'none';

      if (is3D) {
        const v3 = this._ensure3D();
        if (typeof v3.resume === 'function') v3.resume();
        this._sync3DIfNeeded();
        if (typeof v3.resize === 'function') v3.resize();
      } else if (this.view3D && typeof this.view3D.pause === 'function') {
        // Hemat CPU/GPU penuh saat sedang melihat mode 2D
        this.view3D.pause();
      }

      if (this.toggleButton) {
        this.toggleButton.textContent = is3D ? 'Beralih ke Graf 2D' : 'Lihat Denah 3D';
        this.toggleButton.setAttribute('data-mode', this.mode);
      }
      if (this.onModeChange) {
        this.onModeChange(this.mode);
      }
    }

    toggle() {
      this.setMode(this.mode === '3d' ? '2d' : '3d');
    }

    setScenario(scenarioJson, osmJson) {
      this._state.scenario = scenarioJson;
      this._state.osm = osmJson || null;
      this._state.frame = null;
      this._state.highlighted = [];

      if (this.view2D && typeof this.view2D.setScenario === 'function') {
        this.view2D.setScenario(scenarioJson, osmJson);
      }
      if (this.mode === '3d' && this.view3D) {
        this.view3D.setScenario(scenarioJson, osmJson);
        this._dirty3D = false;
      } else {
        this._dirty3D = true;
      }
    }

    setFrame(frame) {
      this._state.frame = frame;
      if (this.view2D && typeof this.view2D.setFrame === 'function') {
        this.view2D.setFrame(frame);
      }
      if (this.mode === '3d' && this.view3D) {
        this.view3D.setFrame(frame);
      } else {
        this._dirty3D = true;
      }
    }

    setRadius(r) {
      this._state.radius = r;
      if (this.view2D && typeof this.view2D.setRadius === 'function') {
        this.view2D.setRadius(r);
      }
      if (this.mode === '3d' && this.view3D) {
        this.view3D.setRadius(r);
      } else {
        this._dirty3D = true;
      }
    }

    highlight(nodeIds) {
      this._state.highlighted = Array.isArray(nodeIds) ? nodeIds.slice() : [];
      if (this.view2D && typeof this.view2D.highlight === 'function') {
        this.view2D.highlight(this._state.highlighted);
      }
      if (this.mode === '3d' && this.view3D) {
        this.view3D.highlight(this._state.highlighted);
      } else {
        this._dirty3D = true;
      }
    }

    setPov(zoneId) {
      if (this.view3D && typeof this.view3D.setPov === 'function') {
        this.view3D.setPov(zoneId);
      }
    }

    replayEvacuation() {
      if (this.view3D && typeof this.view3D.replayEvacuation === 'function') {
        this.view3D.replayEvacuation();
      }
    }
  }

  global.Scene3DBridge = Scene3DBridge;
})(typeof window !== 'undefined' ? window : globalThis);

