import React, { useState, useCallback, useMemo } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';

// ============================================================================
// SHARED 3D BEAM BUILDER (Allocated ONLY inside setupScene)
// ============================================================================
function createStaticBeam(THREE, p1, p2, radius, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = Math.max(0.001, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function alignDynamicBeam(mesh, p1, p2, tmpV1, tmpV2, tmpDir, upVec) {
  tmpV1.set(p1[0], p1[1], p1[2]);
  tmpV2.set(p2[0], p2[1], p2[2]);
  tmpDir.subVectors(tmpV2, tmpV1);
  const len = Math.max(0.001, tmpDir.length());
  mesh.position.copy(tmpV1).add(tmpV2).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
}

// ============================================================================
// LESSON 7.1 — WUMPUS WORLD 4x4 3D & PROPOSITIONAL LOGIC INFERENCE (FIG 7.2-7.4)
// ============================================================================
const WUMPUS_PITS = ['3,1', '3,3', '4,4'];
const WUMPUS_POS = '1,3';
const GOLD_POS = '2,3';

const WUMPUS_GUIDED_PATH = [
  { x: 1, y: 1, note: 'Khởi đầu tại [1,1]: Percept [None] ⇒ ¬B1,1 ∧ ¬S1,1 ⇒ [1,2] và [2,1] an toàn (OK).' },
  { x: 2, y: 1, note: 'Sang [2,1] (Fig 7.3b): Cảm nhận BREEZE ⇒ B2,1 ⇒ (P2,2 ∨ P3,1). Đánh dấu [2,2] và [3,1] là P?.' },
  { x: 1, y: 1, note: 'Quay lại [1,1] để tránh vùng nghi vấn P? và tiến sang ô an toàn còn lại [1,2].' },
  { x: 1, y: 2, note: 'Đến [1,2] (Fig 7.4a): STENCH, KHÔNG BREEZE! ¬B1,2 ⇒ ¬P2,2 ⇒ suy ra P3,1 = TRUE (Hố chắc chắn!). S1,2 ∧ ¬S2,1 ⇒ W1,3 = TRUE (Wumpus chắc chắn!). [2,2] trở thành OK!' },
  { x: 2, y: 2, note: 'Tiến vào [2,2] đã chứng minh an toàn: Percept [None] ⇒ [2,3] và [3,2] là OK!' },
  { x: 2, y: 3, note: 'Đến [2,3] (Fig 7.4b): Cảm nhận GLITTER + Stench + Breeze ⇒ Thực thi GRAB nhặt Vàng (+1000 điểm)!' },
];

function getNeighbors(x, y) {
  const res = [];
  if (x > 1) res.push([x - 1, y]);
  if (x < 4) res.push([x + 1, y]);
  if (y > 1) res.push([x, y - 1]);
  if (y < 4) res.push([x, y + 1]);
  return res;
}

function getCellPercepts(x, y, goldGrabbed) {
  const key = `${x},${y}`;
  const nbrs = getNeighbors(x, y).map(([nx, ny]) => `${nx},${ny}`);
  const breeze = nbrs.some((k) => WUMPUS_PITS.includes(k));
  const stench = key === WUMPUS_POS || nbrs.includes(WUMPUS_POS);
  const glitter = key === GOLD_POS && !goldGrabbed;
  return { breeze, stench, glitter };
}

function runWumpusPropositionalKB(visitedKeys, perceptMap) {
  const visited = new Set(visitedKeys);
  const allCells = [];
  for (let y = 1; y <= 4; y++) {
    for (let x = 1; x <= 4; x++) {
      allCells.push([x, y, `${x},${y}`]);
    }
  }

  // 1. Exact Wumpus Model Checking (exactly 1 Wumpus, not at [1,1])
  const wumpusCandidates = [];
  for (const [wx, wy, wKey] of allCells) {
    if (wKey === '1,1') continue;
    let consistent = true;
    for (const vKey of visited) {
      if (vKey === wKey) {
        consistent = false;
        break;
      }
      const [vx, vy] = vKey.split(',').map(Number);
      const p = perceptMap[vKey];
      const dist = Math.abs(vx - wx) + Math.abs(vy - wy);
      const expectedStench = dist <= 1;
      if (Boolean(p?.stench) !== expectedStench) {
        consistent = false;
        break;
      }
    }
    if (consistent) wumpusCandidates.push(wKey);
  }

  const wumpusStatus = {};
  const stenchCells = [...visited].filter((k) => perceptMap[k]?.stench);
  const stenchAdj = new Set();
  for (const sk of stenchCells) {
    const [sx, sy] = sk.split(',').map(Number);
    for (const [nx, ny] of getNeighbors(sx, sy)) stenchAdj.add(`${nx},${ny}`);
  }

  for (const [, , k] of allCells) {
    if (!wumpusCandidates.includes(k)) {
      wumpusStatus[k] = 'NO';
    } else if (wumpusCandidates.length === 1) {
      wumpusStatus[k] = 'CONFIRMED';
    } else if (stenchAdj.has(k)) {
      wumpusStatus[k] = 'MAYBE';
    } else {
      wumpusStatus[k] = 'UNKNOWN';
    }
  }

  // 2. Exact Pit Propositional Model Checking over relevant fringe cells
  const provenNoPit = new Set(['1,1']);
  for (const vKey of visited) {
    provenNoPit.add(vKey);
    const p = perceptMap[vKey];
    if (!p?.breeze) {
      const [vx, vy] = vKey.split(',').map(Number);
      for (const [nx, ny] of getNeighbors(vx, vy)) {
        provenNoPit.add(`${nx},${ny}`);
      }
    }
  }

  const breezeConstraints = [];
  const relevantSet = new Set();
  for (const vKey of visited) {
    if (perceptMap[vKey]?.breeze) {
      const [vx, vy] = vKey.split(',').map(Number);
      const disj = getNeighbors(vx, vy)
        .map(([nx, ny]) => `${nx},${ny}`)
        .filter((nk) => !provenNoPit.has(nk));
      breezeConstraints.push(disj);
      for (const d of disj) relevantSet.add(d);
    }
  }

  const relevantVars = [...relevantSet];
  const pitStatus = {};
  for (const [, , k] of allCells) {
    if (provenNoPit.has(k)) pitStatus[k] = 'NO';
    else pitStatus[k] = 'UNKNOWN';
  }

  if (relevantVars.length > 0 && relevantVars.length <= 12) {
    const total = 1 << relevantVars.length;
    const trueCounts = new Array(relevantVars.length).fill(0);
    let validModels = 0;

    for (let mask = 0; mask < total; mask++) {
      let ok = true;
      for (const clause of breezeConstraints) {
        let sat = false;
        for (const v of clause) {
          const idx = relevantVars.indexOf(v);
          if (idx >= 0 && (mask & (1 << idx)) !== 0) {
            sat = true;
            break;
          }
        }
        if (!sat) {
          ok = false;
          break;
        }
      }
      if (ok) {
        validModels++;
        for (let i = 0; i < relevantVars.length; i++) {
          if ((mask & (1 << i)) !== 0) trueCounts[i]++;
        }
      }
    }

    if (validModels > 0) {
      for (let i = 0; i < relevantVars.length; i++) {
        const k = relevantVars[i];
        if (trueCounts[i] === validModels) pitStatus[k] = 'CONFIRMED';
        else if (trueCounts[i] === 0) pitStatus[k] = 'NO';
        else pitStatus[k] = 'MAYBE';
      }
    }
  }

  // 3. Combined cell state + human-readable KB sentences
  const cellStates = {};
  for (const [, , k] of allCells) {
    if (visited.has(k)) {
      cellStates[k] = 'VISITED';
    } else if (pitStatus[k] === 'CONFIRMED') {
      cellStates[k] = 'CONFIRMED_PIT';
    } else if (wumpusStatus[k] === 'CONFIRMED') {
      cellStates[k] = 'CONFIRMED_WUMPUS';
    } else if (pitStatus[k] === 'NO' && wumpusStatus[k] === 'NO') {
      cellStates[k] = 'SAFE';
    } else if (pitStatus[k] === 'MAYBE' || wumpusStatus[k] === 'MAYBE') {
      cellStates[k] = 'SUSPECT';
    } else {
      cellStates[k] = 'UNKNOWN';
    }
  }

  const kbLines = ['¬P1,1 ∧ ¬W1,1 (Tiên đề khởi đầu)'];
  for (const vKey of visitedKeys) {
    const p = perceptMap[vKey];
    const [vx, vy] = vKey.split(',').map(Number);
    const nList = getNeighbors(vx, vy).map(([nx, ny]) => `${nx},${ny}`);
    if (p.breeze) {
      kbLines.push(`B${vKey} ⇒ (${nList.map((n) => `P${n}`).join(' ∨ ')})`);
    } else {
      kbLines.push(`¬B${vKey} ⇒ ${nList.map((n) => `¬P${n}`).join(' ∧ ')}`);
    }
    if (p.stench) {
      kbLines.push(`S${vKey} ⇒ (${nList.map((n) => `W${n}`).join(' ∨ ')})`);
    } else {
      kbLines.push(`¬S${vKey} ⇒ ${nList.map((n) => `¬W${n}`).join(' ∧ ')}`);
    }
  }

  const confirmedPits = Object.keys(pitStatus).filter((k) => pitStatus[k] === 'CONFIRMED');
  const confirmedWumpus = Object.keys(wumpusStatus).filter((k) => wumpusStatus[k] === 'CONFIRMED');
  for (const pk of confirmedPits) {
    kbLines.push(`SUY DIỄN HỆ QUẢ: KB ⊨ P${pk} (XÁC NHẬN HỐ TẠI [${pk}])`);
  }
  for (const wk of confirmedWumpus) {
    kbLines.push(`SUY DIỄN HỆ QUẢ: KB ⊨ W${wk} (XÁC NHẬN WUMPUS TẠI [${wk}])`);
  }

  return { cellStates, pitStatus, wumpusStatus, kbLines, confirmedPits, confirmedWumpus };
}

function Lesson7_1() {
  const initPercept = getCellPercepts(1, 1, false);
  const [agent, setAgent] = useState({ x: 1, y: 1 });
  const [visited, setVisited] = useState(['1,1']);
  const [perceptMap, setPerceptMap] = useState({ '1,1': initPercept });
  const [goldGrabbed, setGoldGrabbed] = useState(false);
  const [alive, setAlive] = useState(true);
  const [deathReason, setDeathReason] = useState('');
  const [score, setScore] = useState(0);
  const [xray, setXray] = useState(false);
  const [guidedIdx, setGuidedIdx] = useState(0);
  const [traceLog, setTraceLog] = useState(WUMPUS_GUIDED_PATH[0].note);

  const kb = useMemo(() => runWumpusPropositionalKB(visited, perceptMap), [visited, perceptMap]);

  const moveTo = useCallback(
    (nx, ny, customNote = null) => {
      if (!alive) return;
      if (nx < 1 || nx > 4 || ny < 1 || ny > 4) {
        setTraceLog(`BUMP! Tường chắn ở biên lưới 4×4 — không thể đi tới [${nx},${ny}].`);
        return;
      }
      const key = `${nx},${ny}`;
      setAgent({ x: nx, y: ny });

      if (WUMPUS_PITS.includes(key)) {
        setAlive(false);
        setDeathReason(`RƠI XUỐNG HỐ TẠI [${key}]`);
        setScore((s) => s - 1001);
        setTraceLog(`THẤT BẠI (-1000 điểm): Tác tử bước vào hố không đáy tại [${key}]!`);
        return;
      }
      if (key === WUMPUS_POS) {
        setAlive(false);
        setDeathReason(`BỊ WUMPUS ĂN TẠI [${key}]`);
        setScore((s) => s - 1001);
        setTraceLog(`THẤT BẠI (-1000 điểm): Tác tử chạm trán Wumpus sống tại [${key}]!`);
        return;
      }

      const p = getCellPercepts(nx, ny, goldGrabbed);
      setScore((s) => s - 1);
      setVisited((prev) => (prev.includes(key) ? prev : [...prev, key]));
      setPerceptMap((prev) => ({ ...prev, [key]: p }));

      if (customNote) {
        setTraceLog(customNote);
      } else {
        const flags = [];
        if (p.stench) flags.push('Stench');
        if (p.breeze) flags.push('Breeze');
        if (p.glitter) flags.push('Glitter');
        setTraceLog(
          `Di chuyển tới [${key}] — Percept: [${flags.length ? flags.join(', ') : 'None'}]. Cơ sở tri thức KB đã cập nhật suy diễn mệnh đề.`
        );
      }
    },
    [alive, goldGrabbed]
  );

  const stepGuided = () => {
    if (!alive) return;
    const nextIdx = guidedIdx + 1;
    if (nextIdx >= WUMPUS_GUIDED_PATH.length) {
      if (`${agent.x},${agent.y}` === GOLD_POS && !goldGrabbed) {
        setGoldGrabbed(true);
        setScore((s) => s + 1000);
        setPerceptMap((prev) => ({ ...prev, [GOLD_POS]: { ...prev[GOLD_POS], glitter: false } }));
        setTraceLog('THÀNH CÔNG (+1000 điểm): Thực thi hành động GRAB tại [2,3] — Đã lấy được kho báu Vàng an toàn!');
      } else {
        setTraceLog('Chuỗi suy luận mẫu AIMA Fig 7.3–7.4 đã hoàn tất! Bạn có thể tiếp tục di chuyển tự do hoặc Đặt lại.');
      }
      return;
    }
    const target = WUMPUS_GUIDED_PATH[nextIdx];
    setGuidedIdx(nextIdx);
    moveTo(target.x, target.y, target.note);
  };

  const resetWorld = () => {
    const p0 = getCellPercepts(1, 1, false);
    setAgent({ x: 1, y: 1 });
    setVisited(['1,1']);
    setPerceptMap({ '1,1': p0 });
    setGoldGrabbed(false);
    setAlive(true);
    setDeathReason('');
    setScore(0);
    setGuidedIdx(0);
    setTraceLog(WUMPUS_GUIDED_PATH[0].note);
  };

  const grabGold = () => {
    if (!alive) return;
    if (`${agent.x},${agent.y}` === GOLD_POS && !goldGrabbed) {
      setGoldGrabbed(true);
      setScore((s) => s + 1000);
      setPerceptMap((prev) => ({ ...prev, [GOLD_POS]: { ...prev[GOLD_POS], glitter: false } }));
      setTraceLog('GRAB() THÀNH CÔNG (+1000 điểm): Đã thu thập Vàng tại [2,3] nhờ suy diễn logic an toàn!');
    } else {
      setTraceLog('Không có ánh Glitter tại ô hiện tại để nhặt Vàng.');
    }
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const cellCoord = (x, y) => [(x - 2.5) * 2.5, 0, (2.5 - y) * 2.5];

    const tileMap = {};
    const breezeRings = {};
    const stenchCols = {};
    const pitMeshes = {};

    const slabGeo = new THREE.BoxGeometry(2.26, 0.24, 2.26);
    const topGeo = new THREE.BoxGeometry(1.94, 0.06, 1.94);
    const breezeGeo = new THREE.TorusGeometry(0.84, 0.045, 10, 28);
    const stenchGeo = new THREE.CylinderGeometry(0.18, 0.45, 1.15, 12, 1, true);
    const pitRimGeo = new THREE.TorusGeometry(0.76, 0.11, 12, 28);
    const pitHoleGeo = new THREE.CylinderGeometry(0.72, 0.52, 0.45, 24);

    for (let y = 1; y <= 4; y++) {
      for (let x = 1; x <= 4; x++) {
        const key = `${x},${y}`;
        const [cx, , cz] = cellCoord(x, y);

        const slabMat = new THREE.MeshStandardMaterial({ color: '#141c28', roughness: 0.72, metalness: 0.25 });
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.set(cx, 0.12, cz);
        slab.receiveShadow = true;
        group.add(slab);

        const topMat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: '#000000',
          emissiveIntensity: 0.3,
          roughness: 0.4,
        });
        const top = new THREE.Mesh(topGeo, topMat);
        top.position.set(cx, 0.27, cz);
        group.add(top);

        // Breeze indicator ring
        const bMat = new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#38bdf8',
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.85,
        });
        const bRing = new THREE.Mesh(breezeGeo, bMat);
        bRing.rotation.x = Math.PI / 2;
        bRing.position.set(cx, 0.36, cz);
        bRing.visible = false;
        group.add(bRing);
        breezeRings[key] = bRing;

        // Stench indicator plume
        const sMat = new THREE.MeshStandardMaterial({
          color: '#a78bfa',
          emissive: '#8b5cf6',
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        });
        const sCol = new THREE.Mesh(stenchGeo, sMat);
        sCol.position.set(cx, 0.9, cz);
        sCol.visible = false;
        group.add(sCol);
        stenchCols[key] = sCol;

        // Pit structures on actual pit tiles
        if (WUMPUS_PITS.includes(key)) {
          const pGroup = new THREE.Group();
          pGroup.position.set(cx, 0.28, cz);
          const hole = new THREE.Mesh(
            pitHoleGeo,
            new THREE.MeshStandardMaterial({ color: '#030406', roughness: 1.0 })
          );
          hole.position.y = -0.05;
          pGroup.add(hole);
          const rim = new THREE.Mesh(
            pitRimGeo,
            new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.95 })
          );
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 0.08;
          pGroup.add(rim);
          pGroup.visible = false;
          group.add(pGroup);
          pitMeshes[key] = pGroup;
        }

        tileMap[key] = { cx, cz, slab, top, topMat, slabMat };
      }
    }

    // 3D Wumpus Entity at [1,3]
    const [wx, , wz] = cellCoord(1, 3);
    const wumpusGroup = new THREE.Group();
    wumpusGroup.position.set(wx, 0.3, wz);
    const wBody = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({ color: '#7c3aed', emissive: '#6d28d9', emissiveIntensity: 0.65, roughness: 0.4 })
    );
    wBody.position.y = 0.82;
    wBody.castShadow = true;
    wumpusGroup.add(wBody);

    const hornGeo = new THREE.ConeGeometry(0.16, 0.58, 8);
    const hornMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.7 });
    for (const sx of [-0.42, 0.42]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(sx, 1.48, 0);
      horn.rotation.z = sx < 0 ? 0.38 : -0.38;
      wumpusGroup.add(horn);
    }
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.4 });
    for (const sx of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), eyeMat);
      eye.position.set(sx, 0.94, 0.58);
      wumpusGroup.add(eye);
    }
    wumpusGroup.visible = false;
    group.add(wumpusGroup);

    // 3D Gold Ingots at [2,3]
    const [gx, , gz] = cellCoord(2, 3);
    const goldGroup = new THREE.Group();
    goldGroup.position.set(gx, 0.58, gz);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.18,
    });
    const ingotGeo = new THREE.BoxGeometry(0.72, 0.26, 0.38);
    for (const [ox, oy, oz] of [
      [-0.24, 0, 0.15],
      [0.24, 0, -0.15],
      [0, 0.26, 0],
    ]) {
      const bar = new THREE.Mesh(ingotGeo, goldMat);
      bar.position.set(ox, oy, oz);
      goldGroup.add(bar);
    }
    goldGroup.visible = false;
    group.add(goldGroup);

    // 3D Logical Agent Bot
    const agentGroup = new THREE.Group();
    const [ax0, , az0] = cellCoord(1, 1);
    agentGroup.position.set(ax0, 0.32, az0);

    const aBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.56, 0.32, 20),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.3 })
    );
    aBase.position.y = 0.18;
    aBase.castShadow = true;
    agentGroup.add(aBase);

    const aTorsoMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.55,
      metalness: 0.45,
      roughness: 0.25,
    });
    const aTorso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.58), aTorsoMat);
    aTorso.position.y = 0.74;
    aTorso.castShadow = true;
    agentGroup.add(aTorso);

    const aVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.18, 0.12),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2 })
    );
    aVisor.position.set(0, 0.86, 0.28);
    agentGroup.add(aVisor);

    const aRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.9 })
    );
    aRing.rotation.x = Math.PI / 2;
    aRing.position.y = 0.06;
    agentGroup.add(aRing);
    group.add(agentGroup);

    const colorMap = {
      VISITED: { col: '#0f2d3d', em: '#22d3ee', emI: 0.32 },
      SAFE: { col: '#183610', em: '#76b900', emI: 0.52 },
      SUSPECT: { col: '#3a2b09', em: '#eab308', emI: 0.48 },
      CONFIRMED_PIT: { col: '#4a0d1c', em: '#f43f5e', emI: 0.72 },
      CONFIRMED_WUMPUS: { col: '#2d1452', em: '#a78bfa', emI: 0.75 },
      UNKNOWN: { col: '#161f2d', em: '#000000', emI: 0.0 },
    };

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // 4x4 TACTICAL', pos: [0, 11.2, 11.8], lookAt: [0, 0.5, 0] },
        { id: 'top', label: 'CAM 02 // TOP-DOWN KB', pos: [0, 15.5, 2.2], lookAt: [0, 0, 0] },
        { id: 'low', label: 'CAM 03 // AGENT LEVEL', pos: [-7.5, 4.8, 8.8], lookAt: [-0.8, 0.8, -0.5] },
      ],
      update: (dt, elapsed, st) => {
        const [tx, , tz] = cellCoord(st.agent.x, st.agent.y);
        agentGroup.position.x += (tx - agentGroup.position.x) * 0.16;
        agentGroup.position.z += (tz - agentGroup.position.z) * 0.16;
        const targetY = st.alive ? 0.32 : -0.35;
        agentGroup.position.y += (targetY - agentGroup.position.y) * 0.14;
        agentGroup.rotation.z = st.alive ? 0 : 0.65;
        aTorsoMat.color.set(st.alive ? '#76b900' : '#f43f5e');
        aTorsoMat.emissive.set(st.alive ? '#76b900' : '#f43f5e');

        const anchors = [];

        for (let y = 1; y <= 4; y++) {
          for (let x = 1; x <= 4; x++) {
            const key = `${x},${y}`;
            const t = tileMap[key];
            const state = st.kb.cellStates[key] || 'UNKNOWN';
            const style = colorMap[state] || colorMap.UNKNOWN;
            t.topMat.color.set(style.col);
            t.topMat.emissive.set(style.em);
            t.topMat.emissiveIntensity = style.emI;

            const vPercept = st.perceptMap[key];
            const showBreeze = Boolean(vPercept?.breeze);
            const showStench = Boolean(vPercept?.stench);
            breezeRings[key].visible = showBreeze;
            if (showBreeze) {
              const s = 0.94 + Math.sin(elapsed * 4.0 + x + y) * 0.08;
              breezeRings[key].scale.set(s, s, 1);
            }
            stenchCols[key].visible = showStench;
            if (showStench) {
              stenchCols[key].rotation.y = elapsed * 1.4;
            }

            if (pitMeshes[key]) {
              const revealed =
                st.xray ||
                state === 'CONFIRMED_PIT' ||
                (!st.alive && `${st.agent.x},${st.agent.y}` === key);
              pitMeshes[key].visible = revealed;
            }

            // Build concise CAD label per informative tile
            let tag = '';
            let lColor = '#64748b';
            if (state === 'VISITED') {
              const parts = [];
              if (vPercept?.breeze) parts.push('B');
              if (vPercept?.stench) parts.push('S');
              if (vPercept?.glitter) parts.push('G');
              tag = `[${key}] V${parts.length ? ':' + parts.join(',') : ''}`;
              lColor = '#38bdf8';
            } else if (state === 'SAFE') {
              tag = `[${key}] OK`;
              lColor = '#76b900';
            } else if (state === 'CONFIRMED_PIT') {
              tag = `[${key}] P! (PIT)`;
              lColor = '#f43f5e';
            } else if (state === 'CONFIRMED_WUMPUS') {
              tag = `[${key}] W! (WUMPUS)`;
              lColor = '#a78bfa';
            } else if (state === 'SUSPECT') {
              const pS = st.kb.pitStatus[key] === 'MAYBE' ? 'P?' : '';
              const wS = st.kb.wumpusStatus[key] === 'MAYBE' ? 'W?' : '';
              tag = `[${key}] ${[pS, wS].filter(Boolean).join('/')}`;
              lColor = '#eab308';
            } else if (st.xray) {
              if (WUMPUS_PITS.includes(key)) {
                tag = `[${key}] X-RAY:PIT`;
                lColor = '#f43f5e';
              } else if (key === WUMPUS_POS) {
                tag = `[${key}] X-RAY:WUMPUS`;
                lColor = '#a78bfa';
              } else if (key === GOLD_POS) {
                tag = `[${key}] X-RAY:GOLD`;
                lColor = '#facc15';
              }
            }

            if (tag) {
              anchors.push({ x: t.cx, y: 0.65, z: t.cz, text: tag, color: lColor });
            }
          }
        }

        const wumpusRevealed =
          st.xray ||
          st.kb.cellStates[WUMPUS_POS] === 'CONFIRMED_WUMPUS' ||
          (!st.alive && `${st.agent.x},${st.agent.y}` === WUMPUS_POS);
        wumpusGroup.visible = wumpusRevealed;
        if (wumpusRevealed) {
          wumpusGroup.rotation.y = Math.sin(elapsed * 1.8) * 0.35;
        }

        const goldRevealed =
          !st.goldGrabbed && (st.xray || `${st.agent.x},${st.agent.y}` === GOLD_POS);
        goldGroup.visible = goldRevealed;
        if (goldRevealed) {
          goldGroup.rotation.y = elapsed * 1.6;
          goldGroup.position.y = 0.62 + Math.sin(elapsed * 3.0) * 0.1;
        }

        anchors.push({
          x: agentGroup.position.x,
          y: agentGroup.position.y + 1.55,
          z: agentGroup.position.z,
          text: st.alive
            ? `AGENT [${st.agent.x},${st.agent.y}]${st.goldGrabbed ? ' +GOLD' : ''}`
            : `AGENT DEAD // ${st.deathReason}`,
          color: st.alive ? '#76b900' : '#f43f5e',
        });

        return anchors;
      },
    };
  }, []);

  const curPercept = perceptMap[`${agent.x},${agent.y}`] || { breeze: false, stench: false, glitter: false };

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch7-1"
        setupScene={setupScene}
        simState={{ agent, visited, perceptMap, kb, xray, alive, goldGrabbed, deathReason }}
        statusBadge="MOD 7.1 // WUMPUS WORLD 4x4 PROPOSITIONAL KB"
        telemetry={[
          { label: 'AGENT POS', value: `[${agent.x}, ${agent.y}]`, color: alive ? '#76b900' : '#f43f5e' },
          {
            label: 'PERCEPT',
            value:
              [curPercept.stench && 'Stench', curPercept.breeze && 'Breeze', curPercept.glitter && 'Glitter']
                .filter(Boolean)
                .join('+') || 'NONE',
            color: curPercept.glitter ? '#facc15' : curPercept.breeze || curPercept.stench ? '#38bdf8' : '#94a3b8',
          },
          {
            label: 'CONFIRMED HAZARDS',
            value: `PIT:${kb.confirmedPits.length} · W:${kb.confirmedWumpus.length}`,
            color: kb.confirmedPits.length || kb.confirmedWumpus.length ? '#f43f5e' : '#94a3b8',
          },
          { label: 'PEAS SCORE', value: `${score >= 0 ? '+' : ''}${score}`, color: score > 0 ? '#76b900' : '#e2e8f0' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 7.1 // AIMA SEC 7.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 7.2 – 7.4 [PP. 197–200]
            </span>
          </div>
          <h2 className="slide-h1">Thế giới Wumpus 4×4 3D & Suy luận Logic Mệnh đề</h2>
          <p className="slide-lead">
            Tác tử chỉ quan sát được percept cục bộ (<strong>Breeze</strong>, <strong>Stench</strong>,{' '}
            <strong>Glitter</strong>). Hãy đi theo chuỗi suy luận <strong>Fig 7.3–7.4</strong> hoặc tự điều hướng để
            xem bộ giải mệnh đề kết hợp việc <em>không có percept</em> suy ra chính xác Hố tại <code>[3,1]</code> và
            Wumpus tại <code>[1,3]</code>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHẾ ĐỘ QUAN SÁT & BƯỚC SUY LUẬN MẪU</span>
            <span className="mono">{xray ? 'GOD VIEW' : 'KB VIEW'}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${!xray ? 'active' : ''}`}
              onClick={() => setXray(false)}
            >
              AGENT KNOWLEDGE BASE VIEW
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${xray ? 'active' : ''}`}
              onClick={() => setXray(true)}
            >
              X-RAY GOD VIEW
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            <nve-button interaction="emphasis" size="sm" onClick={stepGuided}>
              CHẠY BƯỚC SUY LUẬN TIẾP THEO (FIG 7.3) [{Math.min(guidedIdx + 1, WUMPUS_GUIDED_PATH.length)}/
              {WUMPUS_GUIDED_PATH.length}]
            </nve-button>
            <nve-button size="sm" container="flat" onClick={resetWorld}>
              ĐẶT LẠI
            </nve-button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // ĐIỀU KHIỂN TÁC TỬ THỦ CÔNG (4 HƯỚNG)</span>
            <span className="mono">[{agent.x},{agent.y}]</span>
          </div>
          <div className="mode-grid">
            <button type="button" className="mode-btn" disabled={!alive} onClick={() => moveTo(agent.x, agent.y + 1)}>
              BẮC [Y+1]
            </button>
            <button type="button" className="mode-btn" disabled={!alive} onClick={() => moveTo(agent.x, agent.y - 1)}>
              NAM [Y-1]
            </button>
            <button type="button" className="mode-btn" disabled={!alive} onClick={() => moveTo(agent.x + 1, agent.y)}>
              ĐÔNG [X+1]
            </button>
            <button type="button" className="mode-btn" disabled={!alive} onClick={() => moveTo(agent.x - 1, agent.y)}>
              TÂY [X-1]
            </button>
            <button
              type="button"
              className={`mode-btn ${curPercept.glitter ? 'active' : ''}`}
              disabled={!alive || !curPercept.glitter}
              onClick={grabGold}
            >
              GRAB GOLD
            </button>
          </div>
        </div>

        <div className={`info-card ${!alive ? 'rose' : goldGrabbed ? 'green' : 'cyan'}`}>
          <strong className="mono">INFERENCE TRACE // </strong>
          {traceLog}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>03 // CƠ SỞ TRI THỨC KB (CÂU MỆNH ĐỀ ĐÃ TELL)</span>
            <span className="mono">{kb.kbLines.length} SENTENCES</span>
          </div>
          <div
            className="mono"
            style={{
              fontSize: 11.2,
              lineHeight: 1.55,
              maxHeight: 135,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            {kb.kbLines.map((line, i) => (
              <div
                key={i}
                style={{
                  color: line.startsWith('SUY DIỄN') ? 'var(--nv-green-bright)' : 'var(--text-main)',
                  fontWeight: line.startsWith('SUY DIỄN') ? 700 : 400,
                }}
              >
                {String(i + 1).padStart(2, '0')}. {line}
              </div>
            ))}
          </div>
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Luật Wumpus phải viết bằng phép tương đương hai chiều <code>B1,1 ⇔ (P1,2 ∨ P2,1)</code>. Nếu chỉ viết một
          chiều <code>B1,1 ⇒ (P1,2 ∨ P2,1)</code> thì khi thấy <code>¬B1,1</code> tác tử sẽ KHÔNG suy ra được{' '}
          <code>¬P1,2 ∧ ¬P2,1</code>!
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 7.2 — TT-ENTAILS (8 MODELS 3D), CNF 4-STEP & PL-RESOLUTION
// ============================================================================
const TT_WORLD_TUPLES = [
  [false, false, false],
  [true, false, false],
  [false, true, false],
  [true, true, false],
  [false, false, true],
  [true, false, true],
  [false, true, true],
  [true, true, true],
];

const TT_CUSTOM_QUERIES = [
  { id: 'R', label: 'α = R', fn: (p, q, r) => r },
  { id: 'Q', label: 'α = Q', fn: (p, q) => q },
  { id: 'notP_R', label: 'α = ¬P ∧ R', fn: (p, q, r) => !p && r },
  { id: 'P_imp_R', label: 'α = P ⇒ R', fn: (p, q, r) => !p || r },
];

const TT_WUMPUS_QUERIES = [
  { id: 'notP12', label: 'α1 = ¬P1,2 (Ô [1,2] an toàn)', fn: (p12) => !p12 },
  { id: 'notP22', label: 'α2 = ¬P2,2 (Ô [2,2] an toàn?)', fn: (p12, p22) => !p22 },
  { id: 'P22_or_P31', label: 'α3 = P2,2 ∨ P3,1', fn: (p12, p22, p31) => p22 || p31 },
];

const CNF_STEPS_FULL = [
  {
    idx: 0,
    tag: 'INPUT // KB ∧ ¬α',
    title: 'Đầu vào chứng minh phản chứng (AIMA Fig 7.13)',
    formula: 'KB: [ B1,1 ⇔ (P1,2 ∨ P2,1) ] ∧ ¬B1,1   |   Query α = ¬P1,2 ⇒ ¬α = P1,2',
    desc: 'Để chứng minh KB ⊨ ¬P1,2 bằng PL-Resolution, ta chứng minh (KB ∧ ¬α) = (KB ∧ P1,2) không thỏa được (unsatisfiable).',
  },
  {
    idx: 1,
    tag: 'CNF STEP 1 // KHỬ ⇔',
    title: 'Bước 1: Biconditional Elimination (α ⇔ β ≡ (α ⇒ β) ∧ (β ⇒ α))',
    formula: '( B1,1 ⇒ (P1,2 ∨ P2,1) ) ∧ ( (P1,2 ∨ P2,1) ⇒ B1,1 )',
    desc: 'Tách phép tương đương hai chiều ⇔ trong câu R2 thành hội của hai phép kéo theo xuôi và ngược.',
  },
  {
    idx: 2,
    tag: 'CNF STEP 2 // KHỬ ⇒',
    title: 'Bước 2: Implication Elimination (α ⇒ β ≡ ¬α ∨ β)',
    formula: '( ¬B1,1 ∨ P1,2 ∨ P2,1 ) ∧ ( ¬(P1,2 ∨ P2,1) ∨ B1,1 )',
    desc: 'Thay toàn bộ phép kéo theo ⇒ bằng phép tuyển với phủ định của tiền đề.',
  },
  {
    idx: 3,
    tag: 'CNF STEP 3 // ĐẨY ¬ VÀO TRONG',
    title: 'Bước 3: De Morgan & Khử phủ định kép',
    formula: '( ¬B1,1 ∨ P1,2 ∨ P2,1 ) ∧ ( (¬P1,2 ∧ ¬P2,1) ∨ B1,1 )',
    desc: 'Áp dụng luật De Morgan ¬(P1,2 ∨ P2,1) ≡ (¬P1,2 ∧ ¬P2,1) để dấu ¬ chỉ đứng ngay trước ký hiệu nguyên tử.',
  },
  {
    idx: 4,
    tag: 'CNF STEP 4 // PHÂN PHỐI ∨ QUA ∧',
    title: 'Bước 4: Tập 5 Clause CNF hoàn chỉnh',
    formula: 'C1:(¬B1,1∨P1,2∨P2,1), C2:(¬P1,2∨B1,1), C3:(¬P2,1∨B1,1), C4:(¬B1,1), C5:(P1,2)',
    desc: 'Phân phối ∨ lên ∧ tách câu thứ hai thành C2 và C3. Ghép thêm percept C4 (¬B1,1) và mục tiêu phủ định C5 (P1,2).',
  },
  {
    idx: 5,
    tag: 'RESOLVE 1 // HỢP GIẢI C2 + C4',
    title: 'PL-Resolution Bước 1: Triệt tiêu cặp bù B1,1 / ¬B1,1',
    formula: 'RESOLVE( C2: ¬P1,2 ∨ B1,1 ,  C4: ¬B1,1 )  ⊢  C6: ¬P1,2',
    desc: 'Cặp literal bù nhau (B1,1 và ¬B1,1) triệt tiêu nhau tạo thành unit clause mới C6: ¬P1,2.',
  },
  {
    idx: 6,
    tag: 'RESOLVE 2 // EMPTY CLAUSE □',
    title: 'PL-Resolution Bước 2: Sinh Mệnh đề Rỗng □ (Mâu thuẫn!)',
    formula: 'RESOLVE( C6: ¬P1,2 ,  C5: P1,2 )  ⊢  □ (EMPTY CLAUSE / FALSE)',
    desc: 'C6 (¬P1,2) và C5 (P1,2) triệt tiêu hoàn toàn sinh ra mệnh đề rỗng □ ⇒ (KB ∧ P1,2) vô nghiệm ⇒ ĐÃ CHỨNG MINH KB ⊨ ¬P1,2!',
  },
];

function Lesson7_2() {
  const [subMode, setSubMode] = useState('tt'); // 'tt' | 'cnf'
  const [ttPreset, setTtPreset] = useState('custom'); // 'custom' | 'wumpus'
  const [axioms, setAxioms] = useState({ r1: true, r2: true, r3: true });
  const [queryId, setQueryId] = useState('R');
  const [cnfStep, setCnfStep] = useState(0);
  const [includeNotB11, setIncludeNotB11] = useState(true);

  const ttAnalysis = useMemo(() => {
    const queries = ttPreset === 'custom' ? TT_CUSTOM_QUERIES : TT_WUMPUS_QUERIES;
    const activeQ = queries.find((q) => q.id === queryId) || queries[0];
    const symbols = ttPreset === 'custom' ? ['P', 'Q', 'R'] : ['P1,2', 'P2,2', 'P3,1'];

    const worlds = TT_WORLD_TUPLES.map(([a, b, c], idx) => {
      let kbTrue = true;
      if (ttPreset === 'custom') {
        if (axioms.r1 && a) kbTrue = false; // R1: ¬P
        if (axioms.r2 && !(a || b)) kbTrue = false; // R2: P ∨ Q
        if (axioms.r3 && b && !c) kbTrue = false; // R3: Q ⇒ R
      } else {
        // Wumpus Fig 7.5: KB = ¬P1,2 ∧ (P2,2 ∨ P3,1)
        kbTrue = !a && (b || c);
      }
      const alphaTrue = activeQ.fn(a, b, c);
      const counterexample = kbTrue && !alphaTrue;
      return { idx, a, b, c, kbTrue, alphaTrue, counterexample };
    });

    const kbCount = worlds.filter((w) => w.kbTrue).length;
    const alphaCount = worlds.filter((w) => w.alphaTrue).length;
    const counterCount = worlds.filter((w) => w.counterexample).length;
    const entails = counterCount === 0;
    return { worlds, kbCount, alphaCount, counterCount, entails, activeQ, symbols };
  }, [ttPreset, axioms, queryId]);

  const effectiveCnfStep = !includeNotB11 && cnfStep > 4 ? 5 : cnfStep;
  const cnfFailed = !includeNotB11 && cnfStep >= 5;

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // ====================================================
    // SUB-SCENE A: 2x2x2 TRUTH LATTICE (8 POSSIBLE WORLDS)
    // ====================================================
    const ttGroup = new THREE.Group();
    group.add(ttGroup);

    const worldNodes = [];
    const coordFor = (a, b, c) => [a ? 2.6 : -2.6, b ? 4.3 : 1.35, c ? 2.6 : -2.6];

    // Lattice wireframe struts connecting Hamming-distance 1 corners
    const strutMat = new THREE.MeshStandardMaterial({ color: '#24344d', roughness: 0.8 });
    for (let i = 0; i < 8; i++) {
      for (let j = i + 1; j < 8; j++) {
        const diff =
          (TT_WORLD_TUPLES[i][0] !== TT_WORLD_TUPLES[j][0] ? 1 : 0) +
          (TT_WORLD_TUPLES[i][1] !== TT_WORLD_TUPLES[j][1] ? 1 : 0) +
          (TT_WORLD_TUPLES[i][2] !== TT_WORLD_TUPLES[j][2] ? 1 : 0);
        if (diff === 1) {
          const p1 = coordFor(...TT_WORLD_TUPLES[i]);
          const p2 = coordFor(...TT_WORLD_TUPLES[j]);
          ttGroup.add(createStaticBeam(THREE, p1, p2, 0.035, strutMat));
        }
      }
    }

    const coreGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);
    const frameGeo = new THREE.BoxGeometry(1.42, 1.42, 1.42);
    const ringGeo = new THREE.TorusGeometry(0.95, 0.06, 10, 24);

    for (let i = 0; i < 8; i++) {
      const [a, b, c] = TT_WORLD_TUPLES[i];
      const basePos = coordFor(a, b, c);
      const holder = new THREE.Group();
      holder.position.set(basePos[0], basePos[1], basePos[2]);

      const coreMat = new THREE.MeshStandardMaterial({
        color: '#1e293b',
        emissive: '#000000',
        emissiveIntensity: 0.2,
        roughness: 0.35,
        metalness: 0.3,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.castShadow = true;
      holder.add(core);

      const frameMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.9,
        wireframe: true,
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.visible = false;
      holder.add(frame);

      const alertMat = new THREE.MeshStandardMaterial({
        color: '#f43f5e',
        emissive: '#f43f5e',
        emissiveIntensity: 1.2,
      });
      const alertRing = new THREE.Mesh(ringGeo, alertMat);
      alertRing.rotation.x = Math.PI / 2;
      alertRing.visible = false;
      holder.add(alertRing);

      ttGroup.add(holder);
      worldNodes.push({ holder, basePos, core, coreMat, frame, alertRing });
    }

    // ====================================================
    // SUB-SCENE B: 4-STEP CNF PIPELINE + PL-RESOLUTION TREE
    // ====================================================
    const cnfGroup = new THREE.Group();
    cnfGroup.visible = false;
    group.add(cnfGroup);

    // Top row: 4 CNF conversion gate pillars
    const gatePositions = [
      [-4.2, 5.2, -2.5],
      [-1.4, 5.2, -2.5],
      [1.4, 5.2, -2.5],
      [4.2, 5.2, -2.5],
    ];
    const gateMeshes = gatePositions.map((pos) => {
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.35 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.72), mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.castShadow = true;
      cnfGroup.add(m);
      return { mesh: m, mat, pos };
    });

    const gateLinks = [];
    for (let i = 0; i < 3; i++) {
      const lMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#000000' });
      const b = createStaticBeam(THREE, gatePositions[i], gatePositions[i + 1], 0.06, lMat);
      cnfGroup.add(b);
      gateLinks.push({ mesh: b, mat: lMat });
    }

    // Middle row: 5 Clause blocks (C1..C5)
    const clausePositions = [
      [-4.8, 3.1, 0.3],
      [-2.4, 3.1, 0.3],
      [0.0, 3.1, 0.3],
      [2.4, 3.1, 0.3],
      [4.8, 3.1, 0.3],
    ];
    const clauseMeshes = clausePositions.map((pos) => {
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.35 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.65, 0.72), mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.castShadow = true;
      cnfGroup.add(m);
      return { mesh: m, mat, pos };
    });

    // Resolvent C6: ¬P1,2 (from C2 + C4)
    const c6Pos = [0.0, 1.85, 2.2];
    const c6Mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.3 });
    const c6Mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), c6Mat);
    c6Mesh.position.set(c6Pos[0], c6Pos[1], c6Pos[2]);
    cnfGroup.add(c6Mesh);

    const beamC2C6Mat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 });
    const beamC2C6 = createStaticBeam(THREE, clausePositions[1], c6Pos, 0.065, beamC2C6Mat);
    cnfGroup.add(beamC2C6);

    const beamC4C6Mat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 });
    const beamC4C6 = createStaticBeam(THREE, clausePositions[3], c6Pos, 0.065, beamC4C6Mat);
    cnfGroup.add(beamC4C6);

    // Empty Clause Core □ (from C6 + C5)
    const emptyPos = [2.4, 0.85, 3.6];
    const emptyMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.2,
      metalness: 0.5,
    });
    const emptyMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), emptyMat);
    emptyMesh.position.set(emptyPos[0], emptyPos[1], emptyPos[2]);
    cnfGroup.add(emptyMesh);

    const emptyHaloMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 1.4,
      wireframe: true,
    });
    const emptyHalo = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.62, 1.62), emptyHaloMat);
    emptyHalo.position.set(emptyPos[0], emptyPos[1], emptyPos[2]);
    emptyHalo.visible = false;
    cnfGroup.add(emptyHalo);

    const beamC6EmptyMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 1.1 });
    const beamC6Empty = createStaticBeam(THREE, c6Pos, emptyPos, 0.075, beamC6EmptyMat);
    cnfGroup.add(beamC6Empty);

    const beamC5EmptyMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 1.1 });
    const beamC5Empty = createStaticBeam(THREE, clausePositions[4], emptyPos, 0.075, beamC5EmptyMat);
    cnfGroup.add(beamC5Empty);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // 3D OVERVIEW', pos: [0.5, 7.6, 13.0], lookAt: [0, 2.7, 0.4] },
        { id: 'front', label: 'CAM 02 // FRONT PLANE', pos: [0, 4.2, 14.5], lookAt: [0, 2.9, 0] },
        { id: 'side', label: 'CAM 03 // LATTICE ANGLE', pos: [10.5, 6.2, 9.0], lookAt: [0, 2.8, 0] },
      ],
      update: (dt, elapsed, st) => {
        const isTT = st.subMode === 'tt';
        ttGroup.visible = isTT;
        cnfGroup.visible = !isTT;

        if (isTT) {
          const anchors = [];
          const syms = st.ttAnalysis.symbols;
          st.ttAnalysis.worlds.forEach((w, idx) => {
            const n = worldNodes[idx];
            const lift = w.kbTrue ? 0.52 : 0;
            const targetY = n.basePos[1] + lift;
            n.holder.position.y += (targetY - n.holder.position.y) * 0.14;

            const targetScale = w.counterexample ? 1.18 : w.kbTrue ? 1.12 : 0.78;
            const nextScale = n.core.scale.x + (targetScale - n.core.scale.x) * 0.15;
            n.core.scale.set(nextScale, nextScale, nextScale);

            if (w.counterexample) {
              n.coreMat.color.set('#f43f5e');
              n.coreMat.emissive.set('#e11d48');
              n.coreMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 6) * 0.3;
            } else if (w.kbTrue) {
              n.coreMat.color.set('#76b900');
              n.coreMat.emissive.set('#76b900');
              n.coreMat.emissiveIntensity = 0.72;
            } else {
              n.coreMat.color.set('#1e293b');
              n.coreMat.emissive.set('#000000');
              n.coreMat.emissiveIntensity = 0;
            }

            n.frame.visible = w.alphaTrue;
            if (w.alphaTrue) {
              n.frame.rotation.y = elapsed * 0.55;
            }
            n.alertRing.visible = w.counterexample;
            if (w.counterexample) {
              const s = 1.0 + Math.sin(elapsed * 5) * 0.12;
              n.alertRing.scale.set(s, s, 1);
            }

            const labelBits = `${w.a ? 'T' : 'F'},${w.b ? 'T' : 'F'},${w.c ? 'T' : 'F'}`;
            const statusStr = w.counterexample
              ? 'COUNTEREX!'
              : w.kbTrue && w.alphaTrue
              ? 'KB & α'
              : w.kbTrue
              ? 'KB'
              : w.alphaTrue
              ? 'α'
              : 'FALSE';
            anchors.push({
              x: n.holder.position.x,
              y: n.holder.position.y + 0.92,
              z: n.holder.position.z,
              text: `m${idx + 1}(${labelBits}) ${statusStr}`,
              color: w.counterexample ? '#f43f5e' : w.kbTrue ? '#76b900' : w.alphaTrue ? '#38bdf8' : '#475569',
            });
          });

          anchors.push(
            { x: 3.6, y: 0.45, z: -2.6, text: `AXIS X: ${syms[0]}=T`, color: '#94a3b8' },
            { x: -3.6, y: 4.9, z: -2.6, text: `AXIS Y: ${syms[1]}=T`, color: '#94a3b8' },
            { x: -3.6, y: 0.45, z: 3.5, text: `AXIS Z: ${syms[2]}=T`, color: '#94a3b8' }
          );
          return anchors;
        }

        // CNF & PL-Resolution update
        const step = st.cnfStep;
        const hasC4 = st.includeNotB11;
        const gateLabels = ['1. KHỬ ⇔', '2. KHỬ ⇒', '3. DE MORGAN ¬', '4. PHÂN PHỐI ∨/∧'];

        gateMeshes.forEach((g, idx) => {
          const active = step >= idx + 1;
          const current = step === idx + 1;
          g.mat.color.set(active ? '#38bdf8' : '#1e293b');
          g.mat.emissive.set(active ? '#0284c7' : '#000000');
          g.mat.emissiveIntensity = current ? 1.0 : active ? 0.45 : 0;
        });

        gateLinks.forEach((l, idx) => {
          const active = step >= idx + 2;
          l.mat.color.set(active ? '#38bdf8' : '#334155');
          l.mat.emissive.set(active ? '#38bdf8' : '#000000');
          l.mat.emissiveIntensity = active ? 0.7 : 0;
        });

        const clausesVisible = step >= 4;
        const clauseTexts = [
          'C1: ¬B1,1∨P1,2∨P2,1',
          'C2: ¬P1,2∨B1,1',
          'C3: ¬P2,1∨B1,1',
          hasC4 ? 'C4: ¬B1,1 (KB)' : 'C4: [REMOVED]',
          'C5: P1,2 (¬α)',
        ];

        clauseMeshes.forEach((c, idx) => {
          c.mesh.visible = clausesVisible;
          const isRemovedC4 = idx === 3 && !hasC4;
          const isNegGoal = idx === 4;
          const isHighlighted =
            (step === 5 && hasC4 && (idx === 1 || idx === 3)) || (step === 6 && hasC4 && idx === 4);

          if (isRemovedC4) {
            c.mat.color.set('#334155');
            c.mat.emissive.set('#f43f5e');
            c.mat.emissiveIntensity = 0.2;
          } else if (isHighlighted) {
            c.mat.color.set(isNegGoal ? '#f43f5e' : '#76b900');
            c.mat.emissive.set(isNegGoal ? '#e11d48' : '#76b900');
            c.mat.emissiveIntensity = 0.95;
          } else if (isNegGoal) {
            c.mat.color.set('#881337');
            c.mat.emissive.set('#f43f5e');
            c.mat.emissiveIntensity = 0.45;
          } else {
            c.mat.color.set('#1e3a1a');
            c.mat.emissive.set('#76b900');
            c.mat.emissiveIntensity = 0.35;
          }
        });

        const showC6 = step >= 5 && hasC4;
        c6Mesh.visible = showC6;
        beamC2C6.visible = showC6;
        beamC4C6.visible = showC6;
        if (showC6) {
          c6Mat.color.set('#38bdf8');
          c6Mat.emissive.set('#38bdf8');
          c6Mat.emissiveIntensity = step === 5 ? 1.1 : 0.6;
          c6Mesh.rotation.y = elapsed * 1.3;
        }

        const showEmpty = step >= 6 && hasC4;
        emptyMesh.visible = step >= 5;
        emptyHalo.visible = showEmpty;
        beamC6Empty.visible = showEmpty;
        beamC5Empty.visible = showEmpty;
        if (showEmpty) {
          emptyMat.color.set('#f43f5e');
          emptyMat.emissive.set('#e11d48');
          emptyMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 5) * 0.3;
          emptyHalo.rotation.y = -elapsed * 1.1;
          emptyHalo.rotation.x = elapsed * 0.7;
        } else {
          emptyMat.color.set('#1e293b');
          emptyMat.emissive.set('#000000');
          emptyMat.emissiveIntensity = 0;
        }

        const anchors = gateMeshes.map((g, idx) => ({
          x: g.pos[0],
          y: g.pos[1] + 0.72,
          z: g.pos[2],
          text: gateLabels[idx],
          color: step >= idx + 1 ? '#38bdf8' : '#475569',
        }));

        if (clausesVisible) {
          clauseMeshes.forEach((c, idx) => {
            anchors.push({
              x: c.pos[0],
              y: c.pos[1] + 0.65,
              z: c.pos[2],
              text: clauseTexts[idx],
              color: idx === 3 && !hasC4 ? '#f43f5e' : idx === 4 ? '#f43f5e' : '#76b900',
            });
          });
        }
        if (showC6) {
          anchors.push({ x: c6Pos[0], y: c6Pos[1] + 0.85, z: c6Pos[2], text: 'C6: ¬P1,2 (RESOLVENT)', color: '#38bdf8' });
        }
        if (step >= 5) {
          anchors.push({
            x: emptyPos[0],
            y: emptyPos[1] + 1.05,
            z: emptyPos[2],
            text: showEmpty
              ? 'EMPTY CLAUSE [] // CONTRADICTION!'
              : !hasC4
              ? 'SATURATED: NO [] (KB ⊭ α)'
              : 'TARGET: []',
            color: showEmpty ? '#f43f5e' : '#eab308',
          });
        }

        return anchors;
      },
    };
  }, []);

  const curCnfInfo = CNF_STEPS_FULL[Math.min(effectiveCnfStep, CNF_STEPS_FULL.length - 1)];

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch7-2"
        setupScene={setupScene}
        simState={{ subMode, ttAnalysis, cnfStep: effectiveCnfStep, includeNotB11 }}
        statusBadge={
          subMode === 'tt'
            ? 'MOD 7.2A // TT-ENTAILS 8-MODEL 3D LATTICE'
            : 'MOD 7.2B // CNF 4-STEP & PL-RESOLUTION'
        }
        telemetry={
          subMode === 'tt'
            ? [
                { label: 'MODELS M(KB)', value: `${ttAnalysis.kbCount} / 8`, color: '#76b900' },
                { label: 'MODELS M(α)', value: `${ttAnalysis.alphaCount} / 8`, color: '#38bdf8' },
                {
                  label: 'COUNTEREXAMPLES',
                  value: `${ttAnalysis.counterCount}`,
                  color: ttAnalysis.counterCount > 0 ? '#f43f5e' : '#76b900',
                },
                {
                  label: 'ENTAILMENT',
                  value: ttAnalysis.entails ? 'KB ⊨ α [TRUE]' : 'KB ⊭ α [FALSE]',
                  color: ttAnalysis.entails ? '#76b900' : '#f43f5e',
                },
              ]
            : [
                { label: 'PIPELINE STAGE', value: `${effectiveCnfStep} / 6`, color: '#38bdf8' },
                { label: 'KB PERCEPT ¬B1,1', value: includeNotB11 ? 'PRESENT' : 'REMOVED', color: includeNotB11 ? '#76b900' : '#f43f5e' },
                {
                  label: 'RESOLUTION RESULT',
                  value: cnfFailed ? 'NO EMPTY CLAUSE' : effectiveCnfStep === 6 ? 'EMPTY CLAUSE []' : 'IN PROGRESS',
                  color: cnfFailed ? '#eab308' : effectiveCnfStep === 6 ? '#f43f5e' : '#94a3b8',
                },
                {
                  label: 'VERDICT',
                  value: cnfFailed ? 'KB ⊭ ¬P1,2' : effectiveCnfStep === 6 ? 'KB ⊨ ¬P1,2' : 'PENDING',
                  color: cnfFailed ? '#f43f5e' : effectiveCnfStep === 6 ? '#76b900' : '#94a3b8',
                },
              ]
        }
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 7.2 // AIMA SEC 7.4 – 7.5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 7.5, 7.10, 7.13 [PP. 201–216]
            </span>
          </div>
          <h2 className="slide-h1">TT-Entails (8 Mô hình 3D), CNF 4 Bước & PL-Resolution</h2>
          <p className="slide-lead">
            Chuyển đổi giữa <strong>Kiểm tra mô hình 3D (TT-Entails)</strong> chứng minh trực quan{' '}
            <code>KB ⊨ α ⇔ M(KB) ⊆ M(α)</code> và <strong>Quy trình 4 bước CNF + Hợp giải PL-Resolution</strong> rút
            ra mệnh đề rỗng <code>[]</code>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN CHẾ ĐỘ MÔ PHỎNG</span>
            <span className="mono">{subMode === 'tt' ? 'MODEL CHECKING' : 'REFUTATION'}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${subMode === 'tt' ? 'active' : ''}`}
              onClick={() => setSubMode('tt')}
            >
              MODE A // TT-ENTAILS (8 MODELS)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${subMode === 'cnf' ? 'active' : ''}`}
              onClick={() => setSubMode('cnf')}
            >
              MODE B // CNF 4 BƯỚC & RESOLUTION
            </button>
          </div>
        </div>

        {subMode === 'tt' ? (
          <>
            <div className="ctrl-box">
              <div className="ctrl-title">
                <span>02 // CHỌN MIỀN MỆNH ĐỀ & BẬT/TẮT TIÊN ĐỀ KB</span>
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn ${ttPreset === 'custom' ? 'active' : ''}`}
                  onClick={() => {
                    setTtPreset('custom');
                    setQueryId('R');
                  }}
                >
                  AXIOM LAB (P, Q, R)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${ttPreset === 'wumpus' ? 'active' : ''}`}
                  onClick={() => {
                    setTtPreset('wumpus');
                    setQueryId('notP12');
                  }}
                >
                  WUMPUS FIG 7.5 (P1,2, P2,2, P3,1)
                </button>
              </div>

              {ttPreset === 'custom' ? (
                <div className="mode-grid" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className={`mode-btn ${axioms.r1 ? 'active' : ''}`}
                    onClick={() => setAxioms((a) => ({ ...a, r1: !a.r1 }))}
                  >
                    R1: ¬P [{axioms.r1 ? 'ON' : 'OFF'}]
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${axioms.r2 ? 'active' : ''}`}
                    onClick={() => setAxioms((a) => ({ ...a, r2: !a.r2 }))}
                  >
                    R2: P ∨ Q [{axioms.r2 ? 'ON' : 'OFF'}]
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${axioms.r3 ? 'active' : ''}`}
                    onClick={() => setAxioms((a) => ({ ...a, r3: !a.r3 }))}
                  >
                    R3: Q ⇒ R [{axioms.r3 ? 'ON' : 'OFF'}]
                  </button>
                </div>
              ) : (
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--nv-green-bright)', marginTop: 2 }}>
                  KB (Fig 7.5) = ¬P1,2 ∧ (P2,2 ∨ P3,1) — Đúng trên đúng 3/8 mô hình!
                </div>
              )}

              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>03 // CHỌN CÂU TRUY VẤN α (KHUNG CYAN)</span>
              </div>
              <div className="mode-grid">
                {(ttPreset === 'custom' ? TT_CUSTOM_QUERIES : TT_WUMPUS_QUERIES).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`mode-btn cyan ${ttAnalysis.activeQ.id === q.id ? 'active' : ''}`}
                    onClick={() => setQueryId(q.id)}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`info-card ${ttAnalysis.entails ? 'green' : 'rose'}`}>
              <strong className="mono">
                {ttAnalysis.entails ? 'VERDICT // KB ⊨ α (ENTAILED): ' : 'VERDICT // KB ⊭ α (NOT ENTAILED): '}
              </strong>
              {ttAnalysis.entails
                ? `Toàn bộ ${ttAnalysis.kbCount} mô hình Xanh lá thỏa KB đều nằm gọn bên trong khung Cyan của ${ttAnalysis.activeQ.label}. Không tồn tại phản ví dụ!`
                : `Phát hiện ${ttAnalysis.counterCount} phản ví dụ nhấp nháy Đỏ (KB = TRUE nhưng ${ttAnalysis.activeQ.label} = FALSE). Thử bật lại các tiên đề KB để loại phản ví dụ!`}
            </div>
          </>
        ) : (
          <>
            <div className="ctrl-box">
              <div className="ctrl-title">
                <span>02 // ĐIỀU KHIỂN 4 BƯỚC CNF & HỢP GIẢI PL-RESOLUTION</span>
                <span className="mono">STEP {effectiveCnfStep}/6</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => setCnfStep((s) => Math.max(0, s - 1))}
                >
                  BƯỚC TRƯỚC
                </nve-button>
                <nve-button
                  interaction="emphasis"
                  size="sm"
                  onClick={() => setCnfStep((s) => Math.min(6, s + 1))}
                >
                  BƯỚC TIẾP THEO
                </nve-button>
                <nve-button
                  interaction={includeNotB11 ? 'destructive' : 'emphasis'}
                  size="sm"
                  onClick={() => setIncludeNotB11((v) => !v)}
                >
                  {includeNotB11 ? 'GỠ ¬B1,1 KHỎI KB (TEST)' : 'KHÔI PHỤC ¬B1,1'}
                </nve-button>
              </div>
              <div className="mode-grid" style={{ marginTop: 2 }}>
                {CNF_STEPS_FULL.map((s) => (
                  <button
                    key={s.idx}
                    type="button"
                    className={`mode-btn ${effectiveCnfStep === s.idx ? 'active' : ''}`}
                    onClick={() => setCnfStep(s.idx)}
                  >
                    B{s.idx}
                  </button>
                ))}
              </div>
            </div>

            <div className={`info-card ${cnfFailed ? 'rose' : effectiveCnfStep === 6 ? 'green' : 'cyan'}`}>
              <strong className="mono">{cnfFailed ? 'SATURATED // KHÔNG SINH ĐƯỢC [] : ' : `${curCnfInfo.tag}: `}</strong>
              <div className="mono" style={{ fontSize: 11.5, margin: '4px 0', color: 'var(--text-strong)' }}>
                {cnfFailed
                  ? 'Thiếu C4 (¬B1,1) ⇒ Không thể triệt tiêu B1,1 khỏi C2 (¬P1,2 ∨ B1,1) ⇒ PL-Resolution dừng với new ⊆ clauses!'
                  : curCnfInfo.formula}
              </div>
              <div>
                {cnfFailed
                  ? 'Kết luận nhân quả: Khi thiếu percept ¬B1,1, tập mệnh đề (KB ∧ P1,2) vẫn thỏa được ⇒ KB ⊭ ¬P1,2.'
                  : curCnfInfo.desc}
              </div>
            </div>
          </>
        )}

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          <strong>TT-Entails?</strong> chạy <code>O(2^n)</code> thời gian, <code>O(n)</code> bộ nhớ (DFS) — bài toán
          entailment mệnh đề là <strong>co-NP-complete</strong>. <strong>PL-Resolution</strong> là{' '}
          <em>refutation-complete</em> dựa trên định lý <code>KB ⊨ α ⇔ (KB ∧ ¬α) unsatisfiable</code>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 7.3 — HORN CLAUSES: FORWARD vs BACKWARD CHAINING 3D (AIMA FIG 7.15/7.16)
// ============================================================================
const HORN_RULES = [
  { id: 'R1', body: ['A', 'B'], head: 'L', label: 'A ∧ B ⇒ L' },
  { id: 'R2', body: ['A', 'P'], head: 'L', label: 'A ∧ P ⇒ L' },
  { id: 'R3', body: ['B', 'L'], head: 'M', label: 'B ∧ L ⇒ M' },
  { id: 'R4', body: ['L', 'M'], head: 'P', label: 'L ∧ M ⇒ P' },
  { id: 'R5', body: ['P'], head: 'Q', label: 'P ⇒ Q' },
];

const HORN_SYMBOLS = ['A', 'B', 'L', 'M', 'P', 'Q'];

function computeForwardChainingTrace(factA, factB, query) {
  const counts = {};
  for (const r of HORN_RULES) counts[r.id] = r.body.length;
  const inferred = new Set();
  const agenda = [];
  if (factA) agenda.push('A');
  if (factB) agenda.push('B');

  const steps = [
    {
      step: 0,
      popped: null,
      firedRules: [],
      inferred: [...inferred],
      agenda: [...agenda],
      counts: { ...counts },
      status: 'running',
      msg: `Khởi tạo PL-FC-ENTAILS?(KB, ${query}): agenda = [${agenda.join(', ') || 'rỗng'}], đếm tiền đề count[R1..R5] = [2, 2, 2, 2, 1].`,
    },
  ];

  while (agenda.length > 0) {
    const p = agenda.shift();
    if (p === query) {
      inferred.add(p);
      steps.push({
        step: steps.length,
        popped: p,
        firedRules: [],
        inferred: [...inferred],
        agenda: [...agenda],
        counts: { ...counts },
        status: 'proved',
        msg: `POP(${p}) trùng đúng truy vấn đích ${query} ⇒ TRẢ VỀ TRUE! (KB ⊨ ${query}, độ phức tạp tuyến tính O(|KB|)).`,
      });
      return steps;
    }

    if (inferred.has(p)) {
      steps.push({
        step: steps.length,
        popped: p,
        firedRules: [],
        inferred: [...inferred],
        agenda: [...agenda],
        counts: { ...counts },
        status: 'running',
        msg: `POP(${p}): Đã nằm trong inferred[], bỏ qua để không duyệt lặp.`,
      });
      continue;
    }

    inferred.add(p);
    const fired = [];
    const pushed = [];
    const decremented = [];

    for (const r of HORN_RULES) {
      if (r.body.includes(p)) {
        counts[r.id] = Math.max(0, counts[r.id] - 1);
        decremented.push(`${r.id}→${counts[r.id]}`);
        if (counts[r.id] === 0) {
          fired.push(r.id);
          agenda.push(r.head);
          pushed.push(r.head);
        }
      }
    }

    steps.push({
      step: steps.length,
      popped: p,
      firedRules: fired,
      inferred: [...inferred],
      agenda: [...agenda],
      counts: { ...counts },
      status: 'running',
      msg: `POP(${p}) → đánh dấu inferred[${p}]=true. Giảm count: ${decremented.join(', ') || 'không có'}${
        pushed.length ? `. Đủ tiền đề ⇒ PUSH(${pushed.join(', ')}) vào agenda!` : '.'
      }`,
    });
  }

  steps.push({
    step: steps.length,
    popped: null,
    firedRules: [],
    inferred: [...inferred],
    agenda: [],
    counts: { ...counts },
    status: 'failed',
    msg: `AGENDA RỖNG tại điểm bất động (fixed point = {${[...inferred].join(', ') || '∅'}}), chưa tới ${query} ⇒ TRẢ VỀ FALSE (KB ⊭ ${query})!`,
  });
  return steps;
}

function computeBackwardChainingTrace(factA, factB, query) {
  const facts = new Set();
  if (factA) facts.add('A');
  if (factB) facts.add('B');

  const steps = [];
  const proved = new Set();
  const failed = new Set();

  steps.push({
    step: 0,
    activeGoal: query,
    activeRule: null,
    goalStack: [query],
    proved: [],
    failed: [],
    status: 'running',
    msg: `Khởi tạo Backward Chaining từ đích ${query} (Goal-directed): cần chứng minh ${query} từ tập sự kiện {${[...facts].join(', ') || '∅'}}.`,
  });

  function prove(goal, stack) {
    if (proved.has(goal)) return true;
    if (facts.has(goal)) {
      proved.add(goal);
      steps.push({
        step: steps.length,
        activeGoal: goal,
        activeRule: null,
        goalStack: [...stack],
        proved: [...proved],
        failed: [...failed],
        status: 'running',
        msg: `Đích con ${goal} là FACT có sẵn trong KB ⇒ CHỨNG MINH ĐƯỢC ${goal}!`,
      });
      return true;
    }

    const matchingRules = HORN_RULES.filter((r) => r.head === goal);
    // Order R1 (A∧B⇒L) before R2 (A∧P⇒L) or try R2 first to show cycle detection?
    // Try in KB order: R1..R5, so R1 is tested cleanly; if user queries L, R1 succeeds, if A or B missing R1 fails then R2 detects cycle on P→L!
    for (const r of matchingRules) {
      steps.push({
        step: steps.length,
        activeGoal: goal,
        activeRule: r.id,
        goalStack: [...stack],
        proved: [...proved],
        failed: [...failed],
        status: 'running',
        msg: `Thử luật ${r.id} (${r.label}) để chứng minh ${goal} ⇒ đẩy các đích con [${r.body.join(', ')}].`,
      });

      let allOk = true;
      for (const sub of r.body) {
        if (stack.includes(sub)) {
          steps.push({
            step: steps.length,
            activeGoal: sub,
            activeRule: r.id,
            goalStack: [...stack, sub],
            proved: [...proved],
            failed: [...failed, sub],
            status: 'running',
            msg: `Phát hiện CHU TRÌNH (Loop check): đích con ${sub} đang nằm trên stack [${stack.join('→')}] ⇒ cắt nhánh ${r.id}!`,
          });
          allOk = false;
          break;
        }
        const ok = prove(sub, [...stack, sub]);
        if (!ok) {
          allOk = false;
          break;
        }
      }

      if (allOk) {
        proved.add(goal);
        steps.push({
          step: steps.length,
          activeGoal: goal,
          activeRule: r.id,
          goalStack: [...stack],
          proved: [...proved],
          failed: [...failed],
          status: 'running',
          msg: `Mọi tiền đề của ${r.id} (${r.body.join(' ∧ ')}) đã thỏa ⇒ SUY RA ${goal} thành công!`,
        });
        return true;
      }
    }

    failed.add(goal);
    steps.push({
      step: steps.length,
      activeGoal: goal,
      activeRule: null,
      goalStack: [...stack],
      proved: [...proved],
      failed: [...failed],
      status: 'running',
      msg: `Không còn luật hoặc fact nào chứng minh được ${goal} ⇒ THẤT BẠI tại ${goal}, quay lui (backtrack).`,
    });
    return false;
  }

  const ok = prove(query, [query]);
  steps.push({
    step: steps.length,
    activeGoal: query,
    activeRule: null,
    goalStack: [],
    proved: [...proved],
    failed: [...failed],
    status: ok ? 'proved' : 'failed',
    msg: ok
      ? `HOÀN TẤT BACKWARD CHAINING: Đã chứng minh ${query} theo hướng đích (Goal-directed) ⇒ KB ⊨ ${query}!`
      : `KẾT LUẬN BACKWARD CHAINING: Thiếu sự kiện nền (Fact A hoặc Fact B đang TẮT) ⇒ KHÔNG THỂ CHỨNG MINH ${query}!`,
  });
  return steps;
}

function Lesson7_3() {
  const [algo, setAlgo] = useState('fc'); // 'fc' | 'bc'
  const [factA, setFactA] = useState(true);
  const [factB, setFactB] = useState(true);
  const [query, setQuery] = useState('Q');
  const [stepIdx, setStepIdx] = useState(0);

  const trace = useMemo(
    () => (algo === 'fc' ? computeForwardChainingTrace(factA, factB, query) : computeBackwardChainingTrace(factA, factB, query)),
    [algo, factA, factB, query]
  );

  const clampedIdx = Math.min(stepIdx, trace.length - 1);
  const snap = trace[clampedIdx];

  const switchAndReset = (fn) => {
    fn();
    setStepIdx(0);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // 3D coordinates of Horn symbols (tiered AND-OR graph)
    const nodePos = {
      A: [-3.4, 0.9, 2.5],
      B: [3.4, 0.9, 2.5],
      L: [0.0, 2.4, 1.1],
      M: [3.1, 3.8, -0.4],
      P: [-1.4, 5.1, -1.6],
      Q: [0.0, 6.6, -2.7],
    };

    // AND-gate junction hubs for R1..R5
    const gatePos = {
      R1: [0.0, 1.55, 2.0], // A ∧ B ⇒ L
      R2: [-2.8, 3.15, 0.3], // A ∧ P ⇒ L
      R3: [3.3, 2.45, 0.9], // B ∧ L ⇒ M
      R4: [0.9, 4.15, -0.6], // L ∧ M ⇒ P
      R5: [-0.7, 5.85, -2.15], // P ⇒ Q
    };

    const symNodes = {};
    const sphereGeo = new THREE.OctahedronGeometry(0.58, 1);
    const ringGeo = new THREE.TorusGeometry(0.82, 0.05, 10, 28);

    for (const sym of HORN_SYMBOLS) {
      const p = nodePos[sym];
      const mat = new THREE.MeshStandardMaterial({
        color: '#1e293b',
        emissive: '#000000',
        emissiveIntensity: 0.2,
        roughness: 0.3,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(p[0], p[1], p[2]);
      mesh.castShadow = true;
      group.add(mesh);

      const rMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.9,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p[0], p[1], p[2]);
      ring.visible = false;
      group.add(ring);

      symNodes[sym] = { mesh, mat, ring, rMat, pos: p };
    }

    // Rule gates & beams
    const gateNodes = {};
    const gateGeo = new THREE.BoxGeometry(0.62, 0.42, 0.62);
    for (const r of HORN_RULES) {
      const gp = gatePos[r.id];
      const gMat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.4 });
      const gMesh = new THREE.Mesh(gateGeo, gMat);
      gMesh.position.set(gp[0], gp[1], gp[2]);
      group.add(gMesh);

      const inBeams = r.body.map((bSym) => {
        const bMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#000000', roughness: 0.5 });
        const bm = createStaticBeam(THREE, nodePos[bSym], gp, 0.055, bMat);
        group.add(bm);
        return { mesh: bm, mat: bMat, from: bSym };
      });

      const outMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#000000', roughness: 0.5 });
      const outBeam = createStaticBeam(THREE, gp, nodePos[r.head], 0.068, outMat);
      group.add(outBeam);

      gateNodes[r.id] = { mesh: gMesh, mat: gMat, inBeams, outBeam, outMat, pos: gp, rule: r };
    }

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // AND-OR GRAPH', pos: [0.6, 6.2, 12.6], lookAt: [0, 3.6, 0] },
        { id: 'side', label: 'CAM 02 // DEPTH VIEW', pos: [10.4, 5.2, 6.5], lookAt: [0, 3.4, 0] },
        { id: 'top', label: 'CAM 03 // TOP LOGIC', pos: [0, 14.5, 4.5], lookAt: [0, 2.5, 0] },
      ],
      update: (dt, elapsed, st) => {
        const s = st.snap;
        const isFC = st.algo === 'fc';
        const provedSet = new Set(isFC ? s.inferred : s.proved);
        const failedSet = new Set(isFC ? [] : s.failed);
        const agendaSet = new Set(isFC ? s.agenda : []);
        const stackSet = new Set(isFC ? [] : s.goalStack);

        const anchors = [];

        for (const sym of HORN_SYMBOLS) {
          const n = symNodes[sym];
          const isFactOff = (sym === 'A' && !st.factA) || (sym === 'B' && !st.factB);
          const isProved = provedSet.has(sym);
          const isFailed = failedSet.has(sym) || (s.status === 'failed' && sym === st.query);
          const isActive = isFC ? s.popped === sym : s.activeGoal === sym;
          const isPending = isFC ? agendaSet.has(sym) : stackSet.has(sym);

          if (isFailed) {
            n.mat.color.set('#f43f5e');
            n.mat.emissive.set('#e11d48');
            n.mat.emissiveIntensity = 0.95;
          } else if (isProved) {
            n.mat.color.set('#76b900');
            n.mat.emissive.set('#76b900');
            n.mat.emissiveIntensity = isActive ? 1.15 : 0.62;
          } else if (isPending) {
            n.mat.color.set('#38bdf8');
            n.mat.emissive.set('#0284c7');
            n.mat.emissiveIntensity = 0.72;
          } else if (isFactOff) {
            n.mat.color.set('#3f1d28');
            n.mat.emissive.set('#000000');
            n.mat.emissiveIntensity = 0;
          } else {
            n.mat.color.set('#1e293b');
            n.mat.emissive.set('#000000');
            n.mat.emissiveIntensity = 0;
          }

          n.ring.visible = isActive || sym === st.query;
          if (n.ring.visible) {
            n.rMat.color.set(isActive ? '#facc15' : '#38bdf8');
            n.rMat.emissive.set(isActive ? '#eab308' : '#38bdf8');
            n.ring.rotation.z = elapsed * 2.0;
          }

          const sc = isActive ? 1.2 + Math.sin(elapsed * 5) * 0.08 : isProved ? 1.08 : 0.92;
          n.mesh.scale.set(sc, sc, sc);

          let tag = sym;
          if (sym === 'A') tag = `A [${st.factA ? 'FACT' : 'OFF'}]`;
          if (sym === 'B') tag = `B [${st.factB ? 'FACT' : 'OFF'}]`;
          if (sym === st.query) tag += ' (QUERY)';
          if (isProved) tag += ' [TRUE]';
          else if (isFailed) tag += ' [FAIL]';

          anchors.push({
            x: n.pos[0],
            y: n.pos[1] + 0.95,
            z: n.pos[2],
            text: tag,
            color: isFailed ? '#f43f5e' : isProved ? '#76b900' : isPending ? '#38bdf8' : '#64748b',
          });
        }

        // Update Rule AND-Gates and beams
        for (const r of HORN_RULES) {
          const g = gateNodes[r.id];
          const cnt = isFC ? s.counts[r.id] : r.body.filter((b) => !provedSet.has(b)).length;
          const fired = isFC ? cnt === 0 : s.activeRule === r.id || (provedSet.has(r.head) && r.body.every((b) => provedSet.has(b)));
          const isFocusRule = isFC ? s.firedRules.includes(r.id) : s.activeRule === r.id;

          if (fired) {
            g.mat.color.set('#76b900');
            g.mat.emissive.set('#76b900');
            g.mat.emissiveIntensity = isFocusRule ? 1.2 : 0.65;
          } else if (isFocusRule) {
            g.mat.color.set('#38bdf8');
            g.mat.emissive.set('#38bdf8');
            g.mat.emissiveIntensity = 1.0;
          } else {
            g.mat.color.set('#1e293b');
            g.mat.emissive.set('#000000');
            g.mat.emissiveIntensity = 0;
          }

          g.inBeams.forEach((b) => {
            const lit = provedSet.has(b.from);
            const activeGoalEdge = !isFC && s.activeRule === r.id;
            b.mat.color.set(lit ? '#76b900' : activeGoalEdge ? '#38bdf8' : '#263348');
            b.mat.emissive.set(lit ? '#76b900' : activeGoalEdge ? '#38bdf8' : '#000000');
            b.mat.emissiveIntensity = lit ? 0.7 : activeGoalEdge ? 0.85 : 0;
          });

          g.outMat.color.set(fired ? '#76b900' : isFocusRule ? '#38bdf8' : '#263348');
          g.outMat.emissive.set(fired ? '#76b900' : isFocusRule ? '#38bdf8' : '#000000');
          g.outMat.emissiveIntensity = fired ? 0.85 : isFocusRule ? 0.9 : 0;

          anchors.push({
            x: g.pos[0],
            y: g.pos[1] + 0.52,
            z: g.pos[2],
            text: isFC ? `${r.id} [cnt=${cnt}]` : `${r.id}: ${r.label}`,
            color: fired ? '#76b900' : isFocusRule ? '#38bdf8' : '#64748b',
          });
        }

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch7-3"
        setupScene={setupScene}
        simState={{ algo, factA, factB, query, snap }}
        statusBadge={
          algo === 'fc' ? 'MOD 7.3 // PL-FC-ENTAILS (FORWARD CHAINING)' : 'MOD 7.3 // BACKWARD CHAINING (GOAL-DIRECTED)'
        }
        telemetry={[
          { label: 'ENGINE', value: algo === 'fc' ? 'FORWARD (DATA-DRIVEN)' : 'BACKWARD (GOAL-DIRECTED)', color: '#38bdf8' },
          { label: 'STEP', value: `${clampedIdx} / ${trace.length - 1}` },
          {
            label: algo === 'fc' ? 'AGENDA' : 'GOAL STACK',
            value: (algo === 'fc' ? snap.agenda : snap.goalStack).join(' → ') || 'EMPTY',
            color: '#eab308',
          },
          {
            label: 'RESULT',
            value:
              snap.status === 'proved'
                ? `KB ⊨ ${query} [TRUE]`
                : snap.status === 'failed'
                ? `KB ⊭ ${query} [FAIL]`
                : 'RUNNING...',
            color: snap.status === 'proved' ? '#76b900' : snap.status === 'failed' ? '#f43f5e' : '#94a3b8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 7.3 // AIMA SEC 7.5.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 7.14 – 7.15 [PP. 217–220]
            </span>
          </div>
          <h2 className="slide-h1">Mệnh đề Horn: Forward vs Backward Chaining 3D</h2>
          <p className="slide-lead">
            Đồ thị <strong>AND-OR</strong> kinh điển của AIMA (<code>P⇒Q, L∧M⇒P, B∧L⇒M, A∧P⇒L, A∧B⇒L</code>). Thử tắt{' '}
            <strong>Fact A</strong> hoặc <strong>Fact B</strong> để kiểm chứng tính nhân quả: mọi bộ đếm{' '}
            <code>count[c]</code> dừng lại và chứng minh thất bại!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN CHIẾN LƯỢC SUY DIỄN</span>
            <span className="mono">O(|KB|) LINEAR</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${algo === 'fc' ? 'active' : ''}`}
              onClick={() => switchAndReset(() => setAlgo('fc'))}
            >
              FORWARD CHAINING (PL-FC-ENTAILS)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${algo === 'bc' ? 'active' : ''}`}
              onClick={() => switchAndReset(() => setAlgo('bc'))}
            >
              BACKWARD CHAINING (GOAL-DIRECTED)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // BẬT / TẮT SỰ KIỆN NỀN (FACTS) & TRUY VẤN ĐÍCH</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${factA ? 'active' : ''}`}
              onClick={() => switchAndReset(() => setFactA((v) => !v))}
            >
              FACT A [{factA ? 'ON' : 'OFF'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${factB ? 'active' : ''}`}
              onClick={() => switchAndReset(() => setFactB((v) => !v))}
            >
              FACT B [{factB ? 'ON' : 'OFF'}]
            </button>
            {['Q', 'P', 'M', 'L'].map((qSym) => (
              <button
                key={qSym}
                type="button"
                className={`mode-btn cyan ${query === qSym ? 'active' : ''}`}
                onClick={() => switchAndReset(() => setQuery(qSym))}
              >
                QUERY {qSym}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
            >
              BƯỚC TRƯỚC
            </nve-button>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => setStepIdx((s) => Math.min(trace.length - 1, s + 1))}
            >
              BƯỚC TIẾP THEO
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => setStepIdx(trace.length - 1)}
            >
              CHẠY ĐẾN CUỐI
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => setStepIdx(0)}>
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${snap.status === 'proved' ? 'green' : snap.status === 'failed' ? 'rose' : 'cyan'}`}>
          <strong className="mono">STEP {clampedIdx} // </strong>
          {snap.msg}
        </div>

        {algo === 'fc' && (
          <div className="ctrl-box">
            <div className="ctrl-title">
              <span>03 // BẢNG ĐẾM TIỀN ĐỀ count[c] (FIG 7.14)</span>
              <span className="mono">INFERRED: {snap.inferred.join(', ') || '∅'}</span>
            </div>
            <div className="mode-grid">
              {HORN_RULES.map((r) => {
                const c = snap.counts[r.id];
                return (
                  <div
                    key={r.id}
                    className="mono"
                    style={{
                      fontSize: 11.2,
                      padding: '4px 8px',
                      border: '1px solid var(--border-subtle)',
                      borderLeft: `2px solid ${c === 0 ? 'var(--nv-green)' : 'var(--border-strong)'}`,
                      background: 'var(--bg-panel)',
                      color: c === 0 ? 'var(--nv-green-bright)' : 'var(--text-main)',
                    }}
                  >
                    {r.id}: {r.label} [cnt={c}]
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Mệnh đề <strong>Horn</strong> có tối đa 1 literal dương; <strong>Definite clause</strong> có đúng 1 literal
          dương. Cả Forward & Backward Chaining đều <strong>Sound + Complete</strong> cho KB dạng Definite và chạy trong
          thời gian <strong>tuyến tính O(|KB|)</strong> (Backward thường chạm ít luật hơn nhờ hướng đích).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 8.1 — FIRST-ORDER LOGIC SEMANTICS 3D & QUANTIFIER TRAPS (AIMA FIG 8.2)
// ============================================================================
const FOL_OBJECTS = [
  { id: 'Richard', label: 'Richard', pos: [-4.2, 0.9, 0.8] },
  { id: 'John', label: 'John', pos: [4.2, 0.9, 0.8] },
  { id: 'Crown', label: 'Crown', pos: [4.2, 3.2, 0.8] },
  { id: 'LeftLeg_R', label: 'LeftLeg(Richard)', pos: [-4.4, 0.75, -3.2] },
  { id: 'LeftLeg_J', label: 'LeftLeg(John)', pos: [4.4, 0.75, -3.2] },
];

function evaluateFOLSentences(model) {
  const isKing = (id) => Boolean(model.King[id]);
  const isPerson = (id) => Boolean(model.Person[id]);
  const isCrown = (id) => id === 'Crown';
  const isOnHeadJohn = (id) => id === 'Crown' && model.onHeadJohn;

  const evalSentence = (id, title, formula, quantifier, trapTag, predFn, explainFn) => {
    const perObj = FOL_OBJECTS.map((o) => ({ id: o.id, label: o.label, val: predFn(o.id) }));
    const truth = quantifier === 'FORALL' ? perObj.every((p) => p.val) : perObj.some((p) => p.val);
    const focusObj =
      quantifier === 'FORALL'
        ? perObj.find((p) => !p.val) || perObj[0]
        : perObj.find((p) => p.val) || perObj[0];
    return {
      id,
      title,
      formula,
      quantifier,
      trapTag,
      truth,
      perObj,
      focusObj,
      explain: explainFn(truth, perObj, focusObj),
    };
  };

  return [
    evalSentence(
      'S1',
      'S1 // CHUẨN ∀ + ⇒',
      '∀x King(x) ⇒ Person(x)',
      'FORALL',
      'CORRECT FORALL',
      (x) => !isKing(x) || isPerson(x),
      (t, _, f) =>
        t
          ? 'ĐÚNG trên cả 5 đối tượng: mọi đối tượng thỏa King(x) đều thỏa Person(x); 4 đối tượng không phải King làm tiền đề sai nên phép ⇒ đúng tầm thường.'
          : `SAI tại phản ví dụ x = ${f.label}: King(${f.label}) = TRUE nhưng Person(${f.label}) = FALSE!`
    ),
    evalSentence(
      'S2',
      'S2 // BẪY ∀ + ∧',
      '∀x King(x) ∧ Person(x)',
      'FORALL',
      'TRAP: FORALL + AND',
      (x) => isKing(x) && isPerson(x),
      (t, _, f) =>
        t
          ? 'ĐÚNG chỉ khi TẤT CẢ 5 đối tượng (kể cả Vương miện và Chân trái!) đều vừa là Vua vừa là Người.'
          : `BẪY KINH ĐIỂN AIMA: Câu này khẳng định MỌI đối tượng đều là Vua và là Người ⇒ SAI ngay tại x = ${f.label}!`
    ),
    evalSentence(
      'S3',
      'S3 // CHUẨN ∃ + ∧',
      '∃x King(x) ∧ Person(x)',
      'EXISTS',
      'CORRECT EXISTS',
      (x) => isKing(x) && isPerson(x),
      (t, _, f) =>
        t
          ? `ĐÚNG với nhân chứng x = ${f.label}: thỏa đồng thời cả King(${f.label}) và Person(${f.label}).`
          : 'SAI: Không tồn tại bất kỳ đối tượng nào trong miền 5 thực thể vừa là King vừa là Person.'
    ),
    evalSentence(
      'S4',
      'S4 // BẪY ∃ + ⇒',
      '∃x King(x) ⇒ Person(x)',
      'EXISTS',
      'TRAP: EXISTS + IMPLIES',
      (x) => !isKing(x) || isPerson(x),
      (t, _, f) =>
        t
          ? `BẪY KINH ĐIỂN AIMA: Câu cực yếu! Chỉ cần 1 đối tượng KHÔNG phải Vua (nhân chứng x = ${f.label} có King=FALSE) thì FALSE ⇒ Person(${f.label}) lập tức TRUE — đúng ngay cả khi chẳng có Vua nào!`
          : 'SAI chỉ khi TẤT CẢ 5 đối tượng đều là Vua nhưng KHÔNG đối tượng nào là Người!'
    ),
    evalSentence(
      'S5',
      'S5 // QUAN HỆ NHỊ PHÂN',
      '∃x Crown(x) ∧ OnHead(x, John)',
      'EXISTS',
      'BINARY RELATION',
      (x) => isCrown(x) && isOnHeadJohn(x),
      (t) =>
        t
          ? 'ĐÚNG với nhân chứng x = Crown: Crown(Crown) = TRUE và cặp ⟨Crown, John⟩ ∈ OnHead.'
          : 'SAI: Quan hệ OnHead(Crown, John) đang bị TẮT — vương miện không nằm trên đầu John.'
    ),
  ];
}

function Lesson8_1() {
  const [model, setModel] = useState({
    King: { Richard: false, John: true, Crown: false, LeftLeg_R: false, LeftLeg_J: false },
    Person: { Richard: true, John: true, Crown: false, LeftLeg_R: false, LeftLeg_J: false },
    brotherActive: true,
    onHeadJohn: true,
  });
  const [selectedSid, setSelectedSid] = useState('S1');

  const results = useMemo(() => evaluateFOLSentences(model), [model]);
  const activeEval = results.find((r) => r.id === selectedSid) || results[0];

  const togglePred = (pred, objId) => {
    setModel((m) => ({
      ...m,
      [pred]: { ...m[pred], [objId]: !m[pred][objId] },
    }));
  };

  const resetModel = () => {
    setModel({
      King: { Richard: false, John: true, Crown: false, LeftLeg_R: false, LeftLeg_J: false },
      Person: { Richard: true, John: true, Crown: false, LeftLeg_R: false, LeftLeg_J: false },
      brotherActive: true,
      onHeadJohn: true,
    });
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // Pedestals & entity meshes
    const entityVisuals = {};

    const makePedestal = (x, z) => {
      const pMat = new THREE.MeshStandardMaterial({ color: '#141c28', emissive: '#000000', roughness: 0.55 });
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.24, 0.36, 24), pMat);
      ped.position.set(x, 0.18, z);
      ped.receiveShadow = true;
      group.add(ped);

      const haloMat = new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.9 });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.055, 10, 32), haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(x, 0.38, z);
      group.add(halo);
      return { ped, pMat, halo, haloMat };
    };

    // Humanoid figure helper (Richard & John)
    const makePersonMesh = (x, z, bodyColor) => {
      const g = new THREE.Group();
      g.position.set(x, 0.36, z);
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.35 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.35, 16), bodyMat);
      torso.position.y = 0.72;
      torso.castShadow = true;
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), bodyMat);
      head.position.y = 1.72;
      head.castShadow = true;
      g.add(head);
      const kingAuraMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#eab308',
        emissiveIntensity: 1.0,
      });
      const kingRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 10, 24), kingAuraMat);
      kingRing.rotation.x = Math.PI / 2;
      kingRing.position.y = 2.18;
      g.add(kingRing);
      group.add(g);
      return { g, bodyMat, kingRing };
    };

    // Richard
    const richPed = makePedestal(-4.2, 0.8);
    const richFig = makePersonMesh(-4.2, 0.8, '#38bdf8');
    entityVisuals.Richard = { ...richPed, fig: richFig, basePos: [-4.2, 0.9, 0.8] };

    // John
    const johnPed = makePedestal(4.2, 0.8);
    const johnFig = makePersonMesh(4.2, 0.8, '#76b900');
    entityVisuals.John = { ...johnPed, fig: johnFig, basePos: [4.2, 0.9, 0.8] };

    // Crown (floats onto John's head OR rests on center pedestal [0, 0.36, 2.5])
    const crownStandPed = makePedestal(0, 2.5);
    const crownGroup = new THREE.Group();
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.2,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 12, 24), crownMat);
    band.rotation.x = Math.PI / 2;
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 6), crownMat);
      spire.position.set(Math.cos(ang) * 0.42, 0.22, Math.sin(ang) * 0.42);
      crownGroup.add(spire);
    }
    crownGroup.position.set(4.2, 2.68, 0.8);
    group.add(crownGroup);
    entityVisuals.Crown = { ...crownStandPed, crownGroup, crownMat, basePos: [4.2, 2.8, 0.8] };

    // LeftLeg(Richard) & LeftLeg(John)
    const makeLegObj = (x, z) => {
      const ped = makePedestal(x, z);
      const lMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.55, roughness: 0.35 });
      const g = new THREE.Group();
      g.position.set(x, 0.36, z);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.1, 14), lMat);
      shin.position.y = 0.62;
      g.add(shin);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.62), lMat);
      foot.position.set(0, 0.12, 0.16);
      g.add(foot);
      group.add(g);
      return { ...ped, g, lMat, basePos: [x, 0.9, z] };
    };
    entityVisuals.LeftLeg_R = makeLegObj(-4.4, -3.2);
    entityVisuals.LeftLeg_J = makeLegObj(4.4, -3.2);

    // Relation Beam: Brother(Richard, John) <->
    const brotherMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.95,
    });
    const brotherBeam = createStaticBeam(THREE, [-3.6, 1.35, 0.8], [3.6, 1.35, 0.8], 0.075, brotherMat);
    group.add(brotherBeam);

    // Relation Beam: OnHead(Crown, John)
    const onHeadMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 1.0,
    });
    const onHeadBeam = createStaticBeam(THREE, [4.2, 2.15, 0.8], [4.2, 2.68, 0.8], 0.06, onHeadMat);
    group.add(onHeadBeam);

    // Function Beams: LeftLeg(Richard), LeftLeg(John)
    const fnMat = new THREE.MeshStandardMaterial({
      color: '#a78bfa',
      emissive: '#8b5cf6',
      emissiveIntensity: 0.75,
    });
    const fnBeamR = createStaticBeam(THREE, [-4.2, 0.8, 0.2], [-4.4, 0.8, -2.6], 0.055, fnMat);
    const fnBeamJ = createStaticBeam(THREE, [4.2, 0.8, 0.2], [4.4, 0.8, -2.6], 0.055, fnMat);
    group.add(fnBeamR);
    group.add(fnBeamJ);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // FOL DOMAIN MODEL', pos: [0, 7.2, 12.2], lookAt: [0, 1.2, -0.4] },
        { id: 'john', label: 'CAM 02 // CROWN & JOHN', pos: [5.5, 4.2, 6.2], lookAt: [3.2, 1.8, 0.8] },
        { id: 'top', label: 'CAM 03 // RELATIONS MAP', pos: [0, 14.2, 3.8], lookAt: [0, 0.5, -0.6] },
      ],
      update: (dt, elapsed, st) => {
        const m = st.model;
        const ev = st.activeEval;

        // Move Crown smoothly onto John's head or onto center pedestal
        const crownTargetX = m.onHeadJohn ? 4.2 : 0;
        const crownTargetY = m.onHeadJohn ? 2.75 + Math.sin(elapsed * 2.5) * 0.06 : 0.82 + Math.sin(elapsed * 2.2) * 0.06;
        const crownTargetZ = m.onHeadJohn ? 0.8 : 2.5;
        crownGroup.position.x += (crownTargetX - crownGroup.position.x) * 0.14;
        crownGroup.position.y += (crownTargetY - crownGroup.position.y) * 0.14;
        crownGroup.position.z += (crownTargetZ - crownGroup.position.z) * 0.14;
        crownGroup.rotation.y = elapsed * 0.9;
        const crownFocus = ev.focusObj?.id === 'Crown';
        crownMat.emissiveIntensity = crownFocus ? 1.35 + Math.sin(elapsed * 6) * 0.35 : 0.75;

        brotherBeam.visible = m.brotherActive;
        onHeadBeam.visible = m.onHeadJohn;

        // Person / King visual cues
        entityVisuals.Richard.fig.bodyMat.color.set(m.Person.Richard ? '#38bdf8' : '#475569');
        entityVisuals.Richard.fig.kingRing.visible = m.King.Richard;
        entityVisuals.John.fig.bodyMat.color.set(m.Person.John ? '#38bdf8' : '#475569');
        entityVisuals.John.fig.kingRing.visible = m.King.John;

        const anchors = [];
        for (const obj of FOL_OBJECTS) {
          const vis = entityVisuals[obj.id];
          const objRes = ev.perObj.find((p) => p.id === obj.id);
          const satisfied = Boolean(objRes?.val);
          const isFocus = ev.focusObj?.id === obj.id;

          vis.haloMat.color.set(satisfied ? '#76b900' : '#f43f5e');
          vis.haloMat.emissive.set(satisfied ? '#76b900' : '#e11d48');
          vis.haloMat.emissiveIntensity = isFocus ? 1.3 + Math.sin(elapsed * 5) * 0.35 : 0.65;

          const preds = [];
          if (m.King[obj.id]) preds.push('King');
          if (m.Person[obj.id]) preds.push('Person');
          if (obj.id === 'Crown') preds.push('Crown');

          const lx = obj.id === 'Crown' ? crownGroup.position.x : vis.basePos[0];
          const ly = obj.id === 'Crown' ? crownGroup.position.y + 0.85 : obj.id === 'Richard' || obj.id === 'John' ? 2.85 : 2.05;
          const lz = obj.id === 'Crown' ? crownGroup.position.z : vis.basePos[2];

          anchors.push({
            x: lx,
            y: ly,
            z: lz,
            text: `${obj.label} {${preds.join(',') || '∅'}} [${satisfied ? 'T' : 'F'}]`,
            color: satisfied ? '#76b900' : '#f43f5e',
          });
        }

        if (m.brotherActive) {
          anchors.push({ x: 0, y: 1.75, z: 0.8, text: 'Brother(Richard, John) [SYM]', color: '#38bdf8' });
        }
        anchors.push({ x: -4.5, y: 1.15, z: -1.2, text: 'fn: LeftLeg(Richard)', color: '#a78bfa' });
        anchors.push({ x: 4.5, y: 1.15, z: -1.2, text: 'fn: LeftLeg(John)', color: '#a78bfa' });

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch8-1"
        setupScene={setupScene}
        simState={{ model, activeEval }}
        statusBadge="MOD 8.1 // FOL INTERPRETATION MODEL (AIMA FIG 8.2)"
        telemetry={[
          { label: 'DOMAIN |D|', value: '5 OBJECTS', color: '#38bdf8' },
          { label: 'INSPECTING', value: activeEval.id, color: '#eab308' },
          {
            label: 'TRUTH VALUE',
            value: activeEval.truth ? 'TRUE' : 'FALSE',
            color: activeEval.truth ? '#76b900' : '#f43f5e',
          },
          {
            label: activeEval.quantifier === 'FORALL' ? 'CHECK / COUNTEREX' : 'WITNESS',
            value: activeEval.focusObj.label,
            color: activeEval.truth ? '#76b900' : '#f43f5e',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 8.1 // AIMA SEC 8.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 8.2 [PP. 245–252]
            </span>
          </div>
          <h2 className="slide-h1">Ngữ nghĩa Logic Vị từ 3D (Domain, Relations & Bẫy ∀/∃)</h2>
          <p className="slide-lead">
            Thử <strong>bật/tắt vị từ trực tiếp trên 5 đối tượng</strong> trong miền D (<code>Richard, John, Crown,
            LeftLeg</code>) để chứng kiến bộ định giá FOL tính chân trị thời gian thực và vạch trần hai bẫy lượng từ
            kinh điển <code>∀x(P∧Q)</code> và <code>∃x(P⇒Q)</code>!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỈNH SỬA MÔ HÌNH DIỄN GIẢI (INTERPRETATION)</span>
            <nve-button size="sm" container="flat" onClick={resetModel}>
              MẶC ĐỊNH FIG 8.2
            </nve-button>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${model.King.John ? 'active' : ''}`}
              onClick={() => togglePred('King', 'John')}
            >
              King(John) [{model.King.John ? 'T' : 'F'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${model.King.Richard ? 'active' : ''}`}
              onClick={() => togglePred('King', 'Richard')}
            >
              King(Richard) [{model.King.Richard ? 'T' : 'F'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${model.King.Crown ? 'active' : ''}`}
              onClick={() => togglePred('King', 'Crown')}
            >
              King(Crown) [{model.King.Crown ? 'T' : 'F'}]
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${model.Person.John ? 'active' : ''}`}
              onClick={() => togglePred('Person', 'John')}
            >
              Person(John) [{model.Person.John ? 'T' : 'F'}]
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${model.Person.Crown ? 'active' : ''}`}
              onClick={() => togglePred('Person', 'Crown')}
            >
              Person(Crown) [{model.Person.Crown ? 'T' : 'F'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${model.onHeadJohn ? 'active' : ''}`}
              onClick={() => setModel((m) => ({ ...m, onHeadJohn: !m.onHeadJohn }))}
            >
              OnHead(Crown,John) [{model.onHeadJohn ? 'T' : 'F'}]
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // 5 CÂU LOGIC VỊ TỪ KINH ĐIỂN (CLICK ĐỂ SOI TRÊN 3D)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {results.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`mode-btn ${selectedSid === r.id ? 'active' : ''}`}
                onClick={() => setSelectedSid(r.id)}
              >
                <span className="mono" style={{ fontSize: 11.8 }}>
                  {r.id}: {r.formula}
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: r.truth ? 'var(--nv-green-bright)' : 'var(--nv-rose)',
                  }}
                >
                  {r.truth ? '[TRUE]' : '[FALSE]'}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={`info-card ${activeEval.truth ? 'green' : 'rose'}`}>
          <strong className="mono">
            EVAL // {activeEval.formula} = {activeEval.truth ? 'TRUE' : 'FALSE'} :{' '}
          </strong>
          {activeEval.explain}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // </strong>
          Quy tắc vàng thi AIMA: Lượng từ phổ quát <strong>∀ đi với ⇒</strong> (không dùng ∧); lượng từ tồn tại{' '}
          <strong>∃ đi với ∧</strong> (không dùng ⇒ vì chỉ cần một đối tượng làm tiền đề sai như <code>Crown</code> là
          câu đã TRUE tầm thường!). Ngoài ra <code>∀x ∃y Loves(x,y)</code> KHÁC <code>∃y ∀x Loves(x,y)</code>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 9.1 — RECURSIVE UNIFY(x, y, θ) 3D AST ENGINE, OCCUR-CHECK & GMP
// ============================================================================
function mkVar(name, id) {
  return { type: 'var', name, id };
}
function mkConst(name, id) {
  return { type: 'const', name, id };
}
function mkComp(op, args, id) {
  return { type: 'compound', op, args, id };
}

function termToString(t) {
  if (!t) return '';
  if (t.type === 'var' || t.type === 'const') return t.name;
  return `${t.op}(${t.args.map(termToString).join(', ')})`;
}

function applySubstTerm(theta, t, seen = new Set()) {
  if (!t) return t;
  if (t.type === 'var') {
    if (theta[t.name]) {
      if (seen.has(t.name)) {
        return { type: 'const', name: `${t.name}[CYCLE]` };
      }
      const nextSeen = new Set(seen);
      nextSeen.add(t.name);
      return applySubstTerm(theta, theta[t.name], nextSeen);
    }
    return t;
  }
  if (t.type === 'compound') {
    return { ...t, args: t.args.map((a) => applySubstTerm(theta, a, seen)) };
  }
  return t;
}

function formatTheta(theta) {
  const keys = Object.keys(theta);
  if (keys.length === 0) return '{ }';
  return `{ ${keys.map((k) => `${k}/${termToString(applySubstTerm(theta, theta[k]))}`).join(', ')} }`;
}

function occurCheck(varName, term, theta, visited = new Set()) {
  if (term.type === 'var') {
    if (term.name === varName) return true;
    if (theta[term.name] && !visited.has(term.name)) {
      visited.add(term.name);
      return occurCheck(varName, theta[term.name], theta, visited);
    }
    return false;
  }
  if (term.type === 'compound') {
    return term.args.some((a) => occurCheck(varName, a, theta, new Set(visited)));
  }
  return false;
}

const UNIFY_CASES = [
  {
    id: 'c1',
    title: '01 // Knows(John, x) vs Knows(John, Jane)',
    leftLabel: 'Knows(John, x)',
    rightLabel: 'Knows(John, Jane)',
    build: () => ({
      left: mkComp('Knows', [mkConst('John', 'L1'), mkVar('x', 'L2')], 'L0'),
      right: mkComp('Knows', [mkConst('John', 'R1'), mkConst('Jane', 'R2')], 'R0'),
    }),
    note: 'AIMA Table 9.1 (Dòng 1): Cặp cơ bản — khớp vị từ Knows, khớp hằng John = John, gán biến x/Jane.',
  },
  {
    id: 'c2',
    title: '02 // Knows(John, x) vs Knows(y, Bill)',
    leftLabel: 'Knows(John, x)',
    rightLabel: 'Knows(y, Bill)',
    build: () => ({
      left: mkComp('Knows', [mkConst('John', 'L1'), mkVar('x', 'L2')], 'L0'),
      right: mkComp('Knows', [mkVar('y', 'R1'), mkConst('Bill', 'R2')], 'R0'),
    }),
    note: 'AIMA Table 9.1 (Dòng 2): Hợp nhất hai chiều — biến y bên phải nhận hằng John, biến x bên trái nhận hằng Bill.',
  },
  {
    id: 'c3',
    title: '03 // Knows(John, x) vs Knows(y, Mother(y))',
    leftLabel: 'Knows(John, x)',
    rightLabel: 'Knows(y, Mother(y))',
    build: () => ({
      left: mkComp('Knows', [mkConst('John', 'L1'), mkVar('x', 'L2')], 'L0'),
      right: mkComp('Knows', [mkVar('y', 'R1'), mkComp('Mother', [mkVar('y', 'R2a')], 'R2')], 'R0'),
    }),
    note: 'AIMA Table 9.1 (Dòng 3): Ràng buộc dây chuyền! Sau khi y/John, phép thế áp dụng vào Mother(y) ⇒ x/Mother(John).',
  },
  {
    id: 'c4',
    title: '04 // Knows(John, x) vs Knows(x, OJ) [Standardize Apart]',
    leftLabel: 'Knows(John, x)',
    rightLabel: 'Knows(x, OJ)',
    build: (stdApart) => ({
      left: mkComp('Knows', [mkConst('John', 'L1'), mkVar('x', 'L2')], 'L0'),
      right: mkComp('Knows', [mkVar(stdApart ? 'z1' : 'x', 'R1'), mkConst('OJ', 'R2')], 'R0'),
    }),
    note: 'AIMA Table 9.1 (Dòng 4): Trùng tên biến x! Khi chưa Standardize Apart, x phải vừa là John vừa là OJ ⇒ FAIL. Bật Standardize Apart (đổi x→z1) sẽ hợp nhất thành công!',
  },
  {
    id: 'c5',
    title: '05 // P(x, x) vs P(y, f(y)) [Occur-Check Trap!]',
    leftLabel: 'P(x, x)',
    rightLabel: 'P(y, f(y))',
    build: () => ({
      left: mkComp('P', [mkVar('x', 'L1'), mkVar('x', 'L2')], 'L0'),
      right: mkComp('P', [mkVar('y', 'R1'), mkComp('f', [mkVar('y', 'R2a')], 'R2')], 'R0'),
    }),
    note: 'Bẫy OCCUR-CHECK kinh điển: Bước 1 gán x/y; Bước 2 hợp nhất x (đang là y) với f(y) ⇒ y nằm trong f(y) ⇒ FAIL! Nếu tắt Occur-Check (như Prolog), sinh ràng buộc vòng lặp UNSOUND!',
  },
];

function runUnifyTrace(leftTree, rightTree, useOccurCheck) {
  const steps = [];
  let theta = {};

  steps.push({
    step: 0,
    leftId: 'L0',
    rightId: 'R0',
    status: 'running',
    theta: {},
    thetaStr: '{ }',
    msg: `Khởi chạy UNIFY(${termToString(leftTree)}, ${termToString(rightTree)}, θ = { }).`,
  });

  function unifyVar(vNode, otherNode, leftId, rightId) {
    if (theta[vNode.name]) {
      steps.push({
        step: steps.length,
        leftId,
        rightId,
        status: 'running',
        theta: { ...theta },
        thetaStr: formatTheta(theta),
        msg: `UNIFY-VAR: Biến ${vNode.name} đã có binding ${vNode.name}/${termToString(theta[vNode.name])} ∈ θ ⇒ gọi đệ quy UNIFY(${termToString(theta[vNode.name])}, ${termToString(otherNode)}).`,
      });
      return unifyNode(theta[vNode.name], otherNode, leftId, rightId);
    }
    if (otherNode.type === 'var' && theta[otherNode.name]) {
      steps.push({
        step: steps.length,
        leftId,
        rightId,
        status: 'running',
        theta: { ...theta },
        thetaStr: formatTheta(theta),
        msg: `UNIFY-VAR: Biến ${otherNode.name} đã có binding ${otherNode.name}/${termToString(theta[otherNode.name])} ∈ θ ⇒ gọi đệ quy.`,
      });
      return unifyNode(vNode, theta[otherNode.name], leftId, rightId);
    }
    if (useOccurCheck && occurCheck(vNode.name, otherNode, theta)) {
      steps.push({
        step: steps.length,
        leftId,
        rightId,
        status: 'occur_fail',
        theta: { ...theta },
        thetaStr: formatTheta(theta),
        msg: `OCCUR-CHECK FAIL! Biến ${vNode.name} xuất hiện ngay bên trong biểu thức ${termToString(otherNode)} ⇒ Không thể tạo biểu thức hữu hạn, trả về FAILURE!`,
      });
      return false;
    }

    const cyclicWarning = !useOccurCheck && occurCheck(vNode.name, otherNode, theta);
    theta = { ...theta, [vNode.name]: otherNode };
    steps.push({
      step: steps.length,
      leftId,
      rightId,
      status: cyclicWarning ? 'unsound' : 'bind',
      theta: { ...theta },
      thetaStr: formatTheta(theta),
      msg: cyclicWarning
        ? `CẢNH BÁO PROLOG UNSOUND (ĐÃ TẮT OCCUR-CHECK): Ép gán vòng lặp ${vNode.name} / ${termToString(otherNode)} (tạo cây vô hạn f(f(f(...))))!`
        : `Thêm phép thế { ${vNode.name} / ${termToString(otherNode)} } vào θ ⇒ θ = ${formatTheta(theta)}.`,
    });
    return true;
  }

  function unifyNode(x, y, leftId = x.id, rightId = y.id) {
    if (x.type === y.type && (x.type === 'const' || x.type === 'var') && x.name === y.name) {
      steps.push({
        step: steps.length,
        leftId,
        rightId,
        status: 'match',
        theta: { ...theta },
        thetaStr: formatTheta(theta),
        msg: `Khớp đồng nhất: ${x.name} = ${y.name} ⇒ giữ nguyên θ = ${formatTheta(theta)}.`,
      });
      return true;
    }
    if (x.type === 'var') return unifyVar(x, y, leftId, rightId);
    if (y.type === 'var') return unifyVar(y, x, leftId, rightId);

    if (x.type === 'compound' && y.type === 'compound') {
      if (x.op !== y.op || x.args.length !== y.args.length) {
        steps.push({
          step: steps.length,
          leftId,
          rightId,
          status: 'fail',
          theta: { ...theta },
          thetaStr: formatTheta(theta),
          msg: `Xung đột hàm/vị từ: ${x.op}/${x.args.length} ≠ ${y.op}/${y.args.length} ⇒ FAILURE!`,
        });
        return false;
      }
      steps.push({
        step: steps.length,
        leftId,
        rightId,
        status: 'match',
        theta: { ...theta },
        thetaStr: formatTheta(theta),
        msg: `Khớp vị từ gốc ${x.op} = ${y.op} (arity ${x.args.length}) ⇒ duyệt đệ quy từng cặp đối số.`,
      });
      for (let i = 0; i < x.args.length; i++) {
        const ok = unifyNode(x.args[i], y.args[i], x.args[i].id, y.args[i].id);
        if (!ok) return false;
      }
      return true;
    }

    steps.push({
      step: steps.length,
      leftId,
      rightId,
      status: 'fail',
      theta: { ...theta },
      thetaStr: formatTheta(theta),
      msg: `XUNG ĐỘT HẰNG SỐ (CLASH): Không thể hợp nhất ${termToString(x)} với ${termToString(y)} ⇒ FAILURE!`,
    });
    return false;
  }

  const ok = unifyNode(leftTree, rightTree, leftTree.id, rightTree.id);
  const hadUnsound = steps.some((s) => s.status === 'unsound');
  if (ok) {
    steps.push({
      step: steps.length,
      leftId: 'L0',
      rightId: 'R0',
      status: hadUnsound ? 'unsound' : 'success',
      theta: { ...theta },
      thetaStr: formatTheta(theta),
      msg: hadUnsound
        ? `HOÀN TẤT UNSOUND (PROLOG MODE): Thu được phép thế vòng lặp vô hạn — vi phạm tính đúng đắn (soundness)!`
        : `HỢP NHẤT THÀNH CÔNG! MGU (Most General Unifier) = ${formatTheta(theta)}.`,
    });
  }
  return steps;
}

function flattenASTNodes(tree, prefix) {
  const map = {};
  const walk = (n) => {
    map[n.id] = n;
    if (n.type === 'compound') n.args.forEach(walk);
  };
  walk(tree);
  return map;
}

function Lesson9_1() {
  const [caseId, setCaseId] = useState('c1');
  const [stdApart, setStdApart] = useState(false);
  const [useOccurCheck, setUseOccurCheck] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);

  const activeCase = UNIFY_CASES.find((c) => c.id === caseId) || UNIFY_CASES[0];

  const { leftTree, rightTree, trace } = useMemo(() => {
    const built = activeCase.build(stdApart);
    const tr = runUnifyTrace(built.left, built.right, useOccurCheck);
    return { leftTree: built.left, rightTree: built.right, trace: tr };
  }, [activeCase, stdApart, useOccurCheck]);

  const clampedIdx = Math.min(stepIdx, trace.length - 1);
  const snap = trace[clampedIdx];

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // Fixed 3D AST slot positions for Left tree and Right tree
    const slotCoords = {
      L0: [-3.4, 5.4, 0],
      L1: [-5.0, 3.4, 0.3],
      L2: [-1.8, 3.4, 0.3],
      L2a: [-1.8, 1.5, 0.5],
      R0: [3.4, 5.4, 0],
      R1: [1.8, 3.4, 0.3],
      R2: [5.0, 3.4, 0.3],
      R2a: [5.0, 1.5, 0.5],
    };

    const astMeshes = {};
    const boxGeo = new THREE.BoxGeometry(1.18, 0.72, 0.72);

    for (const [id, pos] of Object.entries(slotCoords)) {
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.3 });
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.castShadow = true;
      group.add(mesh);
      astMeshes[id] = { mesh, mat, pos };
    }

    // Tree edges
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#000000' });
    const treeEdges = {
      L0_L1: createStaticBeam(THREE, slotCoords.L0, slotCoords.L1, 0.055, edgeMat),
      L0_L2: createStaticBeam(THREE, slotCoords.L0, slotCoords.L2, 0.055, edgeMat),
      L2_L2a: createStaticBeam(THREE, slotCoords.L2, slotCoords.L2a, 0.055, edgeMat),
      R0_R1: createStaticBeam(THREE, slotCoords.R0, slotCoords.R1, 0.055, edgeMat),
      R0_R2: createStaticBeam(THREE, slotCoords.R0, slotCoords.R2, 0.055, edgeMat),
      R2_R2a: createStaticBeam(THREE, slotCoords.R2, slotCoords.R2a, 0.055, edgeMat),
    };
    Object.values(treeEdges).forEach((e) => group.add(e));

    // Dynamic Unification Comparison Laser Beam (unit cylinder scaled in update)
    const laserMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 1.2,
    });
    const laserMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.0, 12), laserMat);
    group.add(laserMesh);

    // Pre-allocated vectors for alignDynamicBeam (zero allocations in update!)
    const tmpV1 = new THREE.Vector3();
    const tmpV2 = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0);

    // 3D Substitution Stack θ (up to 3 binding blocks at front center)
    const bindBlocks = [];
    const bindGeo = new THREE.BoxGeometry(2.5, 0.48, 0.88);
    for (let i = 0; i < 3; i++) {
      const bMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.65,
        roughness: 0.3,
      });
      const bMesh = new THREE.Mesh(bindGeo, bMat);
      bMesh.position.set(0, 0.65 + i * 0.68, 2.5);
      bMesh.visible = false;
      group.add(bMesh);
      bindBlocks.push({ mesh: bMesh, mat: bMat });
    }

    // Failure Red Barrier Wall at center
    const failWallMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#e11d48',
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.45,
    });
    const failWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 2.4), failWallMat);
    failWall.position.set(0, 3.6, 0.2);
    failWall.visible = false;
    group.add(failWall);

    const typeColors = {
      compound: '#38bdf8',
      const: '#76b900',
      var: '#eab308',
    };

    return {
      cameras: [
        { id: 'front', label: 'CAM 01 // AST UNIFICATION', pos: [0, 4.8, 12.8], lookAt: [0, 3.1, 0.4] },
        { id: 'iso', label: 'CAM 02 // 3D THETA STACK', pos: [5.5, 6.2, 11.2], lookAt: [0, 2.6, 0.8] },
      ],
      update: (dt, elapsed, st) => {
        const lMap = flattenASTNodes(st.leftTree);
        const rMap = flattenASTNodes(st.rightTree);
        const allNodes = { ...lMap, ...rMap };
        const s = st.snap;

        const isFail = s.status === 'fail' || s.status === 'occur_fail';
        const isUnsound = s.status === 'unsound';
        const isSuccess = s.status === 'success';

        const anchors = [];

        for (const [id, visual] of Object.entries(astMeshes)) {
          const node = allNodes[id];
          visual.mesh.visible = Boolean(node);
          if (!node) continue;

          const active = id === s.leftId || id === s.rightId;
          const baseCol = typeColors[node.type] || '#64748b';
          visual.mat.color.set(isFail && active ? '#f43f5e' : baseCol);
          visual.mat.emissive.set(isFail && active ? '#e11d48' : baseCol);
          visual.mat.emissiveIntensity = active ? 1.05 + Math.sin(elapsed * 6) * 0.2 : isSuccess ? 0.55 : 0.25;

          const sc = active ? 1.15 : 1.0;
          visual.mesh.scale.set(sc, sc, sc);

          const labelTxt =
            node.type === 'compound'
              ? `${node.op}( ) [OP]`
              : node.type === 'var'
              ? `${node.name} [VAR]`
              : `${node.name} [CONST]`;

          anchors.push({
            x: visual.pos[0],
            y: visual.pos[1] + 0.68,
            z: visual.pos[2],
            text: labelTxt,
            color: isFail && active ? '#f43f5e' : baseCol,
          });
        }

        treeEdges.L2_L2a.visible = Boolean(allNodes.L2a);
        treeEdges.R2_R2a.visible = Boolean(allNodes.R2a);

        // Align laser between compared slots
        const pL = slotCoords[s.leftId] || slotCoords.L0;
        const pR = slotCoords[s.rightId] || slotCoords.R0;
        alignDynamicBeam(laserMesh, pL, pR, tmpV1, tmpV2, tmpDir, upVec);
        laserMat.color.set(isFail ? '#f43f5e' : isUnsound ? '#eab308' : isSuccess ? '#76b900' : '#38bdf8');
        laserMat.emissive.set(isFail ? '#e11d48' : isUnsound ? '#eab308' : isSuccess ? '#76b900' : '#38bdf8');

        failWall.visible = isFail;

        // Render theta binding stack blocks
        const entries = Object.entries(s.theta || {});
        bindBlocks.forEach((b, idx) => {
          if (idx < entries.length) {
            const [k, valTerm] = entries[idx];
            b.mesh.visible = true;
            b.mat.color.set(isUnsound ? '#eab308' : '#76b900');
            b.mat.emissive.set(isUnsound ? '#eab308' : '#76b900');
            anchors.push({
              x: 0,
              y: 0.65 + idx * 0.68 + 0.36,
              z: 2.5,
              text: `θ[${idx + 1}]: ${k} / ${termToString(applySubstTerm(s.theta, valTerm))}`,
              color: isUnsound ? '#eab308' : '#76b900',
            });
          } else {
            b.mesh.visible = false;
          }
        });

        if (isFail) {
          anchors.push({
            x: 0,
            y: 5.9,
            z: 0.2,
            text: s.status === 'occur_fail' ? 'FAIL // OCCUR-CHECK VIOLATION!' : 'FAIL // UNIFICATION CLASH!',
            color: '#f43f5e',
          });
        } else if (isSuccess) {
          anchors.push({
            x: 0,
            y: 5.9,
            z: 0.2,
            text: `MGU = ${s.thetaStr}`,
            color: '#76b900',
          });
        }

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch9-1"
        setupScene={setupScene}
        simState={{ leftTree, rightTree, snap }}
        statusBadge="MOD 9.1 // RECURSIVE UNIFY(x, y, θ) 3D AST ENGINE"
        telemetry={[
          { label: 'STEP', value: `${clampedIdx} / ${trace.length - 1}`, color: '#38bdf8' },
          { label: 'OCCUR-CHECK', value: useOccurCheck ? 'ON (SOUND)' : 'OFF (PROLOG)', color: useOccurCheck ? '#76b900' : '#eab308' },
          { label: 'SUBSTITUTION θ', value: snap.thetaStr, color: '#76b900' },
          {
            label: 'STATUS',
            value:
              snap.status === 'success'
                ? 'UNIFIED (MGU)'
                : snap.status === 'occur_fail'
                ? 'FAIL (OCCUR CHECK)'
                : snap.status === 'fail'
                ? 'FAIL (CLASH)'
                : snap.status === 'unsound'
                ? 'UNSOUND CYCLE'
                : 'STEPPING',
            color:
              snap.status === 'success'
                ? '#76b900'
                : snap.status === 'fail' || snap.status === 'occur_fail'
                ? '#f43f5e'
                : '#eab308',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 9.1 // AIMA SEC 9.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              TABLE 9.1, FIG 9.1 [PP. 275–278]
            </span>
          </div>
          <h2 className="slide-h1">Thuật toán Hợp nhất UNIFY, Occur-Check & GMP</h2>
          <p className="slide-lead">
            Chọn 1 trong 5 cặp biểu thức kinh điển của AIMA và duyệt từng bước đệ quy <code>UNIFY(x, y, θ)</code>. Thử
            cặp <strong>04 (Standardizing Apart)</strong> và <strong>05 (Occur-Check)</strong> để thấy chính xác vì
            sao phép hợp nhất thất bại hoặc mất tính đúng đắn!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN CẶP BIỂU THỨC (AIMA TABLE 9.1)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {UNIFY_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`mode-btn ${caseId === c.id ? 'active' : ''}`}
                onClick={() => {
                  setCaseId(c.id);
                  setStepIdx(0);
                }}
              >
                <span className="mono" style={{ fontSize: 11.5 }}>
                  {c.title}
                </span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // TÙY CHỌN KỸ THUẬT & ĐIỀU KHIỂN BƯỚC</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn cyan ${stdApart ? 'active' : ''}`}
              onClick={() => {
                setStdApart((v) => !v);
                setStepIdx(0);
              }}
            >
              STANDARDIZE APART (x→z1): {stdApart ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className={`mode-btn ${useOccurCheck ? 'active' : ''}`}
              onClick={() => {
                setUseOccurCheck((v) => !v);
                setStepIdx(0);
              }}
            >
              OCCUR-CHECK: {useOccurCheck ? 'ON' : 'OFF (PROLOG)'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            <nve-button size="sm" container="flat" onClick={() => setStepIdx((s) => Math.max(0, s - 1))}>
              BƯỚC TRƯỚC
            </nve-button>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => setStepIdx((s) => Math.min(trace.length - 1, s + 1))}
            >
              BƯỚC TIẾP THEO
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => setStepIdx(trace.length - 1)}>
              CHẠY HẾT
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => setStepIdx(0)}>
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div
          className={`info-card ${
            snap.status === 'success'
              ? 'green'
              : snap.status === 'fail' || snap.status === 'occur_fail'
              ? 'rose'
              : snap.status === 'unsound'
              ? 'amber'
              : 'cyan'
          }`}
        >
          <strong className="mono">UNIFY TRACE [{clampedIdx}] // </strong>
          {snap.msg}
        </div>

        <div className="info-card green">
          <strong className="mono">GMP LIFTING // </strong>
          <strong>Generalized Modus Ponens (GMP)</strong> dùng <code>UNIFY</code> nâng Modus Ponens lên FOL mà không
          cần mệnh đề hóa toàn bộ: từ <code>King(John)</code>, <code>Greedy(y)</code> và{' '}
          <code>King(x) ∧ Greedy(x) ⇒ Evil(x)</code> với MGU <code>θ = &#123;x/John, y/John&#125;</code> suy thẳng{' '}
          <code>Evil(John)</code>.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          {activeCase.note} Occur-check đẩy độ phức tạp của UNIFY chuẩn lên <strong>O(n²)</strong> (bậc hai); Prolog bỏ
          qua bước này để chạy nhanh nên có thể suy diễn <em>unsound</em>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 9.2 — FOL FORWARD CHAINING (COLONEL WEST) & SKOLEM-RESOLUTION
// ============================================================================
const SKOLEM_STEPS = [
  {
    step: 0,
    tag: 'INPUT FOL',
    formula: '∀x [ ∀y Animal(y) ⇒ Loves(x,y) ] ⇒ [ ∃y Loves(y,x) ]',
    desc: 'Câu gốc AIMA [tr. 296]: "Mọi người yêu tất cả động vật đều được ai đó yêu." Cần chuyển sang CNF để chạy FOL Resolution.',
  },
  {
    step: 1,
    tag: 'STEP 1 // KHỬ ⇒',
    formula: '∀x [ ¬∀y (¬Animal(y) ∨ Loves(x,y)) ] ∨ [ ∃y Loves(y,x) ]',
    desc: 'Thay cả hai phép kéo theo α ⇒ β bằng ¬α ∨ β.',
  },
  {
    step: 2,
    tag: 'STEP 2 // ĐẨY ¬ VÀO TRONG',
    formula: '∀x [ ∃y (Animal(y) ∧ ¬Loves(x,y)) ] ∨ [ ∃y Loves(y,x) ]',
    desc: 'Luật De Morgan lượng từ: ¬∀y P ≡ ∃y ¬P. Chú ý ∀y ở vế tiền đề đã ĐẢO CHIỀU thành ∃y!',
  },
  {
    step: 3,
    tag: 'STEP 3 // CHUẨN HÓA BIẾN',
    formula: '∀x [ ∃y (Animal(y) ∧ ¬Loves(x,y)) ] ∨ [ ∃z Loves(z,x) ]',
    desc: 'Mỗi lượng từ phải dùng tên biến riêng biệt: đổi ∃y thứ hai thành ∃z để tránh va chạm phạm vi.',
  },
  {
    step: 4,
    tag: 'STEP 4 // SKOLEMIZE (BỎ ∃)',
    formula: '∀x [ Animal(F(x)) ∧ ¬Loves(x, F(x)) ] ∨ Loves(G(x), x)',
    desc: 'QUAN TRỌNG NHẤT: Vì ∃y và ∃z nằm TRONG phạm vi ∀x, phải thay bằng HÀM SKOLEM F(x), G(x) phụ thuộc x — tuyệt đối KHÔNG được thay bằng hằng số A, B!',
  },
  {
    step: 5,
    tag: 'STEP 5 // BỎ ∀',
    formula: '[ Animal(F(x)) ∧ ¬Loves(x, F(x)) ] ∨ Loves(G(x), x)',
    desc: 'Bỏ lượng từ phổ quát ∀x (mọi biến tự do còn lại được hiểu ngầm là lượng từ phổ quát).',
  },
  {
    step: 6,
    tag: 'STEP 6 // PHÂN PHỐI ∨ QUA ∧',
    formula: '[ Animal(F(x)) ∨ Loves(G(x), x) ]  ∧  [ ¬Loves(x, F(x)) ∨ Loves(G(x), x) ]',
    desc: 'Hoàn tất 2 Clause CNF bậc nhất chuẩn sẵn sàng cho thuật toán FOL Resolution + Unification!',
  },
];

function computeWestForwardChaining(facts) {
  const iter0 = [];
  if (facts.american) iter0.push('American(West)');
  if (facts.missile) iter0.push('Missile(M1)');
  if (facts.owns) iter0.push('Owns(Nono, M1)');
  if (facts.enemy) iter0.push('Enemy(Nono, America)');

  const hasWeapon = facts.missile;
  const hasSells = facts.missile && facts.owns;
  const hasHostile = facts.enemy;

  const iter1 = [];
  if (hasWeapon) iter1.push('Weapon(M1)');
  if (hasSells) iter1.push('Sells(West, M1, Nono)');
  if (hasHostile) iter1.push('Hostile(Nono)');

  const hasCriminal = facts.american && hasWeapon && hasSells && hasHostile;

  return {
    iter0,
    iter1,
    hasWeapon,
    hasSells,
    hasHostile,
    hasCriminal,
    steps: [
      {
        iter: 0,
        msg: `Vòng 0 (Tập Fact nền): KB chứa ${iter0.length}/4 sự kiện: { ${iter0.join(', ') || '∅'} }. (Datalog: không có ký hiệu hàm ⇒ luôn dừng!)`,
      },
      {
        iter: 1,
        msg:
          iter1.length > 0
            ? `Vòng 1 (Bắn luật GMP): Suy ra ${iter1.length}/3 sự kiện tầng giữa: ${iter1.join(' ; ')}.`
            : 'Vòng 1: Không có luật nào đủ tiền đề để kích hoạt GMP!',
      },
      {
        iter: 2,
        msg: hasCriminal
          ? 'Vòng 2 (Luật 9.3 với θ = {x/West, y/M1, z/Nono}): Đủ cả 4 tiền đề American ∧ Weapon ∧ Sells ∧ Hostile ⇒ SUY RA Criminal(West) = TRUE!'
          : 'Vòng 2 (FIXED POINT — THẤT BẠI): Thiếu ít nhất 1 tiền đề của Luật 9.3 ⇒ Không thể chứng minh Criminal(West)!',
      },
    ],
  };
}

function computeWestResolutionSpine(facts) {
  const steps = [
    {
      idx: 0,
      clause: '¬Criminal(West)',
      kbClause: 'Mục tiêu phủ định (¬α)',
      theta: '{ }',
      blocked: false,
      msg: 'Bắt đầu Resolution Spine (AIMA Fig 9.11): Đưa phủ định truy vấn ¬Criminal(West) vào tập hỗ trợ (Set of Support).',
    },
    {
      idx: 1,
      clause: '¬American(West) ∨ ¬Weapon(y) ∨ ¬Sells(West,y,z) ∨ ¬Hostile(z)',
      kbClause: 'Luật 9.3 (CNF)',
      theta: '{x/West}',
      blocked: false,
      msg: 'Hợp giải ¬Criminal(West) với Luật 9.3 bằng θ = {x/West}.',
    },
    {
      idx: 2,
      clause: '¬Weapon(y) ∨ ¬Sells(West,y,z) ∨ ¬Hostile(z)',
      kbClause: 'Fact: American(West)',
      theta: '{ }',
      blocked: !facts.american,
      msg: facts.american
        ? 'Triệt tiêu ¬American(West) bằng unit clause American(West).'
        : 'TẮC NGHẼN TẠI BƯỚC 2: Fact American(West) đang bị TẮT ⇒ không thể triệt tiêu ¬American(West)!',
    },
    {
      idx: 3,
      clause: '¬Missile(y) ∨ ¬Sells(West,y,z) ∨ ¬Hostile(z)',
      kbClause: '¬Missile(x) ∨ Weapon(x)',
      theta: '{x/y}',
      blocked: false,
      msg: 'Hợp giải ¬Weapon(y) với Luật 9.7 (¬Missile(x) ∨ Weapon(x)), θ = {x/y}.',
    },
    {
      idx: 4,
      clause: '¬Sells(West, M1, z) ∨ ¬Hostile(z)',
      kbClause: 'Fact: Missile(M1)',
      theta: '{y/M1}',
      blocked: !facts.missile,
      msg: facts.missile
        ? 'Hợp giải ¬Missile(y) với Fact Missile(M1), θ = {y/M1}.'
        : 'TẮC NGHẼN TẠI BƯỚC 4: Fact Missile(M1) đang bị TẮT ⇒ không tìm thấy tên lửa để hợp nhất y!',
    },
    {
      idx: 5,
      clause: '¬Missile(M1) ∨ ¬Owns(Nono, M1) ∨ ¬Hostile(Nono)',
      kbClause: 'Luật 9.6 (Sells)',
      theta: '{x/M1, z/Nono}',
      blocked: false,
      msg: 'Hợp giải ¬Sells(West,M1,z) với Luật 9.6 bằng θ = {x/M1, z/Nono}.',
    },
    {
      idx: 6,
      clause: '¬Hostile(Nono)',
      kbClause: 'Missile(M1) & Owns(Nono,M1)',
      theta: '{ }',
      blocked: !facts.missile || !facts.owns,
      msg:
        facts.missile && facts.owns
          ? 'Triệt tiêu ¬Missile(M1) và ¬Owns(Nono,M1) bằng 2 fact trong KB ⇒ còn ¬Hostile(Nono).'
          : 'TẮC NGHẼN TẠI BƯỚC 6: Thiếu Fact Owns(Nono, M1) hoặc Missile(M1) trong KB!',
    },
    {
      idx: 7,
      clause: '¬Enemy(Nono, America)',
      kbClause: '¬Enemy(x,America) ∨ Hostile(x)',
      theta: '{x/Nono}',
      blocked: false,
      msg: 'Hợp giải ¬Hostile(Nono) với Luật 9.8 bằng θ = {x/Nono}.',
    },
    {
      idx: 8,
      clause: '□ (EMPTY CLAUSE)',
      kbClause: 'Fact: Enemy(Nono, America)',
      theta: '{ }',
      blocked: !facts.enemy,
      msg: facts.enemy
        ? 'Hợp giải ¬Enemy(Nono,America) với Enemy(Nono,America) ⇒ EMPTY CLAUSE □ (MÂU THUẪN)! Đã chứng minh KB ⊨ Criminal(West)!'
        : 'TẮC NGHẼN TẠI BƯỚC 8: Thiếu Fact Enemy(Nono, America) ⇒ Không sinh được mệnh đề rỗng □!',
    },
  ];

  // Find earliest blocked step
  let firstBlocked = steps.findIndex((s) => s.blocked);
  return { steps, firstBlocked };
}

function Lesson9_2() {
  const [subMode, setSubMode] = useState('fc'); // 'fc' | 'res'
  const [facts, setFacts] = useState({ american: true, missile: true, owns: true, enemy: true });
  const [fcIter, setFcIter] = useState(0); // 0, 1, 2
  const [resView, setResView] = useState('skolem'); // 'skolem' | 'spine'
  const [skolemStep, setSkolemStep] = useState(0);
  const [spineStep, setSpineStep] = useState(0);

  const westFC = useMemo(() => computeWestForwardChaining(facts), [facts]);
  const westSpine = useMemo(() => computeWestResolutionSpine(facts), [facts]);

  const maxAllowedSpine = westSpine.firstBlocked >= 0 ? westSpine.firstBlocked : westSpine.steps.length - 1;
  const clampedSpine = Math.min(spineStep, maxAllowedSpine);
  const activeSpineInfo = westSpine.steps[clampedSpine];

  const toggleFact = (key) => {
    setFacts((f) => ({ ...f, [key]: !f[key] }));
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // =====================================================
    // GROUP A: FOL FORWARD CHAINING (WEST PYRAMID FIG 9.4)
    // =====================================================
    const fcGroup = new THREE.Group();
    group.add(fcGroup);

    const posFC = {
      american: [-4.8, 0.9, 2.2],
      missile: [-1.6, 0.9, 2.2],
      owns: [1.6, 0.9, 2.2],
      enemy: [4.8, 0.9, 2.2],
      weapon: [-2.6, 3.2, 0.0],
      sells: [0.4, 3.2, 0.0],
      hostile: [3.8, 3.2, 0.0],
      criminal: [0.0, 5.7, -1.8],
    };

    const fcNodes = {};
    const factGeo = new THREE.BoxGeometry(1.75, 0.65, 0.85);
    const derivedGeo = new THREE.OctahedronGeometry(0.68, 0);
    const apexGeo = new THREE.DodecahedronGeometry(0.88, 0);

    for (const [k, p] of Object.entries(posFC)) {
      const geo = k === 'criminal' ? apexGeo : ['weapon', 'sells', 'hostile'].includes(k) ? derivedGeo : factGeo;
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.3, metalness: 0.35 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p[0], p[1], p[2]);
      mesh.castShadow = true;
      fcGroup.add(mesh);
      fcNodes[k] = { mesh, mat, pos: p };
    }

    const fcEdgeSpecs = [
      ['missile', 'weapon', 'r97'],
      ['missile', 'sells', 'r96a'],
      ['owns', 'sells', 'r96b'],
      ['enemy', 'hostile', 'r98'],
      ['american', 'criminal', 'r93a'],
      ['weapon', 'criminal', 'r93b'],
      ['sells', 'criminal', 'r93c'],
      ['hostile', 'criminal', 'r93d'],
    ];
    const fcEdges = fcEdgeSpecs.map(([a, b, id]) => {
      const mat = new THREE.MeshStandardMaterial({ color: '#263348', emissive: '#000000' });
      const mesh = createStaticBeam(THREE, posFC[a], posFC[b], 0.06, mat);
      fcGroup.add(mesh);
      return { id, a, b, mesh, mat };
    });

    // =====================================================
    // GROUP B: SKOLEMIZATION 6-STEP + RESOLUTION SPINE
    // =====================================================
    const resGroup = new THREE.Group();
    resGroup.visible = false;
    group.add(resGroup);

    // 6 Skolemization Gate Slabs on left wing
    const skolemMeshes = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.35 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 0.72), mat);
      const y = 5.8 - i * 0.92;
      m.position.set(-3.4, y, 0.4);
      resGroup.add(m);
      skolemMeshes.push({ mesh: m, mat, pos: [-3.4, y, 0.4] });
    }
    for (let i = 0; i < 5; i++) {
      const bMat = new THREE.MeshStandardMaterial({ color: '#334155' });
      resGroup.add(createStaticBeam(THREE, skolemMeshes[i].pos, skolemMeshes[i + 1].pos, 0.05, bMat));
    }

    // 9 Resolution Spine Nodes on right wing (0..8 descending into Empty Clause □)
    const spineMeshes = [];
    const spineSideBeams = [];
    for (let i = 0; i < 9; i++) {
      const isBottom = i === 8;
      const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', roughness: 0.3 });
      const geo = isBottom ? new THREE.BoxGeometry(1.1, 1.1, 1.1) : new THREE.BoxGeometry(1.85, 0.42, 0.65);
      const y = 6.2 - i * 0.68;
      const pos = [2.4, y, 0.4];
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos[0], pos[1], pos[2]);
      resGroup.add(m);
      spineMeshes.push({ mesh: m, mat, pos });

      if (i > 0) {
        const sMat = new THREE.MeshStandardMaterial({ color: '#334155', emissive: '#000000' });
        const link = createStaticBeam(THREE, spineMeshes[i - 1].pos, pos, 0.05, sMat);
        resGroup.add(link);
        spineSideBeams.push({ idx: i, mesh: link, mat: sMat });
      }
    }

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // FOL DEDUCTION 3D', pos: [0.4, 5.8, 12.8], lookAt: [0, 3.2, 0.2] },
        { id: 'left', label: 'CAM 02 // SKOLEM PIPELINE', pos: [-3.4, 4.0, 9.2], lookAt: [-3.4, 3.3, 0.4] },
        { id: 'right', label: 'CAM 03 // RESOLUTION SPINE', pos: [2.6, 4.0, 9.6], lookAt: [2.4, 3.2, 0.4] },
      ],
      update: (dt, elapsed, st) => {
        const isFC = st.subMode === 'fc';
        fcGroup.visible = isFC;
        resGroup.visible = !isFC;

        if (isFC) {
          const w = st.westFC;
          const iter = st.fcIter;
          const activeMap = {
            american: st.facts.american,
            missile: st.facts.missile,
            owns: st.facts.owns,
            enemy: st.facts.enemy,
            weapon: iter >= 1 && w.hasWeapon,
            sells: iter >= 1 && w.hasSells,
            hostile: iter >= 1 && w.hasHostile,
            criminal: iter >= 2 && w.hasCriminal,
          };

          const labels = {
            american: `American(West) [${st.facts.american ? 'ON' : 'OFF'}]`,
            missile: `Missile(M1) [${st.facts.missile ? 'ON' : 'OFF'}]`,
            owns: `Owns(Nono,M1) [${st.facts.owns ? 'ON' : 'OFF'}]`,
            enemy: `Enemy(Nono,US) [${st.facts.enemy ? 'ON' : 'OFF'}]`,
            weapon: 'Weapon(M1) [R9.7]',
            sells: 'Sells(West,M1,Nono) [R9.6]',
            hostile: 'Hostile(Nono) [R9.8]',
            criminal: activeMap.criminal
              ? 'Criminal(West) [PROVED!]'
              : iter >= 2
              ? 'Criminal(West) [BLOCKED!]'
              : 'GOAL: Criminal(West)',
          };

          const anchors = [];
          for (const [k, n] of Object.entries(fcNodes)) {
            const on = activeMap[k];
            const isFailGoal = k === 'criminal' && iter >= 2 && !w.hasCriminal;
            const isBaseOff = ['american', 'missile', 'owns', 'enemy'].includes(k) && !on;

            if (isFailGoal || isBaseOff) {
              n.mat.color.set('#f43f5e');
              n.mat.emissive.set('#e11d48');
              n.mat.emissiveIntensity = isFailGoal ? 0.95 : 0.35;
            } else if (on) {
              n.mat.color.set(k === 'criminal' ? '#8ee000' : '#76b900');
              n.mat.emissive.set('#76b900');
              n.mat.emissiveIntensity = k === 'criminal' ? 1.15 : 0.65;
            } else {
              n.mat.color.set('#1e293b');
              n.mat.emissive.set('#000000');
              n.mat.emissiveIntensity = 0;
            }

            if (['weapon', 'sells', 'hostile', 'criminal'].includes(k) && on) {
              n.mesh.rotation.y = elapsed * 1.1;
            }

            anchors.push({
              x: n.pos[0],
              y: n.pos[1] + (k === 'criminal' ? 1.18 : 0.85),
              z: n.pos[2],
              text: labels[k],
              color: isFailGoal || isBaseOff ? '#f43f5e' : on ? '#76b900' : '#64748b',
            });
          }

          fcEdges.forEach((e) => {
            const lit = activeMap[e.a] && activeMap[e.b];
            const blockedEdge = e.b === 'criminal' && iter >= 2 && !activeMap[e.a];
            e.mat.color.set(lit ? '#76b900' : blockedEdge ? '#f43f5e' : '#263348');
            e.mat.emissive.set(lit ? '#76b900' : blockedEdge ? '#e11d48' : '#000000');
            e.mat.emissiveIntensity = lit ? 0.85 : blockedEdge ? 0.65 : 0;
          });

          return anchors;
        }

        // Mode B: Skolemization + FOL Resolution Spine
        const anchors = [];
        const skLabels = [
          '1. KHỬ ⇒',
          '2. ĐẨY ¬ (¬∀≡∃¬)',
          '3. CHUẨN HÓA BIẾN',
          '4. SKOLEM F(x), G(x)',
          '5. BỎ ∀',
          '6. PHÂN PHỐI ∨/∧',
        ];
        skolemMeshes.forEach((s, idx) => {
          const active = st.skolemStep >= idx + 1;
          const cur = st.skolemStep === idx + 1;
          s.mat.color.set(active ? (idx === 3 ? '#a78bfa' : '#38bdf8') : '#1e293b');
          s.mat.emissive.set(active ? (idx === 3 ? '#8b5cf6' : '#0284c7') : '#000000');
          s.mat.emissiveIntensity = cur ? 1.1 : active ? 0.45 : 0;

          anchors.push({
            x: s.pos[0],
            y: s.pos[1] + 0.45,
            z: s.pos[2],
            text: skLabels[idx],
            color: active ? (idx === 3 ? '#a78bfa' : '#38bdf8') : '#475569',
          });
        });

        const sp = st.clampedSpine;
        const blockedAt = st.westSpine.firstBlocked;
        spineMeshes.forEach((m, idx) => {
          const isCur = idx === sp;
          const isReached = idx <= sp;
          const isBlockedNode = blockedAt >= 0 && idx === blockedAt && sp >= blockedAt;
          const isEmptyWin = idx === 8 && sp === 8 && blockedAt < 0;

          if (isBlockedNode) {
            m.mat.color.set('#f43f5e');
            m.mat.emissive.set('#e11d48');
            m.mat.emissiveIntensity = 1.15;
          } else if (isEmptyWin) {
            m.mat.color.set('#f43f5e');
            m.mat.emissive.set('#e11d48');
            m.mat.emissiveIntensity = 1.25 + Math.sin(elapsed * 5) * 0.3;
            m.mesh.rotation.y = elapsed * 1.4;
          } else if (isReached) {
            m.mat.color.set(isCur ? '#76b900' : '#1f3a18');
            m.mat.emissive.set('#76b900');
            m.mat.emissiveIntensity = isCur ? 1.0 : 0.4;
          } else {
            m.mat.color.set('#1e293b');
            m.mat.emissive.set('#000000');
            m.mat.emissiveIntensity = 0;
          }

          if (idx === 0 || idx === 4 || idx === 6 || idx === 8 || isCur || isBlockedNode) {
            const shortTag =
              idx === 0
                ? '¬Criminal(West)'
                : idx === 8
                ? isEmptyWin
                  ? 'EMPTY CLAUSE [] [PROVED!]'
                  : isBlockedNode
                  ? 'BLOCKED (NO Enemy)'
                  : 'TARGET: []'
                : isBlockedNode
                ? `R${idx}: BLOCKED!`
                : `R${idx}: ${st.westSpine.steps[idx].kbClause}`;
            anchors.push({
              x: m.pos[0],
              y: m.pos[1] + (idx === 8 ? 0.85 : 0.38),
              z: m.pos[2],
              text: shortTag,
              color: isBlockedNode || isEmptyWin ? '#f43f5e' : isReached ? '#76b900' : '#64748b',
            });
          }
        });

        spineSideBeams.forEach((b) => {
          const lit = b.idx <= sp;
          const isBlocked = blockedAt >= 0 && b.idx === blockedAt && sp >= blockedAt;
          b.mat.color.set(isBlocked ? '#f43f5e' : lit ? '#76b900' : '#263348');
          b.mat.emissive.set(isBlocked ? '#e11d48' : lit ? '#76b900' : '#000000');
          b.mat.emissiveIntensity = lit ? 0.8 : 0;
        });

        return anchors;
      },
    };
  }, []);

  const curSkolem = SKOLEM_STEPS[skolemStep];

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch9-2"
        setupScene={setupScene}
        simState={{ subMode, facts, fcIter, westFC, skolemStep, clampedSpine, westSpine }}
        statusBadge={
          subMode === 'fc'
            ? 'MOD 9.2A // FOL FORWARD CHAINING (COLONEL WEST)'
            : 'MOD 9.2B // SKOLEM 6-STEP CNF & FOL RESOLUTION'
        }
        telemetry={
          subMode === 'fc'
            ? [
                { label: 'ITERATION', value: `ROUND ${fcIter} / 2`, color: '#38bdf8' },
                { label: 'BASE FACTS', value: `${westFC.iter0.length} / 4 ON`, color: westFC.iter0.length === 4 ? '#76b900' : '#f43f5e' },
                { label: 'DERIVED L1', value: `${fcIter >= 1 ? westFC.iter1.length : 0} / 3` },
                {
                  label: 'CRIMINAL(WEST)',
                  value: fcIter < 2 ? 'PENDING' : westFC.hasCriminal ? 'PROVED [TRUE]' : 'FAILED [BLOCKED]',
                  color: fcIter < 2 ? '#94a3b8' : westFC.hasCriminal ? '#76b900' : '#f43f5e',
                },
              ]
            : [
                { label: 'SKOLEM STEP', value: `${skolemStep} / 6`, color: '#a78bfa' },
                { label: 'SPINE STEP', value: `${clampedSpine} / 8`, color: '#38bdf8' },
                { label: 'UNIFIER θ', value: activeSpineInfo.theta, color: '#76b900' },
                {
                  label: 'REFUTATION',
                  value:
                    activeSpineInfo.blocked
                      ? 'BLOCKED'
                      : clampedSpine === 8
                      ? 'EMPTY CLAUSE []'
                      : 'IN PROGRESS',
                  color: activeSpineInfo.blocked ? '#f43f5e' : clampedSpine === 8 ? '#76b900' : '#94a3b8',
                },
              ]
        }
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 9.2 // AIMA SEC 9.3 & 9.5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 9.4, 9.11 [PP. 280–298]
            </span>
          </div>
          <h2 className="slide-h1">Suy diễn FOL: Forward Chaining (Vụ West) & Skolem-Resolution</h2>
          <p className="slide-lead">
            Tắt/bật 4 sự kiện nền của vụ án <strong>Đại tá West</strong> để chứng kiến suy diễn tiến{' '}
            <code>FOL-FC-ASK</code> và hợp giải <code>FOL Resolution</code> đồng thời đứt gãy nhân quả khi thiếu tiền
            đề, cùng quy trình <strong>6 bước Skolem hóa CNF</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHẾ ĐỘ & 4 SỰ KIỆN NỀN VỤ WEST (DÙNG CHUNG)</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${subMode === 'fc' ? 'active' : ''}`}
              onClick={() => setSubMode('fc')}
            >
              MODE A // FORWARD CHAINING (VỤ WEST)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${subMode === 'res' ? 'active' : ''}`}
              onClick={() => setSubMode('res')}
            >
              MODE B // SKOLEM 6 BƯỚC & RESOLUTION
            </button>
          </div>

          <div className="mode-grid" style={{ marginTop: 4 }}>
            <button
              type="button"
              className={`mode-btn ${facts.american ? 'active' : ''}`}
              onClick={() => toggleFact('american')}
            >
              American(West) [{facts.american ? 'ON' : 'OFF'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${facts.missile ? 'active' : ''}`}
              onClick={() => toggleFact('missile')}
            >
              Missile(M1) [{facts.missile ? 'ON' : 'OFF'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${facts.owns ? 'active' : ''}`}
              onClick={() => toggleFact('owns')}
            >
              Owns(Nono,M1) [{facts.owns ? 'ON' : 'OFF'}]
            </button>
            <button
              type="button"
              className={`mode-btn ${facts.enemy ? 'active' : ''}`}
              onClick={() => toggleFact('enemy')}
            >
              Enemy(Nono,US) [{facts.enemy ? 'ON' : 'OFF'}]
            </button>
          </div>
        </div>

        {subMode === 'fc' ? (
          <>
            <div className="ctrl-box">
              <div className="ctrl-title">
                <span>02 // CHẠY VÒNG LẶP FOL-FC-ASK (FIG 9.4)</span>
                <span className="mono">ROUND {fcIter}/2</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <nve-button size="sm" container="flat" onClick={() => setFcIter(0)}>
                  VÒNG 0 (FACTS)
                </nve-button>
                <nve-button
                  interaction="emphasis"
                  size="sm"
                  onClick={() => setFcIter((i) => Math.min(2, i + 1))}
                >
                  CHẠY VÒNG TIẾP THEO (GMP)
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => setFcIter(2)}>
                  TỚI VÒNG 2 (ĐÍCH)
                </nve-button>
              </div>
            </div>

            <div
              className={`info-card ${
                fcIter === 2 ? (westFC.hasCriminal ? 'green' : 'rose') : 'cyan'
              }`}
            >
              <strong className="mono">FOL-FC-ASK // </strong>
              {westFC.steps[fcIter].msg}
            </div>
          </>
        ) : (
          <>
            <div className="ctrl-box">
              <div className="ctrl-title">
                <span>02 // CHỌN NHÁNH PHÂN TÍCH TRONG MODE B</span>
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${resView === 'skolem' ? 'active' : ''}`}
                  onClick={() => setResView('skolem')}
                >
                  CÁNH TRÁI: 6 BƯỚC SKOLEM-CNF ({skolemStep}/6)
                </button>
                <button
                  type="button"
                  className={`mode-btn ${resView === 'spine' ? 'active' : ''}`}
                  onClick={() => setResView('spine')}
                >
                  CÁNH PHẢI: RESOLUTION SPINE ({clampedSpine}/8)
                </button>
              </div>

              {resView === 'skolem' ? (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  <nve-button size="sm" container="flat" onClick={() => setSkolemStep((s) => Math.max(0, s - 1))}>
                    BƯỚC TRƯỚC
                  </nve-button>
                  <nve-button
                    interaction="emphasis"
                    size="sm"
                    onClick={() => setSkolemStep((s) => Math.min(6, s + 1))}
                  >
                    BƯỚC SKOLEM TIẾP ({skolemStep}/6)
                  </nve-button>
                  <nve-button size="sm" container="flat" onClick={() => setSkolemStep(6)}>
                    XEM ĐỦ 6 BƯỚC
                  </nve-button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  <nve-button size="sm" container="flat" onClick={() => setSpineStep((s) => Math.max(0, s - 1))}>
                    BƯỚC TRƯỚC
                  </nve-button>
                  <nve-button
                    interaction="emphasis"
                    size="sm"
                    onClick={() => setSpineStep((s) => Math.min(maxAllowedSpine, s + 1))}
                  >
                    HỢP GIẢI TIẾP ({clampedSpine}/8)
                  </nve-button>
                  <nve-button size="sm" container="flat" onClick={() => setSpineStep(maxAllowedSpine)}>
                    CHẠY ĐẾN ĐÁY []
                  </nve-button>
                </div>
              )}
            </div>

            {resView === 'skolem' ? (
              <div className="info-card cyan">
                <strong className="mono">{curSkolem.tag} // </strong>
                <div className="mono" style={{ fontSize: 11.4, margin: '4px 0', color: 'var(--text-strong)' }}>
                  {curSkolem.formula}
                </div>
                <div>{curSkolem.desc}</div>
              </div>
            ) : (
              <div
                className={`info-card ${
                  activeSpineInfo.blocked ? 'rose' : clampedSpine === 8 ? 'green' : 'cyan'
                }`}
              >
                <strong className="mono">
                  SPINE STEP {clampedSpine} [θ = {activeSpineInfo.theta}] //{' '}
                </strong>
                <div className="mono" style={{ fontSize: 11.4, margin: '4px 0', color: 'var(--text-strong)' }}>
                  Resolvent: {activeSpineInfo.clause}
                </div>
                <div>{activeSpineInfo.msg}</div>
              </div>
            )}
          </>
        )}

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Vụ West là <strong>Datalog</strong> (không có ký hiệu hàm) nên Forward Chaining <strong>decidable</strong> (tối
          đa <code>p·n^k</code> fact). Tổng quát FOL có hàm là <strong>semidecidable</strong> (Turing & Church 1936).
          Khi Skolem hóa, <code>∃</code> nằm trong <code>∀x1..xk</code> PHẢI thay bằng hàm Skolem{' '}
          <code>F(x1..xk)</code>. Binary Resolution cần kèm <strong>Factoring</strong> mới đạt{' '}
          <em>refutation-complete</em>!
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// EXPORTS
// ============================================================================
export const CH7_LESSONS = [
  { id: 'ch7-1', chapter: 7, code: '7.1', title: 'Thế giới Wumpus 4x4 3D & Suy luận Logic Mệnh đề', Component: Lesson7_1 },
  { id: 'ch7-2', chapter: 7, code: '7.2', title: 'TT-Entails (8 Mô hình 3D), CNF 4 Bước & PL-Resolution', Component: Lesson7_2 },
  { id: 'ch7-3', chapter: 7, code: '7.3', title: 'Mệnh đề Horn: Forward vs Backward Chaining 3D', Component: Lesson7_3 },
];

export const CH8_9_LESSONS = [
  { id: 'ch8-1', chapter: 8, code: '8.1', title: 'Ngữ nghĩa Logic Vị từ 3D (Domain, Relations & Bẫy ∀/∃)', Component: Lesson8_1 },
  { id: 'ch9-1', chapter: 8, code: '9.1', title: 'Thuật toán Hợp nhất UNIFY, Occur-Check & GMP', Component: Lesson9_1 },
  { id: 'ch9-2', chapter: 8, code: '9.2', title: 'Suy diễn FOL: Forward Chaining (Vụ West) & Skolem-Resolution', Component: Lesson9_2 },
];
