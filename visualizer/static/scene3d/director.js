/**
 * visualizer/static/scene3d/director.js
 * Operator Sutradara Film, Musik Prosedural (Web Audio API), & Narator Suara (Web Speech API).
 * 100% offline, ringan, dan terhubung langsung ke Scene3D tanpa mengubah kontrak inti.
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  class Scene3DDirector {
    constructor(opts) {
      this.view = opts.view;
      this.onStepRequest = opts.onStepRequest;
      this.onStateChange = opts.onStateChange || function () {};
      this.bannerEl = opts.bannerEl || null;

      this._audioCtx = null;
      this._muted = false;
      this._playingMovie = false;
      this._globalAudioStarted = false;
      this._ambientTimer = null;
      this._footstepTimer = null;
      this._hornetNodes = null;
      this._waveTimers = [];
      this._movieTimers = [];
      this._ambientStep = 0;
    }

    _ensureAudio() {
      if (this._muted) return null;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!this._audioCtx) {
        this._audioCtx = new AC();
      }
      if (this._audioCtx.state === 'suspended' && this._audioCtx.resume) {
        this._audioCtx.resume().catch(() => {});
      }
      return this._audioCtx;
    }

    /**
     * Memulai musik latar global sejak awal (sebelum film diputar).
     * Bila diblokir kebijakan autoplay browser, otomatis aktif pada klik/sentuhan pertama user.
     */
    startGlobalAudio() {
      if (this._muted || this._globalAudioStarted) return;
      const startNow = () => {
        if (this._muted || this._globalAudioStarted) return;
        const ctx = this._ensureAudio();
        if (!ctx || ctx.state !== 'running') return;
        this._globalAudioStarted = true;
        if (!this._ambientTimer) this._startCalmMusic();
        this._startHornetBuzz(false);
      };

      startNow();
      if (!this._globalAudioStarted && typeof document !== 'undefined') {
        const unlock = () => {
          const ctx = this._ensureAudio();
          if (ctx && ctx.resume) {
            ctx.resume().then(() => {
              startNow();
            }).catch(() => {});
          } else {
            startNow();
          }
          if (this._globalAudioStarted) {
            document.removeEventListener('pointerdown', unlock);
            document.removeEventListener('keydown', unlock);
          }
        };
        document.addEventListener('pointerdown', unlock, { passive: true });
        document.addEventListener('keydown', unlock, { passive: true });
      }
    }

    setMuted(muted) {
      this._muted = Boolean(muted);
      if (this._muted) {
        this._stopAmbient();
        this._stopFootsteps();
        this._stopHornetBuzz();
        if (global.speechSynthesis) global.speechSynthesis.cancel();
      } else {
        this._ensureAudio();
        this._startCalmMusic();
        this._startHornetBuzz(false);
      }
      this.onStateChange({ playing: this._playingMovie, muted: this._muted });
    }

    isMuted() { return this._muted; }
    isPlaying() { return this._playingMovie; }

    _playTone(freq, durationSec, type, gainVal, delaySec) {
      const ctx = this._ensureAudio();
      if (!ctx || this._muted) return;
      const now = ctx.currentTime + (delaySec || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal || 0.06, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    }

    _startCalmMusic() {
      this._stopAmbient();
      if (this._muted) return;
      // Akor lembut Cmaj7 -> Fmaj7 untuk suasana tenang S0
      const notes = [261.63, 329.63, 392.0, 493.88, 349.23, 440.0, 523.25, 392.0];
      const tick = () => {
        if (this._muted) return;
        const f = notes[this._ambientStep % notes.length];
        this._ambientStep++;
        this._playTone(f, 1.35, 'sine', 0.045, 0);
        this._playTone(f * 0.5, 1.6, 'triangle', 0.025, 0.05);
      };
      tick();
      this._ambientTimer = setInterval(tick, 1150);
    }

    _startAlertMusic() {
      this._stopAmbient();
      if (this._muted) return;
      // Sirine peringatan 2 nada di awal event
      this._playTone(784, 0.22, 'triangle', 0.09, 0.0);
      this._playTone(587, 0.24, 'triangle', 0.09, 0.24);
      this._playTone(784, 0.22, 'triangle', 0.09, 0.52);

      // Pulsa ketegangan lembut selama evakuasi berlangsung
      let step = 0;
      this._ambientTimer = setInterval(() => {
        if (this._muted) return;
        const f = step % 2 === 0 ? 196.0 : 220.0;
        step++;
        this._playTone(f, 0.45, 'triangle', 0.032, 0);
      }, 950);
    }

    _playSafeChime() {
      this._stopAmbient();
      this._stopFootsteps();
      this._startHornetBuzz(false);
      if (this._muted) return;
      this._playTone(523.25, 0.45, 'sine', 0.06, 0.0);
      this._playTone(659.25, 0.5, 'sine', 0.06, 0.14);
      this._playTone(783.99, 0.85, 'sine', 0.07, 0.28);
      // Kembalikan musik latar tenang setelah selesai evakuasi
      setTimeout(() => {
        if (!this._muted && !this._playingMovie) this._startCalmMusic();
      }, 1500);
    }

    _stopAmbient() {
      if (this._ambientTimer) {
        clearInterval(this._ambientTimer);
        this._ambientTimer = null;
      }
    }

    /**
     * SFX dengungan kawanan tawon Vespa (lembut saat tenang, lebih intens saat sarang terganggu).
     */
    _startHornetBuzz(intense) {
      const ctx = this._ensureAudio();
      if (!ctx || this._muted) return;
      if (!this._hornetNodes) {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const masterGain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(138, ctx.currentTime);
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(6.2, ctx.currentTime);
        lfoGain.gain.setValueAtTime(14, ctx.currentTime);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(270, ctx.currentTime);
        filter.Q.setValueAtTime(2.5, ctx.currentTime);

        masterGain.gain.setValueAtTime(0.005, ctx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(filter);
        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        osc.start();
        lfo.start();
        this._hornetNodes = { osc, lfo, masterGain, filter };
      }
      const now = ctx.currentTime;
      this._hornetNodes.masterGain.gain.setTargetAtTime(intense ? 0.022 : 0.0045, now, 0.25);
      this._hornetNodes.filter.frequency.setTargetAtTime(intense ? 360 : 240, now, 0.25);
    }

    _stopHornetBuzz() {
      if (!this._hornetNodes) return;
      try {
        this._hornetNodes.osc.stop();
        this._hornetNodes.lfo.stop();
        this._hornetNodes.masterGain.disconnect();
      } catch (_e) {}
      this._hornetNodes = null;
    }

    /**
     * SFX langkah kaki warga berlari saat gelombang evakuasi sedang berjalan.
     */
    _startFootsteps() {
      this._stopFootsteps();
      if (this._muted) return;
      let stepIdx = 0;
      const stepTick = () => {
        if (this._muted) return;
        const ctx = this._ensureAudio();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        // Variasi nada rendah ringan kiri-kanan menyerupai langkah kaki cepat di aspal
        osc.frequency.setValueAtTime(stepIdx % 2 === 0 ? 118 : 104, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
        stepIdx++;
      };
      stepTick();
      this._footstepTimer = setInterval(stepTick, 255);
    }

    _stopFootsteps() {
      if (this._footstepTimer) {
        clearInterval(this._footstepTimer);
        this._footstepTimer = null;
      }
    }

    _speakAsync(text, seqToken) {
      if (this._muted || !text || typeof global.speechSynthesis === 'undefined') {
        return new Promise((res) => setTimeout(res, 1800));
      }
      return new Promise((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(guardTimer);
          resolve();
        };
        // Pengaman maksimal bila browser menggantung event onend
        const guardTimer = setTimeout(done, Math.max(4500, text.length * 140));
        try {
          if (seqToken !== this._seqToken) { done(); return; }
          const utt = new SpeechSynthesisUtterance(text);
          utt.lang = 'id-ID';
          utt.rate = 0.98;
          utt.pitch = 1.0;
          utt.volume = 0.94;
          const voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
          const idVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
          if (idVoice) utt.voice = idVoice;
          utt.onend = done;
          utt.onerror = done;
          // Simpan referensi agar tidak terkena garbage-collection di Chrome sebelum onend
          this._activeUtterance = utt;
          global.speechSynthesis.speak(utt);
        } catch (_e) {
          done();
        }
      });
    }

    _waitMs(ms) {
      return new Promise((resolve) => {
        const t = setTimeout(resolve, ms);
        this._waveTimers.push(t);
      });
    }

    /**
     * Mengucapkan narasi singkat (mis. tahap pewarnaan/coloring) beserta banner opsional.
     */
    async speakCue(text, bannerOpts = null) {
      this._seqToken = (this._seqToken || 0) + 1;
      const myToken = this._seqToken;
      if (global.speechSynthesis) global.speechSynthesis.cancel();
      if (bannerOpts) this._renderBanner(bannerOpts);
      await this._speakAsync(text, myToken);
    }

    _clearWaveTimers() {
      for (const t of this._waveTimers) clearTimeout(t);
      this._waveTimers = [];
    }

    _clearMovieTimers() {
      for (const t of this._movieTimers) clearTimeout(t);
      this._movieTimers = [];
    }

    _renderBanner(opts) {
      if (!this.bannerEl) return;
      if (!opts) {
        this.bannerEl.classList.remove('is-visible');
        return;
      }
      this.bannerEl.classList.add('is-visible');
      const pillClass = opts.tone === 'danger' ? 'is-danger' : (opts.tone === 'safe' ? 'is-safe' : 'is-calm');
      this.bannerEl.innerHTML = `
        <div class="dir-top-row">
          <span class="dir-pill ${pillClass}">${opts.badge}</span>
          <span class="dir-title">${opts.title}</span>
        </div>
        <div class="dir-sub">${opts.subtitle}</div>
        ${opts.queue ? `<div class="dir-queue">${opts.queue}</div>` : ''}
      `;
    }

    _buildWavePlan(frame) {
      const colors = (frame && frame.colors) || {};
      const order = Array.isArray(frame && frame.order) ? frame.order : [];
      const byColor = new Map();
      for (const [zid, c] of Object.entries(colors)) {
        const cn = Number(c);
        if (!byColor.has(cn)) byColor.set(cn, []);
        byColor.get(cn).push(zid);
      }
      return order.map((cNum, idx) => ({
        waveNum: idx + 1,
        colorNum: cNum,
        zones: (byColor.get(Number(cNum)) || []).sort()
      })).filter((w) => w.zones.length > 0);
    }

    /**
     * Dipanggil setiap kali frame / skenario berubah agar UI banner, musik, dan narator sinkron 100% tanpa terpotong.
     */
    async onFrameApplied(frame, scenario, isUserAction) {
      this._seqToken = (this._seqToken || 0) + 1;
      const myToken = this._seqToken;
      this._clearWaveTimers();
      this._stopFootsteps();
      if (global.speechSynthesis) global.speechSynthesis.cancel();

      const hasEvent = Boolean(frame && frame.event);

      if (!hasEvent) {
        this._startHornetBuzz(false);
        this._startCalmMusic();
        if (this._playingMovie && this.view && typeof this.view.highlight === 'function') {
          this.view.highlight([]);
        }
        if (this._playingMovie || isUserAction) {
          const msg = 'Kondisi awal normal. Warga beraktivitas di sekitar jalur pejalan kaki dan pasar.';
          this._renderBanner({
            tone: 'calm',
            badge: 'S0 · NORMAL',
            title: 'Sarang Tawon Tenang — Aktivitas Berjalan Normal',
            subtitle: msg,
            queue: `Total ${Object.keys((frame && frame.colors) || {}).length} zona aktif · ${frame ? frame.n_colors : 0} kelompok sesi`
          });
          await this._speakAsync(msg, myToken);
        } else {
          this._renderBanner(null);
        }
        return;
      }

      // Mode Event (S1 / S2) — narasi & animasi saling menunggu hingga tuntas (tidak pernah memotong kalimat!)
      const evObj = (scenario && Array.isArray(scenario.events))
        ? scenario.events.find((e) => e.id === frame.event)
        : null;
      const radius = evObj ? evObj.radius : 42;
      const schedule = (this.view && typeof this.view.getWaveSchedule === 'function')
        ? this.view.getWaveSchedule()
        : [];
      const plan = schedule.length > 0 ? schedule : this._buildWavePlan(frame).map((w, i) => ({
        ...w,
        travelDur: 5.5,
        startSec: 6.8 + i * 6.5,
        endSec: 6.8 + i * 6.5 + 5.5
      }));

      if (!this._playingMovie && !isUserAction) {
        return;
      }

      this._startAlertMusic();
      this._startHornetBuzz(true);
      if (this._playingMovie && this.view && typeof this.view.highlight === 'function') {
        this.view.highlight([]);
      }
      const alertMsg = `Peringatan! Radius bahaya ${radius} meter. Evakuasi bergelombang ke T01 dimulai.`;
      this._renderBanner({
        tone: 'danger',
        badge: `${frame.event} · PERINGATAN (R=${radius}m)`,
        title: 'Persiapan Evakuasi Bergelombang Menuju T01',
        subtitle: alertMsg,
        queue: plan.length > 0 ? `Gelombang 1 akan berangkat: Sesi #${plan[0].colorNum} (${plan[0].zones.join(', ')})` : ''
      });

      // Tunggu pembacaan teks peringatan selesai 100% + jeda singkat sebelum Gelombang 1 berjalan
      await this._speakAsync(alertMsg, myToken);
      if (myToken !== this._seqToken) return;
      await this._waitMs(700);
      if (myToken !== this._seqToken) return;

      // Jalankan setiap gelombang berurutan: tunggu jalan selesai DAN narasi selesai sebelum gelombang berikutnya!
      for (let idx = 0; idx < plan.length; idx++) {
        if (myToken !== this._seqToken) return;
        const w = plan[idx];
        const zoneText = w.zones.join(', ');
        const nextWaves = plan.slice(idx + 1, idx + 3)
          .map((nw) => `G${nw.waveNum} (#${nw.colorNum}: ${nw.zones.slice(0, 3).join(', ')}${nw.zones.length > 3 ? '…' : ''})`)
          .join('  →  ');

        this._renderBanner({
          tone: 'danger',
          badge: `GELOMBANG ${w.waveNum} · SESI #${w.colorNum}`,
          title: `Berangkat: ${zoneText} → T01`,
          subtitle: `Sesi #${w.colorNum} (${w.zones.length} zona) sedang berjalan menuju Redhill Market.`,
          queue: nextWaves ? `Menunggu giliran: ${nextWaves}` : 'Gelombang terakhir menuju titik aman T01'
        });

        // Sorot zona pada gelombang ini saja dan aktifkan pergerakannya di Scene3D
        if (this._playingMovie && this.view && typeof this.view.highlight === 'function') {
          this.view.highlight(w.zones);
        }
        if (this.view && typeof this.view.activateWave === 'function') {
          this.view.activateWave(idx);
        }

        this._playTone(520 + idx * 45, 0.16, 'sine', 0.055, 0);
        this._startFootsteps();

        const spokenZones = w.zones.length <= 4
          ? w.zones.join(', ')
          : `${w.zones.slice(0, 3).join(', ')}, dan ${w.zones.length - 3} zona lainnya`;
        const waveSpeech = `Gelombang ${w.waveNum}, sesi ${w.colorNum}. Dari zona ${spokenZones} menuju T01.`;
        const travelMs = Math.round(((w.travelDur || 5.5) + 0.5) * 1000);

        await Promise.all([
          this._waitMs(travelMs).then(() => {
            if (myToken === this._seqToken) this._stopFootsteps();
          }),
          this._speakAsync(waveSpeech, myToken)
        ]);
        if (myToken !== this._seqToken) return;
        await this._waitMs(550);
      }

      if (myToken !== this._seqToken) return;
      if (this._playingMovie && this.view && typeof this.view.highlight === 'function') {
        this.view.highlight([]);
      }
      this._playSafeChime();
      const doneMsg = 'Evakuasi selesai. Seluruh warga tiba aman di titik kumpul T01.';
      this._renderBanner({
        tone: 'safe',
        badge: 'EVAKUASI SELESAI',
        title: 'Seluruh Zona Tiba Aman di T01 (Redhill Market)',
        subtitle: doneMsg,
        queue: `${plan.length} gelombang selesai berurutan tanpa konflik sesi`
      });
      await this._speakAsync(doneMsg, myToken);
    }

    /**
     * Memutar simulasi seperti film: S0 (tunggu narasi selesai) -> S1 (tunggu semua gelombang & narasi selesai).
     */
    async playMovie(stepsCount) {
      this.stopMovie();
      this._ensureAudio();
      this._playingMovie = true;
      if (this.view && typeof this.view.setTagFocusOnly === 'function') {
        this.view.setTagFocusOnly(true);
      }
      if (this.view && typeof this.view.highlight === 'function') {
        this.view.highlight([]);
      }
      this._movieToken = (this._movieToken || 0) + 1;
      const myMovie = this._movieToken;
      this.onStateChange({ playing: true, muted: this._muted });

      // Babak 1: S0 Tenang (tunggu narasi selesai + jeda 1,5 detik)
      await this.onStepRequest(0, true);
      if (!this._playingMovie || myMovie !== this._movieToken) return;
      await this._waitMs(1500);
      if (!this._playingMovie || myMovie !== this._movieToken) return;

      // Babak 2: S1 Peringatan & Evakuasi Sekuensial hingga selesai tuntas
      if (stepsCount >= 2) {
        await this.onStepRequest(1, true);
      }

      if (myMovie === this._movieToken) {
        this._playingMovie = false;
        if (this.view && typeof this.view.setTagFocusOnly === 'function') {
          this.view.setTagFocusOnly(false);
        }
        this.onStateChange({ playing: false, muted: this._muted });
      }
    }

    stopMovie() {
      this._playingMovie = false;
      this._movieToken = (this._movieToken || 0) + 1;
      this._seqToken = (this._seqToken || 0) + 1;
      if (this.view && typeof this.view.setTagFocusOnly === 'function') {
        this.view.setTagFocusOnly(false);
      }
      if (this.view && typeof this.view.highlight === 'function') {
        this.view.highlight([]);
      }
      this._clearMovieTimers();
      this._clearWaveTimers();
      this._stopFootsteps();
      this._startHornetBuzz(false);
      if (global.speechSynthesis) global.speechSynthesis.cancel();
      this.onStateChange({ playing: false, muted: this._muted });
    }
  }

  NS.director = { Scene3DDirector };
})(typeof window !== 'undefined' ? window : globalThis);

