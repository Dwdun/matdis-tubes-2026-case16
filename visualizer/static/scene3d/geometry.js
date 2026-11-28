/**
 * visualizer/static/scene3d/geometry.js
 * Geometri piringan diorama melingkar, clipping lingkaran presisi, jalan/MRT OSM, dan bangunan + interior cutaway.
 */
(function (global) {
  'use strict';

  const NS = (global.Scene3DModules = global.Scene3DModules || {});

  function getBuildingPolygon(b) {
    if (!b) return [];
    if (Array.isArray(b.polygon) && b.polygon.length >= 3) return b.polygon;
    if (Array.isArray(b.footprint_m) && b.footprint_m.length >= 3) return b.footprint_m;
    return [];
  }

  function getBuildingHeight(b, defaultHeight) {
    const defH = defaultHeight || 12.0;
    if (!b) return defH;
    const raw = (typeof b.height === 'number' && Number.isFinite(b.height) && b.height > 0)
      ? b.height
      : ((typeof b.height_m === 'number' && Number.isFinite(b.height_m) && b.height_m > 0)
        ? b.height_m
        : defH);
    if (b.building === 'roof' && !b.levels && raw >= 10) return 5.5;
    return raw;
  }

  function pointInPolygon(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      const intersect = ((zi > z) !== (zj > z)) &&
        (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isInsideDiorama(center, radius, x, z, margin) {
    const dx = x - center[0];
    const dz = z - center[1];
    const maxR = Math.max(radius - (margin || 0), 2);
    return (dx * dx + dz * dz) <= (maxR * maxR);
  }

  function clipSegmentToCircle(center, x1, z1, x2, z2, R) {
    const cx = center[0], cz = center[1];
    const ax = x1 - cx, az = z1 - cz;
    const bx = x2 - cx, bz = z2 - cz;
    const dx = bx - ax, dz = bz - az;
    const a = dx * dx + dz * dz;
    if (a < 1e-8) return (ax * ax + az * az <= R * R) ? [[x1, z1], [x2, z2]] : null;
    const b = 2 * (ax * dx + az * dz);
    const c = ax * ax + az * az - R * R;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const lo = Math.max(0, (-b - sqrtD) / (2 * a));
    const hi = Math.min(1, (-b + sqrtD) / (2 * a));
    if (lo >= hi) return null;
    return [
      [x1 + dx * lo, z1 + dz * lo],
      [x1 + dx * hi, z1 + dz * hi]
    ];
  }

  function clipPolygonToCircle(center, pts, R) {
    if (!Array.isArray(pts) || pts.length < 3) return [];
    const cx = center[0], cz = center[1];
    let output = pts.map((p) => [p[0], p[1]]);
    const sides = 32;
    for (let s = 0; s < sides; s++) {
      if (output.length < 3) return [];
      const a1 = (s / sides) * Math.PI * 2;
      const a2 = ((s + 1) / sides) * Math.PI * 2;
      const ex1 = cx + Math.cos(a1) * R, ez1 = cz + Math.sin(a1) * R;
      const ex2 = cx + Math.cos(a2) * R, ez2 = cz + Math.sin(a2) * R;
      const nx = -(ez2 - ez1), nz = ex2 - ex1;
      const inside = (p) => ((p[0] - ex1) * nx + (p[1] - ez1) * nz) >= 0;
      const intersect = (p1, p2) => {
        const d1 = (p1[0] - ex1) * nx + (p1[1] - ez1) * nz;
        const d2 = (p2[0] - ex1) * nx + (p2[1] - ez1) * nz;
        const denom = d1 - d2;
        const t = Math.abs(denom) < 1e-9 ? 0.5 : d1 / denom;
        return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
      };
      const input = output;
      output = [];
      let prev = input[input.length - 1];
      let prevIn = inside(prev);
      for (const curr of input) {
        const currIn = inside(curr);
        if (currIn) {
          if (!prevIn) output.push(intersect(prev, curr));
          output.push(curr);
        } else if (prevIn) {
          output.push(intersect(prev, curr));
        }
        prev = curr;
        prevIn = currIn;
      }
    }
    return output.length >= 3 ? output : [];
  }

  function buildGround(ctx) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    const [cx, cz] = ctx._dioramaCenter;
    const R = ctx._dioramaRadius;

    const grassTex = pal.createParkGroundTexture(THREE);
    const topDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: 0x5f844e, roughness: 0.92, metalness: 0.02, map: grassTex || null })
    );
    topDisc.position.set(cx, -0.22, cz);
    topDisc.receiveShadow = true;
    ctx._groundGroup.add(topDisc);

    const estateMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.91, R * 0.91, 0.04, 48),
      new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.9, metalness: 0.03 })
    );
    estateMesh.position.set(cx, -0.01, cz);
    estateMesh.receiveShadow = true;
    ctx._groundGroup.add(estateMesh);

    const plinthH = Math.max(R * 0.052, 2.2);
    const baseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.85, R + 2.2, plinthH, 48),
      new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.85, metalness: 0.15 })
    );
    baseMesh.position.set(cx, -plinthH * 0.5 - 0.36, cz);
    ctx._groundGroup.add(baseMesh);

    const rimMesh = new THREE.Mesh(
      new THREE.RingGeometry(R - 0.25, R + 1.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide })
    );
    rimMesh.rotation.x = -Math.PI / 2;
    rimMesh.position.set(cx, 0.04, cz);
    ctx._groundGroup.add(rimMesh);
  }

  function buildOsmEnvironment(ctx, osm) {
    if (!osm) return;
    const THREE = ctx.THREE;
    const center = ctx._dioramaCenter;
    const clipR = Math.max(ctx._dioramaRadius - 1.2, 4);

    if (Array.isArray(osm.greenery)) {
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x4b7a41, roughness: 0.95 });
      for (const g of osm.greenery) {
        const clipped = clipPolygonToCircle(center, g.polygon, clipR);
        if (clipped.length < 3) continue;
        const shape = new THREE.Shape();
        shape.moveTo(clipped[0][0], -clipped[0][1]);
        for (let i = 1; i < clipped.length; i++) shape.lineTo(clipped[i][0], -clipped[i][1]);
        shape.closePath();
        const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }), greenMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.015;
        mesh.receiveShadow = true;
        ctx._osmEnvGroup.add(mesh);
      }
    }

    if (Array.isArray(osm.parkings)) {
      const parkMat = new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.88 });
      for (const pk of osm.parkings) {
        const clipped = clipPolygonToCircle(center, pk.polygon, clipR);
        if (clipped.length < 3) continue;
        const shape = new THREE.Shape();
        shape.moveTo(clipped[0][0], -clipped[0][1]);
        for (let i = 1; i < clipped.length; i++) shape.lineTo(clipped[i][0], -clipped[i][1]);
        shape.closePath();
        const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), parkMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.028;
        mesh.receiveShadow = true;
        ctx._osmEnvGroup.add(mesh);
      }
    }

    ctx._nightLampCoords = [];
    if (Array.isArray(osm.roads)) {
      const roadMats = {
        secondary: new THREE.MeshStandardMaterial({ color: 0x3b424e, roughness: 0.85 }),
        residential: new THREE.MeshStandardMaterial({ color: 0x4f5866, roughness: 0.88 }),
        service: new THREE.MeshStandardMaterial({ color: 0x646e7c, roughness: 0.9 }),
        footway: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.92 }),
        covered: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
      };
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
      const jointGeoUnit = new THREE.CylinderGeometry(0.5, 0.5, 0.04, 10);
      let lampStepAcc = 0;

      for (const r of osm.roads) {
        const pts = r.points;
        if (!Array.isArray(pts) || pts.length < 2) continue;
        const hw = r.highway || 'service';
        let width = 4.4, mat = roadMats.service, yElev = 0.055, hasStripes = false;

        if (hw === 'primary' || hw === 'secondary' || hw === 'tertiary') {
          width = 9.0; mat = roadMats.secondary; yElev = 0.082; hasStripes = true;
        } else if (hw === 'residential' || hw === 'unclassified') {
          width = 6.6; mat = roadMats.residential; yElev = 0.068; hasStripes = true;
        } else if (hw === 'footway' || hw === 'path' || hw === 'pedestrian' || hw === 'cycleway' || hw === 'steps') {
          width = r.covered ? 2.6 : 1.9; mat = r.covered ? roadMats.covered : roadMats.footway; yElev = 0.044;
        }

        for (let i = 0; i < pts.length - 1; i++) {
          const clippedSeg = clipSegmentToCircle(center, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], clipR);
          if (!clippedSeg) continue;
          const [[x1, z1], [x2, z2]] = clippedSeg;
          const dx = x2 - x1, dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len < 0.25) continue;

          const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
          const rotY = Math.atan2(dx, dz);
          const segMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, len), mat);
          segMesh.position.set(mx, yElev, mz);
          segMesh.rotation.y = rotY;
          segMesh.receiveShadow = true;
          ctx._osmEnvGroup.add(segMesh);

          if (hasStripes) {
            const j1 = new THREE.Mesh(jointGeoUnit, mat);
            j1.scale.set(width, 1, width);
            j1.position.set(x1, yElev, z1);
            ctx._osmEnvGroup.add(j1);

            if (len > 4.5) {
              const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, len * 0.72), stripeMat);
              stripe.position.set(mx, yElev + 0.008, mz);
              stripe.rotation.y = rotY;
              ctx._osmEnvGroup.add(stripe);
            }

            lampStepAcc += len;
            if (lampStepAcc >= 30) {
              lampStepAcc = 0;
              const lx = mx + (-dz / len) * (width * 0.5 + 1.1);
              const lz = mz + (dx / len) * (width * 0.5 + 1.1);
              if (isInsideDiorama(center, ctx._dioramaRadius, lx, lz, 4.0)) {
                ctx._nightLampCoords.push([lx, lz, rotY]);
              }
            }
          }
        }
      }
    }

    if (Array.isArray(osm.railways)) {
      const deckMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a6, roughness: 0.8 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
      const pierMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
      const pierGeo = new THREE.BoxGeometry(2.0, 5.8, 1.3);
      const deckY = 6.2;

      for (const rw of osm.railways) {
        const pts = rw.points;
        if (!Array.isArray(pts) || pts.length < 2) continue;
        let pierDistAcc = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const clippedSeg = clipSegmentToCircle(center, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], clipR);
          if (!clippedSeg) continue;
          const [[x1, z1], [x2, z2]] = clippedSeg;
          const dx = x2 - x1, dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len < 0.4) continue;
          const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
          const rotY = Math.atan2(dx, dz);

          const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, len + 0.3), deckMat);
          deck.position.set(mx, deckY, mz);
          deck.rotation.y = rotY;
          deck.castShadow = true;
          deck.receiveShadow = true;
          ctx._osmEnvGroup.add(deck);

          for (const offset of [-0.9, 0.9]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, len + 0.2), railMat);
            rail.position.set(mx + Math.cos(rotY) * offset, deckY + 0.57, mz - Math.sin(rotY) * offset);
            rail.rotation.y = rotY;
            ctx._osmEnvGroup.add(rail);
          }

          pierDistAcc += len;
          if (pierDistAcc >= 22) {
            pierDistAcc = 0;
            const pier = new THREE.Mesh(pierGeo, pierMat);
            pier.position.set(mx, 2.9, mz);
            pier.rotation.y = rotY;
            ctx._osmEnvGroup.add(pier);
          }
        }
      }
    }
  }

  function buildBuildings(ctx, osm) {
    const THREE = ctx.THREE;
    const pal = NS.palette;
    const list = osm && Array.isArray(osm.buildings) ? osm.buildings : [];

    let bIndex = 0;
    for (const b of list) {
      const poly = getBuildingPolygon(b);
      if (poly.length < 3) continue;

      const validPts = [];
      let minBX = Infinity, maxBX = -Infinity, minBZ = Infinity, maxBZ = -Infinity;
      for (const pt of poly) {
        if (Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1]))) {
          const px = Number(pt[0]), pz = Number(pt[1]);
          validPts.push([px, pz]);
          if (px < minBX) minBX = px;
          if (px > maxBX) maxBX = px;
          if (pz < minBZ) minBZ = pz;
          if (pz > maxBZ) maxBZ = pz;
        }
      }
      if (validPts.length < 3) continue;

      const cx = (minBX + maxBX) * 0.5;
      const cz = (minBZ + maxBZ) * 0.5;
      const maxCornerDist = Math.max(...validPts.map(([px, pz]) => Math.hypot(px - ctx._dioramaCenter[0], pz - ctx._dioramaCenter[1])));
      if (maxCornerDist > ctx._dioramaRadius - 0.5) continue;

      const height = getBuildingHeight(b, pal.DEFAULT_BUILDING_HEIGHT);
      const bw = maxBX - minBX;
      const bd = maxBZ - minBZ;
      const buildingType = (b.building || 'yes').toLowerCase();
      const styleKey = (b.style || '').toLowerCase();
      const isCanopy = buildingType === 'roof' || styleKey === 'shell' || styleKey === 'corridor';

      const palette = pal.STYLE_PALETTES[styleKey] || pal.BUILDING_PALETTES[bIndex % pal.BUILDING_PALETTES.length];
      bIndex++;

      const shape = new THREE.Shape();
      shape.moveTo(validPts[0][0], -validPts[0][1]);
      for (let i = 1; i < validPts.length; i++) shape.lineTo(validPts[i][0], -validPts[i][1]);
      shape.closePath();

      let mesh;
      const xrayMaterials = [];
      if (isCanopy) {
        const isShell = styleKey === 'shell' || (b.name && b.name.toLowerCase().includes('shell'));
        const isCorridor = styleKey === 'corridor' || (b.name && b.name.toLowerCase().includes('koridor'));
        const slabThick = isShell ? 0.95 : Math.min(0.65, height * 0.25);
        const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: slabThick, bevelEnabled: false });
        const canopyMat = new THREE.MeshStandardMaterial({
          color: isShell ? 0xf5ebd6 : (isCorridor ? 0xb9382c : 0xc2410c),
          roughness: 0.52,
          metalness: 0.18
        });
        xrayMaterials.push(canopyMat);
        mesh = new THREE.Mesh(slabGeo, canopyMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = Math.max(height - slabThick, 2.2);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (isShell) {
          const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
          xrayMaterials.push(trimMat);
          const trimMesh = new THREE.Mesh(
            new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.15, bevelSegments: 1 }),
            trimMat
          );
          trimMesh.position.z = 0.05;
          mesh.add(trimMesh);
        }

        const pillarH = Math.max(height - slabThick, 2.2);
        const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, pillarH, 8);
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55, metalness: 0.25 });
        const insetX = Math.min(bw * 0.2, 3.0), insetZ = Math.min(bd * 0.2, 3.0);
        for (const [px, pz] of [[minBX + insetX, minBZ + insetZ], [maxBX - insetX, minBZ + insetZ], [minBX + insetX, maxBZ - insetZ], [maxBX - insetX, maxBZ - insetZ]]) {
          if (!pointInPolygon(px, pz, validPts)) continue;
          const pillar = new THREE.Mesh(pillarGeo, pillarMat);
          pillar.position.set(px, pillarH * 0.5, pz);
          ctx._buildingGroup.add(pillar);
        }

        mesh.add(new THREE.LineSegments(
          new THREE.EdgesGeometry(slabGeo),
          new THREE.LineBasicMaterial({ color: isShell ? 0xdc2626 : 0x78350f, transparent: true, opacity: 0.65 })
        ));
      } else {
        const facadeTex = pal.createBuildingFacadeTexture(THREE, palette);
        if (facadeTex && facadeTex.repeat) facadeTex.repeat.set(1 / 16, 1 / 24);

        // Gedung yang menjadi tempat aktivitas/evakuasi (Block 80/T01, Block 78, Gedung 682, Bangunan 603)
        // dibuat ber-void-deck / berlubang di lantai dasar (0..3m) dengan pilar & pintu terbuka nyata agar orang masuk tanpa menembus dinding!
        const hasOpenGround = ['172111897', '172111907', '743811101', '172111902'].includes(String(b.id));
        const groundGap = (hasOpenGround && height >= 4.2) ? 3.0 : 0.0;
        const upperDepth = Math.max(height - groundGap, 1.5);

        const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: upperDepth, bevelEnabled: false });
        const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.1, map: facadeTex || null });
        const isMarket = styleKey === 'market' || (b.name && (b.name.toLowerCase().includes('market') || b.name.toLowerCase().includes('food')));
        const roofMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(isMarket ? '#c94a38' : palette.roof), roughness: 0.82, metalness: 0.08 });
        xrayMaterials.push(wallMat, roofMat);

        mesh = new THREE.Mesh(extrudeGeo, [roofMat, wallMat]);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = groundGap;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (groundGap > 0) {
          // Pilar sudut & balok bingkai pintu terbuka di lantai dasar (0..3.0m) -> orang lewat lubang pintu nyata!
          const pillarMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(palette.plinth), roughness: 0.85 });
          const doorTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 });
          const lobbyFloorMat = new THREE.MeshStandardMaterial({ color: 0xe7e0d3, roughness: 0.9 });
          xrayMaterials.push(pillarMat);

          // Lantai lobi datar
          const lobbySlab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), lobbyFloorMat);
          lobbySlab.rotation.x = -Math.PI / 2;
          lobbySlab.position.y = 0.01;
          lobbySlab.receiveShadow = true;
          ctx._buildingGroup.add(lobbySlab);

          // Pilar kolom di titik sudut & sepanjang sisi panjang (meninggalkan bukaan pintu lebar di antara kolom)
          const pGeo = new THREE.BoxGeometry(0.95, groundGap, 0.95);
          const inset = 0.75;
          const pCoords = [
            [minBX + inset, minBZ + inset],
            [maxBX - inset, minBZ + inset],
            [minBX + inset, maxBZ - inset],
            [maxBX - inset, maxBZ - inset]
          ];
          if (bw > 24) {
            pCoords.push([cx, minBZ + inset], [cx, maxBZ - inset]);
          }
          if (bd > 24) {
            pCoords.push([minBX + inset, cz], [maxBX - inset, cz]);
          }
          for (const [px, pz] of pCoords) {
            if (!pointInPolygon(px, pz, validPts)) continue;
            const col = new THREE.Mesh(pGeo, pillarMat);
            col.position.set(px, groundGap * 0.5, pz);
            col.castShadow = true;
            ctx._buildingGroup.add(col);
          }

          // Bingkai pintu masuk utama (gap bolong di tengah sisi selatan & utara)
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(Math.min(bw * 0.45, 5.0), 0.35, 0.4), doorTrimMat);
          lintel.position.set(cx, groundGap - 0.18, maxBZ - 0.25);
          ctx._buildingGroup.add(lintel);
        } else {
          const plinthH = Math.min(2.6, height * 0.35);
          const plinthMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(palette.plinth), roughness: 0.9 });
          xrayMaterials.push(plinthMat);
          mesh.add(new THREE.Mesh(
            new THREE.ExtrudeGeometry(shape, { depth: plinthH, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.16, bevelSegments: 1 }),
            plinthMat
          ));
        }

        const roofLedgeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(isMarket ? '#9a3412' : palette.trim), roughness: 0.65 });
        xrayMaterials.push(roofLedgeMat);
        const roofLedgeMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.16, bevelSegments: 1 }),
          roofLedgeMat
        );
        roofLedgeMesh.position.z = Math.max(upperDepth - 0.3, 0.2);
        mesh.add(roofLedgeMesh);

        if (isMarket && bw > 12 && bd > 12) {
          const hipMat = new THREE.MeshStandardMaterial({ color: 0xd14b38, roughness: 0.75 });
          xrayMaterials.push(hipMat);
          const ridgeMesh = new THREE.Mesh(new THREE.ConeGeometry(Math.min(bw, bd) * 0.52, 3.2, 4), hipMat);
          ridgeMesh.position.set(cx, height + 1.6, cz);
          ridgeMesh.rotation.y = Math.PI / 4;
          ridgeMesh.scale.set(bw / Math.min(bw, bd) * 0.85, 1.0, bd / Math.min(bw, bd) * 0.85);
          ridgeMesh.castShadow = true;
          ctx._buildingGroup.add(ridgeMesh);
        }

        if (styleKey === 'mosque') {
          const domeMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.38, metalness: 0.25 });
          xrayMaterials.push(domeMat);
          const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(Math.min(bw, bd) * 0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
          domeMesh.position.set(cx, height + 0.1, cz);
          domeMesh.castShadow = true;
          ctx._buildingGroup.add(domeMesh);
        }

        if (styleKey === 'hdb-red') {
          const capMat = new THREE.MeshStandardMaterial({ color: 0x7cb9e8, roughness: 0.6 });
          xrayMaterials.push(capMat);
          const capMesh = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.42, 3.0, bd * 0.42), capMat);
          capMesh.position.set(cx, height + 1.5, cz);
          capMesh.castShadow = true;
          ctx._buildingGroup.add(capMesh);
        } else if (height >= 18 && bw >= 8 && bd >= 8 && pointInPolygon(cx, cz, validPts)) {
          const tankMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.75 });
          xrayMaterials.push(tankMat);
          const tankH = Math.min(height * 0.1, 3.2);
          const tankMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.min(bw * 0.22, 6.5), tankH, Math.min(bd * 0.35, 5.0)), tankMat);
          tankMesh.position.set(cx, height + tankH * 0.5, cz);
          tankMesh.castShadow = true;
          ctx._buildingGroup.add(tankMesh);
        }

        mesh.add(new THREE.LineSegments(
          new THREE.EdgesGeometry(extrudeGeo),
          new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.38 })
        ));
      }

      // Interior 3D cutaway (lantai bertingkat hangat, kolom, tangga)
      let interiorGroup = null;
      if (!isCanopy && bw >= 6 && bd >= 6) {
        interiorGroup = new THREE.Group();
        interiorGroup.visible = false;
        const floorMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0x451a03, emissiveIntensity: 0.22, roughness: 0.8 });
        const colMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
        const stairMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 });
        const innerW = Math.max(bw * 0.78, 3.0), innerD = Math.max(bd * 0.78, 3.0);
        const maxFloors = Math.min(Math.max(1, Math.floor(height / 3.0)), 4);

        for (let f = 0; f < maxFloors; f++) {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.18, innerD), floorMat);
          slab.position.set(cx, f * 3.0 + 0.14, cz);
          interiorGroup.add(slab);
        }
        const colH = Math.min(maxFloors * 3.0, height - 0.5);
        const colGeo = new THREE.BoxGeometry(0.45, colH, 0.45);
        for (const ox of [-innerW * 0.34, innerW * 0.34]) {
          for (const oz of [-innerD * 0.34, innerD * 0.34]) {
            const col = new THREE.Mesh(colGeo, colMat);
            col.position.set(cx + ox, colH * 0.5 + 0.1, cz + oz);
            interiorGroup.add(col);
          }
        }
        if (maxFloors >= 2) {
          for (let st = 0; st < 5; st++) {
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 0.65), stairMat);
            step.position.set(cx, 0.35 + st * 0.56, cz - 1.2 + st * 0.62);
            interiorGroup.add(step);
          }
        }
        ctx._buildingGroup.add(interiorGroup);
      }

      mesh.userData = {
        kind: 'building',
        id: b.id || `osm-${bIndex}`,
        name: b.name || 'Bangunan HDB / Komersial',
        buildingType,
        height,
        levels: b.levels || null,
        area_m2: b.area_m2 || null,
        width: bw,
        depth: bd,
        polygon: validPts,
        bounds: { minX: minBX, maxX: maxBX, minZ: minBZ, maxZ: maxBZ },
        xrayMaterials,
        interiorGroup,
        containedNodes: []
      };

      ctx._buildingGroup.add(mesh);
      ctx._buildingMeshes.push(mesh);
      ctx._interactables.push(mesh);
    }
  }

  NS.geometry = {
    getBuildingPolygon,
    getBuildingHeight,
    pointInPolygon,
    isInsideDiorama,
    clipSegmentToCircle,
    clipPolygonToCircle,
    buildGround,
    buildOsmEnvironment,
    buildBuildings
  };
})(typeof window !== 'undefined' ? window : globalThis);

