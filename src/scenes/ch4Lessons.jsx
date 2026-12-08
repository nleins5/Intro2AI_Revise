import React, { useState, useEffect, useCallback, useMemo } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';
import {
  ROMANIA_CITIES,
  ROMANIA_EDGES,
  runRomaniaSearch,
  getHeuristic,
  cityLabel,
} from '../data/romania.js';

// ============================================================================
// SHARED 3D PROJECTION, LANDSCAPE & ALGORITHM KERNELS (CHAPTER 4)
// ============================================================================

const ROMANIA_POS_3D = (() => {
  const out = {};
  for (const [id, c] of Object.entries(ROMANIA_CITIES)) {
    out[id] = {
      x: (c.x - 409) * 0.0235,
      z: (c.y - 255) * 0.0235,
    };
  }
  return out;
})();

const ROMANIA_CITY_KEYS = Object.keys(ROMANIA_CITIES);

// Multi-feature AIMA Fig 4.10 state-space landscape:
// - Local Maximum at (-4.5, 0.8), elevation ~ 3.050
// - Exact Flat Shoulder Plateau on x in [-1.4, 2.05], z in [-1.1, 0.7], elevation = 1.550
// - Global Maximum at (4.4, -0.4), elevation ~ 4.900
// - Secondary minor hill at (0.5, 3.6), elevation ~ 1.850
function landscapeHeight(x, z) {
  const gLocal = 3.05 * Math.exp(-((x + 4.5) ** 2 + (z - 0.8) ** 2) / 4.2);
  const gGlobal = 4.9 * Math.exp(-((x - 4.4) ** 2 + (z + 0.4) ** 2) / 5.2);
  const gMinor = 1.85 * Math.exp(-((x - 0.5) ** 2 + (z - 3.6) ** 2) / 3.4);
  const dx = x < -1.4 ? -1.4 - x : x > 2.05 ? x - 2.05 : 0;
  const dz = z < -1.1 ? -1.1 - z : z > 0.7 ? z - 0.7 : 0;
  const dShelf = Math.hypot(dx, dz);
  const shelf = 1.55 * Math.exp(-(dShelf * dShelf) / 0.85);
  return Math.max(gLocal + gGlobal + gMinor, shelf);
}

function clampLandscape(x, z) {
  return [
    Math.max(-7.4, Math.min(7.4, x)),
    Math.max(-5.4, Math.min(5.4, z)),
  ];
}

const DIRS_8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7071, 0.7071],
  [0.7071, -0.7071],
  [-0.7071, 0.7071],
  [-0.7071, -0.7071],
];

// Build deformed PlaneGeometry(16, 12, 64, 48) with elevation vertex colors + wireframe + landmarks
function buildLandscapeTerrain(THREE, parentGroup) {
  const terrainGroup = new THREE.Group();

  const geo = new THREE.PlaneGeometry(16, 12, 64, 48);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const colLow = new THREE.Color('#0c1626');
  const colMid = new THREE.Color('#1a4a63');
  const colShoulder = new THREE.Color('#b45309');
  const colLocal = new THREE.Color('#eab308');
  const colGlobal = new THREE.Color('#76b900');
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const h = landscapeHeight(vx, vz);
    pos.setY(i, h);

    const t = Math.min(1, h / 4.9);
    if (t < 0.28) {
      tmpC.copy(colLow).lerp(colMid, t / 0.28);
    } else if (t < 0.44) {
      tmpC.copy(colMid).lerp(colShoulder, (t - 0.28) / 0.16);
    } else if (t < 0.68) {
      tmpC.copy(colShoulder).lerp(colLocal, (t - 0.44) / 0.24);
    } else {
      tmpC.copy(colLocal).lerp(colGlobal, (t - 0.68) / 0.32);
    }
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.14,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  terrainGroup.add(terrainMesh);

  const wireMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    wireframe: true,
    transparent: true,
    opacity: 0.12,
  });
  const wireMesh = new THREE.Mesh(geo, wireMat);
  wireMesh.position.y = 0.015;
  terrainGroup.add(wireMesh);

  // Dark precision slab underneath the terrain domain
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(16.3, 0.35, 12.3),
    new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: 0.85, metalness: 0.2 })
  );
  slab.position.y = -0.18;
  slab.receiveShadow = true;
  terrainGroup.add(slab);

  // Landmark summit beacons (Local Max, Shoulder Plateau, Global Max)
  const landmarks = [
    { x: -4.5, z: 0.8, color: '#eab308', h: landscapeHeight(-4.5, 0.8) },
    { x: 0.2, z: -0.2, color: '#38bdf8', h: landscapeHeight(0.2, -0.2) },
    { x: 4.4, z: -0.4, color: '#76b900', h: landscapeHeight(4.4, -0.4) },
  ];
  for (const lm of landmarks) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.04, 10, 28),
      new THREE.MeshStandardMaterial({
        color: lm.color,
        emissive: lm.color,
        emissiveIntensity: 0.85,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(lm.x, lm.h + 0.06, lm.z);
    terrainGroup.add(ring);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8),
      new THREE.MeshStandardMaterial({
        color: lm.color,
        emissive: lm.color,
        emissiveIntensity: 0.7,
      })
    );
    pole.position.set(lm.x, lm.h + 0.45, lm.z);
    terrainGroup.add(pole);
  }

  parentGroup.add(terrainGroup);
  return terrainGroup;
}

// Orient a unit-Y cylinder/box beam between two 3D points without allocating objects
function orientBeamBetween(mesh, ax, ay, az, bx, by, bz, tmpV1, tmpV2, tmpDir, upAxis, tmpQuat) {
  tmpV1.set(ax, ay, az);
  tmpV2.set(bx, by, bz);
  tmpDir.subVectors(tmpV2, tmpV1);
  const len = tmpDir.length();
  if (len < 0.001) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  tmpDir.multiplyScalar(1 / len);
  tmpQuat.setFromUnitVectors(upAxis, tmpDir);
  mesh.quaternion.copy(tmpQuat);
  mesh.scale.set(1, len, 1);
}

// ============================================================================
// LESSON 4.1 — GREEDY BEST-FIRST VS A* & BẪY HEURISTIC (ROMANIA 3D)
// ============================================================================

function formatRomaniaTrace(step, algo, hPitesti) {
  if (!step) return 'Khởi tạo tìm kiếm từ Arad tới Bucharest.';
  if (step.solution) {
    const optimal = step.solutionCost === 418;
    const pathStr = step.solution.map(cityLabel).join(' → ');
    if (optimal) {
      return `ĐẠT ĐÍCH TỐI ƯU Bucharest: g = ${step.solutionCost} km (${pathStr}). Mở rộng ${step.expandedCount} đỉnh.`;
    }
    return `ĐẠT ĐÍCH KHÔNG TỐI ƯU Bucharest: g = ${step.solutionCost} km (${pathStr}) — dài hơn tối ưu 418 km tới +${step.solutionCost - 418} km!${
      algo === 'ASTAR' && hPitesti > 101
        ? ` Nguyên nhân: h(Pitesti) = ${hPitesti} > h*(Pitesti) = 101 làm A* mất tính Admissible.`
        : ' Nguyên nhân: Greedy chỉ xét h(n), bỏ qua chi phí g(n).'
    }`;
  }
  if (!step.current) {
    const root = step.frontier[0];
    return root
      ? `Khởi tạo Frontier với đỉnh gốc ${cityLabel(root.city)} [g=${root.g}, h=${root.h}, f=${root.f}].`
      : 'Sẵn sàng khởi chạy.';
  }
  const top = step.frontier.slice(0, 3);
  const topStr = top
    .map((n) =>
      algo === 'ASTAR'
        ? `${cityLabel(n.city)}(f=${n.f})`
        : `${cityLabel(n.city)}(h=${n.h})`
    )
    .join(', ');
  return `Mở rộng ${cityLabel(step.current)} [đã mở rộng: ${step.expandedCount}]. Hàng đợi ưu tiên kế tiếp: ${topStr || 'Rỗng'}.`;
}

function Lesson4_1() {
  const [algo, setAlgo] = useState('ASTAR');
  const [hPitesti, setHPitesti] = useState(100);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const trace = useMemo(() => {
    const overrides = hPitesti !== 100 ? { Pitesti: hPitesti } : {};
    return runRomaniaSearch({
      algo,
      start: 'Arad',
      goal: 'Bucharest',
      graphSearch: true,
      heuristicOverrides: overrides,
    });
  }, [algo, hPitesti]);

  const safeIdx = Math.min(stepIdx, Math.max(0, trace.length - 1));
  const step = trace[safeIdx] || trace[0];
  const finalStep = trace[trace.length - 1];
  const isInadmissible = hPitesti > 101;
  const breaksOptimality = algo === 'ASTAR' && finalStep?.solutionCost > 418;

  useEffect(() => {
    setStepIdx(0);
    setAutoPlay(false);
  }, [algo, hPitesti]);

  useEffect(() => {
    if (!autoPlay) return;
    if (safeIdx >= trace.length - 1) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 900);
    return () => clearTimeout(id);
  }, [autoPlay, safeIdx, trace.length]);

  const sortedFrontier = useMemo(() => {
    if (!step?.frontier) return [];
    const arr = [...step.frontier];
    if (algo === 'GREEDY') {
      arr.sort((a, b) => a.h - b.h || a.city.localeCompare(b.city));
    } else {
      arr.sort((a, b) => a.f - b.f || a.h - b.h || a.city.localeCompare(b.city));
    }
    return arr;
  }, [step, algo]);

  // Lookup g, h, f for every city discovered up to current step (for 3D stacked bars)
  const cityMetrics = useMemo(() => {
    const metrics = {};
    const overrides = hPitesti !== 100 ? { Pitesti: hPitesti } : {};
    // Walk trace up to safeIdx to remember last known g for explored cities
    for (let s = 0; s <= safeIdx; s++) {
      const fr = trace[s]?.frontier || [];
      for (const n of fr) {
        if (!metrics[n.city] || n.g < metrics[n.city].g) {
          metrics[n.city] = { g: n.g, h: n.h, f: n.f };
        }
      }
    }
    for (const c of ROMANIA_CITY_KEYS) {
      if (!metrics[c]) {
        const hVal = getHeuristic(c, 'Bucharest', overrides);
        metrics[c] = { g: 0, h: hVal, f: hVal, undiscovered: true };
      }
    }
    return metrics;
  }, [trace, safeIdx, hPitesti]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 30, 30);

    // Subtle map plate underneath Romania
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(17.2, 0.14, 11.8),
      new THREE.MeshStandardMaterial({ color: '#0c121c', roughness: 0.85, metalness: 0.18 })
    );
    plate.position.set(0, 0.07, 0);
    plate.receiveShadow = true;
    group.add(plate);

    // Pre-allocate all 23 road beams
    const edgeMeshes = [];
    const edgeGeo = new THREE.BoxGeometry(1, 0.06, 0.1);
    for (const [u, v, cost] of ROMANIA_EDGES) {
      const pu = ROMANIA_POS_3D[u];
      const pv = ROMANIA_POS_3D[v];
      const dx = pv.x - pu.x;
      const dz = pv.z - pu.z;
      const len = Math.hypot(dx, dz);
      const mat = new THREE.MeshStandardMaterial({
        color: '#28364a',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.5,
      });
      const mesh = new THREE.Mesh(edgeGeo, mat);
      mesh.position.set((pu.x + pv.x) * 0.5, 0.16, (pu.z + pv.z) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.scale.set(len, 1, 1);
      group.add(mesh);
      edgeMeshes.push({ u, v, cost, mesh, mat });
    }

    // Pre-allocate city pedestals, rings, and stacked g(n) + h(n) 3D bars
    const cityObjs = {};
    const pedGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.24, 18);
    const ringGeo = new THREE.TorusGeometry(0.42, 0.045, 8, 24);
    const barGeo = new THREE.BoxGeometry(0.24, 1, 0.24);

    for (const id of ROMANIA_CITY_KEYS) {
      const p = ROMANIA_POS_3D[id];
      const pedMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#000000',
        emissiveIntensity: 0.1,
        roughness: 0.4,
        metalness: 0.5,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.set(p.x, 0.26, p.z);
      ped.castShadow = true;
      group.add(ped);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.7,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 0.2, p.z);
      ring.visible = false;
      group.add(ring);

      // Blue g(n) base bar
      const gMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.55,
        roughness: 0.3,
      });
      const gBar = new THREE.Mesh(barGeo, gMat);
      gBar.position.set(p.x, 0.4, p.z);
      gBar.visible = false;
      gBar.castShadow = true;
      group.add(gBar);

      // Green h(n) top bar (stacks on top of gBar so total height = f = g + h)
      const hMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.55,
        roughness: 0.3,
      });
      const hBar = new THREE.Mesh(barGeo, hMat);
      hBar.position.set(p.x, 0.4, p.z);
      hBar.visible = false;
      hBar.castShadow = true;
      group.add(hBar);

      cityObjs[id] = { ped, pedMat, ring, ringMat, gBar, gMat, hBar, hMat, x: p.x, z: p.z };
    }

    // Active agent beacon hovering over current expanded city
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 1.1,
    });
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat);
    beacon.visible = false;
    group.add(beacon);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // MAP 3D', pos: [0.2, 11.4, 12.6], lookAt: [0.0, 1.0, 0.2] },
        { id: 'pitesti', label: 'CAM 02 // PITESTI / FAGARAS', pos: [1.4, 6.2, 7.6], lookAt: [0.6, 1.6, 1.2] },
        { id: 'top', label: 'CAM 03 // TOP PLAN', pos: [0.0, 16.5, 2.6], lookAt: [0.0, 0.2, 0.2] },
      ],
      update: (dt, elapsed, st) => {
        const curStep = st.step;
        const frontierSet = new Set((curStep.frontier || []).map((n) => n.city));
        const exploredSet = new Set(curStep.explored || []);
        const solArr = curStep.solution || [];
        const solSet = new Set(solArr);
        const solPairs = new Set();
        for (let i = 0; i < solArr.length - 1; i++) {
          solPairs.add(`${solArr[i]}|${solArr[i + 1]}`);
          solPairs.add(`${solArr[i + 1]}|${solArr[i]}`);
        }
        const isOptimalSol = curStep.solutionCost === 418;
        const heightScale = 0.0082;
        const baseY = 0.39;

        // Update road edges
        for (const e of edgeMeshes) {
          const onSol = solPairs.has(`${e.u}|${e.v}`);
          const onExplored = exploredSet.has(e.u) && (exploredSet.has(e.v) || frontierSet.has(e.v));
          if (onSol) {
            const col = isOptimalSol ? '#76b900' : '#f43f5e';
            e.mat.color.set(col);
            e.mat.emissive.set(col);
            e.mat.emissiveIntensity = 0.95;
            e.mesh.scale.y = 2.4;
            e.mesh.scale.z = 2.0;
          } else if (onExplored) {
            e.mat.color.set('#38bdf8');
            e.mat.emissive.set('#0284c7');
            e.mat.emissiveIntensity = 0.45;
            e.mesh.scale.y = 1.4;
            e.mesh.scale.z = 1.3;
          } else {
            e.mat.color.set('#28364a');
            e.mat.emissive.set('#000000');
            e.mat.emissiveIntensity = 0;
            e.mesh.scale.y = 1.0;
            e.mesh.scale.z = 1.0;
          }
        }

        const anchors = [];

        for (const id of ROMANIA_CITY_KEYS) {
          const obj = cityObjs[id];
          const m = st.cityMetrics[id];
          const isCurrent = curStep.current === id;
          const isFrontier = frontierSet.has(id);
          const isExplored = exploredSet.has(id);
          const isSol = solSet.has(id);
          const isSabotagedPitesti = id === 'Pitesti' && st.hPitesti > 101;
          const activeBar = isCurrent || isFrontier || isExplored || isSol;

          if (isCurrent) {
            obj.pedMat.color.set('#facc15');
            obj.pedMat.emissive.set('#eab308');
            obj.pedMat.emissiveIntensity = 0.95;
            obj.ring.visible = true;
            obj.ringMat.color.set('#facc15');
            obj.ringMat.emissive.set('#eab308');
          } else if (isSol) {
            const col = isOptimalSol ? '#76b900' : '#f43f5e';
            obj.pedMat.color.set(col);
            obj.pedMat.emissive.set(col);
            obj.pedMat.emissiveIntensity = 0.85;
            obj.ring.visible = true;
            obj.ringMat.color.set(col);
            obj.ringMat.emissive.set(col);
          } else if (isFrontier) {
            obj.pedMat.color.set('#38bdf8');
            obj.pedMat.emissive.set('#0284c7');
            obj.pedMat.emissiveIntensity = 0.65;
            obj.ring.visible = true;
            obj.ringMat.color.set('#38bdf8');
            obj.ringMat.emissive.set('#38bdf8');
          } else if (isExplored) {
            obj.pedMat.color.set('#64748b');
            obj.pedMat.emissive.set('#1e293b');
            obj.pedMat.emissiveIntensity = 0.25;
            obj.ring.visible = false;
          } else if (id === 'Bucharest') {
            obj.pedMat.color.set('#76b900');
            obj.pedMat.emissive.set('#76b900');
            obj.pedMat.emissiveIntensity = 0.45;
            obj.ring.visible = true;
            obj.ringMat.color.set('#76b900');
            obj.ringMat.emissive.set('#76b900');
          } else {
            obj.pedMat.color.set('#2b3648');
            obj.pedMat.emissive.set('#000000');
            obj.pedMat.emissiveIntensity = 0;
            obj.ring.visible = false;
          }

          // Stacked 3D bars: Blue g(n) base + Green (or Rose if sabotaged Pitesti) h(n) top
          let topY = baseY;
          if (activeBar && m && !m.undiscovered) {
            const gH = st.algo === 'ASTAR' && m.g > 0 ? Math.max(0.08, m.g * heightScale) : 0;
            const hH = m.h > 0 ? Math.max(0.08, m.h * heightScale) : 0;

            if (gH > 0) {
              obj.gBar.visible = true;
              obj.gBar.scale.set(1, gH, 1);
              obj.gBar.position.set(obj.x, baseY + gH * 0.5, obj.z);
              obj.gMat.emissiveIntensity = isCurrent || isFrontier ? 0.85 : 0.35;
              topY = baseY + gH;
            } else {
              obj.gBar.visible = false;
            }

            if (hH > 0) {
              obj.hBar.visible = true;
              obj.hBar.scale.set(1, hH, 1);
              obj.hBar.position.set(obj.x, topY + hH * 0.5, obj.z);
              if (isSabotagedPitesti) {
                obj.hMat.color.set('#f43f5e');
                obj.hMat.emissive.set('#e11d48');
                obj.hMat.emissiveIntensity = 1.05;
              } else {
                obj.hMat.color.set('#76b900');
                obj.hMat.emissive.set('#76b900');
                obj.hMat.emissiveIntensity = isCurrent || isFrontier ? 0.8 : 0.3;
              }
              topY = topY + hH;
            } else {
              obj.hBar.visible = false;
            }
          } else {
            obj.gBar.visible = false;
            obj.hBar.visible = false;
          }

          if (isCurrent) {
            beacon.visible = true;
            beacon.position.set(obj.x, topY + 0.55 + Math.sin(elapsed * 4.2) * 0.08, obj.z);
            beacon.rotation.y = elapsed * 2.2;
          }

          // Selective crisp 3D labels so viewport stays uncluttered
          const showLabel =
            id === 'Arad' ||
            id === 'Bucharest' ||
            id === 'Pitesti' ||
            id === 'Fagaras' ||
            isCurrent ||
            isFrontier;

          if (showLabel) {
            let txt = cityLabel(id).toUpperCase();
            let col = '#64748b';
            if (id === 'Pitesti' && isSabotagedPitesti) {
              txt = `PITESTI h=${st.hPitesti} [INADMISSIBLE]`;
              col = '#f43f5e';
            } else if (activeBar && m && !m.undiscovered) {
              txt =
                st.algo === 'ASTAR'
                  ? `${cityLabel(id)} f=${m.g}+${m.h}=${m.f}`
                  : `${cityLabel(id)} h=${m.h}`;
              col = isCurrent ? '#eab308' : isSol ? (isOptimalSol ? '#76b900' : '#f43f5e') : '#38bdf8';
            } else if (id === 'Bucharest') {
              txt = 'BUCHAREST [GOAL h=0]';
              col = '#76b900';
            } else if (id === 'Arad') {
              txt = 'ARAD [START]';
              col = '#38bdf8';
            }
            anchors.push({ x: obj.x, y: topY + 0.35, z: obj.z, text: txt, color: col });
          }
        }

        if (!curStep.current) {
          beacon.visible = false;
        }

        return anchors;
      },
    };
  }, []);

  const solutionStatus = step.solution
    ? step.solutionCost === 418
      ? '418 km [OPTIMAL]'
      : `${step.solutionCost} km [SUBOPTIMAL]`
    : 'SEARCHING...';

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch4-1"
        setupScene={setupScene}
        simState={{ algo, hPitesti, step, cityMetrics }}
        statusBadge="MOD 4.1 // INFORMED SEARCH (ROMANIA 3D)"
        telemetry={[
          {
            label: 'ALGORITHM',
            value: algo === 'ASTAR' ? 'A* (f = g + h)' : 'GREEDY (f = h)',
            color: algo === 'ASTAR' ? '#76b900' : '#eab308',
          },
          {
            label: 'h(PITESTI) vs h*=101',
            value: isInadmissible ? `${hPitesti} [VIOLATED]` : `${hPitesti} [ADMISSIBLE]`,
            color: isInadmissible ? '#f43f5e' : '#76b900',
          },
          {
            label: 'STEP / EXPANDED',
            value: `${safeIdx}/${trace.length - 1} · ${step.expandedCount} NODES`,
            color: '#38bdf8',
          },
          {
            label: 'SOLUTION PATH',
            value: solutionStatus,
            color: step.solution ? (step.solutionCost === 418 ? '#76b900' : '#f43f5e') : '#94a3b8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 4.1 // AIMA SEC 4.1.1–4.1.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 4.2–4.3 [PP. 95–99]
            </span>
          </div>
          <h2 className="slide-h1">Greedy Best-First vs A* &amp; Bẫy Heuristic (Romania 3D)</h2>
          <p className="slide-lead">
            Mỗi cột 3D chồng trực tiếp hai tầng: đáy xanh dương là chi phí thực <strong>g(n)</strong> và đỉnh xanh lá là ước lượng <strong>h(n)</strong>, tạo tổng chiều cao <strong>f(n) = g(n) + h(n)</strong>. Hãy kéo thanh phá hoại <strong>h(Pitesti)</strong> vượt ngưỡng thực tế 101 km để chứng kiến A* đánh mất tính tối ưu.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHIẾN LƯỢC ĐÁNH GIÁ f(n)</span>
            <span className="mono">{algo === 'ASTAR' ? 'f = g + h' : 'f = h'}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${algo === 'ASTAR' ? 'active' : ''}`}
              onClick={() => setAlgo('ASTAR')}
            >
              A* Search (f = g + h)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${algo === 'GREEDY' ? 'active' : ''}`}
              onClick={() => setAlgo('GREEDY')}
            >
              Greedy Best-First (f = h)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // PHÁ HOẠI ADMISSIBILITY: h(PITESTI)</span>
            <span className="mono" style={{ color: isInadmissible ? 'var(--nv-rose)' : 'var(--nv-green)' }}>
              {hPitesti} km {isInadmissible ? '[VƯỢT h*=101]' : '[≤ h*=101]'}
            </span>
          </div>
          <input
            type="range"
            min={100}
            max={280}
            step={1}
            value={hPitesti}
            onChange={(e) => setHPitesti(Number(e.target.value))}
            className="range-control"
          />
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${hPitesti === 100 ? 'active' : ''}`}
              onClick={() => setHPitesti(100)}
            >
              Chuẩn h_SLD = 100
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${hPitesti === 160 ? 'active' : ''}`}
              onClick={() => setHPitesti(160)}
            >
              Phá tối ưu h = 160
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>03 // ĐIỀU KHIỂN TỪNG BƯỚC TÌM KIẾM</span>
            <span className="mono">
              {safeIdx} / {trace.length - 1}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setAutoPlay(false);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
            >
              LÙI -1
            </nve-button>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setAutoPlay(false);
                setStepIdx((i) => Math.min(trace.length - 1, i + 1));
              }}
            >
              BƯỚC +1
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                if (safeIdx >= trace.length - 1) setStepIdx(0);
                setAutoPlay((p) => !p);
              }}
            >
              {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setAutoPlay(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${step.solution ? (step.solutionCost === 418 ? 'green' : 'rose') : 'cyan'}`}>
          <strong className="mono">TRACE // </strong>
          {formatRomaniaTrace(step, algo, hPitesti)}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>FRONTIER PRIORITY QUEUE (TĂNG DẦN THEO {algo === 'ASTAR' ? 'f' : 'h'})</span>
            <span className="mono">{sortedFrontier.length} ĐỈNH</span>
          </div>
          <div className="mono" style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {sortedFrontier.length === 0 ? (
              <span style={{ color: 'var(--text-muted)' }}>Hàng đợi ưu tiên trống.</span>
            ) : (
              sortedFrontier.slice(0, 6).map((n, idx) => (
                <div
                  key={`${n.city}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '4px 6px',
                    background: idx === 0 ? 'var(--bg-card-active)' : 'var(--bg-panel)',
                    borderLeft: idx === 0 ? '2px solid var(--nv-green)' : '2px solid transparent',
                  }}
                >
                  <span>
                    {idx === 0 ? 'NEXT ' : '     '}
                    {cityLabel(n.city)}
                  </span>
                  <span style={{ color: n.city === 'Pitesti' && isInadmissible ? 'var(--nv-rose)' : 'var(--nv-cyan)' }}>
                    {algo === 'ASTAR' ? `g=${n.g} + h=${n.h} = f:${n.f}` : `h=${n.h} (g=${n.g})`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`info-card ${breaksOptimality ? 'rose' : 'amber'}`}>
          <strong className="mono">EXAM TRAP // </strong>
          A* kiểm tra đích khi <strong>pop khỏi Frontier</strong>, không phải khi sinh ra (Bucharest f = 450 xuất hiện sớm từ Fagaras nhưng phải nhường Pitesti f = 417). Nếu nâng h(Pitesti) vượt quá chi phí thực h*(Pitesti) = 101 km (đặc biệt khi h ≥ 133 khiến f(Pitesti) ≥ 450), điều kiện <strong>Admissible</strong> bị phá vỡ và A* chọn nhầm đường 450 km.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 4.2 — 8-PUZZLE 3D: HEURISTIC h1 VS h2 & TÍNH THỐNG TRỊ (DOMINANCE)
// ============================================================================

const PUZZLE_GOAL = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const PUZZLE_PRESETS = [
  {
    id: 'easy-4',
    label: 'DỄ (4 BƯỚC)',
    tag: 'd* = 4',
    board: [0, 3, 2, 4, 1, 5, 6, 7, 8],
  },
  {
    id: 'aima-5',
    label: 'AIMA FIG 4.6 (5 BƯỚC)',
    tag: 'd* = 5',
    board: [4, 0, 2, 1, 3, 5, 6, 7, 8],
  },
  {
    id: 'med-7',
    label: 'TRUNG BÌNH (7 BƯỚC)',
    tag: 'd* = 7',
    board: [1, 0, 2, 3, 6, 5, 7, 4, 8],
  },
];

function computeH1(board) {
  let c = 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== 0 && board[i] !== PUZZLE_GOAL[i]) c++;
  }
  return c;
}

function computeH2(board) {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const val = board[i];
    if (val === 0) continue;
    const r = Math.floor(i / 3);
    const c = i % 3;
    const gr = Math.floor(val / 3);
    const gc = val % 3;
    sum += Math.abs(r - gr) + Math.abs(c - gc);
  }
  return sum;
}

// Fast binary min-heap for real in-browser A* 8-puzzle solver
class MinHeap {
  constructor(cmp) {
    this.arr = [];
    this.cmp = cmp;
  }
  get length() {
    return this.arr.length;
  }
  push(item) {
    const a = this.arr;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[i], a[p]) >= 0) break;
      const tmp = a[p];
      a[p] = a[i];
      a[i] = tmp;
      i = p;
    }
  }
  pop() {
    const a = this.arr;
    if (a.length === 0) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && this.cmp(a[l], a[best]) < 0) best = l;
        if (r < n && this.cmp(a[r], a[best]) < 0) best = r;
        if (best === i) break;
        const tmp = a[i];
        a[i] = a[best];
        a[best] = tmp;
        i = best;
      }
    }
    return top;
  }
}

function solve8PuzzleAStar(startBoard, mode = 'h2', maxExpanded = 4500) {
  const hFn = mode === 'h1' ? computeH1 : computeH2;
  const startKey = startBoard.join(',');
  const goalKey = PUZZLE_GOAL.join(',');
  const heap = new MinHeap((a, b) => a.f - b.f || a.h - b.h || a.order - b.order);
  const closed = new Map();
  let orderCounter = 0;
  let expanded = 0;
  let generated = 1;
  const expansionTrace = [];

  const h0 = hFn(startBoard);
  heap.push({
    board: [...startBoard],
    key: startKey,
    g: 0,
    h: h0,
    f: h0,
    parent: null,
    moveDesc: 'START',
    order: orderCounter++,
  });

  const dirs = [
    [-1, 0, 'TRƯỢT XUỐNG'],
    [1, 0, 'TRƯỢT LÊN'],
    [0, -1, 'TRƯỢT PHẢI'],
    [0, 1, 'TRƯỢT TRÁI'],
  ];

  while (heap.length > 0 && expanded < maxExpanded) {
    const cur = heap.pop();
    if (closed.has(cur.key) && closed.get(cur.key) <= cur.g) continue;
    closed.set(cur.key, cur.g);

    if (expansionTrace.length < 180) {
      expansionTrace.push({
        board: cur.board,
        g: cur.g,
        h1: computeH1(cur.board),
        h2: computeH2(cur.board),
        f: cur.f,
        expandedSoFar: expanded,
        isGoal: cur.key === goalKey,
      });
    }

    if (cur.key === goalKey) {
      const path = [];
      let node = cur;
      while (node) {
        path.push({
          board: node.board,
          g: node.g,
          h1: computeH1(node.board),
          h2: computeH2(node.board),
          f: node.f,
          moveDesc: node.moveDesc,
        });
        node = node.parent;
      }
      path.reverse();
      return {
        solved: true,
        depth: cur.g,
        expanded,
        generated,
        path,
        expansionTrace,
      };
    }

    expanded++;
    const z = cur.board.indexOf(0);
    const zr = Math.floor(z / 3);
    const zc = z % 3;

    for (const [dr, dc, moveLabel] of dirs) {
      const nr = zr + dr;
      const nc = zc + dc;
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
      const ni = nr * 3 + nc;
      const tileNum = cur.board[ni];
      const nb = [...cur.board];
      nb[z] = tileNum;
      nb[ni] = 0;
      const nk = nb.join(',');
      const g = cur.g + 1;
      if (closed.has(nk) && closed.get(nk) <= g) continue;
      const h = hFn(nb);
      generated++;
      heap.push({
        board: nb,
        key: nk,
        g,
        h,
        f: g + h,
        parent: cur,
        moveDesc: `Ô ${tileNum} ${moveLabel}`,
        order: orderCounter++,
      });
    }
  }

  return {
    solved: false,
    depth: -1,
    expanded,
    generated,
    path: [{ board: [...startBoard], g: 0, h1: computeH1(startBoard), h2: computeH2(startBoard), f: h0, moveDesc: 'LIMIT' }],
    expansionTrace,
  };
}

function makeTileTexture(THREE, num) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#151d2a';
  ctx.fillRect(0, 0, 192, 192);

  // Outer machined border
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 172, 172);

  // Inner subtle grid frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 148, 148);

  // Corner index
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`T0${num}`, 28, 26);

  // Main numeral
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 92px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 96, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function makeSlotFloorTexture(THREE, idx) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1018';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = idx === 0 ? '#76b900' : '#475569';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(idx === 0 ? 'BLANK' : `GOAL ${idx}`, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function Lesson4_2() {
  const [presetId, setPresetId] = useState('med-7');
  const [board, setBoard] = useState(() => [...PUZZLE_PRESETS[2].board]);
  const [activeHeuristic, setActiveHeuristic] = useState('h2');
  const [viewTraceMode, setViewTraceMode] = useState('path'); // 'path' | 'expanded'
  const [solverResult, setSolverResult] = useState(null);
  const [playIdx, setPlayIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  // Run both real A*(h1) and A*(h2) whenever preset changes or user hits Solve
  const runComparison = useCallback((startBoard) => {
    const r1 = solve8PuzzleAStar(startBoard, 'h1', 4500);
    const r2 = solve8PuzzleAStar(startBoard, 'h2', 4500);
    setSolverResult({ startBoard: [...startBoard], h1: r1, h2: r2 });
    setPlayIdx(0);
    setAutoPlay(false);
  }, []);

  useEffect(() => {
    const preset = PUZZLE_PRESETS.find((p) => p.id === presetId) || PUZZLE_PRESETS[2];
    const nextB = [...preset.board];
    setBoard(nextB);
    runComparison(nextB);
  }, [presetId, runComparison]);

  const activeRun = solverResult ? solverResult[activeHeuristic] : null;
  const activeFrames = useMemo(() => {
    if (!activeRun) return [];
    return viewTraceMode === 'expanded' ? activeRun.expansionTrace : activeRun.path;
  }, [activeRun, viewTraceMode]);

  const currentFrame = activeFrames[Math.min(playIdx, Math.max(0, activeFrames.length - 1))] || null;
  const displayedBoard = currentFrame ? currentFrame.board : board;
  const liveH1 = computeH1(displayedBoard);
  const liveH2 = computeH2(displayedBoard);
  const isSolvedNow = liveH1 === 0;

  useEffect(() => {
    if (!autoPlay) return;
    if (!activeFrames.length || playIdx >= activeFrames.length - 1) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setPlayIdx((i) => Math.min(activeFrames.length - 1, i + 1));
    }, viewTraceMode === 'expanded' ? 420 : 650);
    return () => clearTimeout(id);
  }, [autoPlay, playIdx, activeFrames.length, viewTraceMode]);

  // Manual tile slide (click tile index or direction of blank)
  const slideTileAt = (tileIdx) => {
    const curB = [...displayedBoard];
    const z = curB.indexOf(0);
    const zr = Math.floor(z / 3);
    const zc = z % 3;
    const tr = Math.floor(tileIdx / 3);
    const tc = tileIdx % 3;
    if (Math.abs(zr - tr) + Math.abs(zc - tc) !== 1) return;
    curB[z] = curB[tileIdx];
    curB[tileIdx] = 0;
    setAutoPlay(false);
    setBoard(curB);
    runComparison(curB);
  };

  const slideBlankDir = (dr, dc) => {
    const curB = [...displayedBoard];
    const z = curB.indexOf(0);
    const nr = Math.floor(z / 3) + dr;
    const nc = (z % 3) + dc;
    if (nr < 0 || nr > 2 || nc < 0 || nc > 2) return;
    slideTileAt(nr * 3 + nc);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 30, 30);

    const tilePitch = 1.72;
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-1.35, 0, 0);
    group.add(boardGroup);

    // Dark anodized aluminum outer frame
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#1b2432',
      roughness: 0.35,
      metalness: 0.72,
    });
    const baseTray = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.32, 5.85), frameMat);
    baseTray.position.y = 0.16;
    baseTray.receiveShadow = true;
    baseTray.castShadow = true;
    boardGroup.add(baseTray);

    const railGeoH = new THREE.BoxGeometry(5.85, 0.42, 0.28);
    const railGeoV = new THREE.BoxGeometry(0.28, 0.42, 5.29);
    const topRail = new THREE.Mesh(railGeoH, frameMat);
    topRail.position.set(0, 0.48, -2.785);
    boardGroup.add(topRail);
    const botRail = new THREE.Mesh(railGeoH, frameMat);
    botRail.position.set(0, 0.48, 2.785);
    boardGroup.add(botRail);
    const leftRail = new THREE.Mesh(railGeoV, frameMat);
    leftRail.position.set(-2.785, 0.48, 0);
    boardGroup.add(leftRail);
    const rightRail = new THREE.Mesh(railGeoV, frameMat);
    rightRail.position.set(2.785, 0.48, 0);
    boardGroup.add(rightRail);

    // Engraved slot goal plates on recessed tray floor
    const slotGeo = new THREE.PlaneGeometry(1.52, 1.52);
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3);
      const c = i % 3;
      const slotMat = new THREE.MeshStandardMaterial({
        map: makeSlotFloorTexture(THREE, i),
        roughness: 0.8,
      });
      const slot = new THREE.Mesh(slotGeo, slotMat);
      slot.rotation.x = -Math.PI / 2;
      slot.position.set((c - 1) * tilePitch, 0.33, (r - 1) * tilePitch);
      boardGroup.add(slot);
    }

    // 8 Physical 3D Tiles (numbered 1..8) with smooth slide tracking
    const tiles = {};
    const bodyGeo = new THREE.BoxGeometry(1.54, 0.36, 1.54);
    const faceGeo = new THREE.PlaneGeometry(1.46, 1.46);
    const rimGeo = new THREE.BoxGeometry(1.58, 0.06, 1.58);

    for (let num = 1; num <= 8; num++) {
      const tileGroup = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: '#253143',
        roughness: 0.32,
        metalness: 0.55,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      tileGroup.add(body);

      const faceMat = new THREE.MeshStandardMaterial({
        map: makeTileTexture(THREE, num),
        roughness: 0.4,
        metalness: 0.25,
      });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.185;
      tileGroup.add(face);

      const rimMat = new THREE.MeshStandardMaterial({
        color: '#eab308',
        emissive: '#eab308',
        emissiveIntensity: 0.65,
      });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = -0.15;
      tileGroup.add(rim);

      tileGroup.position.set(0, 0.54, 0);
      boardGroup.add(tileGroup);
      tiles[num] = { group: tileGroup, rimMat, curX: 0, curZ: 0, init: false };
    }

    // Side-by-side 3D Dominance Comparison Towers (A*(h1) vs A*(h2) expanded nodes)
    const compBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.24, 3.2),
      new THREE.MeshStandardMaterial({ color: '#111824', roughness: 0.75, metalness: 0.25 })
    );
    compBase.position.set(4.15, 0.12, 0);
    compBase.receiveShadow = true;
    group.add(compBase);

    const towerGeo = new THREE.BoxGeometry(0.92, 1, 0.92);
    const towerH1Mat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#ca8a04',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const towerH1 = new THREE.Mesh(towerGeo, towerH1Mat);
    towerH1.position.set(3.45, 0.74, 0);
    towerH1.castShadow = true;
    group.add(towerH1);

    const towerH2Mat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    const towerH2 = new THREE.Mesh(towerGeo, towerH2Mat);
    towerH2.position.set(4.85, 0.74, 0);
    towerH2.castShadow = true;
    group.add(towerH2);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // BOARD + DOMINANCE', pos: [1.1, 8.6, 8.8], lookAt: [0.6, 0.9, 0] },
        { id: 'top', label: 'CAM 02 // TOP PUZZLE', pos: [-1.35, 9.2, 2.2], lookAt: [-1.35, 0.4, 0] },
      ],
      update: (dt, elapsed, st) => {
        const b = st.displayedBoard;
        const smooth = Math.min(1, dt * 13);

        for (let idx = 0; idx < 9; idx++) {
          const num = b[idx];
          if (num === 0) continue;
          const r = Math.floor(idx / 3);
          const c = idx % 3;
          const tx = (c - 1) * tilePitch;
          const tz = (r - 1) * tilePitch;
          const tObj = tiles[num];
          if (!tObj.init) {
            tObj.curX = tx;
            tObj.curZ = tz;
            tObj.init = true;
          } else {
            tObj.curX += (tx - tObj.curX) * smooth;
            tObj.curZ += (tz - tObj.curZ) * smooth;
          }
          const distMoving = Math.hypot(tx - tObj.curX, tz - tObj.curZ);
          const lift = Math.min(0.24, distMoving * 0.25);
          tObj.group.position.set(tObj.curX, 0.54 + lift, tObj.curZ);

          const inPlace = idx === num;
          tObj.rimMat.color.set(inPlace ? '#76b900' : '#eab308');
          tObj.rimMat.emissive.set(inPlace ? '#76b900' : '#d97706');
          tObj.rimMat.emissiveIntensity = inPlace ? 0.95 : 0.55;
        }

        const e1 = st.expH1 || 0;
        const e2 = st.expH2 || 0;
        const maxE = Math.max(10, e1, e2);
        const h1Bar = Math.max(0.2, (e1 / maxE) * 4.4);
        const h2Bar = Math.max(0.2, (e2 / maxE) * 4.4);

        towerH1.scale.set(1, h1Bar, 1);
        towerH1.position.set(3.45, 0.24 + h1Bar * 0.5, 0);
        towerH1Mat.emissiveIntensity = st.activeHeuristic === 'h1' ? 0.95 : 0.35;

        towerH2.scale.set(1, h2Bar, 1);
        towerH2.position.set(4.85, 0.24 + h2Bar * 0.5, 0);
        towerH2Mat.emissiveIntensity = st.activeHeuristic === 'h2' ? 0.95 : 0.35;

        return [
          {
            x: -1.35,
            y: 1.4,
            z: -3.1,
            text: `8-PUZZLE // h1=${st.liveH1}  ≤  h2=${st.liveH2}`,
            color: st.liveH1 === 0 ? '#76b900' : '#38bdf8',
          },
          {
            x: 3.45,
            y: 0.45 + h1Bar,
            z: 0,
            text: `A*(h1): ${e1} NODES`,
            color: '#eab308',
          },
          {
            x: 4.85,
            y: 0.45 + h2Bar,
            z: 0,
            text: `A*(h2): ${e2} NODES`,
            color: '#76b900',
          },
        ];
      },
    };
  }, []);

  const expH1 = solverResult?.h1?.expanded ?? 0;
  const expH2 = solverResult?.h2?.expanded ?? 0;
  const optDepth = solverResult?.h2?.depth ?? -1;

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch4-2"
        setupScene={setupScene}
        simState={{
          displayedBoard,
          liveH1,
          liveH2,
          expH1,
          expH2,
          activeHeuristic,
        }}
        statusBadge="MOD 4.2 // 8-PUZZLE 3D & HEURISTIC DOMINANCE"
        telemetry={[
          { label: 'h1 (MISPLACED)', value: `${liveH1} TILES`, color: '#eab308' },
          { label: 'h2 (MANHATTAN)', value: `${liveH2} STEPS`, color: '#76b900' },
          {
            label: 'DOMINANCE CHECK',
            value: `h2(${liveH2}) ≥ h1(${liveH1}) [OK]`,
            color: '#38bdf8',
          },
          {
            label: 'EXPANDED h1 vs h2',
            value: `${expH1} vs ${expH2} NODES`,
            color: expH2 <= expH1 ? '#76b900' : '#f43f5e',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 4.2 // AIMA SEC 4.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 4.7–4.8 [PP. 105–107]
            </span>
          </div>
          <h2 className="slide-h1">8-Puzzle 3D: Heuristic h1 vs h2 &amp; Tính Thống trị</h2>
          <p className="slide-lead">
            Mục tiêu chuẩn AIMA là <strong>[0,1,2 / 3,4,5 / 6,7,8]</strong> (0 là ô trống ở góc trên trái). Hãy trượt ô thủ công hoặc chạy bộ giải A* thật ngay trên trình duyệt để so sánh số nút mở rộng giữa <strong>h1 (số ô sai vị trí)</strong> và <strong>h2 (tổng khoảng cách Manhattan)</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // BẢNG MẪU CÓ NGHIỆM (SOLVABLE PRESETS)</span>
            <span className="mono">d* = {optDepth >= 0 ? optDepth : '?'}</span>
          </div>
          <div className="mode-grid">
            {PUZZLE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`mode-btn ${presetId === p.id ? 'active' : ''}`}
                onClick={() => setPresetId(p.id)}
              >
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // ĐIỀU KHIỂN TRƯỢT Ô THỦ CÔNG (CLICK Ô KỀ 0)</span>
            <span className="mono">{isSolvedNow ? 'GOAL REACHED' : 'MANUAL / SOLVER'}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 40px)',
                gap: 3,
              }}
            >
              {displayedBoard.map((val, idx) => {
                const z = displayedBoard.indexOf(0);
                const movable =
                  val !== 0 &&
                  Math.abs(Math.floor(z / 3) - Math.floor(idx / 3)) + Math.abs((z % 3) - (idx % 3)) === 1;
                const inPlace = val !== 0 && val === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!movable}
                    onClick={() => slideTileAt(idx)}
                    className="mode-btn mono"
                    style={{
                      width: 40,
                      height: 36,
                      padding: 0,
                      justifyContent: 'center',
                      borderLeftWidth: 2,
                      borderLeftColor:
                        val === 0 ? 'transparent' : inPlace ? 'var(--nv-green)' : 'var(--nv-amber)',
                      opacity: val === 0 ? 0.25 : movable ? 1 : 0.72,
                      cursor: movable ? 'pointer' : 'default',
                    }}
                  >
                    {val === 0 ? '·' : val}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                <button type="button" className="mode-btn mono" onClick={() => slideBlankDir(-1, 0)}>
                  TRỐNG LÊN
                </button>
              </div>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                <button type="button" className="mode-btn mono" onClick={() => slideBlankDir(0, -1)}>
                  TRÁI
                </button>
                <button type="button" className="mode-btn mono" onClick={() => slideBlankDir(1, 0)}>
                  XUỐNG
                </button>
                <button type="button" className="mode-btn mono" onClick={() => slideBlankDir(0, 1)}>
                  PHẢI
                </button>
              </div>
            </div>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>03 // BỘ GIẢI A* THẬT TRÊN TRÌNH DUYỆT (h1 vs h2)</span>
            <span className="mono">
              STEP {playIdx}/{Math.max(0, activeFrames.length - 1)}
            </span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${activeHeuristic === 'h2' ? 'active' : ''}`}
              onClick={() => {
                setActiveHeuristic('h2');
                setPlayIdx(0);
                setAutoPlay(false);
              }}
            >
              A* (h2 Manhattan: {expH2} nút)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${activeHeuristic === 'h1' ? 'active' : ''}`}
              onClick={() => {
                setActiveHeuristic('h1');
                setPlayIdx(0);
                setAutoPlay(false);
              }}
            >
              A* (h1 Misplaced: {expH1} nút)
            </button>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${viewTraceMode === 'path' ? 'active' : ''}`}
              onClick={() => {
                setViewTraceMode('path');
                setPlayIdx(0);
                setAutoPlay(false);
              }}
            >
              Xem đường nghiệm tối ưu
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${viewTraceMode === 'expanded' ? 'active' : ''}`}
              onClick={() => {
                setViewTraceMode('expanded');
                setPlayIdx(0);
                setAutoPlay(false);
              }}
            >
              Xem vết mở rộng A* ({activeFrames.length} bước)
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setAutoPlay(false);
                setPlayIdx((i) => Math.max(0, i - 1));
              }}
            >
              LÙI -1
            </nve-button>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setAutoPlay(false);
                setPlayIdx((i) => Math.min(Math.max(0, activeFrames.length - 1), i + 1));
              }}
            >
              BƯỚC +1
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                if (playIdx >= activeFrames.length - 1) setPlayIdx(0);
                setAutoPlay((p) => !p);
              }}
            >
              {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setAutoPlay(false);
                setPlayIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${isSolvedNow ? 'green' : 'cyan'}`}>
          <strong className="mono">LIVE STATE // </strong>
          {currentFrame
            ? `g = ${currentFrame.g}, h1 = ${currentFrame.h1}, h2 = ${currentFrame.h2}, f(${activeHeuristic}) = ${currentFrame.f}. ${
                isSolvedNow
                  ? `ĐẠT ĐÍCH ở độ sâu tối ưu d* = ${optDepth}!`
                  : `So sánh thống trị: A*(h2) mở rộng ${expH2} nút ≤ A*(h1) mở rộng ${expH1} nút.`
              }`
            : 'Sẵn sàng chạy A*.'}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Vì <strong>h2(n) ≥ h1(n)</strong> với mọi trạng thái n và cả hai đều Admissible (sinh từ bài toán nới lỏng bỏ ràng buộc "ô đích trống" cho h2 và bỏ cả hai ràng buộc cho h1), ta nói <strong>h2 thống trị (dominates) h1</strong>: A* dùng h2 không bao giờ mở rộng nhiều nút hơn h1 (trừ trường hợp phá hòa tại f = C*).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 4.3 — ĐỊA HÌNH TRẠNG THÁI 3D: HILL CLIMBING & CÁC BẪY CỰC TRỊ
// ============================================================================

const HC_ZONES = [
  {
    id: 'local',
    label: 'SƯỜN ĐỈNH CỤC BỘ',
    x: -6.1,
    z: 1.9,
    hint: 'Leo lên Local Max (3.05) rồi kẹt cứng nếu chỉ dùng Steepest-Ascent.',
  },
  {
    id: 'plateau',
    label: 'CAO NGUYÊN PHẲNG',
    x: 0.1,
    z: -0.2,
    hint: 'Mọi lân cận đều bằng 1.550: Steepest-Ascent dừng ngay; Sideways Moves băng qua vai để lên Global Max (4.90)!',
  },
  {
    id: 'global',
    label: 'SƯỜN ĐỈNH TOÀN CỤC',
    x: 2.35,
    z: -2.15,
    hint: 'Nằm trong lưu vực hút của Global Max (4.90), leo thẳng tới đích.',
  },
];

const HC_MODES = [
  { id: 'steepest', label: 'STEEPEST-ASCENT' },
  { id: 'sideways', label: 'ALLOW SIDEWAYS (≤ 100)' },
  { id: 'restart', label: 'RANDOM-RESTART' },
];

const HC_STEP_RAD = 0.45;

function createInitialHCState(zoneId) {
  const z = HC_ZONES.find((item) => item.id === zoneId) || HC_ZONES[0];
  const h = landscapeHeight(z.x, z.z);
  return {
    x: z.x,
    z: z.z,
    h,
    step: 0,
    sidewaysUsed: 0,
    restarts: 0,
    status: 'running', // 'running' | 'stuck_local' | 'stuck_plateau' | 'global'
    trail: [{ x: z.x, z: z.z, h }],
    visitedKeys: [`${Math.round(z.x * 5)},${Math.round(z.z * 5)}`],
    note: `Khởi tạo tại ${z.label} (${z.x.toFixed(1)}, ${z.z.toFixed(1)}), h = ${h.toFixed(3)}.`,
  };
}

function Lesson4_3() {
  const [zoneId, setZoneId] = useState('plateau');
  const [hcMode, setHcMode] = useState('steepest');
  const [sim, setSim] = useState(() => createInitialHCState('plateau'));
  const [autoPlay, setAutoPlay] = useState(false);

  const resetSim = useCallback((nextZone = zoneId) => {
    setAutoPlay(false);
    setSim(createInitialHCState(nextZone));
  }, [zoneId]);

  const stepHillClimbing = useCallback(() => {
    setSim((prev) => {
      if (prev.status === 'global') return prev;
      if ((prev.status === 'stuck_local' || prev.status === 'stuck_plateau') && hcMode !== 'restart') {
        return prev;
      }

      const curH = landscapeHeight(prev.x, prev.z);
      let best = null;
      let bestH = -Infinity;
      const equalUnvisited = [];
      const visitedSet = new Set(prev.visitedKeys);

      for (const [dx, dz] of DIRS_8) {
        const [nx, nz] = clampLandscape(prev.x + dx * HC_STEP_RAD, prev.z + dz * HC_STEP_RAD);
        const nh = landscapeHeight(nx, nz);
        if (nh > bestH + 1e-6) {
          bestH = nh;
          best = { x: nx, z: nz, h: nh };
        }
        if (Math.abs(nh - curH) <= 1e-6) {
          const k = `${Math.round(nx * 5)},${Math.round(nz * 5)}`;
          if (!visitedSet.has(k)) {
            equalUnvisited.push({ x: nx, z: nz, h: nh, k });
          }
        }
      }

      // Case 1: Strictly higher neighbor exists
      if (best && bestH > curH + 1e-4) {
        const k = `${Math.round(best.x * 5)},${Math.round(best.z * 5)}`;
        const reachedGlobal = bestH >= 4.83;
        return {
          ...prev,
          x: best.x,
          z: best.z,
          h: bestH,
          step: prev.step + 1,
          sidewaysUsed: 0,
          status: reachedGlobal ? 'global' : 'running',
          trail: [...prev.trail.slice(-59), { x: best.x, z: best.z, h: bestH }],
          visitedKeys: [...prev.visitedKeys, k],
          note: reachedGlobal
            ? `ĐẠT ĐỈNH TOÀN CỤC (Global Maximum): h = ${bestH.toFixed(3)} sau ${prev.step + 1} bước (${prev.restarts} lần restart).`
            : `Leo lên dốc nhất: h = ${curH.toFixed(3)} → ${bestH.toFixed(3)} (+${(bestH - curH).toFixed(3)}).`,
        };
      }

      // Check if we are already on Global Max peak
      if (curH >= 4.75) {
        return {
          ...prev,
          status: 'global',
          note: `ĐẠT ĐỈNH TOÀN CỤC (Global Maximum): h = ${curH.toFixed(3)} sau ${prev.step} bước.`,
        };
      }

      // Case 2: Sideways move allowed on flat plateau / shoulder
      const onFlatPlateau = equalUnvisited.length > 0 || Math.abs(curH - 1.55) < 0.02;
      if (hcMode === 'sideways' && equalUnvisited.length > 0 && prev.sidewaysUsed < 100) {
        const chosen = equalUnvisited[Math.floor(Math.random() * equalUnvisited.length)];
        return {
          ...prev,
          x: chosen.x,
          z: chosen.z,
          h: chosen.h,
          step: prev.step + 1,
          sidewaysUsed: prev.sidewaysUsed + 1,
          status: 'running',
          trail: [...prev.trail.slice(-59), { x: chosen.x, z: chosen.z, h: chosen.h }],
          visitedKeys: [...prev.visitedKeys, chosen.k],
          note: `Đi ngang (Sideways #${prev.sidewaysUsed + 1}/100) trên vai cao nguyên: h = ${chosen.h.toFixed(3)} tại (${chosen.x.toFixed(2)}, ${chosen.z.toFixed(2)}).`,
        };
      }

      // Case 3: Random-Restart when trapped!
      if (hcMode === 'restart') {
        const rx = -6.8 + Math.random() * 13.6;
        const rz = -4.6 + Math.random() * 9.2;
        const rh = landscapeHeight(rx, rz);
        const rk = `${Math.round(rx * 5)},${Math.round(rz * 5)}`;
        return {
          ...prev,
          x: rx,
          z: rz,
          h: rh,
          step: prev.step + 1,
          sidewaysUsed: 0,
          restarts: prev.restarts + 1,
          status: rh >= 4.83 ? 'global' : 'running',
          trail: [{ x: rx, z: rz, h: rh }],
          visitedKeys: [rk],
          note: `Kẹt tại h = ${curH.toFixed(3)} → RANDOM-RESTART #${prev.restarts + 1} tới tọa độ mới (${rx.toFixed(2)}, ${rz.toFixed(2)}), h = ${rh.toFixed(3)}.`,
        };
      }

      // Case 4: Trapped!
      const trapType = onFlatPlateau ? 'stuck_plateau' : 'stuck_local';
      return {
        ...prev,
        status: trapType,
        note:
          trapType === 'stuck_plateau'
            ? `KẸT TRÊN CAO NGUYÊN PHẲNG (Plateau): mọi lân cận đều có h ≤ ${curH.toFixed(3)}! Bật "Allow Sideways" để băng qua vai.`
            : `KẸT TẠI CỰC ĐẠI CỤC BỘ (Local Maximum): h = ${curH.toFixed(3)} < Global Max 4.900! Mọi lân cận đều thấp hơn.`,
      };
    });
  }, [hcMode]);

  useEffect(() => {
    if (!autoPlay) return;
    if (
      sim.status === 'global' ||
      ((sim.status === 'stuck_local' || sim.status === 'stuck_plateau') && hcMode !== 'restart')
    ) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(stepHillClimbing, 320);
    return () => clearTimeout(id);
  }, [autoPlay, sim, hcMode, stepHillClimbing]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);
    buildLandscapeTerrain(THREE, group);

    // Climber Probe
    const probeGroup = new THREE.Group();
    const probeMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.5,
    });
    const probeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), probeMat);
    probeSphere.castShadow = true;
    probeGroup.add(probeSphere);

    const probeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.045, 10, 24),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38bdf8',
        emissiveIntensity: 0.7,
      })
    );
    probeRing.rotation.x = Math.PI / 2;
    probeGroup.add(probeRing);
    group.add(probeGroup);

    // 8 Pre-allocated Neighbor Sensor Discs (visualizes local neighborhood horizon)
    const sensorDots = [];
    const sensorGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#64748b',
        emissive: '#000000',
        emissiveIntensity: 0.4,
      });
      const m = new THREE.Mesh(sensorGeo, mat);
      group.add(m);
      sensorDots.push({ mesh: m, mat });
    }

    // Pre-allocated Trail Sphere Pool (60 nodes)
    const trailPool = [];
    const trailGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const trailMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.65,
    });
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(trailGeo, trailMat);
      m.visible = false;
      group.add(m);
      trailPool.push(m);
    }

    let curX = -6.1;
    let curZ = 1.9;
    let init = false;

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // LANDSCAPE 3D', pos: [0.2, 10.6, 13.4], lookAt: [0, 1.8, 0] },
        { id: 'side', label: 'CAM 02 // PROFILE VIEW', pos: [-0.2, 5.4, 15.8], lookAt: [0, 2.0, 0] },
      ],
      update: (dt, elapsed, st) => {
        const s = st.sim;
        const smooth = Math.min(1, dt * 11);
        if (!init || Math.hypot(s.x - curX, s.z - curZ) > 3.2) {
          curX = s.x;
          curZ = s.z;
          init = true;
        } else {
          curX += (s.x - curX) * smooth;
          curZ += (s.z - curZ) * smooth;
        }
        const curY = landscapeHeight(curX, curZ);
        probeGroup.position.set(curX, curY + 0.36, curZ);
        probeRing.rotation.z = elapsed * 1.8;

        const probeCol =
          s.status === 'global'
            ? '#76b900'
            : s.status === 'stuck_local' || s.status === 'stuck_plateau'
            ? '#f43f5e'
            : '#38bdf8';
        probeMat.color.set(probeCol);
        probeMat.emissive.set(probeCol);

        // Update 8 neighbor sensors around exact sim (s.x, s.z)
        const baseH = landscapeHeight(s.x, s.z);
        for (let i = 0; i < 8; i++) {
          const [dx, dz] = DIRS_8[i];
          const [nx, nz] = clampLandscape(s.x + dx * HC_STEP_RAD, s.z + dz * HC_STEP_RAD);
          const nh = landscapeHeight(nx, nz);
          const dot = sensorDots[i];
          dot.mesh.position.set(nx, nh + 0.08, nz);
          if (nh > baseH + 1e-4) {
            dot.mat.color.set('#76b900');
            dot.mat.emissive.set('#76b900');
            dot.mat.emissiveIntensity = 0.9;
          } else if (Math.abs(nh - baseH) <= 1e-4) {
            dot.mat.color.set('#38bdf8');
            dot.mat.emissive.set('#0284c7');
            dot.mat.emissiveIntensity = 0.7;
          } else {
            dot.mat.color.set('#475569');
            dot.mat.emissive.set('#000000');
            dot.mat.emissiveIntensity = 0;
          }
        }

        // Update trail markers
        const tr = s.trail || [];
        for (let i = 0; i < trailPool.length; i++) {
          const m = trailPool[i];
          if (i < tr.length) {
            m.visible = true;
            m.position.set(tr[i].x, tr[i].h + 0.14, tr[i].z);
          } else {
            m.visible = false;
          }
        }

        return [
          { x: -4.5, y: 4.15, z: 0.8, text: 'LOCAL MAX (3.05)', color: '#eab308' },
          { x: 0.2, y: 2.6, z: -0.2, text: 'SHOULDER PLATEAU (1.55)', color: '#38bdf8' },
          { x: 4.4, y: 5.95, z: -0.4, text: 'GLOBAL MAX (4.90)', color: '#76b900' },
          {
            x: curX,
            y: curY + 1.05,
            z: curZ,
            text:
              s.status === 'global'
                ? `AGENT // GLOBAL MAX (${s.h.toFixed(2)})`
                : s.status === 'stuck_local'
                ? `STUCK // LOCAL MAX (${s.h.toFixed(2)})`
                : s.status === 'stuck_plateau'
                ? `STUCK // PLATEAU (${s.h.toFixed(2)})`
                : `AGENT h=${s.h.toFixed(2)}`,
            color: probeCol,
          },
        ];
      },
    };
  }, []);

  const statusLabel =
    sim.status === 'global'
      ? 'GLOBAL MAX'
      : sim.status === 'stuck_local'
      ? 'TRAPPED: LOCAL MAX'
      : sim.status === 'stuck_plateau'
      ? 'TRAPPED: PLATEAU'
      : 'CLIMBING';

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch4-3"
        setupScene={setupScene}
        simState={{ sim }}
        statusBadge="MOD 4.3 // STATE-SPACE LANDSCAPE & HILL CLIMBING"
        telemetry={[
          {
            label: 'ELEVATION h(x,z)',
            value: `${sim.h.toFixed(3)} / 4.900`,
            color: sim.status === 'global' ? '#76b900' : '#38bdf8',
          },
          {
            label: 'AGENT STATUS',
            value: statusLabel,
            color:
              sim.status === 'global'
                ? '#76b900'
                : sim.status.startsWith('stuck')
                ? '#f43f5e'
                : '#eab308',
          },
          { label: 'STEPS / SIDEWAYS', value: `${sim.step} · SW:${sim.sidewaysUsed}` },
          { label: 'RANDOM RESTARTS', value: `${sim.restarts} RUNS`, color: '#a78bfa' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 4.3 // AIMA SEC 4.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 4.10–4.11 [PP. 110–114]
            </span>
          </div>
          <h2 className="slide-h1">Địa hình Trạng thái 3D: Hill Climbing &amp; Các Bẫy Cực trị</h2>
          <p className="slide-lead">
            Hill Climbing chỉ quan sát 8 lân cận trực tiếp xung quanh vị trí hiện tại (8 đĩa cảm biến: xanh lá = đi lên, xanh dương = đi ngang, xám = đi xuống) và dùng bộ nhớ hằng số O(1). Hãy thử khởi phát từ <strong>Cao nguyên phẳng</strong> hoặc <strong>Sườn đỉnh cục bộ</strong> để kiểm chứng ba biến thể.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // VÙNG KHỞI PHÁT TRÊN ĐỊA HÌNH 3D</span>
          </div>
          <div className="mode-grid">
            {HC_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                className={`mode-btn ${zoneId === z.id ? 'active' : ''}`}
                onClick={() => {
                  setZoneId(z.id);
                  resetSim(z.id);
                }}
              >
                {z.label}
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // BIẾN THỂ HILL CLIMBING</span>
          </div>
          <div className="mode-grid">
            {HC_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`mode-btn cyan ${hcMode === m.id ? 'active' : ''}`}
                onClick={() => {
                  setHcMode(m.id);
                  setAutoPlay(false);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button interaction="emphasis" size="sm" onClick={stepHillClimbing}>
              BƯỚC +1
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => setAutoPlay((p) => !p)}
            >
              {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => resetSim(zoneId)}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div
          className={`info-card ${
            sim.status === 'global'
              ? 'green'
              : sim.status.startsWith('stuck')
              ? 'rose'
              : 'cyan'
          }`}
        >
          <strong className="mono">TRACE // </strong>
          {sim.note}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NUMBERS (AIMA 8-QUEENS) // </strong>
          Steepest-Ascent thuần kẹt tới <strong>86%</strong> (chỉ giải 14%). Khi bật <strong>Sideways Moves</strong> (giới hạn 100 bước đi ngang để tránh lặp vô hạn trên flat local maximum), tỷ lệ giải vọt lên <strong>94%</strong>. Với <strong>Random-Restart</strong>, số lần khởi động kỳ vọng là <strong>1/p</strong> (đầy đủ với xác suất tiến tới 1).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 4.4 — SIMULATED ANNEALING 3D (NHIỆT ĐỘ T & XÁC SUẤT e^(ΔE/T))
// ============================================================================

function createInitialSA(T0) {
  const x = -4.5;
  const z = 0.8;
  const E = landscapeHeight(x, z);
  return {
    x,
    z,
    E,
    T: T0,
    step: 0,
    bestE: E,
    bestPos: [x, z],
    downhillAccepts: 0,
    proposal: null, // { nx, nz, nextE, dE, prob, roll, outcome: 'uphill' | 'downhill_accept' | 'reject' }
    trail: [{ x, z, h: E }],
    note: `Bắt đầu ngay trên bẫy Local Maximum (-4.5, 0.8), E = ${E.toFixed(3)}, T = ${T0.toFixed(2)}.`,
  };
}

function Lesson4_4() {
  const [T0, setT0] = useState(3.4);
  const [alpha, setAlpha] = useState(0.96);
  const [sim, setSim] = useState(() => createInitialSA(3.4));
  const [autoPlay, setAutoPlay] = useState(false);

  const resetSA = useCallback(
    (nextT0 = T0) => {
      setAutoPlay(false);
      setSim(createInitialSA(nextT0));
    },
    [T0]
  );

  const stepSA = useCallback(() => {
    setSim((prev) => {
      if (prev.T <= 0.015) {
        return {
          ...prev,
          note: `Hệ đã nguội hoàn toàn (T = ${prev.T.toFixed(3)}). Năng lượng hiện tại E = ${prev.E.toFixed(3)}, tốt nhất đạt được = ${prev.bestE.toFixed(3)}.`,
        };
      }

      const ang = Math.random() * Math.PI * 2;
      const rad = 0.45 + Math.min(2.7, prev.T * 0.82) * (0.35 + 0.65 * Math.random());
      const [nx, nz] = clampLandscape(prev.x + Math.cos(ang) * rad, prev.z + Math.sin(ang) * rad);
      const nextE = landscapeHeight(nx, nz);
      const dE = nextE - prev.E;

      let prob = 1.0;
      const roll = Math.random();
      let outcome = 'uphill';
      let accepted = true;

      if (dE <= 0) {
        prob = Math.exp(dE / Math.max(0.001, prev.T));
        if (roll < prob) {
          outcome = 'downhill_accept';
          accepted = true;
        } else {
          outcome = 'reject';
          accepted = false;
        }
      }

      const x = accepted ? nx : prev.x;
      const z = accepted ? nz : prev.z;
      const E = accepted ? nextE : prev.E;
      const nextT = Math.max(0.01, prev.T * alpha);
      const bestE = Math.max(prev.bestE, E);
      const bestPos = E > prev.bestE ? [x, z] : prev.bestPos;
      const downhillAccepts = prev.downhillAccepts + (outcome === 'downhill_accept' ? 1 : 0);
      const trail = accepted ? [...prev.trail.slice(-79), { x, z, h: E }] : prev.trail;

      const note =
        outcome === 'uphill'
          ? `Bước ${prev.step + 1}: ΔE = +${dE.toFixed(3)} → CHẤP NHẬN LÊN DỐC (P = 1.00). E = ${E.toFixed(3)}.`
          : outcome === 'downhill_accept'
          ? `Bước ${prev.step + 1}: ΔE = ${dE.toFixed(3)}, P = exp(ΔE/T) = ${(prob * 100).toFixed(1)}% (u=${(roll * 100).toFixed(1)}%) → CHẤP NHẬN ĐI XUỐNG ĐỂ THOÁT BẪY!`
          : `Bước ${prev.step + 1}: ΔE = ${dE.toFixed(3)}, P = ${(prob * 100).toFixed(1)}% (u=${(roll * 100).toFixed(1)}%) → TỪ CHỐI bước xấu, giữ vị trí.`;

      return {
        x,
        z,
        E,
        T: nextT,
        step: prev.step + 1,
        bestE,
        bestPos,
        downhillAccepts,
        proposal: { nx, nz, nextE, dE, prob, roll, outcome, fromX: prev.x, fromZ: prev.z, fromE: prev.E },
        trail,
        note,
      };
    });
  }, [alpha]);

  useEffect(() => {
    if (!autoPlay) return;
    if (sim.T <= 0.015 || (sim.E >= 4.78 && sim.T < 0.25)) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(stepSA, 150);
    return () => clearTimeout(id);
  }, [autoPlay, sim, stepSA]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);
    buildLandscapeTerrain(THREE, group);

    // Thermal Probe (glows orange when hot, cyan when cooled)
    const probeGroup = new THREE.Group();
    const probeMat = new THREE.MeshStandardMaterial({
      color: '#ff5a1f',
      emissive: '#ff5a1f',
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.4,
    });
    const probeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 22), probeMat);
    probeSphere.castShadow = true;
    probeGroup.add(probeSphere);

    const haloMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#f97316',
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.72,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 10, 28), haloMat);
    halo.rotation.x = Math.PI / 2;
    probeGroup.add(halo);
    group.add(probeGroup);

    // Candidate proposal ghost sphere + proposal beam
    const candMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#eab308',
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.65,
    });
    const candSphere = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), candMat);
    candSphere.visible = false;
    group.add(candSphere);

    const beamMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#f97316',
      emissiveIntensity: 0.9,
    });
    const proposalBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8), beamMat);
    proposalBeam.visible = false;
    group.add(proposalBeam);

    // Pre-allocated Trail Pool (80 nodes)
    const trailPool = [];
    const trailGeo = new THREE.SphereGeometry(0.095, 8, 8);
    const trailMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#ea580c',
      emissiveIntensity: 0.55,
    });
    for (let i = 0; i < 80; i++) {
      const m = new THREE.Mesh(trailGeo, trailMat);
      m.visible = false;
      group.add(m);
      trailPool.push(m);
    }

    // Scratch math objects (ZERO allocations in update!)
    const hotCol = new THREE.Color('#ff5a1f');
    const warmCol = new THREE.Color('#eab308');
    const coldCol = new THREE.Color('#38bdf8');
    const tmpCol = new THREE.Color();
    const tmpV1 = new THREE.Vector3();
    const tmpV2 = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const tmpQuat = new THREE.Quaternion();

    let curX = -4.5;
    let curZ = 0.8;
    let init = false;

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // THERMAL LANDSCAPE', pos: [0.2, 10.8, 13.5], lookAt: [0, 1.8, 0] },
        { id: 'valley', label: 'CAM 02 // ESCAPE VALLEY', pos: [-3.2, 6.2, 11.4], lookAt: [-0.5, 2.0, 0.2] },
      ],
      update: (dt, elapsed, st) => {
        const s = st.sim;
        const smooth = Math.min(1, dt * 12);
        if (!init) {
          curX = s.x;
          curZ = s.z;
          init = true;
        } else {
          curX += (s.x - curX) * smooth;
          curZ += (s.z - curZ) * smooth;
        }
        const curY = landscapeHeight(curX, curZ);
        probeGroup.position.set(curX, curY + 0.38, curZ);

        // Temperature-mapped color: hot orange -> amber -> cold cyan
        const heatNorm = Math.max(0, Math.min(1, s.T / 3.8));
        if (heatNorm > 0.45) {
          tmpCol.copy(warmCol).lerp(hotCol, (heatNorm - 0.45) / 0.55);
        } else {
          tmpCol.copy(coldCol).lerp(warmCol, heatNorm / 0.45);
        }
        probeMat.color.copy(tmpCol);
        probeMat.emissive.copy(tmpCol);
        probeMat.emissiveIntensity = 0.7 + heatNorm * 0.9;
        haloMat.color.copy(tmpCol);
        haloMat.emissive.copy(tmpCol);
        halo.scale.setScalar(0.85 + heatNorm * 0.55 + Math.sin(elapsed * (2 + heatNorm * 7)) * 0.06);

        // Candidate proposal visualization
        if (s.proposal) {
          const p = s.proposal;
          candSphere.visible = true;
          candSphere.position.set(p.nx, p.nextE + 0.25, p.nz);
          const pCol =
            p.outcome === 'uphill'
              ? '#76b900'
              : p.outcome === 'downhill_accept'
              ? '#f97316'
              : '#f43f5e';
          candMat.color.set(pCol);
          candMat.emissive.set(pCol);
          beamMat.color.set(pCol);
          beamMat.emissive.set(pCol);
          orientBeamBetween(
            proposalBeam,
            p.fromX,
            p.fromE + 0.35,
            p.fromZ,
            p.nx,
            p.nextE + 0.25,
            p.nz,
            tmpV1,
            tmpV2,
            tmpDir,
            upAxis,
            tmpQuat
          );
        } else {
          candSphere.visible = false;
          proposalBeam.visible = false;
        }

        // Trail pool
        const tr = s.trail || [];
        for (let i = 0; i < trailPool.length; i++) {
          const m = trailPool[i];
          if (i < tr.length) {
            m.visible = true;
            m.position.set(tr[i].x, tr[i].h + 0.12, tr[i].z);
          } else {
            m.visible = false;
          }
        }

        return [
          { x: -4.5, y: 4.15, z: 0.8, text: 'LOCAL MAX TRAP (3.05)', color: '#eab308' },
          { x: 4.4, y: 5.95, z: -0.4, text: 'GLOBAL MAX TARGET (4.90)', color: '#76b900' },
          {
            x: curX,
            y: curY + 1.15,
            z: curZ,
            text: `PROBE // T=${s.T.toFixed(2)}  E=${s.E.toFixed(2)}`,
            color: heatNorm > 0.35 ? '#f97316' : '#38bdf8',
          },
        ];
      },
    };
  }, []);

  const lastP = sim.proposal;

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch4-4"
        setupScene={setupScene}
        simState={{ sim }}
        statusBadge="MOD 4.4 // SIMULATED ANNEALING 3D"
        telemetry={[
          {
            label: 'TEMPERATURE T',
            value: sim.T.toFixed(3),
            color: sim.T > 1.2 ? '#f97316' : '#38bdf8',
          },
          {
            label: 'CURRENT / BEST E',
            value: `${sim.E.toFixed(2)} / ${sim.bestE.toFixed(2)}`,
            color: sim.bestE >= 4.6 ? '#76b900' : '#eab308',
          },
          {
            label: 'LAST ΔE & P(ACCEPT)',
            value: lastP ? `ΔE=${lastP.dE.toFixed(2)} · P=${(lastP.prob * 100).toFixed(0)}%` : 'STANDBY',
            color:
              lastP?.outcome === 'uphill'
                ? '#76b900'
                : lastP?.outcome === 'downhill_accept'
                ? '#f97316'
                : '#f43f5e',
          },
          {
            label: 'DOWNHILL ESCAPES',
            value: `${sim.downhillAccepts} MOVES`,
            color: '#f97316',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 4.4 // AIMA SEC 4.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 4.14 [PP. 115–116]
            </span>
          </div>
          <h2 className="slide-h1">Simulated Annealing 3D (Nhiệt độ T &amp; Xác suất e^(ΔE/T))</h2>
          <p className="slide-lead">
            Đầu dò nhiệt xuất phát ngay trên đỉnh bẫy <strong>Local Max (3.05)</strong>. Khi <strong>T cao</strong> (màu cam rực), xác suất <strong>P = exp(ΔE / T)</strong> cho phép đi xuống vượt thung lũng. Khi <strong>T hạ dần</strong> (chuyển xanh dương), hệ đóng băng trên đỉnh toàn cục. Thử kéo <strong>T₀ = 0.1</strong> để thấy SA suy biến thành Hill Climbing và bị kẹt cứng!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // NHIỆT ĐỘ KHỞI ĐẦU T₀</span>
            <span className="mono" style={{ color: T0 < 0.5 ? 'var(--nv-cyan)' : 'var(--nv-amber)' }}>
              T₀ = {T0.toFixed(1)} {T0 <= 0.2 ? '[≈ HILL CLIMBING]' : '[HIGH THERMAL]'}
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={5.0}
            step={0.1}
            value={T0}
            onChange={(e) => {
              const v = Number(e.target.value);
              setT0(v);
              resetSA(v);
            }}
            className="range-control"
          />

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // HỆ SỐ LÀM NGUỘI α (T ← α · T)</span>
            <span className="mono">α = {alpha.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.85}
            max={0.99}
            step={0.01}
            value={alpha}
            onChange={(e) => setAlpha(Number(e.target.value))}
            className="range-control"
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button interaction="emphasis" size="sm" onClick={stepSA}>
              BƯỚC +1
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => setAutoPlay((p) => !p)}
            >
              {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => resetSA(T0)}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div
          className={`info-card ${
            lastP?.outcome === 'uphill'
              ? 'green'
              : lastP?.outcome === 'downhill_accept'
              ? 'amber'
              : lastP?.outcome === 'reject'
              ? 'rose'
              : 'cyan'
          }`}
        >
          <strong className="mono">METROPOLIS // </strong>
          {sim.note}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>PHÂN TÍCH XÁC SUẤT CHẤP NHẬN BƯỚC XẤU (ΔE &lt; 0)</span>
            <span className="mono">T = {sim.T.toFixed(2)}</span>
          </div>
          <div className="mono" style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[-0.3, -0.8, -1.5].map((sampleDE) => {
              const p = Math.exp(sampleDE / Math.max(0.001, sim.T));
              return (
                <div
                  key={sampleDE}
                  style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)' }}
                >
                  <span>ΔE = {sampleDE.toFixed(1)}</span>
                  <span style={{ color: p > 0.3 ? 'var(--nv-amber)' : 'var(--nv-cyan)' }}>
                    P = exp({sampleDE.toFixed(1)}/{sim.T.toFixed(2)}) = {(p * 100).toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">EXAM NOTE // </strong>
          Nếu lịch làm nguội <strong>schedule[t]</strong> hạ T đủ chậm, Simulated Annealing tìm ra <strong>Global Optimum với xác suất tiến tới 1</strong>. Khi <strong>T = 0</strong>, P = 0 với mọi ΔE &lt; 0 nên SA trở thành First-Choice Hill Climbing (Bài tập 4.11).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 4.5 — LOCAL BEAM SEARCH & GENETIC ALGORITHM (N-QUEENS 3D)
// ============================================================================

const BEAM_COLORS = ['#76b900', '#38bdf8', '#eab308', '#a78bfa', '#f97316'];

function initBeamState(k) {
  // Spawn k diverse starting points across the terrain (one near local, others scattered)
  const seeds = [
    [-5.9, 1.8],
    [-1.0, -0.4],
    [1.6, 2.7],
    [2.1, -2.2],
    [-3.1, -3.1],
  ];
  const agents = [];
  for (let i = 0; i < k; i++) {
    const base = seeds[i % seeds.length];
    const [x, z] = clampLandscape(
      base[0] + (Math.random() - 0.5) * 0.9,
      base[1] + (Math.random() - 0.5) * 0.9
    );
    agents.push({ x, z, h: landscapeHeight(x, z), fromX: x, fromZ: z, fromH: landscapeHeight(x, z), parentIdx: i });
  }
  agents.sort((a, b) => b.h - a.h);
  return {
    step: 0,
    agents,
    bestH: agents[0].h,
    sharedJumps: 0,
    note: `Khởi tạo ${k} luồng song song (k = ${k}). Đỉnh cao nhất hiện tại: h = ${agents[0].h.toFixed(3)}.`,
  };
}

function stepBeamSearch(prev, k, stochastic) {
  const candidates = [];
  const rad = 0.55;
  prev.agents.forEach((ag, parentIdx) => {
    // Include current state (prevents summit oscillation) + 8 neighbors for each beam state
    candidates.push({
      x: ag.x,
      z: ag.z,
      h: ag.h,
      fromX: ag.x,
      fromZ: ag.z,
      fromH: ag.h,
      parentIdx,
    });
    for (const [dx, dz] of DIRS_8) {
      const [nx, nz] = clampLandscape(ag.x + dx * rad, ag.z + dz * rad);
      const nh = landscapeHeight(nx, nz);
      candidates.push({
        x: nx,
        z: nz,
        h: nh,
        fromX: ag.x,
        fromZ: ag.z,
        fromH: ag.h,
        parentIdx,
      });
    }
  });

  // Deduplicate nearly identical successor coordinates, keeping highest value
  candidates.sort((a, b) => b.h - a.h);
  const unique = [];
  for (const c of candidates) {
    if (!unique.some((u) => Math.hypot(u.x - c.x, u.z - c.z) < 0.28)) {
      unique.push(c);
    }
  }

  let selected = [];
  if (!stochastic) {
    selected = unique.slice(0, k);
  } else {
    const pool = [...unique.slice(0, Math.min(unique.length, k * 6))];
    while (selected.length < k && pool.length > 0) {
      const weights = pool.map((c) => Math.exp(c.h * 1.15));
      const sumW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * sumW;
      let pickIdx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pickIdx = i;
          break;
        }
      }
      selected.push(pool.splice(pickIdx, 1)[0]);
    }
  }

  // Count how many distinct parents survived (information sharing!)
  const survivingParents = new Set(selected.map((s) => s.parentIdx));
  const eliminatedCount = Math.max(0, prev.agents.length - survivingParents.size);
  selected.sort((a, b) => b.h - a.h);

  const reachedGlobal = selected[0].h >= 4.82;
  return {
    step: prev.step + 1,
    agents: selected,
    bestH: Math.max(prev.bestH, selected[0].h),
    sharedJumps: prev.sharedJumps + eliminatedCount,
    note: reachedGlobal
      ? `Bước ${prev.step + 1}: ĐẠT GLOBAL MAX h = ${selected[0].h.toFixed(3)}! Tổng số luồng yếu bị thay thế qua chia sẻ thông tin: ${prev.sharedJumps + eliminatedCount}.`
      : eliminatedCount > 0
      ? `Bước ${prev.step + 1}: Chia sẻ thông tin! Loại ${eliminatedCount} luồng yếu, dồn toàn bộ k = ${k} luồng vào nhánh h = ${selected[0].h.toFixed(3)}.`
      : `Bước ${prev.step + 1}: Chọn top-${k} trạng thái kế tiếp tốt nhất (max h = ${selected[0].h.toFixed(3)}).`,
  };
}

// 6-Queens Genetic Algorithm helpers (12-board population, Max Fitness = 15)
const Q_N = 6;
const Q_MAX_FIT = (Q_N * (Q_N - 1)) / 2; // 15 pairs

function getAttackPairs6(board) {
  const pairs = [];
  for (let i = 0; i < Q_N; i++) {
    for (let j = i + 1; j < Q_N; j++) {
      if (board[i] === board[j] || Math.abs(board[i] - board[j]) === j - i) {
        pairs.push([i, j]);
      }
    }
  }
  return pairs;
}

function initGAPopulation() {
  const pop = [];
  for (let i = 0; i < 12; i++) {
    let b;
    let guard = 0;
    do {
      b = Array.from({ length: Q_N }, () => Math.floor(Math.random() * Q_N));
      guard++;
    } while (getAttackPairs6(b).length < 2 && guard < 15);
    pop.push(b);
  }
  const scored = pop.map((b) => {
    const conflicts = getAttackPairs6(b).length;
    return { board: b, conflicts, fitness: Q_MAX_FIT - conflicts };
  });
  scored.sort((a, b) => b.fitness - a.fitness);
  const avgFit = scored.reduce((s, x) => s + x.fitness, 0) / scored.length;
  return {
    gen: 0,
    population: scored,
    best: scored[0],
    avgFitness: avgFit,
    sampleOp: null,
    note: `Thế hệ 0: Quần thể 12 cá thể 6-Queens ngẫu nhiên. Tốt nhất: Fitness = ${scored[0].fitness}/${Q_MAX_FIT} (${scored[0].conflicts} xung đột).`,
  };
}

function stepGAPopulation(prev, mutationRate) {
  if (prev.best.conflicts === 0) return prev;
  const scored = prev.population;
  const minF = scored[scored.length - 1].fitness;
  const weights = scored.map((s) => Math.pow(s.fitness - minF + 0.65, 2));
  const totalW = weights.reduce((a, b) => a + b, 0);

  const selectParent = () => {
    let r = Math.random() * totalW;
    for (let i = 0; i < scored.length; i++) {
      r -= weights[i];
      if (r <= 0) return scored[i].board;
    }
    return scored[0].board;
  };

  // Preserve top-1 elite, generate 10 via Selection -> Crossover -> Mutation, plus 1 diversity immigrant when mutationRate > 0
  const nextBoards = [[...scored[0].board]];
  const seen = new Set([scored[0].board.join(',')]);
  let sampleOp = null;
  const targetCount = mutationRate > 0 ? 11 : 12;
  let tries = 0;

  while (nextBoards.length < targetCount && tries < 70) {
    tries++;
    const p1 = selectParent();
    const p2 = selectParent();
    const cut = 1 + Math.floor(Math.random() * (Q_N - 1));
    const child = [...p1.slice(0, cut), ...p2.slice(cut)];
    const mutatedCols = [];
    for (let col = 0; col < Q_N; col++) {
      if (Math.random() < mutationRate * 0.42) {
        child[col] = Math.floor(Math.random() * Q_N);
        mutatedCols.push(col);
      }
    }
    const key = child.join(',');
    if (!seen.has(key) || tries > 45) {
      seen.add(key);
      nextBoards.push(child);
      if (!sampleOp) {
        sampleOp = { p1: [...p1], p2: [...p2], cut, child: [...child], mutatedCols };
      }
    }
  }

  while (nextBoards.length < 12) {
    nextBoards.push(Array.from({ length: Q_N }, () => Math.floor(Math.random() * Q_N)));
  }

  const nextScored = nextBoards.map((b) => {
    const conflicts = getAttackPairs6(b).length;
    return { board: b, conflicts, fitness: Q_MAX_FIT - conflicts };
  });
  nextScored.sort((a, b) => b.fitness - a.fitness);
  const best = nextScored[0];
  const avgFit = nextScored.reduce((s, x) => s + x.fitness, 0) / nextScored.length;
  const gen = prev.gen + 1;

  return {
    gen,
    population: nextScored,
    best,
    avgFitness: avgFit,
    sampleOp,
    note:
      best.conflicts === 0
        ? `THẾ HỆ ${gen}: TÌM THẤY NGHIỆM 6-QUEENS HOÀN HẢO [${best.board.join('')}] — Conflicts = 0, Fitness = ${Q_MAX_FIT}/${Q_MAX_FIT}!`
        : `Thế hệ ${gen}: Lai ghép + Đột biến (rate=${Math.round(mutationRate * 100)}%) → Tốt nhất [${best.board.join('')}] còn ${best.conflicts} cặp tấn công (Fitness ${best.fitness}/${Q_MAX_FIT}).`,
  };
}

function build3DQueen(THREE) {
  const qGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.65,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.24, 8), bodyMat);
  base.position.y = 0.12;
  base.castShadow = true;
  qGroup.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 1.05, 8), bodyMat);
  shaft.position.y = 0.74;
  shaft.castShadow = true;
  qGroup.add(shaft);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), bodyMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.28;
  qGroup.add(collar);

  const crownMat = new THREE.MeshStandardMaterial({
    color: '#76b900',
    emissive: '#76b900',
    emissiveIntensity: 0.9,
  });
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crownMat);
  crown.position.y = 1.56;
  qGroup.add(crown);

  return { group: qGroup, bodyMat, crownMat };
}

function Lesson4_5() {
  const [subMode, setSubMode] = useState('ga'); // 'beam' | 'ga'
  // Beam state
  const [beamK, setBeamK] = useState(3);
  const [stochasticBeam, setStochasticBeam] = useState(false);
  const [beamSim, setBeamSim] = useState(() => initBeamState(3));
  // GA state
  const [mutationRate, setMutationRate] = useState(0.3);
  const [gaSim, setGaSim] = useState(() => initGAPopulation());

  const [autoPlay, setAutoPlay] = useState(false);

  const resetBeam = useCallback((nextK = beamK) => {
    setAutoPlay(false);
    setBeamSim(initBeamState(nextK));
  }, [beamK]);

  const resetGA = useCallback(() => {
    setAutoPlay(false);
    setGaSim(initGAPopulation());
  }, []);

  const stepActive = useCallback(() => {
    if (subMode === 'beam') {
      setBeamSim((prev) => stepBeamSearch(prev, beamK, stochasticBeam));
    } else {
      setGaSim((prev) => stepGAPopulation(prev, mutationRate));
    }
  }, [subMode, beamK, stochasticBeam, mutationRate]);

  const stepGA10 = useCallback(() => {
    setGaSim((prev) => {
      let cur = prev;
      for (let i = 0; i < 10; i++) {
        if (cur.best.conflicts === 0) break;
        cur = stepGAPopulation(cur, mutationRate);
      }
      return cur;
    });
  }, [mutationRate]);

  useEffect(() => {
    if (!autoPlay) return;
    if (subMode === 'beam' && beamSim.agents[0]?.h >= 4.82) {
      setAutoPlay(false);
      return;
    }
    if (subMode === 'ga' && gaSim.best.conflicts === 0) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(stepActive, subMode === 'beam' ? 420 : 120);
    return () => clearTimeout(id);
  }, [autoPlay, subMode, beamSim, gaSim, stepActive]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // ===== MODE A GROUP: LOCAL BEAM SEARCH ON 3D TERRAIN =====
    const beamGroup = buildLandscapeTerrain(THREE, group);
    const beamAgents3D = [];
    const transferBeams3D = [];
    const sphereGeo = new THREE.SphereGeometry(0.28, 18, 18);
    const ringGeo = new THREE.TorusGeometry(0.45, 0.04, 8, 24);
    const linkGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8);

    for (let i = 0; i < 5; i++) {
      const col = BEAM_COLORS[i];
      const agGroup = new THREE.Group();
      const sMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.9,
      });
      const sphere = new THREE.Mesh(sphereGeo, sMat);
      sphere.castShadow = true;
      agGroup.add(sphere);

      const rMesh = new THREE.Mesh(ringGeo, sMat);
      rMesh.rotation.x = Math.PI / 2;
      agGroup.add(rMesh);

      agGroup.visible = false;
      beamGroup.add(agGroup);
      beamAgents3D.push({ group: agGroup, x: 0, z: 0, init: false });

      const lMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0.72,
      });
      const lMesh = new THREE.Mesh(linkGeo, lMat);
      lMesh.visible = false;
      beamGroup.add(lMesh);
      transferBeams3D.push(lMesh);
    }

    // ===== MODE B GROUP: 6-QUEENS 3D CHESSBOARD & GENETIC ALGORITHM =====
    const gaGroup = new THREE.Group();
    group.add(gaGroup);

    const cellSize = 1.42;
    const boardSpan = cellSize * Q_N;

    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(boardSpan + 0.65, 0.34, boardSpan + 0.65),
      new THREE.MeshStandardMaterial({ color: '#141c28', roughness: 0.45, metalness: 0.6 })
    );
    boardFrame.position.y = 0.17;
    boardFrame.receiveShadow = true;
    gaGroup.add(boardFrame);

    const sqGeo = new THREE.BoxGeometry(cellSize - 0.04, 0.1, cellSize - 0.04);
    const darkSqMat = new THREE.MeshStandardMaterial({ color: '#101722', roughness: 0.75 });
    const lightSqMat = new THREE.MeshStandardMaterial({ color: '#223044', roughness: 0.65 });

    for (let r = 0; r < Q_N; r++) {
      for (let c = 0; c < Q_N; c++) {
        const sq = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? lightSqMat : darkSqMat);
        sq.position.set((c - 2.5) * cellSize, 0.37, (r - 2.5) * cellSize);
        sq.receiveShadow = true;
        gaGroup.add(sq);
      }
    }

    // 6 Queen pillars (one per column 0..5)
    const queens3D = [];
    for (let col = 0; col < Q_N; col++) {
      const q = build3DQueen(THREE);
      q.group.position.set((col - 2.5) * cellSize, 0.42, 0);
      gaGroup.add(q.group);
      queens3D.push({ ...q, curZ: 0, init: false });
    }

    // 15 Pre-allocated Red Attack-Conflict Laser Beams
    const laserPool = [];
    const laserGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    const laserMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#ff1e42',
      emissiveIntensity: 1.35,
    });
    for (let i = 0; i < 15; i++) {
      const beam = new THREE.Mesh(laserGeo, laserMat);
      beam.visible = false;
      gaGroup.add(beam);
      laserPool.push(beam);
    }

    // 12 Population Fitness Bars behind the chessboard
    const popRack = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.2, 1.1),
      new THREE.MeshStandardMaterial({ color: '#111824', roughness: 0.7 })
    );
    popRack.position.set(0, 0.1, -5.6);
    gaGroup.add(popRack);

    const popBars = [];
    const popBarGeo = new THREE.BoxGeometry(0.45, 1, 0.45);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.55,
      });
      const bar = new THREE.Mesh(popBarGeo, mat);
      bar.position.set(-3.85 + i * 0.7, 0.5, -5.6);
      bar.castShadow = true;
      gaGroup.add(bar);
      popBars.push({ mesh: bar, mat });
    }

    // Pre-allocated scratch vectors for beams
    const tmpV1 = new THREE.Vector3();
    const tmpV2 = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const tmpQuat = new THREE.Quaternion();

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // 3D STAGE', pos: [0.3, 10.6, 12.6], lookAt: [0, 1.2, -0.4] },
        { id: 'top', label: 'CAM 02 // TOP TACTICAL', pos: [0, 14.8, 3.2], lookAt: [0, 0.4, -0.4] },
      ],
      update: (dt, elapsed, st) => {
        const isBeam = st.subMode === 'beam';
        beamGroup.visible = isBeam;
        gaGroup.visible = !isBeam;

        const anchors = [];

        if (isBeam) {
          const agents = st.beamSim.agents || [];
          const smooth = Math.min(1, dt * 11);
          for (let i = 0; i < 5; i++) {
            const slot = beamAgents3D[i];
            const link = transferBeams3D[i];
            if (i < agents.length) {
              const ag = agents[i];
              slot.group.visible = true;
              if (!slot.init || Math.hypot(ag.x - slot.x, ag.z - slot.z) > 2.6) {
                slot.x = ag.x;
                slot.z = ag.z;
                slot.init = true;
              } else {
                slot.x += (ag.x - slot.x) * smooth;
                slot.z += (ag.z - slot.z) * smooth;
              }
              const y = landscapeHeight(slot.x, slot.z);
              slot.group.position.set(slot.x, y + 0.34, slot.z);

              if (st.beamSim.step > 0 && Math.hypot(ag.x - ag.fromX, ag.z - ag.fromZ) > 0.12) {
                orientBeamBetween(
                  link,
                  ag.fromX,
                  ag.fromH + 0.34,
                  ag.fromZ,
                  slot.x,
                  y + 0.34,
                  slot.z,
                  tmpV1,
                  tmpV2,
                  tmpDir,
                  upAxis,
                  tmpQuat
                );
              } else {
                link.visible = false;
              }

              anchors.push({
                x: slot.x,
                y: y + 0.95,
                z: slot.z,
                text: `B${i + 1} h=${ag.h.toFixed(2)}`,
                color: BEAM_COLORS[i],
              });
            } else {
              slot.group.visible = false;
              link.visible = false;
            }
          }
          anchors.push({ x: 4.4, y: 5.95, z: -0.4, text: 'GLOBAL MAX (4.90)', color: '#76b900' });
        } else {
          // 6-Queens Genetic Algorithm rendering
          const bestBoard = st.gaSim.best.board;
          const pairs = getAttackPairs6(bestBoard);
          const attackingCols = new Set();
          for (const [a, b] of pairs) {
            attackingCols.add(a);
            attackingCols.add(b);
          }
          const solved = pairs.length === 0;
          const smooth = Math.min(1, dt * 13);

          for (let col = 0; col < Q_N; col++) {
            const q = queens3D[col];
            const targetZ = (bestBoard[col] - 2.5) * cellSize;
            if (!q.init) {
              q.curZ = targetZ;
              q.init = true;
            } else {
              q.curZ += (targetZ - q.curZ) * smooth;
            }
            const x = (col - 2.5) * cellSize;
            q.group.position.set(x, 0.42, q.curZ);

            const isConflict = attackingCols.has(col);
            const colHex = solved ? '#76b900' : isConflict ? '#f43f5e' : '#38bdf8';
            q.bodyMat.color.set(colHex);
            q.bodyMat.emissive.set(colHex);
            q.bodyMat.emissiveIntensity = solved ? 0.85 : isConflict ? 0.65 : 0.4;
            q.crownMat.color.set(solved ? '#8ee000' : isConflict ? '#fb7185' : '#76b900');
            q.crownMat.emissive.set(solved ? '#76b900' : isConflict ? '#f43f5e' : '#38bdf8');
          }

          // Attack-conflict red laser beams
          for (let i = 0; i < laserPool.length; i++) {
            const beam = laserPool[i];
            if (i < pairs.length) {
              const [c1, c2] = pairs[i];
              const x1 = (c1 - 2.5) * cellSize;
              const z1 = queens3D[c1].curZ;
              const x2 = (c2 - 2.5) * cellSize;
              const z2 = queens3D[c2].curZ;
              orientBeamBetween(
                beam,
                x1,
                1.95,
                z1,
                x2,
                1.95,
                z2,
                tmpV1,
                tmpV2,
                tmpDir,
                upAxis,
                tmpQuat
              );
            } else {
              beam.visible = false;
            }
          }

          // 12 Population fitness bars
          const pop = st.gaSim.population || [];
          for (let i = 0; i < 12; i++) {
            const bObj = popBars[i];
            const ind = pop[i];
            if (ind) {
              const hBar = Math.max(0.18, (ind.fitness / Q_MAX_FIT) * 3.1);
              bObj.mesh.scale.set(1, hBar, 1);
              bObj.mesh.position.set(-3.85 + i * 0.7, 0.2 + hBar * 0.5, -5.6);
              const barCol = ind.conflicts === 0 ? '#76b900' : i === 0 ? '#38bdf8' : '#475569';
              bObj.mat.color.set(barCol);
              bObj.mat.emissive.set(barCol);
              bObj.mat.emissiveIntensity = ind.conflicts === 0 ? 1.0 : i === 0 ? 0.7 : 0.2;
            }
          }

          anchors.push({
            x: 0,
            y: 3.65,
            z: -5.6,
            text: `POPULATION (12) // GEN ${st.gaSim.gen} · AVG FIT ${st.gaSim.avgFitness.toFixed(1)}/${Q_MAX_FIT}`,
            color: solved ? '#76b900' : '#38bdf8',
          });
          anchors.push({
            x: 0,
            y: 2.5,
            z: 4.5,
            text: solved
              ? `SOLVED 6-QUEENS [${bestBoard.join('')}] · 0 CONFLICTS`
              : `BEST CHROMOSOME [${bestBoard.join('')}] · ${pairs.length} ATTACK LASERS`,
            color: solved ? '#76b900' : '#f43f5e',
          });
        }

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch4-5"
        setupScene={setupScene}
        simState={{ subMode, beamSim, gaSim }}
        statusBadge={
          subMode === 'beam'
            ? `MOD 4.5A // LOCAL BEAM SEARCH (k=${beamK})`
            : 'MOD 4.5B // GENETIC ALGORITHM (6-QUEENS 3D)'
        }
        telemetry={
          subMode === 'beam'
            ? [
                {
                  label: 'BEAM WIDTH k',
                  value: `k = ${beamK} (${stochasticBeam ? 'STOCHASTIC' : 'DETERMINISTIC'})`,
                  color: '#38bdf8',
                },
                {
                  label: 'BEST ELEVATION',
                  value: `${beamSim.agents[0]?.h.toFixed(3)} / 4.900`,
                  color: beamSim.agents[0]?.h >= 4.82 ? '#76b900' : '#eab308',
                },
                { label: 'STEP COUNT', value: `${beamSim.step}` },
                { label: 'SHARED PRUNES', value: `${beamSim.sharedJumps} TRANSFERS`, color: '#a78bfa' },
              ]
            : [
                { label: 'GENERATION', value: `GEN ${gaSim.gen}`, color: '#38bdf8' },
                {
                  label: 'BEST FITNESS',
                  value: `${gaSim.best.fitness} / ${Q_MAX_FIT}`,
                  color: gaSim.best.conflicts === 0 ? '#76b900' : '#eab308',
                },
                {
                  label: 'ATTACK CONFLICTS',
                  value: `${gaSim.best.conflicts} PAIRS`,
                  color: gaSim.best.conflicts === 0 ? '#76b900' : '#f43f5e',
                },
                {
                  label: 'MUTATION RATE',
                  value: `${Math.round(mutationRate * 100)}%`,
                  color: mutationRate === 0 ? '#f43f5e' : '#76b900',
                },
              ]
        }
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 4.5 // AIMA SEC 4.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 4.15–4.17 [PP. 115–119]
            </span>
          </div>
          <h2 className="slide-h1">Local Beam Search &amp; Genetic Algorithm (N-Queens 3D)</h2>
          <p className="slide-lead">
            Chuyển đổi giữa hai cơ chế tìm kiếm song song dựa trên quần thể: <strong>Local Beam Search</strong> (k luồng chia sẻ thông tin trên địa hình 3D) và <strong>Genetic Algorithm</strong> (quần thể 12 bàn cờ 6-Queens tiến hóa qua Chọn lọc → Lai ghép → Đột biến đến khi Conflicts = 0).
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHẾ ĐỘ MÔ PHỎNG 3D</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${subMode === 'ga' ? 'active' : ''}`}
              onClick={() => {
                setAutoPlay(false);
                setSubMode('ga');
              }}
            >
              Mode B: Genetic Algorithm (6-Queens 3D)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${subMode === 'beam' ? 'active' : ''}`}
              onClick={() => {
                setAutoPlay(false);
                setSubMode('beam');
              }}
            >
              Mode A: Local Beam Search (k = 1, 3, 5)
            </button>
          </div>

          {subMode === 'beam' ? (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // SỐ LUỒNG SONG SONG k &amp; ĐA DẠNG</span>
                <span className="mono">k = {beamK}</span>
              </div>
              <div className="mode-grid">
                {[1, 3, 5].map((kVal) => (
                  <button
                    key={kVal}
                    type="button"
                    className={`mode-btn ${beamK === kVal ? 'active' : ''}`}
                    onClick={() => {
                      setBeamK(kVal);
                      resetBeam(kVal);
                    }}
                  >
                    k = {kVal} {kVal === 1 ? '(Hill Climbing)' : ''}
                  </button>
                ))}
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${!stochasticBeam ? 'active' : ''}`}
                  onClick={() => setStochasticBeam(false)}
                >
                  Deterministic Beam (Top-k)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${stochasticBeam ? 'active' : ''}`}
                  onClick={() => setStochasticBeam(true)}
                >
                  Stochastic Beam (Tỷ lệ độ cao)
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                <nve-button interaction="emphasis" size="sm" onClick={stepActive}>
                  BƯỚC +1
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => setAutoPlay((p) => !p)}>
                  {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => resetBeam(beamK)}>
                  ĐẶT LẠI
                </nve-button>
              </div>
            </>
          ) : (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // TỶ LỆ ĐỘT BIẾN (MUTATION RATE)</span>
                <span className="mono" style={{ color: mutationRate === 0 ? 'var(--nv-rose)' : 'var(--nv-green)' }}>
                  {Math.round(mutationRate * 100)}% {mutationRate === 0 ? '[MẤT ĐA DẠNG]' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={mutationRate}
                onChange={(e) => setMutationRate(Number(e.target.value))}
                className="range-control"
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                <nve-button interaction="emphasis" size="sm" onClick={stepActive}>
                  THẾ HỆ +1
                </nve-button>
                <nve-button size="sm" container="flat" onClick={stepGA10}>
                  +10 THẾ HỆ
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => setAutoPlay((p) => !p)}>
                  {autoPlay ? 'TẠM DỪNG' : 'TIẾN HÓA TỰ ĐỘNG'}
                </nve-button>
                <nve-button size="sm" container="flat" onClick={resetGA}>
                  QUẦN THỂ MỚI
                </nve-button>
              </div>
            </>
          )}
        </div>

        <div
          className={`info-card ${
            subMode === 'beam'
              ? beamSim.agents[0]?.h >= 4.82
                ? 'green'
                : 'cyan'
              : gaSim.best.conflicts === 0
              ? 'green'
              : 'rose'
          }`}
        >
          <strong className="mono">TRACE // </strong>
          {subMode === 'beam' ? beamSim.note : gaSim.note}
        </div>

        {subMode === 'ga' && gaSim.sampleOp && (
          <div className="ctrl-box">
            <div className="ctrl-title">
              <span>PHÉP LAI GHÉP &amp; ĐỘT BIẾN MẪU (GEN {gaSim.gen})</span>
              <span className="mono">CUT = {gaSim.sampleOp.cut}</span>
            </div>
            <div className="mono" style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div>
                PARENT A: [{gaSim.sampleOp.p1.slice(0, gaSim.sampleOp.cut).join('')} |{' '}
                {gaSim.sampleOp.p1.slice(gaSim.sampleOp.cut).join('')}]
              </div>
              <div>
                PARENT B: [{gaSim.sampleOp.p2.slice(0, gaSim.sampleOp.cut).join('')} |{' '}
                {gaSim.sampleOp.p2.slice(gaSim.sampleOp.cut).join('')}]
              </div>
              <div style={{ color: 'var(--nv-green)' }}>
                CHILD   : [{gaSim.sampleOp.child.join('')}]
                {gaSim.sampleOp.mutatedCols.length > 0
                  ? ` (Đột biến cột ${gaSim.sampleOp.mutatedCols.join(', ')})`
                  : ' (Không đột biến)'}
              </div>
            </div>
          </div>
        )}

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // </strong>
          {subMode === 'beam'
            ? 'Local Beam Search KHÔNG phải là chạy k lần Random-Restart độc lập! Tại mỗi bước, toàn bộ k trạng thái đổ successor vào chung một danh sách rồi chọn top-k, chia sẻ thông tin ngay lập tức ("cỏ bên kia xanh hơn"). Khi k = 1, Beam Search chính là Hill Climbing.'
            : 'Giải thuật di truyền (GA) là biến thể của Stochastic Beam Search nhưng sinh con bằng lai ghép (Crossover) từ HAI cha mẹ. Lợi thế cốt lõi của GA đến từ việc ghép các khối Schema có ích; Fitness trong N-Queens đếm số cặp quân KHÔNG tấn công nhau (6-Queens max = 15, 8-Queens max = 28).'}
        </div>
      </div>
    </div>
  );
}

export const CH4_LESSONS = [
  {
    id: 'ch4-1',
    chapter: 4,
    code: '4.1',
    title: 'Greedy Best-First vs A* & Bẫy Heuristic (Romania 3D)',
    Component: Lesson4_1,
  },
  {
    id: 'ch4-2',
    chapter: 4,
    code: '4.2',
    title: '8-Puzzle 3D: Heuristic h1 vs h2 & Tính Thống trị',
    Component: Lesson4_2,
  },
  {
    id: 'ch4-3',
    chapter: 4,
    code: '4.3',
    title: 'Địa hình Trạng thái 3D: Hill Climbing & Các Bẫy Cực trị',
    Component: Lesson4_3,
  },
  {
    id: 'ch4-4',
    chapter: 4,
    code: '4.4',
    title: 'Simulated Annealing 3D (Nhiệt độ T & Xác suất e^(ΔE/T))',
    Component: Lesson4_4,
  },
  {
    id: 'ch4-5',
    chapter: 4,
    code: '4.5',
    title: 'Local Beam Search & Genetic Algorithm (N-Queens 3D)',
    Component: Lesson4_5,
  },
];
