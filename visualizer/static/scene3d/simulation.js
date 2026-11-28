/**
 * visualizer/static/scene3d/simulation.js
 * Operator Simulasi & Animasi: pewarnaan frame, radius bahaya, pergerakan tawon & warga,
 * evakuasi bergelombang satu kali jalan ke T01, kamera First-Person POV, dan proyeksi badge.
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  function syncNodeRing(ctx, rec) {
    const active = rec.isRecolored || ctx._highlightedIds.has(rec.id);
    rec.ringMesh.visible = active;
    if (active) rec.ringMat.color.setHex(rec.isRecolored ? 0xef4444 : 0xfbbf24);
  }

  function applyRadius(ctx, r) {
    ctx._currentRadius = (typeof r === 'number' && r > 0) ? r : null;
    if (!ctx._webglAvailable) return;
    ctx._clearGroup(ctx._hazardRadiusGroup);
    if (!ctx._currentRadius) {
      ctx._hazardRadiusGroup.visible = false;
      ctx._renderOnce();
      return;
    }
    const THREE = ctx.THREE;
    const radius = ctx._currentRadius;
    const [hx, hz] = ctx._hazardPos;

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 48),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(hx, 0.08, hz);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(radius - 0.22 * ctx._sceneScale, 0.1), radius, 48),
      new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(hx, 0.09, hz);

    ctx._hazardRadiusGroup.add(disc, border);
    ctx._hazardRadiusGroup.visible = true;
    ctx._renderOnce();
  }

  function applyFrame(ctx, frame) {
    ctx._currentFrame = frame || {};
    if (!ctx._webglAvailable) return;
    const THREE = ctx.THREE;
    const colors = (frame && frame.colors) || {};
    const recoloredSet = new Set(Array.isArray(frame && frame.recolored) ? frame.recolored : []);

    for (const [id, rec] of ctx._nodeRecords.entries()) {
      if (rec.isGoal) continue;
      const cIdx = Number(colors[id]) || 0;
      const hex = ctx._pal.colorForIndex(cIdx);
      rec.colorIndex = cIdx;
      rec.isRecolored = recoloredSet.has(id);

      ctx._colorTransitions.push({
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
      syncNodeRing(ctx, rec);
    }

    ctx._clearGroup(ctx._addedEdgeGroup);
    ctx._addedEdgeLines = [];
    const added = Array.isArray(frame && frame.edges_added) ? frame.edges_added : [];
    const s = ctx._sceneScale;
    for (const pair of added) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      const recA = ctx._nodeRecords.get(pair[0]);
      const recB = ctx._nodeRecords.get(pair[1]);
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
      ctx._addedEdgeGroup.add(line);
      ctx._addedEdgeLines.push(line);
    }

    const wasEvac = ctx._evacActive;
    ctx._evacActive = Boolean(frame && frame.event);
    ctx._sessionWaveMap.clear();
    ctx._waveSchedule = [];
    ctx._waveScheduleMap = new Map();
    ctx._waveActualStart = new Map();
    ctx._directorControlled = false;

    if (frame && Array.isArray(frame.order)) {
      frame.order.forEach((cNum, wIdx) => ctx._sessionWaveMap.set(Number(cNum), wIdx));
    }
    if (ctx._evacActive) {
      const nowTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (!wasEvac || frame.event !== ctx._lastEventId) {
        ctx._evacStartTime = nowTs;
        ctx._lastEventId = frame.event;
      }

      // Jadwal sekuensial satu per satu: Gelombang berikutnya baru berangkat setelah gelombang sebelumnya tiba di T01
      const orderArr = Array.isArray(frame && frame.order) ? frame.order : [];
      let cursorSec = 6.8; // Jeda 6,8 detik agar sirine + narasi peringatan selesai dibaca sebelum Gelombang 1 berangkat
      orderArr.forEach((rawColor, wIdx) => {
        const cNum = Number(rawColor);
        const zones = [];
        let maxLen = 25;
        for (const [zid, rec] of ctx._nodeRecords.entries()) {
          if (rec.isGoal || rec.colorIndex !== cNum) continue;
          zones.push(zid);
          const pLen = rec.citizens && rec.citizens[0] && rec.citizens[0].evacPath
            ? rec.citizens[0].evacPath.totalLen
            : 25;
          if (pLen > maxLen) maxLen = pLen;
        }
        zones.sort();
        if (zones.length === 0) return;

        // Durasi jalan per gelombang: 5.0 - 7.5 detik agar langkah kaki & rute jelas terlihat
        const travelDur = Math.max(5.0, Math.min(maxLen / 11.5, 7.5));
        const startSec = cursorSec;
        const endSec = startSec + travelDur + 0.55;
        const entry = { waveNum: wIdx + 1, colorNum: cNum, zones, startSec, endSec, travelDur };
        ctx._waveSchedule.push(entry);
        ctx._waveScheduleMap.set(wIdx, entry);
        cursorSec = endSec + 0.9; // Jeda 0.9 detik sebelum gelombang berikutnya berangkat
      });
    } else {
      ctx._lastEventId = null;
    }

    if (frame && frame.event && ctx._scenario && Array.isArray(ctx._scenario.events)) {
      const evObj = ctx._scenario.events.find((e) => e.id === frame.event);
      if (evObj && typeof evObj.radius === 'number' && evObj.radius > 0) applyRadius(ctx, evObj.radius);
    }

    ctx._ui.updateLegend(ctx, frame);
    ctx._renderOnce();
  }

  function setPov(ctx, zoneId) {
    if (ctx._povZoneId && ctx._nodeRecords.has(ctx._povZoneId)) {
      const prev = ctx._nodeRecords.get(ctx._povZoneId);
      if (prev && prev.citizens && prev.citizens[0]) prev.citizens[0].group.visible = true;
    }
    if (!zoneId) {
      ctx._povZoneId = null;
      if (ctx.camera) { ctx.camera.fov = 38; ctx.camera.updateProjectionMatrix(); }
      if (ctx.controls) {
        ctx.controls.enabled = true;
        if (ctx._savedCamState) {
          ctx.camera.position.copy(ctx._savedCamState.pos);
          ctx.controls.target.copy(ctx._savedCamState.target);
          ctx.controls.update();
        }
      }
      ctx._savedCamState = null;
      return;
    }
    if (!ctx._nodeRecords.has(zoneId)) return;
    if (!ctx._povZoneId && ctx.camera && ctx.controls) {
      ctx._savedCamState = { pos: ctx.camera.position.clone(), target: ctx.controls.target.clone() };
    }
    ctx._povZoneId = zoneId;
    const rec = ctx._nodeRecords.get(zoneId);
    if (rec && rec.citizens && rec.citizens[0]) rec.citizens[0].group.visible = false;
    if (ctx.camera) { ctx.camera.fov = 62; ctx.camera.updateProjectionMatrix(); }
    if (ctx.controls) ctx.controls.enabled = false;
  }

  function replayEvacuation(ctx) {
    if (!ctx._evacActive) return;
    ctx._evacStartTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (ctx._waveActualStart) ctx._waveActualStart.clear();
    ctx._renderOnce();
  }

  /**
   * Dipanggil oleh Director saat narasi gelombang sebelumnya selesai dibaca 100%,
   * sehingga gelombang ke-waveIdx baru berangkat tepat pada saat itu.
   */
  function activateWave(ctx, waveIdx) {
    if (!ctx._evacActive) return;
    ctx._directorControlled = true;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const elapsedSec = Math.max(0, (now - ctx._evacStartTime) * 0.001);
    if (!ctx._waveActualStart) ctx._waveActualStart = new Map();
    ctx._waveActualStart.set(waveIdx, elapsedSec);
  }

  function samplePathAt(pathObj, dist) {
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
  }

  function tick(ctx, now) {
    if (!ctx._webglAvailable || !ctx.camera) return;

    for (let i = ctx._colorTransitions.length - 1; i >= 0; i--) {
      const tr = ctx._colorTransitions[i];
      const t = Math.min(1, Math.max(0, (now - tr.startTime) / tr.duration));
      tr.mat.color.lerpColors(tr.fromColor, tr.toColor, t);
      tr.mat.emissive.copy(tr.mat.color).multiplyScalar(0.24);
      if (t >= 1) ctx._colorTransitions.splice(i, 1);
    }

    const pulse = 1 + Math.sin(now * 0.006) * 0.14;
    if (ctx._hazardMesh) ctx._hazardMesh.rotation.y = now * 0.0018;

    const [hx, hz] = ctx._hazardPos;
    const activeR = ctx._currentRadius ? Math.max(ctx._currentRadius * 0.88, 2.5 * ctx._sceneScale) : 2.2 * ctx._sceneScale;
    const speedMult = ctx._currentRadius ? 1.85 : 1.0;
    for (const h of ctx._hornetSwarm) {
      const t = now * h.speed * speedMult + h.phase;
      const rOrbit = activeR * h.radialFactor;
      h.group.position.set(
        hx + Math.cos(t) * rOrbit + Math.sin(t * 2.1) * (0.45 * ctx._sceneScale),
        h.baseHeight + Math.sin(t * 3.2) * (0.4 * ctx._sceneScale),
        hz + Math.sin(t) * rOrbit + Math.cos(t * 1.7) * (0.45 * ctx._sceneScale)
      );
      h.group.rotation.y = -t + Math.PI;
      const flap = Math.sin(now * 0.065 + h.phase) * 0.65;
      h.leftWing.rotation.z = flap;
      h.rightWing.rotation.z = -flap;
    }

    if (ctx._evacWaveBadges.length === 0 && ctx._badgesEl) {
      for (const [id, rec] of ctx._nodeRecords.entries()) {
        if (rec.isGoal) continue;
        const tagEl = document.createElement('div');
        tagEl.className = 'scene3d-wave-tag';
        ctx._badgesEl.appendChild(tagEl);
        ctx._evacWaveBadges.push({ nodeId: id, el: tagEl });
        rec.waveTagEl = tagEl;
      }
    }

    const evacElapsedSec = ctx._evacActive ? Math.max(0, (now - ctx._evacStartTime) * 0.001) : 0;
    let totalEvacuees = 0, arrivedCount = 0;
    const activeWaves = new Set();
    let povLead = null;

    for (const [, rec] of ctx._nodeRecords.entries()) {
      if (rec.ringMesh.visible) rec.ringMesh.scale.set(pulse, pulse, 1);
      if (!Array.isArray(rec.citizens)) continue;

      const waveIdx = ctx._sessionWaveMap.has(rec.colorIndex) ? ctx._sessionWaveMap.get(rec.colorIndex) : Math.max(0, (rec.colorIndex || 1) - 1);
      const waveNum = waveIdx + 1;
      const hex = ctx._pal.colorForIndex(rec.colorIndex);
      let zoneMovingLead = null;

      for (const c of rec.citizens) {
        if (rec.isGoal) {
          const ang = c.baseAngle + now * 0.00055;
          c.group.position.set(c.homePos[0] + Math.cos(ang) * c.orbitRadius, 0.14 + Math.abs(Math.sin(now * 0.004 + c.phase)) * (0.04 * ctx._sceneScale), c.homePos[1] + Math.sin(ang) * c.orbitRadius);
          c.group.rotation.y = -ang;
          const sw = Math.sin(now * 0.004 + c.phase) * 0.24;
          c.leftLeg.rotation.x = sw; c.rightLeg.rotation.x = -sw; c.leftArm.rotation.x = -sw; c.rightArm.rotation.x = sw;
          continue;
        }

        if (ctx._evacActive && c.evacPath) {
          totalEvacuees++;
          const sched = ctx._waveScheduleMap ? ctx._waveScheduleMap.get(waveIdx) : null;
          const waveTravel = sched ? sched.travelDur : 5.5;
          let waveStart;
          if (ctx._directorControlled) {
            waveStart = (ctx._waveActualStart && ctx._waveActualStart.has(waveIdx))
              ? ctx._waveActualStart.get(waveIdx)
              : 999999; // Tunggu giliran sampai Director mengaktifkan gelombang ini
          } else {
            waveStart = sched ? sched.startSec : (6.8 + waveIdx * 6.5);
          }
          const citizenDelay = waveStart + c.citizenIdx * 0.25;
          const activeTime = evacElapsedSec - citizenDelay;
          const speedMps = c.evacPath.totalLen / waveTravel;
          const travelDur = waveTravel;

          if (activeTime <= 0) {
            const wx = c.homePos[0] + Math.cos(c.baseAngle) * c.orbitRadius;
            const wz = c.homePos[1] + Math.sin(c.baseAngle) * c.orbitRadius;
            c.group.position.set(wx, 0.08, wz);
            const firstSeg = samplePathAt(c.evacPath, 0.5);
            c.group.rotation.y = Math.atan2(firstSeg.dx, firstSeg.dz);
            c.leftLeg.rotation.x = 0; c.rightLeg.rotation.x = 0; c.leftArm.rotation.x = 0.18; c.rightArm.rotation.x = -0.18;
            if (c.citizenIdx === 0 && rec.id === ctx._povZoneId) povLead = { x: wx, y: 0.08, z: wz, dx: firstSeg.dx, dz: firstSeg.dz };
          } else if (activeTime < travelDur) {
            activeWaves.add(`G${waveNum} (#${rec.colorIndex})`);
            const pt = samplePathAt(c.evacPath, activeTime * speedMps);
            const dirLen = Math.hypot(pt.dx, pt.dz) || 1;
            const wx = pt.x + (-pt.dz / dirLen) * c.laneOffset;
            const wz = pt.z + (pt.dx / dirLen) * c.laneOffset;
            const wy = 0.08 + Math.abs(Math.sin(now * 0.015 + c.phase)) * (0.12 * ctx._sceneScale);
            c.group.position.set(wx, wy, wz);
            c.group.rotation.y = Math.atan2(pt.dx, pt.dz);
            const swing = Math.sin(now * 0.015 + c.phase) * (rec.isRecolored ? 0.82 : 0.62);
            c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing * 1.15; c.rightArm.rotation.x = swing * 1.15;
            if (c.citizenIdx === 0) {
              zoneMovingLead = { x: wx, y: wy + 2.3 * ctx._sceneScale, z: wz };
              if (rec.id === ctx._povZoneId) povLead = { x: wx, y: wy, z: wz, dx: pt.dx, dz: pt.dz };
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
            if (c.citizenIdx === 0 && rec.id === ctx._povZoneId) povLead = { x: wx, y: 0.16, z: wz, dx: -Math.cos(spreadAng), dz: -Math.sin(spreadAng) };
          }
        } else if (c.strollNeighbor) {
          const dx = c.strollNeighbor[0] - c.homePos[0], dz = c.strollNeighbor[1] - c.homePos[1];
          const segLen = Math.hypot(dx, dz) || 1;
          const cycle = (now * 0.00032 + c.phase * 0.35) % 2.0;
          const goingOut = cycle < 1.0;
          const frac = (goingOut ? cycle : (2.0 - cycle)) * 0.48;
          const wx = c.homePos[0] + dx * frac + (-dz / segLen) * c.laneOffset;
          const wz = c.homePos[1] + dz * frac + (dx / segLen) * c.laneOffset;
          const walkY = 0.08 + Math.abs(Math.sin(now * 0.0065 + c.phase)) * (0.07 * ctx._sceneScale);
          const fdx = goingOut ? dx : -dx, fdz = goingOut ? dz : -dz;
          c.group.position.set(wx, walkY, wz);
          c.group.rotation.y = Math.atan2(fdx, fdz);
          const swing = Math.sin(now * 0.0065 + c.phase) * 0.42;
          c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing * 1.05; c.rightArm.rotation.x = swing * 1.05;
          if (c.citizenIdx === 0 && rec.id === ctx._povZoneId) povLead = { x: wx, y: walkY, z: wz, dx: fdx, dz: fdz };
        } else {
          const ang = c.baseAngle + now * 0.00065;
          const wx = c.homePos[0] + Math.cos(ang) * c.orbitRadius, wz = c.homePos[1] + Math.sin(ang) * c.orbitRadius;
          c.group.position.set(wx, 0.08, wz);
          c.group.rotation.y = -ang;
          const swing = Math.sin(now * 0.0045 + c.phase) * 0.36;
          c.leftLeg.rotation.x = swing; c.rightLeg.rotation.x = -swing; c.leftArm.rotation.x = -swing; c.rightArm.rotation.x = swing;
          if (c.citizenIdx === 0 && rec.id === ctx._povZoneId) povLead = { x: wx, y: 0.08, z: wz, dx: -Math.sin(ang), dz: Math.cos(ang) };
        }
      }

      if (rec.waveTagEl) {
        if (ctx._evacActive && zoneMovingLead) {
          rec.waveTagEl.style.setProperty('--wave-color', hex);
          rec.waveTagEl.textContent = `G${waveNum} · ${rec.id} → T01`;
          rec._waveWorldPos = zoneMovingLead;
        } else {
          rec.waveTagEl.style.display = 'none';
          rec._waveWorldPos = null;
        }
      }
    }

    if (ctx._povZoneId && povLead && ctx.camera) {
      const dLen = Math.hypot(povLead.dx, povLead.dz) || 1;
      const fx = povLead.dx / dLen, fz = povLead.dz / dLen;
      const eyeY = povLead.y + 1.52 * (ctx._sceneScale * 0.52);
      ctx.camera.position.lerp(new ctx.THREE.Vector3(povLead.x + fx * 0.25, eyeY, povLead.z + fz * 0.25), 0.22);
      ctx.camera.lookAt(povLead.x + fx * 18, eyeY - 0.15, povLead.z + fz * 18);
    }

    if (ctx._evacTickerEl) {
      if (ctx._evacActive && totalEvacuees > 0) {
        ctx._evacTickerEl.classList.add('is-visible');
        if (arrivedCount >= totalEvacuees) {
          ctx._evacTickerEl.innerHTML = `<span class="scene3d-evac-dot is-done"></span><span>Evakuasi Selesai — Seluruh ${totalEvacuees} warga tiba aman di T01</span>`;
        } else {
          const waveList = Array.from(activeWaves).slice(0, 3).join(', ');
          ctx._evacTickerEl.innerHTML = `<span class="scene3d-evac-dot"></span><span>Bergerak: ${waveList || 'Persiapan G1'} → T01</span><span style="color:#64748b;">|</span><span style="color:#059669;">Tiba: ${arrivedCount}/${totalEvacuees}</span>`;
        }
      } else {
        ctx._evacTickerEl.classList.remove('is-visible');
      }
    }

    const width = ctx.container.clientWidth || 800;
    const height = ctx.container.clientHeight || 520;
    const tempVec = new ctx.THREE.Vector3();
    const projectBadge = (worldPos, el) => {
      tempVec.copy(worldPos).project(ctx.camera);
      if (tempVec.z > 1) { el.style.display = 'none'; return; }
      el.style.display = 'block';
      el.style.left = `${((tempVec.x * 0.5 + 0.5) * width).toFixed(1)}px`;
      el.style.top = `${((-tempVec.y * 0.5 + 0.5) * height).toFixed(1)}px`;
    };
    for (const [, rec] of ctx._nodeRecords.entries()) {
      const showTag = !ctx._focusTagMode || rec.isGoal || ctx._highlightedIds.has(rec.id);
      if (!showTag) {
        rec.badgeEl.style.display = 'none';
        if (rec.waveTagEl) rec.waveTagEl.style.display = 'none';
        continue;
      }
      projectBadge(rec.badgeWorldPos, rec.badgeEl);
      if (rec.waveTagEl && rec._waveWorldPos) {
        projectBadge(new ctx.THREE.Vector3(rec._waveWorldPos.x, rec._waveWorldPos.y, rec._waveWorldPos.z), rec.waveTagEl);
      }
    }
    if (ctx._hazardBadge) projectBadge(ctx._hazardBadge.worldPos, ctx._hazardBadge.el);
  }

  NS.simulation = {
    syncNodeRing,
    applyRadius,
    applyFrame,
    setPov,
    replayEvacuation,
    activateWave,
    tick
  };
})(typeof window !== 'undefined' ? window : globalThis);

