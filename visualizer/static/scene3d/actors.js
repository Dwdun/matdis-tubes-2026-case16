/**
 * visualizer/static/scene3d/actors.js
 * Aktor 3D hemat poligon: warga (dengan contact shadow), tawon Vespa & sarang, node pipih,
 * jaringan jalan + BFS rute evakuasi, dan properti lingkungan (pohon, mobil parkir, halte).
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  function createHornetMesh(THREE, scale) {
    const hornet = new THREE.Group();
    const hs = scale * 0.42;
    const headMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, roughness: 0.35 });
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.68, side: THREE.DoubleSide });

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * hs, 0), headMat);
    head.position.set(0, 0, 0.48 * hs);
    const thorax = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 * hs, 0), darkMat);
    thorax.scale.set(0.9, 0.85, 1.25);
    thorax.position.set(0, 0, 0.05 * hs);
    const abdFront = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * hs, 0.34 * hs, 0.36 * hs, 8), bandMat);
    abdFront.rotation.x = Math.PI / 2;
    abdFront.position.set(0, -0.04 * hs, -0.42 * hs);
    const abdRear = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * hs, 0.28 * hs, 0.38 * hs, 8), darkMat);
    abdRear.rotation.x = Math.PI / 2;
    abdRear.position.set(0, -0.06 * hs, -0.76 * hs);

    const wingGeo = new THREE.BoxGeometry(0.95 * hs, 0.02 * hs, 0.32 * hs);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(0.45 * hs, 0.22 * hs, 0.05 * hs);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(-0.45 * hs, 0.22 * hs, 0.05 * hs);

    hornet.add(head, thorax, abdFront, abdRear, leftWing, rightWing);
    return { group: hornet, leftWing, rightWing };
  }

  function createPersonFigure(ctx, scale, shirtMat, seedIdx) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    if (!ctx._sharedPersonCache) {
      const shadowTex = pal.createContactShadowTexture(THREE);
      ctx._sharedPersonCache = {
        legGeo: new THREE.BoxGeometry(0.18, 0.55, 0.18),
        torsoGeo: new THREE.BoxGeometry(0.46, 0.62, 0.26),
        armGeo: new THREE.BoxGeometry(0.14, 0.52, 0.14),
        headGeo: new THREE.OctahedronGeometry(0.22, 0),
        hairGeo: new THREE.BoxGeometry(0.38, 0.16, 0.38),
        shadowGeo: new THREE.PlaneGeometry(1.05, 1.05),
        shadowMat: new THREE.MeshBasicMaterial({
          map: shadowTex || null,
          color: shadowTex ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: shadowTex ? 0.92 : 0.35,
          depthWrite: false
        }),
        skinMats: [0xf1c27d, 0xe0ac69, 0xc68642, 0xffdbac].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
        pantsMats: [0x1e293b, 0x334155, 0x27272a, 0x1e3a8a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })),
        hairMats: [0x0f172a, 0x292524, 0x451a03].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }))
      };
    }
    const cache = ctx._sharedPersonCache;
    const person = new THREE.Group();
    const ps = scale * 0.52;
    person.scale.set(ps, ps, ps);

    const contactShadow = new THREE.Mesh(cache.shadowGeo, cache.shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0.08, 0.03, 0.05);
    person.add(contactShadow);

    const skinMat = cache.skinMats[seedIdx % cache.skinMats.length];
    const pantsMat = cache.pantsMats[seedIdx % cache.pantsMats.length];
    const hairMat = cache.hairMats[seedIdx % cache.hairMats.length];

    const leftLeg = new THREE.Mesh(cache.legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.28, 0);
    const rightLeg = new THREE.Mesh(cache.legGeo, pantsMat);
    rightLeg.position.set(0.12, 0.28, 0);
    const torso = new THREE.Mesh(cache.torsoGeo, shirtMat);
    torso.position.set(0, 0.84, 0);
    const leftArm = new THREE.Mesh(cache.armGeo, shirtMat);
    leftArm.position.set(-0.32, 0.82, 0);
    const rightArm = new THREE.Mesh(cache.armGeo, shirtMat);
    rightArm.position.set(0.32, 0.82, 0);
    const head = new THREE.Mesh(cache.headGeo, skinMat);
    head.position.set(0, 1.34, 0);
    const hair = new THREE.Mesh(cache.hairGeo, hairMat);
    hair.position.set(0, 1.48, -0.02);

    person.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair);
    return { group: person, leftLeg, rightLeg, leftArm, rightArm, torso };
  }

  function buildHazards(ctx, scenario) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    const hazards = Array.isArray(scenario.hazards) && scenario.hazards.length > 0
      ? scenario.hazards
      : [{ id: 'H01', pos: [0.0, 0.0], label: 'Sarang Tawon Vespa' }];
    const primary = hazards[0];
    const hx = Array.isArray(primary.pos) ? Number(primary.pos[0]) || 0 : 0;
    const hz = Array.isArray(primary.pos) ? Number(primary.pos[1]) || 0 : 0;
    ctx._hazardPos = [hx, hz];

    const s = ctx._sceneScale;
    const treeGroup = new THREE.Group();
    treeGroup.position.set(hx, 0, hz);

    const planterMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4 * s, 1.55 * s, 0.28 * s, 14),
      new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 })
    );
    planterMesh.position.y = 0.14 * s;
    planterMesh.receiveShadow = true;
    treeGroup.add(planterMesh);

    const trunkH = 3.2 * s;
    const trunkMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * s, 0.45 * s, trunkH, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 })
    );
    trunkMesh.position.y = trunkH * 0.5;
    trunkMesh.castShadow = true;
    treeGroup.add(trunkMesh);

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2e6f40, roughness: 0.8, metalness: 0.05 });
    for (const [ox, oy, oz, rad] of [[0, 3.6 * s, 0, 1.65 * s], [-0.9 * s, 3.2 * s, 0.6 * s, 1.2 * s], [0.95 * s, 3.3 * s, -0.5 * s, 1.25 * s], [0.2 * s, 4.3 * s, 0.4 * s, 1.15 * s]]) {
      const leafMesh = new THREE.Mesh(new THREE.OctahedronGeometry(rad, 1), canopyMat);
      leafMesh.position.set(ox, oy, oz);
      leafMesh.scale.set(1.15, 0.78, 1.15);
      leafMesh.castShadow = true;
      treeGroup.add(leafMesh);
    }

    const nestMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68 * s, 1),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.HAZARD_HEX), emissive: new THREE.Color(0x991b1b), roughness: 0.45, metalness: 0.15 })
    );
    nestMesh.position.set(0.45 * s, 2.35 * s, 0.35 * s);
    nestMesh.scale.set(0.85, 1.25, 0.85);
    nestMesh.userData = { kind: 'hazard', id: primary.id || 'H01', label: primary.label || 'Sarang Tawon Vespa (Pohon)' };
    treeGroup.add(nestMesh);

    const hornetCount = 10;
    for (let i = 0; i < hornetCount; i++) {
      const hModel = createHornetMesh(THREE, s);
      ctx._hazardGroup.add(hModel.group);
      ctx._hornetSwarm.push({
        ...hModel,
        phase: (i / hornetCount) * Math.PI * 2,
        speed: 0.0018 + (i % 4) * 0.00045,
        radialFactor: 0.25 + ((i * 37) % 70) / 100,
        baseHeight: (1.8 + (i % 5) * 0.55) * s
      });
    }

    ctx._hazardGroup.add(treeGroup);
    ctx._hazardMesh = nestMesh;
    ctx._interactables.push(nestMesh);

    const badge = document.createElement('div');
    badge.className = 'scene3d-badge is-hazard';
    badge.textContent = `${primary.id || 'H01'} · SARANG TAWON`;
    ctx._badgesEl.appendChild(badge);
    ctx._hazardBadge = { el: badge, worldPos: new THREE.Vector3(hx, 5.2 * s, hz) };
  }

  function buildNodes(ctx, scenario) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    const nodes = Array.isArray(scenario.nodes) ? scenario.nodes : [];
    const goalId = scenario.goal_node || 'T01';
    const s = ctx._sceneScale;

    let nodeCounter = 0;
    for (const n of nodes) {
      if (!n || !n.id || !Array.isArray(n.pos) || n.pos.length < 2) continue;
      const x = Number(n.pos[0]) || 0;
      const z = Number(n.pos[1]) || 0;
      const isGoal = n.kind === 'tujuan' || n.id === goalId;
      nodeCounter++;

      const hostBuilding = ctx._findContainingBuilding(x, z);
      if (hostBuilding && Array.isArray(hostBuilding.containedNodes)) {
        hostBuilding.containedNodes.push(n.id);
      }
      const baseY = 0;
      const badgeLiftY = hostBuilding ? Math.max(hostBuilding.height + 1.6, 0.35 * s + 2.1 * s) : null;

      const group = new THREE.Group();
      group.position.set(x, baseY, z);

      const initColorHex = isGoal ? pal.GOAL_HEX : pal.UNCOLORED_HEX;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(initColorHex),
        emissive: new THREE.Color(initColorHex).multiplyScalar(0.28),
        roughness: 0.4,
        metalness: 0.15
      });

      let bodyMesh;
      if (isGoal) {
        const bodyGeo = new THREE.BoxGeometry(2.3 * s, 0.14, 2.3 * s);
        bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.y = 0.11;
        bodyMesh.receiveShadow = true;
        bodyMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), new THREE.LineBasicMaterial({ color: 0xffffff })));
      } else {
        const discR = 1.12 * s;
        bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(discR, discR, 0.08, 24), bodyMat);
        bodyMesh.position.y = 0.095;
        bodyMesh.receiveShadow = true;
        const rimMesh = new THREE.Mesh(
          new THREE.RingGeometry(discR * 0.85, discR * 1.03, 24),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        rimMesh.rotation.x = -Math.PI / 2;
        rimMesh.position.y = 0.142;
        group.add(rimMesh);
      }
      group.add(bodyMesh);

      const citizens = [];
      for (let c = 0; c < 3; c++) {
        const angle = (c / 3) * Math.PI * 2 + 0.4;
        const radius = (isGoal ? 1.0 : 0.78) * s;
        const personFig = createPersonFigure(ctx, s, bodyMat, nodeCounter * 7 + c);
        personFig.group.position.set(x + Math.cos(angle) * radius, baseY + 0.12, z + Math.sin(angle) * radius);
        personFig.group.rotation.y = -angle + Math.PI * 0.5;
        ctx._peopleWorldGroup.add(personFig.group);

        const citizenState = {
          ...personFig,
          nodeId: n.id,
          citizenIdx: c,
          isGoal,
          homePos: [x, z],
          homeBaseY: baseY,
          baseAngle: angle,
          orbitRadius: radius,
          laneOffset: (c - 1) * (0.45 * s),
          phase: (nodeCounter * 1.7) + c * 2.1,
          strollNeighbor: null,
          evacPath: null
        };
        citizens.push(citizenState);
        ctx._peopleGroups.push(citizenState);
      }

      const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.24 * s, 1.54 * s, 24), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.12;
      ringMesh.visible = false;
      group.add(ringMesh);

      const distToHazard = Math.hypot(x - ctx._hazardPos[0], z - ctx._hazardPos[1]);
      bodyMesh.userData = {
        kind: isGoal ? 'tujuan' : 'zone',
        id: n.id,
        label: n.label || n.id,
        group: n.group || '-',
        pos: [x, z],
        baseY,
        onBuilding: hostBuilding ? hostBuilding.name : null,
        distanceToHazard: distToHazard
      };

      const badge = document.createElement('div');
      badge.className = `scene3d-badge${isGoal ? ' is-goal' : ''}`;
      if (badge.style.setProperty) badge.style.setProperty('--badge-color', initColorHex);
      else badge.style.borderLeftColor = initColorHex;
      badge.textContent = isGoal ? `${n.id} · TUJUAN` : `${n.id} · -`;
      ctx._badgesEl.appendChild(badge);

      ctx._nodeGroup.add(group);
      ctx._interactables.push(bodyMesh);

      ctx._nodeRecords.set(n.id, {
        id: n.id,
        label: n.label || n.id,
        isGoal,
        pos: [x, z],
        baseY,
        distanceToHazard: distToHazard,
        group,
        bodyMesh,
        bodyMat,
        ringMesh,
        ringMat,
        citizens,
        badgeEl: badge,
        badgeWorldPos: new THREE.Vector3(x, badgeLiftY !== null ? badgeLiftY : (baseY + 1.9 * s), z),
        colorIndex: 0,
        isRecolored: false
      });
    }
  }

  function isNarrowEdge(edge) {
    if (!edge) return false;
    if (typeof edge.narrow === 'boolean') return edge.narrow;
    if (typeof edge.narrow === 'string') {
      const v = edge.narrow.trim().toLowerCase();
      return v === 'ya' || v === 'true' || v === '1' || v === 'yes';
    }
    return false;
  }

  function buildStaticEdges(ctx, scenario) {
    const THREE = ctx.THREE;
    const edges = Array.isArray(scenario.edges) ? scenario.edges : [];
    const s = ctx._sceneScale;

    const narrowRoadMat = new THREE.MeshStandardMaterial({ color: 0xb48a64, roughness: 0.88 });
    const wideRoadMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });

    for (const e of edges) {
      const recA = ctx._nodeRecords.get(e.a);
      const recB = ctx._nodeRecords.get(e.b);
      if (!recA || !recB) continue;

      const isNarrow = isNarrowEdge(e);
      const dx = recB.pos[0] - recA.pos[0];
      const dz = recB.pos[1] - recA.pos[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;

      const midX = (recA.pos[0] + recB.pos[0]) * 0.5;
      const midZ = (recA.pos[1] + recB.pos[1]) * 0.5;
      const angle = Math.atan2(dx, dz);

      const rawWidth = (typeof e.width === 'number' && Number.isFinite(e.width) && e.width > 0) ? e.width : null;
      const roadWidth = rawWidth !== null
        ? Math.max(0.85, Math.min(rawWidth * (isNarrow ? 0.36 : 0.42), 4.4))
        : (isNarrow ? Math.max(0.85 * s, 0.9) : Math.max(1.55 * s, 1.6));

      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(roadWidth, 0.04, len), isNarrow ? narrowRoadMat : wideRoadMat);
      roadMesh.position.set(midX, 0.035, midZ);
      roadMesh.rotation.y = angle;
      roadMesh.receiveShadow = true;
      ctx._edgeGroup.add(roadMesh);
      ctx._roadMeshes.push(roadMesh);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(recA.pos[0], 0.075, recA.pos[1]),
        new THREE.Vector3(recB.pos[0], 0.075, recB.pos[1])
      ]);
      const lineMat = isNarrow
        ? new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
        : new THREE.LineDashedMaterial({ color: 0xe2e8f0, dashSize: 0.75 * s, gapSize: 0.5 * s, transparent: true, opacity: 0.75 });
      const line = new THREE.Line(lineGeo, lineMat);
      if (!isNarrow && line.computeLineDistances) line.computeLineDistances();
      ctx._edgeGroup.add(line);
      ctx._staticEdgeLines.push(line);
    }
  }

  function buildRoadGraphAndPaths(ctx, scenario) {
    ctx._roadGraph.clear();
    ctx._evacPaths.clear();
    for (const [id] of ctx._nodeRecords.entries()) ctx._roadGraph.set(id, []);

    const edges = Array.isArray(scenario.edges) ? scenario.edges : [];
    for (const e of edges) {
      if (!ctx._nodeRecords.has(e.a) || !ctx._nodeRecords.has(e.b)) continue;
      ctx._roadGraph.get(e.a).push(e.b);
      ctx._roadGraph.get(e.b).push(e.a);
    }

    const goalId = scenario.goal_node || 'T01';
    if (ctx._nodeRecords.has(goalId)) {
      const nextHop = new Map();
      const queue = [goalId];
      nextHop.set(goalId, null);
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const nb of (ctx._roadGraph.get(cur) || [])) {
          if (!nextHop.has(nb)) {
            nextHop.set(nb, cur);
            queue.push(nb);
          }
        }
      }

      for (const [id, rec] of ctx._nodeRecords.entries()) {
        if (id === goalId) continue;
        const rawPts = [];
        let cur = id, guard = 0;
        while (cur && guard < 40) {
          const r = ctx._nodeRecords.get(cur);
          if (r) rawPts.push([r.pos[0], r.pos[1]]);
          if (cur === goalId) break;
          cur = nextHop.get(cur);
          guard++;
        }
        if (rawPts.length < 2) {
          const gRec = ctx._nodeRecords.get(goalId);
          if (gRec) { rawPts.length = 0; rawPts.push([rec.pos[0], rec.pos[1]], [gRec.pos[0], gRec.pos[1]]); }
        }

        // Hindari menembus dinding bangunan padat: sisipkan titik pintu masuk/keluar & belokan luar
        const solidBuildings = ctx._buildingMeshes
          .map((bm) => bm.userData)
          .filter((ud) => ud && ud.buildingType !== 'roof' && ud.bounds);

        const segHitsBox = (ax, az, bx, bz, box) => {
          const pad = 0.6;
          const minX = box.minX - pad, maxX = box.maxX + pad;
          const minZ = box.minZ - pad, maxZ = box.maxZ + pad;
          for (let k = 1; k <= 5; k++) {
            const t = k / 6;
            const px = ax + (bx - ax) * t;
            const pz = az + (bz - az) * t;
            if (px > minX && px < maxX && pz > minZ && pz < maxZ) return true;
          }
          return false;
        };

        const pts = [rawPts[0]];
        for (let i = 1; i < rawPts.length; i++) {
          const [ax, az] = rawPts[i - 1];
          const [bx, bz] = rawPts[i];
          for (const b of solidBuildings) {
            const aIn = ctx._geom.pointInPolygon(ax, az, b.polygon);
            const bIn = ctx._geom.pointInPolygon(bx, bz, b.polygon);
            if (!aIn && !bIn && segHitsBox(ax, az, bx, bz, b.bounds)) {
              // Rute memotong sudut gedung: belokkan melewati tepi terdekat di luar dinding
              const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
              const dLeft = Math.abs(mx - b.bounds.minX), dRight = Math.abs(mx - b.bounds.maxX);
              const dTop = Math.abs(mz - b.bounds.minZ), dBot = Math.abs(mz - b.bounds.maxZ);
              const minD = Math.min(dLeft, dRight, dTop, dBot);
              const margin = 1.6;
              if (minD === dLeft) pts.push([b.bounds.minX - margin, mz]);
              else if (minD === dRight) pts.push([b.bounds.maxX + margin, mz]);
              else if (minD === dTop) pts.push([mx, b.bounds.minZ - margin]);
              else pts.push([mx, b.bounds.maxZ + margin]);
              break;
            }
          }
          pts.push([bx, bz]);
        }

        const cumDist = [0];
        let total = 0;
        for (let i = 1; i < pts.length; i++) {
          total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          cumDist.push(total);
        }
        ctx._evacPaths.set(id, { pts, cumDist, totalLen: Math.max(total, 0.1) });
      }
    }

    for (const [id, rec] of ctx._nodeRecords.entries()) {
      const neighbors = ctx._roadGraph.get(id) || [];
      const evacPath = ctx._evacPaths.get(id) || null;
      for (const c of rec.citizens) {
        c.evacPath = evacPath;
        if (neighbors.length > 0) {
          const nbRec = ctx._nodeRecords.get(neighbors[c.citizenIdx % neighbors.length]);
          if (nbRec) c.strollNeighbor = [nbRec.pos[0], nbRec.pos[1]];
        }
      }
    }
  }

  function buildEnvironmentProps(ctx, bounds, span) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    const geom = NS.geometry;
    const s = ctx._sceneScale;

    const isTooCloseToObjects = (x, z) => {
      if (Math.hypot(x - ctx._hazardPos[0], z - ctx._hazardPos[1]) < 4.2 * s) return true;
      for (const [, rec] of ctx._nodeRecords.entries()) {
        if (Math.hypot(x - rec.pos[0], z - rec.pos[1]) < 3.2 * s) return true;
      }
      for (const bm of ctx._buildingMeshes) {
        const b = bm.userData.bounds;
        if (b && x >= b.minX - 1.5 * s && x <= b.maxX + 1.5 * s && z >= b.minZ - 1.5 * s && z <= b.maxZ + 1.5 * s) return true;
      }
      return false;
    };

    let seed = 31415;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const pad = Math.max(span * 0.36, 14);
    const treeCount = span > 60 ? 96 : 16;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2e6b3a, roughness: 0.82 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3f8048, roughness: 0.82 });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4d8c4a, roughness: 0.86 });
    const shadowTex = pal.createContactShadowTexture(THREE);
    const treeShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex || null,
      color: shadowTex ? 0xffffff : 0x0f172a,
      transparent: true,
      opacity: shadowTex ? 0.75 : 0.25,
      depthWrite: false
    });

    const sharedTrunkGeo = new THREE.CylinderGeometry(0.16, 0.25, 2.0, 6);
    const sharedCrownGeo = new THREE.OctahedronGeometry(1.25, 0);
    const sharedBushGeo = new THREE.OctahedronGeometry(0.75, 0);
    const sharedShadowGeo = new THREE.PlaneGeometry(3.2, 3.2);

    const spawnTree = (tx, tz, sc, idx) => {
      if (!geom.isInsideDiorama(ctx._dioramaCenter, ctx._dioramaRadius, tx, tz, 4.5)) return;
      if (isTooCloseToObjects(tx, tz)) return;
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.set(sc, sc, sc);
      const sh = new THREE.Mesh(sharedShadowGeo, treeShadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.06;
      const trunk = new THREE.Mesh(sharedTrunkGeo, trunkMat);
      trunk.position.y = 1.0;
      const crown = new THREE.Mesh(sharedCrownGeo, idx % 2 === 0 ? leafMat1 : leafMat2);
      crown.position.y = 2.4;
      crown.scale.set(1.15, 0.82, 1.15);
      tree.add(sh, trunk, crown);
      ctx._envPropGroup.add(tree);
    };

    if (span > 60) {
      const greenBelts = [
        { x0: -95, x1: -48, z0: 25, z1: 46, n: 18 },
        { x0: -28, x1: 12, z0: 56, z1: 112, n: 18 },
        { x0: -118, x1: 95, z0: -22, z1: -4, n: 22 },
        { x0: 68, x1: 118, z0: 36, z1: 115, n: 18 },
        { x0: -145, x1: -118, z0: 25, z1: 120, n: 14 }
      ];
      let beltIdx = 0;
      for (const belt of greenBelts) {
        for (let k = 0; k < belt.n; k++) {
          spawnTree(belt.x0 + rand() * (belt.x1 - belt.x0), belt.z0 + rand() * (belt.z1 - belt.z0), (0.9 + rand() * 0.55) * s, beltIdx++);
        }
      }

      for (let b = 0; b < 16; b++) {
        const bx = -92 + rand() * 52, bz = 28 + rand() * 18;
        if (!geom.isInsideDiorama(ctx._dioramaCenter, ctx._dioramaRadius, bx, bz, 5.0) || isTooCloseToObjects(bx, bz)) continue;
        const bush = new THREE.Mesh(sharedBushGeo, bushMat);
        const bs = (0.7 + rand() * 0.5) * s;
        bush.scale.set(bs * 1.2, bs * 0.65, bs * 1.2);
        bush.position.set(bx, 0.35 * bs, bz);
        ctx._envPropGroup.add(bush);
      }

      const carBodyGeo = new THREE.BoxGeometry(1.85, 0.65, 4.1);
      const carCabinGeo = new THREE.BoxGeometry(1.55, 0.52, 2.1);
      const carShadowGeo = new THREE.PlaneGeometry(2.3, 4.6);
      const carColors = [0xe2e8f0, 0x334155, 0xdc2626, 0x2563eb, 0xf8fafc, 0x475569];
      const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.4 });
      // Mobil terparkir di petak parkir (dimundurkan ke z=45.5..48.2 agar bersih dari jalur pejalan kaki Z18-Z19)
      const parkedSpots = [[-82, 46.2], [-76.5, 46.2], [-71, 46.2], [-65, 46.8], [-58.5, 47.2], [-53, 47.6]];
      parkedSpots.forEach(([px, pz], ci) => {
        if (!geom.isInsideDiorama(ctx._dioramaCenter, ctx._dioramaRadius, px, pz, 5.0) || ctx._findContainingBuilding(px, pz)) return;
        const car = new THREE.Group();
        car.position.set(px, 0.06, pz);
        car.rotation.y = Math.PI * 0.5;
        const csh = new THREE.Mesh(carShadowGeo, treeShadowMat);
        csh.rotation.x = -Math.PI / 2;
        csh.position.y = 0.02;
        const body = new THREE.Mesh(carBodyGeo, new THREE.MeshStandardMaterial({ color: carColors[ci % carColors.length], roughness: 0.4, metalness: 0.25 }));
        body.position.y = 0.45;
        const cabin = new THREE.Mesh(carCabinGeo, cabinMat);
        cabin.position.set(0, 0.96, -0.15);
        car.add(csh, body, cabin);
        ctx._envPropGroup.add(car);
      });

      const halteGroup = new THREE.Group();
      halteGroup.position.set(-16.5, 0, -10.8);
      const halteRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 2.4), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 }));
      halteRoof.position.y = 2.8;
      halteGroup.add(halteRoof);
      const haltePostMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
      for (const ox of [-3.1, 0, 3.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), haltePostMat);
        post.position.set(ox, 1.4, -0.9);
        halteGroup.add(post);
      }
      ctx._envPropGroup.add(halteGroup);
    }

    for (let i = 0; i < Math.floor(treeCount * 0.45); i++) {
      spawnTree((bounds.minX - pad) + rand() * ((bounds.maxX - bounds.minX) + pad * 2), (bounds.minZ - pad) + rand() * ((bounds.maxZ - bounds.minZ) + pad * 2), (0.78 + rand() * 0.45) * s, i);
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const poleH = Math.max(3.6 * s, 4.2);
    const sharedPoleGeo = new THREE.CylinderGeometry(0.07, 0.11, poleH, 6);
    const sharedArmGeo = new THREE.BoxGeometry(0.9, 0.08, 0.08);
    const sharedBulbGeo = new THREE.BoxGeometry(0.4, 0.12, 0.24);
    const lampPoints = Array.isArray(ctx._nightLampCoords) ? ctx._nightLampCoords.slice(0, 14) : [];
    for (const [lx, lz, rotY] of lampPoints) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, 0, lz);
      lamp.rotation.y = rotY || 0;
      const pole = new THREE.Mesh(sharedPoleGeo, poleMat);
      pole.position.y = poleH * 0.5;
      const arm = new THREE.Mesh(sharedArmGeo, poleMat);
      arm.position.set(0.4, poleH - 0.1, 0);
      const bulb = new THREE.Mesh(sharedBulbGeo, bulbMat);
      bulb.position.set(0.78, poleH - 0.16, 0);
      lamp.add(pole, arm, bulb);
      ctx._envPropGroup.add(lamp);
    }
  }

  NS.actors = {
    createHornetMesh,
    createPersonFigure,
    buildHazards,
    buildNodes,
    buildStaticEdges,
    buildRoadGraphAndPaths,
    buildEnvironmentProps
  };
})(typeof window !== 'undefined' ? window : globalThis);

