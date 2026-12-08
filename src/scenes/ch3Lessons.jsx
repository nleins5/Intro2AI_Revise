import React, { useState, useEffect, useMemo, useCallback } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';
import {
  ROMANIA_CITIES,
  ROMANIA_EDGES,
  ROMANIA_ADJ,
  cityLabel,
  runRomaniaSearch,
} from '../data/romania.js';

// ============================================================================
// SHARED 3D ROMANIA MAP PROJECTION & HELPERS (ZERO RUNTIME ALLOCATION)
// ============================================================================
const CITY_KEYS = Object.keys(ROMANIA_CITIES);

const CITY_XZ = (() => {
  const map = {};
  for (const id of CITY_KEYS) {
    const c = ROMANIA_CITIES[id];
    map[id] = {
      x: ((c.x - 409) / 317) * 7.8,
      z: ((c.y - 255) / 209) * 4.8,
    };
  }
  return map;
})();

function makeEdgeKey(u, v) {
  return u < v ? `${u}|${v}` : `${v}|${u}`;
}

function buildEdgeSetFromPath(path) {
  const set = new Set();
  if (!path || path.length < 2) return set;
  for (let i = 0; i < path.length - 1; i++) {
    set.add(makeEdgeKey(path[i], path[i + 1]));
  }
  return set;
}

function sanitizeTraceText(text) {
  if (!text) return '';
  return text.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
}

function formatBigCount(val) {
  if (!Number.isFinite(val)) return 'INF';
  if (val < 1e6) return Math.round(val).toLocaleString('en-US');
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  return `${mant.toFixed(2)}×10^${exp}`;
}

function formatMemoryAima(nodes) {
  // AIMA Fig 3.11 assumes 1,000 bytes per node
  const bytes = nodes * 1000;
  if (!Number.isFinite(bytes)) return 'INF';
  if (bytes < 1e3) return `${Math.round(bytes)} B`;
  if (bytes < 1e6) return `${(bytes / 1e3).toFixed(1)} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes < 1e12) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes < 1e15) return `${(bytes / 1e12).toFixed(1)} TB`;
  if (bytes < 1e18) return `${(bytes / 1e15).toFixed(1)} PB`;
  return `${(bytes / 1e18).toFixed(1)} EB`;
}

/**
 * Allocates the entire 20-city 3D Romania terrain slab, pedestals, scalable pillars,
 * status rings, cap beacons, road bars, solution bridges, and active agent probe ONCE inside setupScene.
 */
function buildRomania3DStage(THREE, group, { floorSize = 38 } = {}) {
  addCyberGrid(THREE, group, floorSize, floorSize);

  // Architectural recessed map baseplate
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(18.6, 0.14, 12.2),
    new THREE.MeshStandardMaterial({ color: '#0d131d', roughness: 0.85, metalness: 0.2 })
  );
  plate.position.set(0, 0.07, 0);
  plate.receiveShadow = true;
  group.add(plate);

  // Crisp perimeter rails around the Romania map plate
  const railMat = new THREE.MeshStandardMaterial({
    color: '#223045',
    roughness: 0.5,
    metalness: 0.4,
  });
  const railSpecs = [
    [18.7, 0.08, 0.08, 0, 0.16, -6.12],
    [18.7, 0.08, 0.08, 0, 0.16, 6.12],
    [0.08, 0.08, 12.24, -9.32, 0.16, 0],
    [0.08, 0.08, 12.24, 9.32, 0.16, 0],
  ];
  for (const [w, h, d, x, y, z] of railSpecs) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), railMat);
    r.position.set(x, y, z);
    group.add(r);
  }

  // Pre-allocate shared base geometries (pillar translated +0.5 on Y so scale.y grows upward cleanly!)
  const pedGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.16, 20);
  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.0, 20);
  pillarGeo.translate(0, 0.5, 0);
  const ringGeo = new THREE.TorusGeometry(0.54, 0.045, 10, 28);
  ringGeo.rotateX(Math.PI / 2);
  const beaconGeo = new THREE.OctahedronGeometry(0.2, 0);

  const cityMeshes = {};
  for (const id of CITY_KEYS) {
    const { x, z } = CITY_XZ[id];

    const baseMat = new THREE.MeshStandardMaterial({
      color: '#1b2638',
      roughness: 0.55,
      metalness: 0.35,
    });
    const base = new THREE.Mesh(pedGeo, baseMat);
    base.position.set(x, 0.22, z);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2c3b52',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.35,
      metalness: 0.45,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(x, 0.3, z);
    pillar.scale.y = 0.25;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const ringMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(x, 0.31, z);
    ring.visible = false;
    group.add(ring);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(x, 1.0, z);
    beacon.visible = false;
    group.add(beacon);

    cityMeshes[id] = {
      id,
      x,
      z,
      base,
      baseMat,
      pillar,
      pillarMat,
      ring,
      ringMat,
      beacon,
      beaconMat,
    };
  }

  // Pre-allocate road bars + elevated glowing bridge bars
  const unitBarGeo = new THREE.BoxGeometry(1, 0.09, 0.13);
  const unitBridgeGeo = new THREE.BoxGeometry(1, 0.14, 0.2);
  const edgeMeshes = [];

  for (const [u, v, cost] of ROMANIA_EDGES) {
    const pu = CITY_XZ[u];
    const pv = CITY_XZ[v];
    const dx = pv.x - pu.x;
    const dz = pv.z - pu.z;
    const len = Math.hypot(dx, dz);
    const angle = -Math.atan2(dz, dx);
    const mx = (pu.x + pv.x) * 0.5;
    const mz = (pu.z + pv.z) * 0.5;

    const barMat = new THREE.MeshStandardMaterial({
      color: '#253347',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.6,
      metalness: 0.3,
    });
    const bar = new THREE.Mesh(unitBarGeo, barMat);
    bar.position.set(mx, 0.19, mz);
    bar.scale.x = len;
    bar.rotation.y = angle;
    bar.receiveShadow = true;
    group.add(bar);

    const bridgeMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.3,
    });
    const bridge = new THREE.Mesh(unitBridgeGeo, bridgeMat);
    bridge.position.set(mx, 0.34, mz);
    bridge.scale.x = len;
    bridge.rotation.y = angle;
    bridge.visible = false;
    group.add(bridge);

    edgeMeshes.push({
      u,
      v,
      key: makeEdgeKey(u, v),
      cost,
      mx,
      mz,
      bar,
      barMat,
      bridge,
      bridgeMat,
    });
  }

  // Roaming 3D Search Agent Probe
  const probeGroup = new THREE.Group();
  const probeCoreMat = new THREE.MeshStandardMaterial({
    color: '#76b900',
    emissive: '#76b900',
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.6,
  });
  const probeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), probeCoreMat);
  probeGroup.add(probeCore);

  const probeHaloMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#38bdf8',
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const probeHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 24), probeHaloMat);
  probeHalo.rotation.x = Math.PI / 2;
  probeGroup.add(probeHalo);

  probeGroup.position.set(CITY_XZ.Arad.x, 1.5, CITY_XZ.Arad.z);
  group.add(probeGroup);

  return { cityMeshes, edgeMeshes, probeGroup, probeCore, probeCoreMat, probeHaloMat };
}

// ============================================================================
// LESSON 3.1 — KHÔNG GIAN TRẠNG THÁI & TREE-SEARCH vs GRAPH-SEARCH
// ============================================================================
const FORMULATION_ITEMS = [
  {
    id: 'initial',
    code: '01 // INITIAL STATE',
    title: 'Initial State: In(Arad)',
    color: '#38bdf8',
    summary:
      'Trạng thái ban đầu của tác tử trước khi bắt đầu tìm kiếm: In(Arad). Trong môi trường quan sát đầy đủ và tất định, tác tử biết chính xác trạng thái khởi đầu duy nhất.',
    exam: 'Thứ tự bắt buộc trong Hình 3.1 (AIMA tr. 60): Goal Formulation → Problem Formulation → Search → Execute (hệ vòng hở open-loop, bỏ qua percept khi thực thi).',
  },
  {
    id: 'actions',
    code: '02 // ACTIONS / SUCCESSOR',
    title: 'Successor Function: SUCCESSOR-FN(x)',
    color: '#eab308',
    summary:
      'Trả về tập các cặp (action, successor). Tại In(Arad), SUCCESSOR-FN trả về 3 nhánh: (Go(Sibiu), In(Sibiu)), (Go(Timisoara), In(Timisoara)), (Go(Zerind), In(Zerind)).',
    exam: 'Mỗi con đường hai chiều trên bản đồ Romania tương ứng với 2 hành động thuận nghịch (reversible actions) — nguyên nhân trực tiếp sinh ra trạng thái lặp vô hạn trong Tree-Search.',
  },
  {
    id: 'goal',
    code: '03 // GOAL TEST',
    title: 'Goal Test: {In(Bucharest)}',
    color: '#76b900',
    summary:
      'Kiểm tra xem một trạng thái có thuộc tập đích hay không. Có thể cho tường minh như {In(Bucharest)} hoặc bằng thuộc tính trừu tượng như "chiếu bí" (checkmate) trong cờ vua.',
    exam: 'Cần kiểm tra Goal Test trước khi mở rộng nút để xử lý bài toán đặc biệt kiểu Arad → Arad và đảm bảo tính tối ưu cho UCS / A*.',
  },
  {
    id: 'cost',
    code: '04 // PATH COST',
    title: 'Path Cost g(n) = Tổng Step Cost c(x, a, y)',
    color: '#a78bfa',
    summary:
      'Gán chi phí số không âm cho đường đi (tổng khoảng cách km). Đường đi tối ưu Arad → Sibiu → Rimnicu Vilcea → Pitesti → Bucharest có chi phí g = 140 + 80 + 97 + 101 = 418 km.',
    exam: 'AIMA giả định step cost không âm (c(x, a, y) ≥ 0). Một Search Node lưu 5 trường: STATE, PARENT-NODE, ACTION, PATH-COST g(n), DEPTH.',
  },
  {
    id: 'space',
    code: '05 // STATE SPACE',
    title: 'State Space (Đồ thị 20 đỉnh) ≠ Search Tree (Vô hạn nút)',
    color: '#f43f5e',
    summary:
      'Initial State + Successor-Fn ngầm định nghĩa State Space = đồ thị 20 thành phố và 23 tuyến đường (46 cung có hướng). Tuy nhiên Search Tree có VÔ HẠN nút do đường đi lặp Arad ↔ Sibiu.',
    exam: 'Phân biệt cực kỳ quan trọng: Node ≠ State! Hai Search Node khác nhau (ở độ sâu d=0 và d=2) hoàn toàn có thể chứa cùng một State In(Arad).',
  },
];

const OPTIMAL_ARAD_BUCH_EDGES = buildEdgeSetFromPath([
  'Arad',
  'Sibiu',
  'RimnicuVilcea',
  'Pitesti',
  'Bucharest',
]);

function createInitialL31State(searchMode) {
  return {
    searchMode,
    step: 0,
    current: 'Arad',
    fringe: [{ city: 'Arad', g: 0, depth: 0, path: ['Arad'] }],
    closed: [],
    expandedHistory: [],
    visitCounts: { Arad: 1 },
    revisitedCount: 0,
    blockedCount: 0,
    solution: null,
    solutionCost: 0,
    haltedLoop: false,
    note:
      searchMode === 'tree'
        ? 'TREE-SEARCH (Hình 3.9): Không có Closed Set. Đưa nút gốc Arad [d=0, g=0] vào LIFO Fringe.'
        : 'GRAPH-SEARCH (Hình 3.19): Khởi tạo Closed = {} và đưa nút gốc Arad [d=0, g=0] vào LIFO Fringe.',
  };
}

function advanceL31State(prev) {
  if (prev.solution || prev.haltedLoop || prev.fringe.length === 0) return prev;

  const nextFringe = prev.fringe.slice(0, -1);
  const node = prev.fringe[prev.fringe.length - 1];
  const nextClosed = [...prev.closed];
  const nextExpanded = [...prev.expandedHistory];
  const nextVisits = { ...prev.visitCounts };
  let revisited = prev.revisitedCount;
  let blocked = prev.blockedCount;

  // Goal test when popped
  if (node.city === 'Bucharest') {
    return {
      ...prev,
      step: prev.step + 1,
      current: node.city,
      fringe: nextFringe,
      solution: node.path,
      solutionCost: node.g,
      note: `ĐẠT ĐÍCH In(Bucharest) ở bước ${prev.step + 1}! Chuỗi hành động: ${node.path.map(cityLabel).join(' → ')} (g = ${node.g} km, d = ${node.depth}).`,
    };
  }

  // GRAPH-SEARCH: check Closed set before expanding
  if (prev.searchMode === 'graph' && nextClosed.includes(node.city)) {
    blocked += 1;
    return {
      ...prev,
      step: prev.step + 1,
      current: node.city,
      fringe: nextFringe,
      blockedCount: blocked,
      note: `GRAPH-SEARCH: Bỏ qua ${cityLabel(node.city)} vì đã tồn tại trong Closed Set (chặn lặp lần ${blocked}).`,
    };
  }

  const wasExpandedBefore = nextExpanded.includes(node.city);
  if (wasExpandedBefore) {
    revisited += 1;
  }
  nextExpanded.push(node.city);
  if (prev.searchMode === 'graph') {
    nextClosed.push(node.city);
  }

  // Expand neighbors in reverse alphabetical order so LIFO stack pops alphabetically first
  // Arad -> top is Sibiu; Sibiu -> top is Arad (causes true AIMA Arad <-> Sibiu infinite loop in TREE-SEARCH!)
  const neighbors = [...(ROMANIA_ADJ[node.city] || [])].reverse();
  const pushedLabels = [];
  const blockedLabels = [];

  for (const { to, cost } of neighbors) {
    if (prev.searchMode === 'graph' && nextClosed.includes(to)) {
      blocked += 1;
      blockedLabels.push(cityLabel(to));
      continue;
    }
    const child = {
      city: to,
      g: node.g + cost,
      depth: node.depth + 1,
      path: [...node.path, to],
    };
    nextFringe.push(child);
    nextVisits[to] = (nextVisits[to] || 0) + 1;
    pushedLabels.push(`${cityLabel(to)}(d=${child.depth})`);
  }

  const nextStep = prev.step + 1;
  const hitGuard = prev.searchMode === 'tree' && nextStep >= 18;

  let note;
  if (prev.searchMode === 'tree') {
    if (hitGuard) {
      note = `Dừng bảo vệ ở bước ${nextStep}: TREE-SEARCH đã lặp Arad ↔ Sibiu ${revisited} lần (g = ${node.g} km, Fringe phình lên ${nextFringe.length} nút) và KHÔNG BAO GIỜ dừng!`;
    } else if (wasExpandedBefore) {
      note = `VÒNG LẶP #${revisited}: Mở rộng LẠI ${cityLabel(node.city)} [d=${node.depth}, g=${node.g} km] vì không có Closed Set! Đẩy ${pushedLabels.reverse().join(', ')} vào đỉnh Stack.`;
    } else {
      note = `Mở rộng ${cityLabel(node.city)} [d=${node.depth}, g=${node.g} km] → sinh ${pushedLabels.reverse().join(', ')} (đỉnh Stack kế tiếp: ${cityLabel(nextFringe[nextFringe.length - 1]?.city)}).`;
    }
  } else {
    note = `Mở rộng ${cityLabel(node.city)} [d=${node.depth}, g=${node.g} km], thêm vào Closed.${
      blockedLabels.length > 0 ? ` CHẶN ${blockedLabels.join(', ')} ∈ Closed!` : ''
    } Sinh mới: ${pushedLabels.reverse().join(', ')}.`;
  }

  return {
    ...prev,
    step: nextStep,
    current: node.city,
    fringe: nextFringe,
    closed: nextClosed,
    expandedHistory: nextExpanded,
    visitCounts: nextVisits,
    revisitedCount: revisited,
    blockedCount: blocked,
    haltedLoop: hitGuard,
    note,
  };
}

function Lesson3_1() {
  const [focusComp, setFocusComp] = useState('space');
  const [searchMode, setSearchMode] = useState('tree');
  const [sim, setSim] = useState(() => createInitialL31State('tree'));
  const [autoPlay, setAutoPlay] = useState(false);

  const compInfo = FORMULATION_ITEMS.find((c) => c.id === focusComp);

  const switchMode = (nextMode) => {
    setAutoPlay(false);
    setSearchMode(nextMode);
    setSim(createInitialL31State(nextMode));
  };

  const resetSim = () => {
    setAutoPlay(false);
    setSim(createInitialL31State(searchMode));
  };

  const stepOnce = () => {
    setSim((prev) => advanceL31State(prev));
  };

  useEffect(() => {
    if (!autoPlay) return;
    if (sim.solution || sim.haltedLoop || sim.fringe.length === 0) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setSim((prev) => advanceL31State(prev));
    }, 680);
    return () => clearTimeout(id);
  }, [autoPlay, sim]);

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildRomania3DStage(THREE, group);

    // Extra red warning beam between Arad & Sibiu for TREE-SEARCH infinite loop visualization
    const pA = CITY_XZ.Arad;
    const pS = CITY_XZ.Sibiu;
    const dx = pS.x - pA.x;
    const dz = pS.z - pA.z;
    const loopLen = Math.hypot(dx, dz);
    const loopAngle = -Math.atan2(dz, dx);

    const loopBeamMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 1.25,
      transparent: true,
      opacity: 0.9,
    });
    const loopBeam = new THREE.Mesh(new THREE.BoxGeometry(loopLen, 0.22, 0.28), loopBeamMat);
    loopBeam.position.set((pA.x + pS.x) * 0.5, 0.65, (pA.z + pS.z) * 0.5);
    loopBeam.rotation.y = loopAngle;
    loopBeam.visible = false;
    group.add(loopBeam);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // ROMANIA 3D', pos: [-1.5, 11.2, 13.5], lookAt: [-1.0, 0.6, 0.4] },
        { id: 'loop', label: 'CAM 02 // ARAD-SIBIU LOOP', pos: [-5.6, 5.2, 5.2], lookAt: [-5.6, 1.0, -1.6] },
        { id: 'top', label: 'CAM 03 // TOP-DOWN', pos: [0, 17.5, 0.8], lookAt: [0, 0, 0] },
      ],
      update: (dt, elapsed, st) => {
        const { sim: curSim, focusComp: comp } = st;
        const isIdleInspect = curSim.step === 0;
        const solEdges = buildEdgeSetFromPath(curSim.solution);
        const frontierCities = new Set(curSim.fringe.map((n) => n.city));
        const closedSet = new Set(curSim.closed);
        const aradNeighbors = new Set(['Sibiu', 'Timisoara', 'Zerind']);
        const aradNeighborEdges = new Set([
          makeEdgeKey('Arad', 'Sibiu'),
          makeEdgeKey('Arad', 'Timisoara'),
          makeEdgeKey('Arad', 'Zerind'),
        ]);

        // Update 20 city pedestals & pillars
        for (const id of CITY_KEYS) {
          const m = stage.cityMeshes[id];
          const visits = curSim.visitCounts[id] || 0;
          const isStart = id === 'Arad';
          const isGoal = id === 'Bucharest';
          const isCurrent = curSim.current === id;
          const inSol = curSim.solution ? curSim.solution.includes(id) : false;
          const inClosed = closedSet.has(id);
          const inFrontier = frontierCities.has(id);

          let targetH = 0.24;
          let col = '#273549';
          let em = '#000000';
          let emI = 0;
          let ringOn = false;
          let ringCol = '#76b900';
          let beaconOn = false;
          let beaconCol = '#76b900';

          if (isIdleInspect) {
            // Highlight exact 5 problem formulation components when step === 0
            if (comp === 'initial') {
              if (isStart) {
                targetH = 2.4;
                col = '#38bdf8';
                em = '#38bdf8';
                emI = 0.8;
                ringOn = true;
                ringCol = '#38bdf8';
                beaconOn = true;
                beaconCol = '#38bdf8';
              } else if (isGoal) {
                targetH = 0.7;
                col = '#1e3a2f';
              }
            } else if (comp === 'actions') {
              if (isStart) {
                targetH = 1.9;
                col = '#38bdf8';
                em = '#38bdf8';
                emI = 0.65;
                ringOn = true;
                ringCol = '#38bdf8';
              } else if (aradNeighbors.has(id)) {
                targetH = 1.65;
                col = '#eab308';
                em = '#eab308';
                emI = 0.7;
                ringOn = true;
                ringCol = '#eab308';
              }
            } else if (comp === 'goal') {
              if (isGoal) {
                targetH = 2.6;
                col = '#76b900';
                em = '#76b900';
                emI = 0.9;
                ringOn = true;
                ringCol = '#76b900';
                beaconOn = true;
                beaconCol = '#76b900';
              } else if (isStart) {
                targetH = 0.8;
                col = '#38bdf8';
              }
            } else if (comp === 'cost') {
              const costMap = { Arad: 0.6, Sibiu: 1.4, RimnicuVilcea: 2.0, Pitesti: 2.6, Bucharest: 3.3 };
              if (costMap[id]) {
                targetH = costMap[id];
                col = '#a78bfa';
                em = '#a78bfa';
                emI = 0.65;
                ringOn = isStart || isGoal;
                ringCol = '#a78bfa';
              }
            } else {
              // state space: all 20 states visible
              targetH = isStart ? 1.5 : isGoal ? 1.5 : 0.68;
              col = isStart ? '#38bdf8' : isGoal ? '#76b900' : '#475569';
              em = isStart ? '#38bdf8' : isGoal ? '#76b900' : '#1e293b';
              emI = isStart || isGoal ? 0.65 : 0.25;
              ringOn = isStart || isGoal;
              ringCol = isStart ? '#38bdf8' : '#76b900';
            }
          } else {
            // Active TREE-SEARCH vs GRAPH-SEARCH causal stepping
            if (curSim.searchMode === 'tree' && (id === 'Arad' || id === 'Sibiu') && curSim.revisitedCount > 0) {
              // Rising duplicate tree-node stack height!
              targetH = Math.min(4.6, 0.7 + visits * 0.42);
              col = '#f43f5e';
              em = '#f43f5e';
              emI = isCurrent ? 1.0 : 0.55;
              ringOn = true;
              ringCol = '#f43f5e';
              beaconOn = isCurrent;
              beaconCol = '#f43f5e';
            } else if (inSol) {
              targetH = isGoal ? 2.8 : 1.7;
              col = '#76b900';
              em = '#76b900';
              emI = 0.85;
              ringOn = isGoal || isStart;
              ringCol = '#76b900';
              beaconOn = isGoal;
              beaconCol = '#76b900';
            } else if (isCurrent) {
              targetH = 2.0;
              col = '#76b900';
              em = '#76b900';
              emI = 0.9;
              ringOn = true;
              ringCol = '#76b900';
              beaconOn = true;
              beaconCol = '#76b900';
            } else if (inClosed) {
              targetH = 1.1;
              col = '#38bdf8';
              em = '#38bdf8';
              emI = 0.4;
            } else if (inFrontier) {
              targetH = 0.9;
              col = '#eab308';
              em = '#eab308';
              emI = 0.45;
            } else if (isGoal) {
              targetH = 1.0;
              col = '#22543d';
              ringOn = true;
              ringCol = '#76b900';
            }
          }

          m.pillar.scale.y += (targetH - m.pillar.scale.y) * 0.16;
          m.pillarMat.color.set(col);
          m.pillarMat.emissive.set(em);
          m.pillarMat.emissiveIntensity = emI;
          m.ring.visible = ringOn;
          if (ringOn) {
            m.ringMat.color.set(ringCol);
            m.ringMat.emissive.set(ringCol);
          }
          m.beacon.visible = beaconOn;
          if (beaconOn) {
            m.beacon.position.y = 0.3 + m.pillar.scale.y + 0.42;
            m.beacon.rotation.y = elapsed * 2.2;
            m.beaconMat.color.set(beaconCol);
            m.beaconMat.emissive.set(beaconCol);
          }
        }

        // Update road bars & bridges
        for (const e of stage.edgeMeshes) {
          let highlight = false;
          let bCol = '#76b900';

          if (isIdleInspect) {
            if (comp === 'actions' && aradNeighborEdges.has(e.key)) {
              highlight = true;
              bCol = '#eab308';
            } else if (comp === 'cost' && OPTIMAL_ARAD_BUCH_EDGES.has(e.key)) {
              highlight = true;
              bCol = '#a78bfa';
            } else if (comp === 'space') {
              e.barMat.color.set('#38bdf8');
              e.barMat.emissive.set('#0c4a6e');
              e.barMat.emissiveIntensity = 0.45;
            } else {
              e.barMat.color.set('#253347');
              e.barMat.emissive.set('#000000');
              e.barMat.emissiveIntensity = 0;
            }
          } else {
            e.barMat.color.set('#253347');
            e.barMat.emissive.set('#000000');
            e.barMat.emissiveIntensity = 0;
            if (solEdges.has(e.key)) {
              highlight = true;
              bCol = '#76b900';
            }
          }

          e.bridge.visible = highlight;
          if (highlight) {
            e.bridgeMat.color.set(bCol);
            e.bridgeMat.emissive.set(bCol);
          }
        }

        // Red Arad <-> Sibiu loop warning beam when TREE-SEARCH loops
        const isLooping = curSim.searchMode === 'tree' && curSim.revisitedCount > 0;
        loopBeam.visible = isLooping;
        if (isLooping) {
          loopBeamMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 8) * 0.45;
        }

        // Smoothly glide agent probe to current city
        const curPos = CITY_XZ[curSim.current] || CITY_XZ.Arad;
        const curPillarH = stage.cityMeshes[curSim.current]?.pillar.scale.y || 1;
        stage.probeGroup.position.x += (curPos.x - stage.probeGroup.position.x) * 0.18;
        stage.probeGroup.position.z += (curPos.z - stage.probeGroup.position.z) * 0.18;
        stage.probeGroup.position.y += (0.3 + curPillarH + 0.95 - stage.probeGroup.position.y) * 0.18;
        stage.probeCore.rotation.y = elapsed * 2.0;
        const probeColor = isLooping ? '#f43f5e' : curSim.solution ? '#76b900' : '#38bdf8';
        stage.probeCoreMat.color.set(probeColor);
        stage.probeCoreMat.emissive.set(probeColor);

        // Projected 3D CAD labels
        const anchors = [
          {
            x: CITY_XZ.Arad.x,
            y: 0.3 + stage.cityMeshes.Arad.pillar.scale.y + 0.45,
            z: CITY_XZ.Arad.z,
            text:
              curSim.searchMode === 'tree' && curSim.revisitedCount > 0
                ? `ARAD [GENERATED x${curSim.visitCounts.Arad || 1}]`
                : 'ARAD [INITIAL STATE]',
            color: isLooping ? '#f43f5e' : '#38bdf8',
          },
          {
            x: CITY_XZ.Bucharest.x,
            y: 0.3 + stage.cityMeshes.Bucharest.pillar.scale.y + 0.45,
            z: CITY_XZ.Bucharest.z,
            text: curSim.solution ? `BUCHAREST [GOAL: ${curSim.solutionCost} km]` : 'BUCHAREST [GOAL TEST]',
            color: '#76b900',
          },
          {
            x: CITY_XZ.Sibiu.x,
            y: 0.3 + stage.cityMeshes.Sibiu.pillar.scale.y + 0.45,
            z: CITY_XZ.Sibiu.z,
            text:
              curSim.searchMode === 'tree' && curSim.revisitedCount > 0
                ? `SIBIU [GENERATED x${curSim.visitCounts.Sibiu || 1}]`
                : curSim.searchMode === 'graph' && curSim.blockedCount > 0
                ? `SIBIU [CLOSED BLOCKED x${curSim.blockedCount}]`
                : 'SIBIU',
            color: isLooping ? '#f43f5e' : '#eab308',
          },
        ];

        if (isLooping) {
          anchors.push({
            x: (pA.x + pS.x) * 0.5,
            y: 1.5,
            z: (pA.z + pS.z) * 0.5,
            text: `INFINITE LOOP // ARAD <-> SIBIU (x${curSim.revisitedCount})`,
            color: '#f43f5e',
          });
        } else if (curSim.current && curSim.current !== 'Arad' && curSim.current !== 'Bucharest' && curSim.current !== 'Sibiu') {
          const cp = CITY_XZ[curSim.current];
          anchors.push({
            x: cp.x,
            y: 0.3 + stage.cityMeshes[curSim.current].pillar.scale.y + 0.5,
            z: cp.z,
            text: `${cityLabel(curSim.current).toUpperCase()} [EXPANDING]`,
            color: '#76b900',
          });
        }

        if (isIdleInspect && comp === 'cost') {
          anchors.push({
            x: CITY_XZ.Pitesti.x,
            y: 3.1,
            z: CITY_XZ.Pitesti.z,
            text: 'OPTIMAL PATH: 418 KM',
            color: '#a78bfa',
          });
        }

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch3-1"
        setupScene={setupScene}
        simState={{ sim, focusComp }}
        statusBadge={`MOD 3.1 // ${searchMode === 'tree' ? 'TREE-SEARCH (NO CLOSED)' : 'GRAPH-SEARCH (WITH CLOSED)'}`}
        telemetry={[
          {
            label: 'SEARCH ENGINE',
            value: searchMode === 'tree' ? 'TREE-SEARCH' : 'GRAPH-SEARCH',
            color: searchMode === 'tree' ? '#f43f5e' : '#76b900',
          },
          { label: 'STEP / FRINGE', value: `S${sim.step} / ${sim.fringe.length} NODES` },
          {
            label: 'REPEATED LOOPS',
            value: `${sim.revisitedCount}`,
            color: sim.revisitedCount > 0 ? '#f43f5e' : '#76b900',
          },
          {
            label: 'CLOSED SET',
            value: searchMode === 'tree' ? 'DISABLED (0)' : `${sim.closed.length} STATES`,
            color: searchMode === 'tree' ? '#eab308' : '#38bdf8',
          },
          {
            label: 'STATUS',
            value: sim.solution ? `SOLVED (${sim.solutionCost}km)` : sim.revisitedCount > 0 ? 'LOOPING' : 'READY',
            color: sim.solution ? '#76b900' : sim.revisitedCount > 0 ? '#f43f5e' : '#e2e8f0',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 3.1 // AIMA SEC 3.1, 3.3, 3.5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 3.2, 3.9, 3.19</span>
          </div>
          <h2 className="slide-h1">Không gian Trạng thái &amp; Tree vs Graph Search</h2>
          <p className="slide-lead">
            Kiểm tra 5 thành phần định nghĩa bài toán trên bản đồ Romania 20 thành phố, sau đó chạy từng bước <strong>TREE-SEARCH</strong> (lặp vô hạn Arad ↔ Sibiu) và so sánh với <strong>GRAPH-SEARCH</strong> (có Closed Set).
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHẾ ĐỘ TÌM KIẾM NHÂN QUẢ (LIFO)</span>
            <span className="mono">{searchMode === 'tree' ? 'NO CLOSED SET' : 'CLOSED SET ON'}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${searchMode === 'tree' ? 'active' : ''}`}
              onClick={() => switchMode('tree')}
            >
              TREE-SEARCH (Lặp vô hạn)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${searchMode === 'graph' ? 'active' : ''}`}
              onClick={() => switchMode('graph')}
            >
              GRAPH-SEARCH (Có Closed)
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <nve-button interaction="emphasis" size="sm" onClick={stepOnce}>
              BƯỚC +1
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => setAutoPlay((p) => !p)}
            >
              {autoPlay ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button size="sm" container="flat" onClick={resetSim}>
              ĐẶT LẠI
            </nve-button>
          </div>

          <div
            className="mono"
            style={{
              fontSize: 11,
              color: 'var(--text-muted)',
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 6,
            }}
          >
            TOP FRINGE (LIFO):{' '}
            {sim.fringe.length === 0
              ? '[EMPTY]'
              : sim.fringe
                  .slice(-5)
                  .reverse()
                  .map((n) => `${cityLabel(n.city)}(d=${n.depth})`)
                  .join(' | ')}
          </div>
          {searchMode === 'graph' && (
            <div className="mono" style={{ fontSize: 11, color: 'var(--nv-cyan)' }}>
              CLOSED SET: {sim.closed.length === 0 ? '{}' : `{${sim.closed.map(cityLabel).join(', ')}}`}
            </div>
          )}
        </div>

        <div className={`info-card ${sim.revisitedCount > 0 ? 'rose' : sim.solution ? 'green' : 'cyan'}`}>
          <strong className="mono">TRACE // </strong>
          {sim.note}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>02 // 5 THÀNH PHẦN ĐỊNH NGHĨA BÀI TOÁN</span>
            <span className="mono">STATE SPACE: 20</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {FORMULATION_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mode-btn ${focusComp === item.id ? 'active' : ''}`}
                onClick={() => {
                  setFocusComp(item.id);
                  if (sim.step > 0) resetSim();
                }}
              >
                <span className="mono" style={{ fontSize: 11 }}>{item.code}</span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>XEM 3D</span>
              </button>
            ))}
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">{compInfo.title}: </strong>
          {compInfo.summary}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          {compInfo.exam}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 3.2 — BFS (FIFO) & UCS (PRIORITY QUEUE g) + GOAL-TEST-ON-POP TRAP
// ============================================================================
function runEarlyGoalUcsTrace({ start, goal }) {
  // Demonstrates the classic AIMA exam trap: testing Goal when a child is GENERATED
  // instead of when POPPED from the Priority Queue!
  const steps = [];
  const frontier = [{ city: start, g: 0, depth: 0, path: [start] }];
  const explored = new Set();
  let expandedCount = 0;
  let maxFrontier = 1;

  const snap = (arr) =>
    arr.map((n) => ({ city: n.city, g: n.g, depth: n.depth, path: n.path }));

  steps.push({
    current: null,
    frontier: snap(frontier),
    explored: [],
    solution: null,
    solutionCost: 0,
    expandedCount: 0,
    maxFrontier: 1,
    isTrapFinish: false,
    note: `Khởi tạo UCS (Bẫy Goal-Test lúc SINH): đưa ${cityLabel(start)} (g=0) vào Priority Queue.`,
  });

  if (start === goal) {
    steps.push({
      current: start,
      frontier: [],
      explored: [],
      solution: [start],
      solutionCost: 0,
      expandedCount: 0,
      maxFrontier: 1,
      isTrapFinish: false,
      note: `Điểm đầu trùng đích ${cityLabel(goal)} (g=0).`,
    });
    return steps;
  }

  let guard = 0;
  while (frontier.length > 0 && guard < 120) {
    guard++;
    frontier.sort((a, b) => a.g - b.g || a.city.localeCompare(b.city));
    const node = frontier.shift();
    if (explored.has(node.city)) continue;

    explored.add(node.city);
    expandedCount++;

    const neighbors = ROMANIA_ADJ[node.city] || [];
    const added = [];

    for (const { to, cost } of neighbors) {
      if (explored.has(to)) continue;
      const g = node.g + cost;
      const child = {
        city: to,
        g,
        depth: node.depth + 1,
        path: [...node.path, to],
      };

      // TRAP: Test goal immediately on GENERATION!
      if (to === goal) {
        steps.push({
          current: node.city,
          frontier: snap(frontier),
          explored: Array.from(explored),
          solution: child.path,
          solutionCost: g,
          expandedCount,
          maxFrontier,
          isTrapFinish: true,
          note: `BẪY GOAL-TEST KHI SINH: Khi mở rộng ${cityLabel(node.city)} (g=${node.g}), vừa sinh ${cityLabel(goal)} (g=${g} km) liền dừng ngay! Đường đi ${child.path.map(cityLabel).join(' → ')} có thể CHƯA TỐI ƯU vì vẫn còn nút g nhỏ hơn trong Frontier!`,
        });
        return steps;
      }

      const idx = frontier.findIndex((x) => x.city === to);
      if (idx !== -1) {
        if (g < frontier[idx].g) {
          frontier[idx] = child;
          added.push(`${cityLabel(to)}(cập nhật g=${g})`);
        }
      } else {
        frontier.push(child);
        added.push(`${cityLabel(to)}(g=${g})`);
      }
    }

    maxFrontier = Math.max(maxFrontier, frontier.length);
    steps.push({
      current: node.city,
      frontier: snap(frontier),
      explored: Array.from(explored),
      solution: null,
      solutionCost: 0,
      expandedCount,
      maxFrontier,
      isTrapFinish: false,
      note: `Mở rộng ${cityLabel(node.city)} [g=${node.g} km]. ${
        added.length > 0 ? `Thêm vào Priority Queue: ${added.join(', ')}.` : 'Không có đỉnh mới.'
      }`,
    });
  }

  return steps;
}

function Lesson3_2() {
  const [algo, setAlgo] = useState('UCS'); // 'BFS' | 'UCS'
  const [startCity, setStartCity] = useState('Arad');
  const [goalCity, setGoalCity] = useState('Bucharest');
  const [earlyGoalTrap, setEarlyGoalTrap] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const optimalUcsTrace = useMemo(
    () => runRomaniaSearch({ algo: 'UCS', start: startCity, goal: goalCity, graphSearch: true }),
    [startCity, goalCity]
  );
  const optimalCost = optimalUcsTrace[optimalUcsTrace.length - 1]?.solutionCost ?? 0;

  const trace = useMemo(() => {
    if (algo === 'UCS' && earlyGoalTrap) {
      return runEarlyGoalUcsTrace({ start: startCity, goal: goalCity });
    }
    return runRomaniaSearch({ algo, start: startCity, goal: goalCity, graphSearch: true });
  }, [algo, startCity, goalCity, earlyGoalTrap]);

  const safeIdx = Math.min(stepIdx, Math.max(0, trace.length - 1));
  const curStep = trace[safeIdx] || trace[0];

  const resetTo = (fn) => {
    setAutoPlay(false);
    setStepIdx(0);
    fn();
  };

  useEffect(() => {
    if (!autoPlay) return;
    if (safeIdx >= trace.length - 1) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 650);
    return () => clearTimeout(id);
  }, [autoPlay, safeIdx, trace.length]);

  // Compute known g(n) and depth for every city up to current step so 3D pillar heights are 100% causal
  const cityMetrics = useMemo(() => {
    const metrics = {};
    for (let i = 0; i <= safeIdx; i++) {
      const s = trace[i];
      if (!s) continue;
      for (const f of s.frontier || []) {
        const prev = metrics[f.city];
        if (!prev || f.g < prev.g) {
          metrics[f.city] = { g: f.g, depth: f.depth };
        }
      }
      if (s.solution && s.solutionCost !== undefined) {
        const last = s.solution[s.solution.length - 1];
        metrics[last] = { g: s.solutionCost, depth: s.solution.length - 1 };
      }
    }
    if (!metrics[startCity]) metrics[startCity] = { g: 0, depth: 0 };
    return metrics;
  }, [trace, safeIdx, startCity]);

  const isSuboptimalResult =
    Boolean(curStep?.solution) && curStep.solutionCost > optimalCost;

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildRomania3DStage(THREE, group);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // ROMANIA 3D', pos: [0, 11.4, 13.8], lookAt: [0, 0.7, 0.3] },
        { id: 'trap', label: 'CAM 02 // SIBIU-BUCHAREST', pos: [0.5, 6.2, 8.2], lookAt: [0.4, 1.0, 1.0] },
        { id: 'top', label: 'CAM 03 // TOP-DOWN', pos: [0, 18.0, 0.8], lookAt: [0, 0, 0] },
      ],
      update: (dt, elapsed, st) => {
        const {
          curStep: step,
          algo: curAlgo,
          startCity: stCity,
          goalCity: gCity,
          cityMetrics: metrics,
          isSuboptimalResult: subOpt,
        } = st;

        const exploredSet = new Set(step?.explored || []);
        const frontierMap = new Map();
        for (const f of step?.frontier || []) {
          frontierMap.set(f.city, f);
        }
        const solSet = new Set(step?.solution || []);
        const solEdges = buildEdgeSetFromPath(step?.solution);

        for (const id of CITY_KEYS) {
          const m = stage.cityMeshes[id];
          const isCurrent = step?.current === id;
          const inSol = solSet.has(id);
          const inFront = frontierMap.has(id);
          const inExp = exploredSet.has(id);
          const isStart = id === stCity;
          const isGoal = id === gCity;
          const met = metrics[id];

          let targetH = 0.24;
          if (met) {
            if (curAlgo === 'UCS') {
              targetH = 0.38 + Math.min(3.8, (met.g / 520) * 3.6);
            } else {
              targetH = 0.38 + Math.min(3.8, met.depth * 0.76);
            }
          } else if (isStart || isGoal) {
            targetH = 0.55;
          }

          let col = '#263447';
          let em = '#000000';
          let emI = 0;
          let ringOn = false;
          let ringCol = '#76b900';
          let beaconOn = false;
          let beaconCol = '#76b900';

          if (inSol) {
            col = subOpt ? '#f43f5e' : '#76b900';
            em = subOpt ? '#f43f5e' : '#76b900';
            emI = 0.85;
            ringOn = isStart || isGoal;
            ringCol = subOpt ? '#f43f5e' : '#76b900';
            beaconOn = isGoal;
            beaconCol = subOpt ? '#f43f5e' : '#76b900';
          } else if (isCurrent) {
            col = '#76b900';
            em = '#76b900';
            emI = 0.95;
            ringOn = true;
            ringCol = '#76b900';
            beaconOn = true;
            beaconCol = '#76b900';
          } else if (inFront) {
            col = '#eab308';
            em = '#eab308';
            emI = 0.55;
            ringOn = isGoal;
            ringCol = '#eab308';
          } else if (inExp) {
            col = '#38bdf8';
            em = '#0ea5e9';
            emI = 0.38;
          } else if (isStart) {
            col = '#38bdf8';
            ringOn = true;
            ringCol = '#38bdf8';
          } else if (isGoal) {
            col = '#1e3a2f';
            ringOn = true;
            ringCol = '#76b900';
          }

          m.pillar.scale.y += (targetH - m.pillar.scale.y) * 0.16;
          m.pillarMat.color.set(col);
          m.pillarMat.emissive.set(em);
          m.pillarMat.emissiveIntensity = emI;
          m.ring.visible = ringOn;
          if (ringOn) {
            m.ringMat.color.set(ringCol);
            m.ringMat.emissive.set(ringCol);
          }
          m.beacon.visible = beaconOn;
          if (beaconOn) {
            m.beacon.position.y = 0.3 + m.pillar.scale.y + 0.42;
            m.beacon.rotation.y = elapsed * 2.2;
            m.beaconMat.color.set(beaconCol);
            m.beaconMat.emissive.set(beaconCol);
          }
        }

        for (const e of stage.edgeMeshes) {
          const isSolEdge = solEdges.has(e.key);
          const bothExplored = exploredSet.has(e.u) && exploredSet.has(e.v);
          e.barMat.color.set(bothExplored ? '#38bdf8' : '#253347');
          e.barMat.emissive.set(bothExplored ? '#075985' : '#000000');
          e.barMat.emissiveIntensity = bothExplored ? 0.45 : 0;

          e.bridge.visible = isSolEdge;
          if (isSolEdge) {
            const bCol = subOpt ? '#f43f5e' : '#76b900';
            e.bridgeMat.color.set(bCol);
            e.bridgeMat.emissive.set(bCol);
          }
        }

        const focusCity = step?.current || stCity;
        const fp = CITY_XZ[focusCity] || CITY_XZ.Arad;
        const fh = stage.cityMeshes[focusCity]?.pillar.scale.y || 0.5;
        stage.probeGroup.position.x += (fp.x - stage.probeGroup.position.x) * 0.2;
        stage.probeGroup.position.z += (fp.z - stage.probeGroup.position.z) * 0.2;
        stage.probeGroup.position.y += (0.3 + fh + 0.9 - stage.probeGroup.position.y) * 0.2;
        stage.probeCore.rotation.y = elapsed * 2.2;

        // Clean 3D CAD labels for Start, Goal, Current, and key Frontier nodes
        const labelIds = new Set([stCity, gCity]);
        if (step?.current) labelIds.add(step.current);
        for (const f of (step?.frontier || []).slice(0, 4)) {
          labelIds.add(f.city);
        }
        if (step?.solution) {
          for (const c of step.solution) labelIds.add(c);
        }

        const anchors = [];
        for (const id of labelIds) {
          const p = CITY_XZ[id];
          const ph = stage.cityMeshes[id]?.pillar.scale.y || 0.4;
          const met = metrics[id];
          const tag =
            id === stCity
              ? 'START'
              : id === gCity
              ? 'GOAL'
              : step?.current === id
              ? 'CUR'
              : frontierMap.has(id)
              ? 'Q'
              : '';
          const valStr = met
            ? curAlgo === 'UCS'
              ? `g=${met.g}`
              : `d=${met.depth}`
            : '';
          const col =
            solSet.has(id)
              ? subOpt
                ? '#f43f5e'
                : '#76b900'
              : step?.current === id
              ? '#76b900'
              : frontierMap.has(id)
              ? '#eab308'
              : '#38bdf8';

          anchors.push({
            x: p.x,
            y: 0.3 + ph + 0.38,
            z: p.z,
            text: `${cityLabel(id).toUpperCase()}${tag ? ` [${tag}]` : ''}${valStr ? ` ${valStr}` : ''}`,
            color: col,
          });
        }

        return anchors;
      },
    };
  }, []);

  const orderedFrontier = useMemo(() => {
    const arr = [...(curStep?.frontier || [])];
    if (algo === 'UCS') {
      arr.sort((a, b) => a.g - b.g || a.city.localeCompare(b.city));
    }
    return arr;
  }, [curStep, algo]);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch3-2"
        setupScene={setupScene}
        simState={{ curStep, algo, startCity, goalCity, cityMetrics, isSuboptimalResult }}
        statusBadge={`MOD 3.2 // ${algo} (${algo === 'BFS' ? 'FIFO QUEUE' : earlyGoalTrap ? 'UCS EARLY-GEN TRAP' : 'UCS PRIORITY QUEUE g'})`}
        telemetry={[
          { label: 'ALGORITHM', value: algo === 'BFS' ? 'BFS (FIFO)' : 'UCS (MIN-PQ g)', color: '#76b900' },
          { label: 'STEP', value: `${safeIdx} / ${Math.max(0, trace.length - 1)}` },
          { label: 'EXPANDED / MAX Q', value: `${curStep?.expandedCount || 0} / ${curStep?.maxFrontier || 1}`, color: '#38bdf8' },
          {
            label: 'SOLUTION COST',
            value: curStep?.solution
              ? `${curStep.solutionCost} km (${curStep.solution.length - 1} hops)`
              : `OPT REF: ${optimalCost} km`,
            color: isSuboptimalResult ? '#f43f5e' : curStep?.solution ? '#76b900' : '#eab308',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 3.2 // AIMA SEC 3.4</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 3.10, 3.11 [PP. 73–75]</span>
          </div>
          <h2 className="slide-h1">BFS (FIFO) &amp; UCS (Priority Queue theo g)</h2>
          <p className="slide-lead">
            Chiều cao cột 3D tỷ lệ thuận với <strong>độ sâu d</strong> (khi chọn BFS) hoặc <strong>chi phí tích lũy g(n)</strong> (khi chọn UCS). Quan sát cách BFS lấy đường ít chặng hơn (450 km) trong khi UCS chuẩn tìm đúng đường ngắn nhất 418 km.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // THUẬT TOÁN &amp; CẶP THÀNH PHỐ</span>
            <span className="mono">{cityLabel(startCity)} → {cityLabel(goalCity)}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${algo === 'BFS' ? 'active' : ''}`}
              onClick={() => resetTo(() => setAlgo('BFS'))}
            >
              BFS (FIFO Queue)
            </button>
            <button
              type="button"
              className={`mode-btn ${algo === 'UCS' ? 'active' : ''}`}
              onClick={() => resetTo(() => setAlgo('UCS'))}
            >
              UCS (Priority Queue g)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 2 }}>
            <span>START CITY</span>
            <span>GOAL CITY</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className="mode-grid">
              {['Arad', 'Oradea', 'Timisoara'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`mode-btn cyan ${startCity === c ? 'active' : ''}`}
                  onClick={() => resetTo(() => setStartCity(c))}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="mode-grid">
              {['Bucharest', 'Craiova'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`mode-btn ${goalCity === c ? 'active' : ''}`}
                  onClick={() => resetTo(() => setGoalCity(c))}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {algo === 'UCS' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 2 }}>
                <span>02 // THỜI ĐIỂM GOAL TEST TRONG UCS</span>
                <span className="mono">{earlyGoalTrap ? 'TRAP: ON GENERATE' : 'AIMA: ON POP'}</span>
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn ${!earlyGoalTrap ? 'active' : ''}`}
                  onClick={() => resetTo(() => setEarlyGoalTrap(false))}
                >
                  Goal-Test khi POP (Chuẩn tối ưu)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${earlyGoalTrap ? 'active' : ''}`}
                  onClick={() => resetTo(() => setEarlyGoalTrap(true))}
                >
                  Goal-Test khi SINH (Bẫy 450 vs 418)
                </button>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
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
            <nve-button size="sm" container="flat" onClick={() => setAutoPlay((p) => !p)}>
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

        <div className={`info-card ${isSuboptimalResult ? 'rose' : curStep?.solution ? 'green' : 'cyan'}`}>
          <strong className="mono">STEP {safeIdx} // </strong>
          {sanitizeTraceText(curStep?.note)}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>LIVE {algo === 'BFS' ? 'FIFO FRONTIER' : 'PRIORITY QUEUE (SORTED BY g)'}</span>
            <span className="mono">{orderedFrontier.length} NODES</span>
          </div>
          <div className="mono" style={{ fontSize: 11.2, lineHeight: 1.6, color: 'var(--nv-amber)' }}>
            {orderedFrontier.length === 0
              ? '[FRONTIER EMPTY]'
              : orderedFrontier
                  .map((n) =>
                    algo === 'UCS'
                      ? `${cityLabel(n.city)}(g=${n.g})`
                      : `${cityLabel(n.city)}(d=${n.depth})`
                  )
                  .join('  |  ')}
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--nv-cyan)' }}>
            EXPLORED ({curStep?.explored?.length || 0}):{' '}
            {(curStep?.explored || []).length === 0
              ? '{}'
              : (curStep?.explored || []).map(cityLabel).join(', ')}
          </div>
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // UCS GOAL-TEST-ON-POP: </strong>
          Từ Sibiu (140), Fagaras (239) được mở rộng trước Pitesti (317) và sinh ra Bucharest với g = 450 km. Nếu kiểm tra đích ngay lúc SINH, UCS sẽ trả về 450 km (sai tối ưu!). Nhờ chỉ kiểm tra đích khi POP khỏi Priority Queue, Pitesti (317) kịp cập nhật Bucharest xuống 418 km trước khi Bucharest được POP. UCS yêu cầu mọi step cost ≥ ε &gt; 0 để không lặp vô hạn (vd. NoOp cost = 0).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 3.3 — DFS (LIFO), DLS (DEPTH LIMIT l) & ITERATIVE DEEPENING (IDS)
// ============================================================================
const L33_SCENARIOS = [
  {
    id: 'arad-craiova',
    label: 'Arad → Craiova (d=3, DFS=5)',
    start: 'Arad',
    goal: 'Craiova',
    shallowDepth: 3,
  },
  {
    id: 'oradea-bucharest',
    label: 'Oradea → Bucharest (d=3, DFS=9)',
    start: 'Oradea',
    goal: 'Bucharest',
    shallowDepth: 3,
  },
  {
    id: 'arad-bucharest',
    label: 'Arad → Bucharest (d=3)',
    start: 'Arad',
    goal: 'Bucharest',
    shallowDepth: 3,
  },
];

function Lesson3_3() {
  const [algo, setAlgo] = useState('DLS'); // 'DFS' | 'DLS' | 'IDS'
  const [scenarioId, setScenarioId] = useState('arad-craiova');
  const [depthLimit, setDepthLimit] = useState(2);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const scenario = L33_SCENARIOS.find((s) => s.id === scenarioId) || L33_SCENARIOS[0];

  const trace = useMemo(
    () =>
      runRomaniaSearch({
        algo,
        start: scenario.start,
        goal: scenario.goal,
        depthLimit,
        graphSearch: true,
      }),
    [algo, scenario.start, scenario.goal, depthLimit]
  );

  const safeIdx = Math.min(stepIdx, Math.max(0, trace.length - 1));
  const curStep = trace[safeIdx] || trace[0];

  // Parse active IDS iteration limit L from curStep.iteration ("Giới hạn L = X")
  const activeLimit = useMemo(() => {
    if (algo === 'DFS') return null;
    if (algo === 'DLS') return depthLimit;
    const match = curStep?.iteration ? curStep.iteration.match(/L\s*=\s*(\d+)/) : null;
    return match ? Number(match[1]) : 0;
  }, [algo, depthLimit, curStep]);

  const isCutoffStep = Boolean(curStep?.note && curStep.note.includes('Cutoff'));
  const isDlsFailedCutoff =
    algo === 'DLS' && safeIdx === trace.length - 1 && !curStep?.solution;

  // Build per-city depth for the CURRENT iteration pass (resets cleanly when IDS starts a new L!)
  const { cityDepths, cutoffCities } = useMemo(() => {
    const depths = {};
    const cutoffs = new Set();
    const curIter = curStep?.iteration ?? null;
    let passStart = 0;
    for (let i = safeIdx; i >= 0; i--) {
      if ((trace[i]?.iteration ?? null) !== curIter) {
        passStart = i + 1;
        break;
      }
    }
    depths[scenario.start] = 0;
    for (let i = passStart; i <= safeIdx; i++) {
      const s = trace[i];
      if (!s) continue;
      for (const f of s.frontier || []) {
        depths[f.city] = f.depth;
      }
      if (s.note && s.note.includes('Cutoff') && s.current) {
        cutoffs.add(s.current);
      }
      if (s.solution) {
        s.solution.forEach((c, idx) => {
          depths[c] = idx;
        });
      }
    }
    return { cityDepths: depths, cutoffCities: cutoffs };
  }, [trace, safeIdx, curStep, scenario.start]);

  const resetWith = (fn) => {
    setAutoPlay(false);
    setStepIdx(0);
    fn();
  };

  useEffect(() => {
    if (!autoPlay) return;
    if (safeIdx >= trace.length - 1) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 560);
    return () => clearTimeout(id);
  }, [autoPlay, safeIdx, trace.length]);

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildRomania3DStage(THREE, group);

    // Translucent horizontal Depth-Limit Cutoff Plane (visible in DLS & IDS!)
    const cutoffGroup = new THREE.Group();
    const cutoffMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cutoffPlane = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 12.0), cutoffMat);
    cutoffPlane.rotation.x = -Math.PI / 2;
    cutoffGroup.add(cutoffPlane);

    const frameMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 1.0,
    });
    const frameBars = [
      [18.4, 0.06, 0.06, 0, 0, -6.0],
      [18.4, 0.06, 0.06, 0, 0, 6.0],
      [0.06, 0.06, 12.0, -9.2, 0, 0],
      [0.06, 0.06, 12.0, 9.2, 0, 0],
    ];
    for (const [w, h, d, x, y, z] of frameBars) {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      fb.position.set(x, y, z);
      cutoffGroup.add(fb);
    }
    cutoffGroup.position.y = 2.0;
    cutoffGroup.visible = false;
    group.add(cutoffGroup);

    // Live 3D LIFO Stack Memory Gauge on right flank (10 slots) proving O(b*d) linear Frontier!
    const stackSlots = [];
    const stackBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.18, 1.6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 })
    );
    stackBase.position.set(10.8, 0.09, 0);
    group.add(stackBase);

    const slotGeo = new THREE.BoxGeometry(1.22, 0.34, 1.22);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#eab308',
        emissive: '#eab308',
        emissiveIntensity: 0.5,
        roughness: 0.3,
      });
      const block = new THREE.Mesh(slotGeo, mat);
      block.position.set(10.8, 0.38 + i * 0.42, 0);
      block.visible = false;
      block.castShadow = true;
      group.add(block);
      stackSlots.push({ block, mat });
    }

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // DEPTH LAYER 3D', pos: [0.8, 10.6, 14.8], lookAt: [1.0, 1.6, 0.2] },
        { id: 'side', label: 'CAM 02 // CUTOFF HORIZON', pos: [-1.5, 4.2, 15.2], lookAt: [0.5, 1.8, 0] },
        { id: 'stack', label: 'CAM 03 // LIFO STACK', pos: [11.0, 4.8, 7.6], lookAt: [10.4, 1.8, 0] },
      ],
      update: (dt, elapsed, st) => {
        const {
          curStep: step,
          algo: curAlgo,
          scenario: scen,
          activeLimit: lim,
          cityDepths: depths,
          cutoffCities: cutoffs,
          isCutoffStep: cutNow,
          isDlsFailedCutoff: failedCut,
        } = st;

        const exploredSet = new Set(step?.explored || []);
        const frontierSet = new Set((step?.frontier || []).map((f) => f.city));
        const solSet = new Set(step?.solution || []);
        const solEdges = buildEdgeSetFromPath(step?.solution);

        // Position horizontal Cutoff Limit Plane cleanly at depth L height
        if (lim !== null) {
          cutoffGroup.visible = true;
          const targetPlaneY = 0.32 + 0.35 + lim * 0.72;
          cutoffGroup.position.y += (targetPlaneY - cutoffGroup.position.y) * 0.18;
          const planeCol = step?.solution
            ? '#76b900'
            : cutNow || failedCut
            ? '#f43f5e'
            : '#eab308';
          cutoffMat.color.set(planeCol);
          cutoffMat.emissive.set(planeCol);
          frameMat.color.set(planeCol);
          frameMat.emissive.set(planeCol);
        } else {
          cutoffGroup.visible = false;
        }

        // Update 20 city pillars scaled strictly by depth d
        for (const id of CITY_KEYS) {
          const m = stage.cityMeshes[id];
          const d = depths[id];
          const isCurrent = step?.current === id;
          const isCut = cutoffs.has(id);
          const inSol = solSet.has(id);
          const inFront = frontierSet.has(id);
          const inExp = exploredSet.has(id);
          const isStart = id === scen.start;
          const isGoal = id === scen.goal;

          const targetH = d !== undefined ? 0.35 + Math.min(6.4, d * 0.72) : isGoal ? 0.5 : 0.22;

          let col = '#263447';
          let em = '#000000';
          let emI = 0;
          let ringOn = false;
          let ringCol = '#76b900';
          let beaconOn = false;
          let beaconCol = '#76b900';

          if (inSol) {
            const isSuboptSol = step.solution.length - 1 > scen.shallowDepth;
            col = isSuboptSol ? '#eab308' : '#76b900';
            em = isSuboptSol ? '#eab308' : '#76b900';
            emI = 0.85;
            ringOn = isStart || isGoal;
            ringCol = col;
            beaconOn = isGoal;
            beaconCol = col;
          } else if (isCut) {
            col = '#f43f5e';
            em = '#f43f5e';
            emI = isCurrent ? 1.1 : 0.65;
            ringOn = true;
            ringCol = '#f43f5e';
            beaconOn = isCurrent;
            beaconCol = '#f43f5e';
          } else if (isCurrent) {
            col = '#76b900';
            em = '#76b900';
            emI = 0.95;
            ringOn = true;
            ringCol = '#76b900';
            beaconOn = true;
            beaconCol = '#76b900';
          } else if (inFront) {
            col = '#eab308';
            em = '#eab308';
            emI = 0.55;
          } else if (inExp) {
            col = '#38bdf8';
            em = '#0ea5e9';
            emI = 0.38;
          } else if (isGoal) {
            col = '#1e3a2f';
            ringOn = true;
            ringCol = '#76b900';
          }

          m.pillar.scale.y += (targetH - m.pillar.scale.y) * 0.18;
          m.pillarMat.color.set(col);
          m.pillarMat.emissive.set(em);
          m.pillarMat.emissiveIntensity = emI;
          m.ring.visible = ringOn;
          if (ringOn) {
            m.ringMat.color.set(ringCol);
            m.ringMat.emissive.set(ringCol);
          }
          m.beacon.visible = beaconOn;
          if (beaconOn) {
            m.beacon.position.y = 0.3 + m.pillar.scale.y + 0.42;
            m.beacon.rotation.y = elapsed * 2.4;
            m.beaconMat.color.set(beaconCol);
            m.beaconMat.emissive.set(beaconCol);
          }
        }

        for (const e of stage.edgeMeshes) {
          const isSolEdge = solEdges.has(e.key);
          e.bridge.visible = isSolEdge;
          if (isSolEdge) {
            const isSuboptSol = step.solution.length - 1 > scen.shallowDepth;
            const bCol = isSuboptSol ? '#eab308' : '#76b900';
            e.bridgeMat.color.set(bCol);
            e.bridgeMat.emissive.set(bCol);
          }
        }

        // Update 3D LIFO Stack tower on right flank
        const fCount = (step?.frontier || []).length;
        for (let i = 0; i < stackSlots.length; i++) {
          const slot = stackSlots[i];
          const active = i < fCount;
          slot.block.visible = active;
          if (active) {
            const isTop = i === fCount - 1;
            const sc = isTop ? '#76b900' : '#eab308';
            slot.mat.color.set(sc);
            slot.mat.emissive.set(sc);
            slot.mat.emissiveIntensity = isTop ? 0.9 : 0.45;
          }
        }

        const focusCity = step?.current || scen.start;
        const fp = CITY_XZ[focusCity] || CITY_XZ.Arad;
        const fh = stage.cityMeshes[focusCity]?.pillar.scale.y || 0.4;
        stage.probeGroup.position.x += (fp.x - stage.probeGroup.position.x) * 0.2;
        stage.probeGroup.position.z += (fp.z - stage.probeGroup.position.z) * 0.2;
        stage.probeGroup.position.y += (0.3 + fh + 0.9 - stage.probeGroup.position.y) * 0.2;
        stage.probeCore.rotation.y = elapsed * 2.2;

        // Projected 3D labels
        const anchors = [
          {
            x: CITY_XZ[scen.start].x,
            y: 0.3 + stage.cityMeshes[scen.start].pillar.scale.y + 0.4,
            z: CITY_XZ[scen.start].z,
            text: `${cityLabel(scen.start).toUpperCase()} [START d=0]`,
            color: '#38bdf8',
          },
          {
            x: CITY_XZ[scen.goal].x,
            y: 0.3 + stage.cityMeshes[scen.goal].pillar.scale.y + 0.4,
            z: CITY_XZ[scen.goal].z,
            text: step?.solution
              ? `${cityLabel(scen.goal).toUpperCase()} [FOUND d=${step.solution.length - 1}]`
              : `${cityLabel(scen.goal).toUpperCase()} [GOAL d=${scen.shallowDepth}]`,
            color: '#76b900',
          },
          {
            x: 10.8,
            y: 0.55 + Math.min(10, fCount) * 0.42 + 0.55,
            z: 0,
            text: `LIFO STACK // ${fCount} NODES (LINEAR)`,
            color: '#eab308',
          },
        ];

        if (lim !== null) {
          anchors.push({
            x: -8.6,
            y: cutoffGroup.position.y + 0.3,
            z: 5.5,
            text: `LIMIT PLANE L = ${lim}${failedCut ? ' [CUTOFF!]' : ''}`,
            color: failedCut || cutNow ? '#f43f5e' : '#eab308',
          });
        }

        if (step?.current && step.current !== scen.start && step.current !== scen.goal) {
          const cp = CITY_XZ[step.current];
          const ch = stage.cityMeshes[step.current].pillar.scale.y;
          const cd = depths[step.current];
          anchors.push({
            x: cp.x,
            y: 0.3 + ch + 0.42,
            z: cp.z,
            text: cutNow
              ? `${cityLabel(step.current).toUpperCase()} [CUTOFF d=${cd}]`
              : `${cityLabel(step.current).toUpperCase()} [d=${cd ?? '?'}]`,
            color: cutNow ? '#f43f5e' : '#76b900',
          });
        }

        return anchors;
      },
    };
  }, []);

  const solDepth = curStep?.solution ? curStep.solution.length - 1 : null;
  const isDeepNonOptimal = solDepth !== null && solDepth > scenario.shallowDepth;

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch3-3"
        setupScene={setupScene}
        simState={{
          curStep,
          algo,
          scenario,
          activeLimit,
          cityDepths,
          cutoffCities,
          isCutoffStep,
          isDlsFailedCutoff,
        }}
        statusBadge={`MOD 3.3 // ${algo}${activeLimit !== null ? ` (LIMIT L = ${activeLimit})` : ' (NO LIMIT)'}`}
        telemetry={[
          { label: 'STRATEGY', value: algo, color: '#76b900' },
          {
            label: 'LIMIT / GOAL d',
            value: `${activeLimit !== null ? `L=${activeLimit}` : 'L=INF'} / d=${scenario.shallowDepth}`,
            color: activeLimit !== null && activeLimit < scenario.shallowDepth ? '#f43f5e' : '#38bdf8',
          },
          {
            label: 'MAX FRONTIER',
            value: `${curStep?.maxFrontier || 1} NODES (O(bd))`,
            color: '#eab308',
          },
          {
            label: 'RESULT',
            value: curStep?.solution
              ? `d=${solDepth} (${curStep.solutionCost}km)`
              : isDlsFailedCutoff
              ? 'CUTOFF (l < d)'
              : curStep?.iteration || `STEP ${safeIdx}`,
            color: isDlsFailedCutoff
              ? '#f43f5e'
              : isDeepNonOptimal
              ? '#eab308'
              : curStep?.solution
              ? '#76b900'
              : '#e2e8f0',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 3.3 // AIMA SEC 3.4</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 3.12–3.15 [PP. 75–79]</span>
          </div>
          <h2 className="slide-h1">DFS (LIFO), DLS &amp; Iterative Deepening (IDS)</h2>
          <p className="slide-lead">
            Độ cao mỗi thành phố biểu diễn <strong>độ sâu d</strong> và mặt phẳng ngang biểu diễn <strong>giới hạn cắt ℓ</strong>. Quan sát DFS lao sâu xuống nhánh sai (d=5 hoặc d=9), DLS báo <strong>CUTOFF</strong> khi ℓ &lt; d, còn IDS tăng dần ℓ = 0, 1, 2, 3 để tìm đúng độ sâu nông nhất d=3 với ngăn xếp LIFO tuyến tính.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN CHIẾN LƯỢC TÌM KIẾM</span>
            <span className="mono">LIFO STACK</span>
          </div>
          <div className="mode-grid">
            {['DFS', 'DLS', 'IDS'].map((a) => (
              <button
                key={a}
                type="button"
                className={`mode-btn ${algo === a ? 'active' : ''}`}
                onClick={() => resetWith(() => setAlgo(a))}
              >
                {a === 'DFS' ? 'DFS (Sâu nhất)' : a === 'DLS' ? 'DLS (Giới hạn ℓ)' : 'IDS (ℓ=0,1,2...)'}
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 2 }}>
            <span>02 // KỊCH BẢN ROMANIA</span>
            <span className="mono">SHALLOWEST d = {scenario.shallowDepth}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {L33_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`mode-btn cyan ${scenarioId === s.id ? 'active' : ''}`}
                onClick={() => resetWith(() => setScenarioId(s.id))}
              >
                <span>{s.label}</span>
                <span className="mono" style={{ fontSize: 11 }}>d={s.shallowDepth}</span>
              </button>
            ))}
          </div>

          {algo === 'DLS' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 2 }}>
                <span>03 // GIỚI HẠN ĐỘ SÂU DLS (ℓ = 0..5)</span>
                <span className="mono">
                  ℓ = {depthLimit}{' '}
                  {depthLimit < scenario.shallowDepth
                    ? '[CUTOFF: ℓ < d]'
                    : depthLimit === scenario.shallowDepth
                    ? '[MATCH: ℓ = d]'
                    : '[DEEP: ℓ > d]'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={depthLimit}
                onChange={(e) => resetWith(() => setDepthLimit(Number(e.target.value)))}
                className="range-control"
              />
            </>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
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
            <nve-button size="sm" container="flat" onClick={() => setAutoPlay((p) => !p)}>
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

        <div
          className={`info-card ${
            isDlsFailedCutoff || isCutoffStep
              ? 'rose'
              : isDeepNonOptimal
              ? 'amber'
              : curStep?.solution
              ? 'green'
              : 'cyan'
          }`}
        >
          <strong className="mono">
            {curStep?.iteration ? `${curStep.iteration.toUpperCase()} // ` : `STEP ${safeIdx} // `}
          </strong>
          {sanitizeTraceText(curStep?.note)}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>TOP OF LIFO STACK (LINEAR MEMORY)</span>
            <span className="mono">{(curStep?.frontier || []).length} NODES</span>
          </div>
          <div className="mono" style={{ fontSize: 11.2, color: 'var(--nv-amber)' }}>
            {(curStep?.frontier || []).length === 0
              ? '[STACK EMPTY]'
              : [...(curStep?.frontier || [])]
                  .reverse()
                  .map((n) => `${cityLabel(n.city)}(d=${n.depth})`)
                  .join('  |  ')}
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // TẠI SAO IDS LÀ VUA UNINFORMED: </strong>
          Trên cây tìm kiếm (không cần Closed Set), DFS/IDS chỉ giữ đường đi hiện tại cùng các nút anh em chưa mở rộng nên bộ nhớ chỉ tuyến tính O(b·m) / O(b·d) (118 KB thay vì 10 PB của BFS ở d=12!). Việc sinh lại các tầng trên trong IDS gần như không đáng kể vì phần lớn nút nằm ở tầng đáy: với b=10, d=5, N(IDS) = 123,450 thậm chí NHỎ HƠN N(BFS) = 1,111,100!
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // FAILURE vs CUTOFF: </strong>
          DLS phân biệt rõ 2 kết quả không tìm thấy: <strong>cutoff</strong> (chạm giới hạn ℓ nên dừng, có thể còn lời giải sâu hơn) và <strong>failure</strong> (hết toàn bộ không gian vẫn không có đích). Nếu thêm Closed Set (Graph-Search), DFS/IDS mất tính chất bộ nhớ tuyến tính.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 3.4 — BIDIRECTIONAL SEARCH (HAI MẶT SÓNG 3D)
// ============================================================================
const L34_ROUTES = [
  { id: 'arad-bucharest', label: 'Arad ↔ Bucharest (d=3)', start: 'Arad', goal: 'Bucharest' },
  { id: 'drobeta-urziceni', label: 'Drobeta ↔ Urziceni (d=4)', start: 'Drobeta', goal: 'Urziceni' },
  { id: 'oradea-eforie', label: 'Oradea ↔ Eforie (d=6)', start: 'Oradea', goal: 'Eforie' },
  { id: 'timisoara-neamt', label: 'Timisoara ↔ Neamt (d=8)', start: 'Timisoara', goal: 'Neamt' },
];

function computePathKm(path) {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const edge = (ROMANIA_ADJ[path[i]] || []).find((n) => n.to === path[i + 1]);
    total += edge ? edge.cost : 0;
  }
  return total;
}

function runBidirectionalTrace(start, goal) {
  const steps = [];
  const fwdQueue = [{ city: start, depth: 0 }];
  const bwdQueue = [{ city: goal, depth: 0 }];
  const fwdParent = { [start]: null };
  const bwdParent = { [goal]: null };
  const fwdDepth = { [start]: 0 };
  const bwdDepth = { [goal]: 0 };
  const fwdExplored = new Set();
  const bwdExplored = new Set();
  let fwdMaxDepth = 0;
  let bwdMaxDepth = 0;
  let expandedCount = 0;

  const stitchPath = (meetCity) => {
    const left = [];
    let cur = meetCity;
    while (cur !== null && cur !== undefined) {
      left.push(cur);
      cur = fwdParent[cur];
    }
    left.reverse();

    const right = [];
    cur = bwdParent[meetCity];
    while (cur !== null && cur !== undefined) {
      right.push(cur);
      cur = bwdParent[cur];
    }
    return [...left, ...right];
  };

  const pushSnap = ({ side, current, meeting = null, solution = null, note }) => {
    steps.push({
      side,
      current,
      meeting,
      solution,
      solutionCost: solution ? computePathKm(solution) : 0,
      fwdExplored: Array.from(fwdExplored),
      bwdExplored: Array.from(bwdExplored),
      fwdFrontier: fwdQueue.map((n) => n.city),
      bwdFrontier: bwdQueue.map((n) => n.city),
      fwdDepth: { ...fwdDepth },
      bwdDepth: { ...bwdDepth },
      fwdMaxDepth,
      bwdMaxDepth,
      expandedCount,
      note,
    });
  };

  pushSnap({
    side: 'INIT',
    current: null,
    note: `Khởi tạo 2 mặt sóng BFS đồng thời: Sóng tiến từ ${cityLabel(start)} (Cyan) và sóng lùi từ ${cityLabel(goal)} (Amber).`,
  });

  if (start === goal) {
    pushSnap({
      side: 'MEET',
      current: start,
      meeting: start,
      solution: [start],
      note: `Trùng điểm xuất phát và đích tại ${cityLabel(start)}.`,
    });
    return steps;
  }

  let turn = 0;
  let guard = 0;
  while (fwdQueue.length > 0 && bwdQueue.length > 0 && guard < 80) {
    guard++;
    const isForward = turn % 2 === 0;
    turn++;

    if (isForward) {
      const node = fwdQueue.shift();
      fwdExplored.add(node.city);
      expandedCount++;
      fwdMaxDepth = Math.max(fwdMaxDepth, node.depth);

      const added = [];
      for (const { to } of ROMANIA_ADJ[node.city] || []) {
        if (fwdParent[to] === undefined) {
          fwdParent[to] = node.city;
          fwdDepth[to] = node.depth + 1;
          fwdQueue.push({ city: to, depth: node.depth + 1 });
          added.push(cityLabel(to));
        }
        // Hash-table O(1) intersection check against backward wave!
        if (bwdParent[to] !== undefined) {
          const fullPath = stitchPath(to);
          fwdMaxDepth = Math.max(fwdMaxDepth, node.depth + 1);
          pushSnap({
            side: 'MEET',
            current: node.city,
            meeting: to,
            solution: fullPath,
            note: `GIAO NHAU TẠI ${cityLabel(to).toUpperCase()}! Sóng tiến mở rộng ${cityLabel(node.city)} gặp ngay ${cityLabel(to)} đã nằm trong bảng băm sóng lùi. Ghép đường đi hoàn chỉnh (${fullPath.length - 1} bước, ${computePathKm(fullPath)} km): ${fullPath.map(cityLabel).join(' → ')}.`,
          });
          return steps;
        }
      }

      pushSnap({
        side: 'FWD',
        current: node.city,
        note: `[SÓNG TIẾN · d=${node.depth}] Mở rộng ${cityLabel(node.city)} → sinh ${added.length > 0 ? added.join(', ') : 'không có đỉnh mới'}.`,
      });
    } else {
      const node = bwdQueue.shift();
      bwdExplored.add(node.city);
      expandedCount++;
      bwdMaxDepth = Math.max(bwdMaxDepth, node.depth);

      const added = [];
      for (const { to } of ROMANIA_ADJ[node.city] || []) {
        if (bwdParent[to] === undefined) {
          bwdParent[to] = node.city;
          bwdDepth[to] = node.depth + 1;
          bwdQueue.push({ city: to, depth: node.depth + 1 });
          added.push(cityLabel(to));
        }
        // Hash-table O(1) intersection check against forward wave!
        if (fwdParent[to] !== undefined) {
          const fullPath = stitchPath(to);
          bwdMaxDepth = Math.max(bwdMaxDepth, node.depth + 1);
          pushSnap({
            side: 'MEET',
            current: node.city,
            meeting: to,
            solution: fullPath,
            note: `GIAO NHAU TẠI ${cityLabel(to).toUpperCase()}! Sóng lùi Pred(${cityLabel(node.city)}) chạm ngay ${cityLabel(to)} đã nằm trong bảng băm sóng tiến. Ghép đường đi hoàn chỉnh (${fullPath.length - 1} bước, ${computePathKm(fullPath)} km): ${fullPath.map(cityLabel).join(' → ')}.`,
          });
          return steps;
        }
      }

      pushSnap({
        side: 'BWD',
        current: node.city,
        note: `[SÓNG LÙI · d=${node.depth}] Mở rộng Pred(${cityLabel(node.city)}) → sinh ${added.length > 0 ? added.join(', ') : 'không có đỉnh mới'}.`,
      });
    }
  }

  return steps;
}

function Lesson3_4() {
  const [routeId, setRouteId] = useState('oradea-eforie');
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [branchB, setBranchB] = useState(10);
  const [depthD, setDepthD] = useState(6);

  const route = L34_ROUTES.find((r) => r.id === routeId) || L34_ROUTES[0];

  const trace = useMemo(
    () => runBidirectionalTrace(route.start, route.goal),
    [route.start, route.goal]
  );

  // Reference unidirectional BFS expanded count for exact comparison
  const uniBfsExpanded = useMemo(() => {
    const t = runRomaniaSearch({ algo: 'BFS', start: route.start, goal: route.goal, graphSearch: true });
    return t[t.length - 1]?.expandedCount || 0;
  }, [route.start, route.goal]);

  const safeIdx = Math.min(stepIdx, Math.max(0, trace.length - 1));
  const curStep = trace[safeIdx] || trace[0];

  const uniNodes = Math.pow(branchB, depthD);
  const biNodes = 2 * Math.pow(branchB, depthD / 2);
  const speedup = uniNodes / Math.max(1, biNodes);

  useEffect(() => {
    if (!autoPlay) return;
    if (safeIdx >= trace.length - 1) {
      setAutoPlay(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 620);
    return () => clearTimeout(id);
  }, [autoPlay, safeIdx, trace.length]);

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildRomania3DStage(THREE, group);

    // Expanding Cyan Forward Wave Ring & Amber Backward Wave Ring
    const waveGeo = new THREE.TorusGeometry(1.0, 0.06, 10, 48);
    waveGeo.rotateX(Math.PI / 2);

    const fwdWaveMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    const fwdWave = new THREE.Mesh(waveGeo, fwdWaveMat);
    fwdWave.position.y = 0.28;
    group.add(fwdWave);

    const bwdWaveMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#eab308',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    const bwdWave = new THREE.Mesh(waveGeo, bwdWaveMat);
    bwdWave.position.y = 0.28;
    group.add(bwdWave);

    // Meeting point vertical beam
    const meetBeamMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.75,
    });
    const meetBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 4.4, 18), meetBeamMat);
    meetBeam.visible = false;
    group.add(meetBeam);

    // Back-stage 3D Log Comparator Bars (b^d vs 2*b^(d/2)) driven by sliders!
    const compBarGeo = new THREE.BoxGeometry(1.4, 1.0, 1.0);
    compBarGeo.translate(0, 0.5, 0);

    const uniBarMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const uniBar = new THREE.Mesh(compBarGeo, uniBarMat);
    uniBar.position.set(-2.2, 0.14, -7.2);
    uniBar.castShadow = true;
    group.add(uniBar);

    const biBarMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const biBar = new THREE.Mesh(compBarGeo, biBarMat);
    biBar.position.set(2.2, 0.14, -7.2);
    biBar.castShadow = true;
    group.add(biBar);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // DUAL WAVE 3D', pos: [0, 12.0, 14.8], lookAt: [0, 0.6, -0.6] },
        { id: 'meet', label: 'CAM 02 // COLLISION ZONE', pos: [0.4, 7.2, 8.8], lookAt: [0.4, 0.9, 0.2] },
        { id: 'top', label: 'CAM 03 // TOP-DOWN WAVES', pos: [0, 18.8, 0.6], lookAt: [0, 0, -0.4] },
      ],
      update: (dt, elapsed, st) => {
        const { curStep: step, route: rt, uniNodes: uN, biNodes: bN } = st;
        const fwdExp = new Set(step?.fwdExplored || []);
        const bwdExp = new Set(step?.bwdExplored || []);
        const fwdFront = new Set(step?.fwdFrontier || []);
        const bwdFront = new Set(step?.bwdFrontier || []);
        const solSet = new Set(step?.solution || []);
        const solEdges = buildEdgeSetFromPath(step?.solution);
        const meetId = step?.meeting;

        // Position & expand the two opposing wave rings around Start & Goal
        const pStart = CITY_XZ[rt.start];
        const pGoal = CITY_XZ[rt.goal];
        fwdWave.position.set(pStart.x, 0.28, pStart.z);
        bwdWave.position.set(pGoal.x, 0.28, pGoal.z);

        const targetFwdR = 0.85 + (step?.fwdMaxDepth || 0) * 1.85 + Math.sin(elapsed * 3) * 0.08;
        const targetBwdR = 0.85 + (step?.bwdMaxDepth || 0) * 1.85 + Math.sin(elapsed * 3 + 1.5) * 0.08;
        fwdWave.scale.x += (targetFwdR - fwdWave.scale.x) * 0.14;
        fwdWave.scale.z = fwdWave.scale.x;
        bwdWave.scale.x += (targetBwdR - bwdWave.scale.x) * 0.14;
        bwdWave.scale.z = bwdWave.scale.x;

        // Update 20 city pedestals & pillars
        for (const id of CITY_KEYS) {
          const m = stage.cityMeshes[id];
          const isMeet = id === meetId;
          const inSol = solSet.has(id);
          const inFwd = fwdExp.has(id) || fwdFront.has(id);
          const inBwd = bwdExp.has(id) || bwdFront.has(id);
          const isStart = id === rt.start;
          const isGoal = id === rt.goal;

          let targetH = 0.24;
          let col = '#263447';
          let em = '#000000';
          let emI = 0;
          let ringOn = false;
          let ringCol = '#76b900';
          let beaconOn = false;
          let beaconCol = '#76b900';

          if (isMeet) {
            targetH = 3.0;
            col = '#76b900';
            em = '#76b900';
            emI = 1.1;
            ringOn = true;
            ringCol = '#76b900';
            beaconOn = true;
            beaconCol = '#76b900';
          } else if (inSol) {
            targetH = isStart || isGoal ? 1.8 : 1.5;
            col = '#76b900';
            em = '#76b900';
            emI = 0.78;
            ringOn = isStart || isGoal;
            ringCol = isStart ? '#38bdf8' : '#eab308';
          } else if (inFwd) {
            targetH = fwdFront.has(id) ? 1.35 : 0.95;
            col = '#38bdf8';
            em = '#38bdf8';
            emI = fwdFront.has(id) ? 0.65 : 0.35;
            ringOn = isStart;
            ringCol = '#38bdf8';
          } else if (inBwd) {
            targetH = bwdFront.has(id) ? 1.35 : 0.95;
            col = '#eab308';
            em = '#eab308';
            emI = bwdFront.has(id) ? 0.65 : 0.35;
            ringOn = isGoal;
            ringCol = '#eab308';
          }

          m.pillar.scale.y += (targetH - m.pillar.scale.y) * 0.16;
          m.pillarMat.color.set(col);
          m.pillarMat.emissive.set(em);
          m.pillarMat.emissiveIntensity = emI;
          m.ring.visible = ringOn;
          if (ringOn) {
            m.ringMat.color.set(ringCol);
            m.ringMat.emissive.set(ringCol);
          }
          m.beacon.visible = beaconOn;
          if (beaconOn) {
            m.beacon.position.y = 0.3 + m.pillar.scale.y + 0.5;
            m.beacon.rotation.y = elapsed * 2.8;
            m.beaconMat.color.set(beaconCol);
            m.beaconMat.emissive.set(beaconCol);
          }
        }

        for (const e of stage.edgeMeshes) {
          const isSolEdge = solEdges.has(e.key);
          const isFwdEdge =
            (fwdExp.has(e.u) || fwdFront.has(e.u)) && (fwdExp.has(e.v) || fwdFront.has(e.v));
          const isBwdEdge =
            (bwdExp.has(e.u) || bwdFront.has(e.u)) && (bwdExp.has(e.v) || bwdFront.has(e.v));

          e.barMat.color.set(isFwdEdge ? '#38bdf8' : isBwdEdge ? '#eab308' : '#253347');
          e.barMat.emissive.set(isFwdEdge ? '#075985' : isBwdEdge ? '#713f12' : '#000000');
          e.barMat.emissiveIntensity = isFwdEdge || isBwdEdge ? 0.45 : 0;

          e.bridge.visible = isSolEdge;
          if (isSolEdge) {
            e.bridgeMat.color.set('#76b900');
            e.bridgeMat.emissive.set('#76b900');
          }
        }

        // Meeting energy column
        if (meetId) {
          const pm = CITY_XZ[meetId];
          meetBeam.visible = true;
          meetBeam.position.set(pm.x, 2.3, pm.z);
          meetBeamMat.opacity = 0.45 + Math.sin(elapsed * 6) * 0.2;
        } else {
          meetBeam.visible = false;
        }

        // Hide roaming probe once met; otherwise follow latest expanded city
        stage.probeGroup.visible = !meetId && Boolean(step?.current);
        if (step?.current) {
          const pc = CITY_XZ[step.current];
          const ch = stage.cityMeshes[step.current].pillar.scale.y;
          stage.probeGroup.position.x += (pc.x - stage.probeGroup.position.x) * 0.22;
          stage.probeGroup.position.z += (pc.z - stage.probeGroup.position.z) * 0.22;
          stage.probeGroup.position.y += (0.3 + ch + 0.85 - stage.probeGroup.position.y) * 0.22;
          const pcCol = step.side === 'BWD' ? '#eab308' : '#38bdf8';
          stage.probeCoreMat.color.set(pcCol);
          stage.probeCoreMat.emissive.set(pcCol);
          stage.probeCore.rotation.y = elapsed * 2.2;
        }

        // Scale the two back-stage log comparator bars (b^d vs 2*b^(d/2))
        const uniH = 0.35 + (Math.log10(Math.max(1, uN)) / 10) * 5.2;
        const biH = 0.35 + (Math.log10(Math.max(1, bN)) / 10) * 5.2;
        uniBar.scale.y += (uniH - uniBar.scale.y) * 0.16;
        biBar.scale.y += (biH - biBar.scale.y) * 0.16;

        const anchors = [
          {
            x: pStart.x,
            y: 0.3 + stage.cityMeshes[rt.start].pillar.scale.y + 0.45,
            z: pStart.z,
            text: `${cityLabel(rt.start).toUpperCase()} [FWD WAVE]`,
            color: '#38bdf8',
          },
          {
            x: pGoal.x,
            y: 0.3 + stage.cityMeshes[rt.goal].pillar.scale.y + 0.45,
            z: pGoal.z,
            text: `${cityLabel(rt.goal).toUpperCase()} [BWD WAVE]`,
            color: '#eab308',
          },
          {
            x: -2.2,
            y: 0.35 + uniBar.scale.y + 0.35,
            z: -7.2,
            text: `UNI b^d = ${formatBigCount(uN)}`,
            color: '#f43f5e',
          },
          {
            x: 2.2,
            y: 0.35 + biBar.scale.y + 0.35,
            z: -7.2,
            text: `BI 2·b^(d/2) = ${formatBigCount(bN)}`,
            color: '#76b900',
          },
        ];

        if (meetId) {
          const pm = CITY_XZ[meetId];
          anchors.push({
            x: pm.x,
            y: 4.55,
            z: pm.z,
            text: `INTERSECTION // ${cityLabel(meetId).toUpperCase()}`,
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
        sceneKey="ch3-4"
        setupScene={setupScene}
        simState={{ curStep, route, uniNodes, biNodes }}
        statusBadge="MOD 3.4 // BIDIRECTIONAL SEARCH (DUAL 3D WAVES)"
        telemetry={[
          { label: 'BIDIR EXPANDED', value: `${curStep?.expandedCount || 0} vs UNI ${uniBfsExpanded}`, color: '#76b900' },
          { label: 'FWD / BWD FRONTIER', value: `${curStep?.fwdFrontier?.length || 0} / ${curStep?.bwdFrontier?.length || 0}`, color: '#38bdf8' },
          {
            label: 'MEETING CITY',
            value: curStep?.meeting ? cityLabel(curStep.meeting).toUpperCase() : 'SEARCHING...',
            color: curStep?.meeting ? '#76b900' : '#eab308',
          },
          {
            label: 'b^d / 2·b^(d/2)',
            value: `${formatBigCount(speedup)}x FASTER`,
            color: '#76b900',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 3.4 // AIMA SEC 3.4</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 3.16 [PP. 79–81]</span>
          </div>
          <h2 className="slide-h1">Bidirectional Search (Hai mặt sóng 3D)</h2>
          <p className="slide-lead">
            Chạy đồng thời <strong>BFS tiến từ Start (Cyan)</strong> và <strong>BFS lùi Pred(x) từ Goal (Amber)</strong>, kiểm tra giao nhau bằng bảng băm O(1). Hai mặt sóng gặp nhau ở giữa bản đồ và ghép thành lời giải hoàn chỉnh.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN TUYẾN ROMANIA &amp; CHẠY 2 MẶT SÓNG</span>
            <span className="mono">STEP {safeIdx}/{Math.max(0, trace.length - 1)}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {L34_ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`mode-btn cyan ${routeId === r.id ? 'active' : ''}`}
                onClick={() => {
                  setAutoPlay(false);
                  setStepIdx(0);
                  setRouteId(r.id);
                }}
              >
                <span>{r.label}</span>
                <span className="mono" style={{ fontSize: 11 }}>DUAL BFS</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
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
            <nve-button size="sm" container="flat" onClick={() => setAutoPlay((p) => !p)}>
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

        <div className={`info-card ${curStep?.meeting ? 'green' : curStep?.side === 'BWD' ? 'amber' : 'cyan'}`}>
          <strong className="mono">{curStep?.side || 'INIT'} // </strong>
          {curStep?.note}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>02 // SO SÁNH TOÁN HỌC b^d vs 2·b^(d/2)</span>
            <span className="mono">LOG BARS IN 3D</span>
          </div>
          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>HỆ SỐ NHÁNH b (2..10)</span>
            <span className="mono">b = {branchB}</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={branchB}
            onChange={(e) => setBranchB(Number(e.target.value))}
            className="range-control"
          />

          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>ĐỘ SÂU ĐÍCH d (2..10)</span>
            <span className="mono">d = {depthD}</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={depthD}
            onChange={(e) => setDepthD(Number(e.target.value))}
            className="range-control"
          />

          <div className="mono" style={{ fontSize: 11.5, lineHeight: 1.65 }}>
            <div>
              UNIDIRECTIONAL (b^d): <strong style={{ color: 'var(--nv-rose)' }}>{formatBigCount(uniNodes)}</strong> nút
            </div>
            <div>
              BIDIRECTIONAL (2·b^(d/2)): <strong style={{ color: 'var(--nv-green)' }}>{formatBigCount(biNodes)}</strong> nút
            </div>
            <div>
              MỨC GIẢM TẢI: <strong style={{ color: 'var(--nv-cyan)' }}>{formatBigCount(speedup)}×</strong> (AIMA b=10, d=6: 22,200 vs 11,111,100)
            </div>
          </div>
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // ĐIỂM YẾU CỦA BIDIRECTIONAL: </strong>
          (1) <strong>Bộ nhớ là điểm yếu lớn nhất</strong>: Space = O(b^(d/2)) vì ít nhất một cây phải lưu trong hash table để kiểm tra giao nhau O(1). (2) Cần tính được toán tử ngược <strong>Pred(x)</strong> hiệu quả (dễ khi hành động reversible). (3) Rất khó áp dụng khi Goal chỉ cho bằng điều kiện trừu tượng (vd. "checkmate" trong cờ vua) thay vì trạng thái đích tường minh!
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 3.5 — ĐẤU TRƯỜNG ĐỘ PHỨC TẠP HÌNH 3.17 (TIME & SPACE)
// ============================================================================
const FIG317_ALGOS = [
  {
    id: 'BFS',
    name: 'BFS',
    fullName: 'Breadth-First Search (FIFO)',
    complete: 'Yes (a)',
    completeBool: true,
    optimal: 'Yes (c)',
    optimalBool: true,
    timeFormula: 'O(b^(d+1))',
    spaceFormula: 'O(b^(d+1))',
    isLinearSpace: false,
    conditions: '(a) Hoàn chỉnh nếu b hữu hạn. (c) Tối ưu nếu mọi step cost bằng nhau (hoặc hàm không giảm theo độ sâu d).',
    trap: 'Trong AIMA Hình 3.11 (b=10), ở độ sâu d=8 chỉ tốn 31 giờ nhưng cần tới 1 TB RAM; d=12 tốn 10 PB! Bộ nhớ luôn sập trước thời gian.',
  },
  {
    id: 'UCS',
    name: 'UCS',
    fullName: 'Uniform-Cost Search (Priority Queue g)',
    complete: 'Yes (a, b)',
    completeBool: true,
    optimal: 'Yes (b)',
    optimalBool: true,
    timeFormula: 'O(b^(1+⌊C*/ε⌋))',
    spaceFormula: 'O(b^(1+⌊C*/ε⌋))',
    isLinearSpace: false,
    conditions: '(a) b hữu hạn. (b) Mọi step cost ≥ ε > 0 (tránh lặp vô hạn do hành động chi phí 0 như NoOp).',
    trap: 'Độ phức tạp phụ thuộc C*/ε chứ KHÔNG phụ thuộc d — có thể lớn hơn b^d rất nhiều nếu tồn tại nhiều bước đi nhỏ chi phí ε. Goal test bắt buộc đặt lúc POP.',
  },
  {
    id: 'DFS',
    name: 'DFS',
    fullName: 'Depth-First Search (LIFO Stack)',
    complete: 'No',
    completeBool: false,
    optimal: 'No',
    optimalBool: false,
    timeFormula: 'O(b^m)',
    spaceFormula: 'O(b·m)',
    isLinearSpace: true,
    conditions: 'Không hoàn chỉnh (kẹt nhánh vô hạn hoặc vòng lặp trong Tree-Search). Không tối ưu (có thể trả đích ở nhánh rất sâu).',
    trap: 'Ưu điểm duy nhất là bộ nhớ tuyến tính O(b·m) — ở d=12 chỉ tốn ~118 KB thay vì 10 PB (nhỏ hơn ~10 tỉ lần). Backtracking search thậm chí chỉ tốn O(m).',
  },
  {
    id: 'DLS',
    name: 'DLS',
    fullName: 'Depth-Limited Search (Limit ℓ)',
    complete: 'No',
    completeBool: false,
    optimal: 'No',
    optimalBool: false,
    timeFormula: 'O(b^ℓ)',
    spaceFormula: 'O(b·ℓ)',
    isLinearSpace: true,
    conditions: 'Không hoàn chỉnh nếu ℓ < d (trả về cutoff). Không tối ưu nếu ℓ > d. DFS chính là trường hợp đặc biệt ℓ = ∞.',
    trap: 'Đường kính (diameter) bản đồ Romania 20 thành phố là 9 (chọn ℓ=9 tốt hơn ℓ=19). Cần phân biệt rõ 2 trạng thái không-lời-giải: cutoff vs failure.',
  },
  {
    id: 'IDS',
    name: 'IDS',
    fullName: 'Iterative Deepening Search (ℓ=0,1,2...)',
    complete: 'Yes (a)',
    completeBool: true,
    optimal: 'Yes (c)',
    optimalBool: true,
    timeFormula: 'O(b^d)',
    spaceFormula: 'O(b·d)',
    isLinearSpace: true,
    conditions: '(a) Hoàn chỉnh nếu b hữu hạn. (c) Tối ưu nếu mọi step cost bằng nhau. Kết hợp ưu điểm của BFS và bộ nhớ tuyến tính của DFS.',
    trap: 'Phương pháp Uninformed ưu tiên nhất khi không gian lớn và chưa biết d! Với b=10, d=5: N(IDS)=123,450 nhỏ hơn N(BFS)=1,111,100 (vì BFS sinh thêm tầng d+1).',
  },
  {
    id: 'BIDIR',
    name: 'BIDIR',
    fullName: 'Bidirectional Search (Two BFS Waves)',
    complete: 'Yes (a, d)',
    completeBool: true,
    optimal: 'Yes (c, d)',
    optimalBool: true,
    timeFormula: 'O(b^(d/2))',
    spaceFormula: 'O(b^(d/2))',
    isLinearSpace: false,
    conditions: '(a) b hữu hạn. (c) Step cost như nhau. (d) Nếu cả hai chiều tìm tiến và lùi đều dùng BFS.',
    trap: 'Cắt đôi số mũ d thành d/2 nhưng Space vẫn là hàm mũ O(b^(d/2)) để lưu bảng băm kiểm tra giao nhau. Khó dùng nếu không có Pred(x) hoặc đích ngầm định.',
  },
];

function computeFig317Metrics(b, d, m, l) {
  // Exact AIMA node counts for clear comparison
  let bfsSum = 0;
  for (let k = 1; k <= d; k++) bfsSum += Math.pow(b, k);
  const bfsNodes = bfsSum + (Math.pow(b, d + 1) - b);

  // UCS: C*/eps typically >= d; represent varying step costs with floor(C*/eps) = d + 1
  const ucsExp = 1 + d + 1;
  const ucsNodes = Math.pow(b, ucsExp);

  const dfsTime = Math.pow(b, m);
  const dfsSpace = b * m + 1;

  const dlsTime = Math.pow(b, l);
  const dlsSpace = b * l + 1;

  // Exact AIMA N(IDS) = d*b + (d-1)*b^2 + ... + 1*b^d
  let idsTime = 0;
  for (let k = 1; k <= d; k++) {
    idsTime += (d + 1 - k) * Math.pow(b, k);
  }
  const idsSpace = b * d + 1;

  const bidirNodes = 2 * Math.pow(b, d / 2);

  return {
    BFS: { time: bfsNodes, space: bfsNodes },
    UCS: { time: ucsNodes, space: ucsNodes },
    DFS: { time: dfsTime, space: dfsSpace },
    DLS: { time: dlsTime, space: dlsSpace },
    IDS: { time: idsTime, space: idsSpace },
    BIDIR: { time: bidirNodes, space: bidirNodes },
  };
}

function Lesson3_5() {
  const [branchB, setBranchB] = useState(10);
  const [depthD, setDepthD] = useState(5);
  const [maxM, setMaxM] = useState(10);
  const [limitL, setLimitL] = useState(4);
  const [selectedId, setSelectedId] = useState('IDS');

  const metrics = useMemo(
    () => computeFig317Metrics(branchB, depthD, maxM, limitL),
    [branchB, depthD, maxM, limitL]
  );

  const selectedAlgo = FIG317_ALGOS.find((a) => a.id === selectedId) || FIG317_ALGOS[4];
  const selectedStat = metrics[selectedAlgo.id];

  const applyPreset = (b, d, m, l, sel) => {
    setBranchB(b);
    setDepthD(d);
    setMaxM(m);
    setLimitL(l);
    setSelectedId(sel);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    // Arena deck slab
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(19.6, 0.16, 6.2),
      new THREE.MeshStandardMaterial({ color: '#0e1520', roughness: 0.8, metalness: 0.2 })
    );
    deck.position.set(0, 0.08, 0);
    deck.receiveShadow = true;
    group.add(deck);

    // Back logarithmic scale grid rails (10^2, 10^4, 10^6, 10^9, 10^12)
    const railMat = new THREE.MeshStandardMaterial({
      color: '#25354c',
      emissive: '#1e293b',
      emissiveIntensity: 0.5,
    });
    const logTicks = [2, 4, 6, 9, 12];
    const logY = (exp) => 0.22 + (exp / 14) * 7.2;
    for (const exp of logTicks) {
      const y = logY(exp);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.04, 0.04), railMat);
      rail.position.set(0, y, -2.5);
      group.add(rail);
    }

    // Shared bar geometry pivoted cleanly at bottom y=0
    const barGeo = new THREE.BoxGeometry(0.92, 1.0, 0.92);
    barGeo.translate(0, 0.5, 0);
    const pedGeo = new THREE.BoxGeometry(2.55, 0.24, 3.2);
    const indGeo = new THREE.BoxGeometry(0.46, 0.18, 0.32);
    const selRingGeo = new THREE.BoxGeometry(2.74, 0.08, 3.4);

    const algoMeshes = {};
    FIG317_ALGOS.forEach((algo, idx) => {
      const cx = -7.5 + idx * 3.0;

      const pedMat = new THREE.MeshStandardMaterial({
        color: '#172030',
        roughness: 0.6,
        metalness: 0.35,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.set(cx, 0.28, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      group.add(ped);

      const selMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 1.0,
      });
      const selFrame = new THREE.Mesh(selRingGeo, selMat);
      selFrame.position.set(cx, 0.19, 0);
      selFrame.visible = false;
      group.add(selFrame);

      // Left bar: TIME
      const timeMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.4,
        roughness: 0.28,
        metalness: 0.45,
      });
      const timeBar = new THREE.Mesh(barGeo, timeMat);
      timeBar.position.set(cx - 0.56, 0.4, -0.15);
      timeBar.castShadow = true;
      group.add(timeBar);

      // Right bar: SPACE
      const spaceMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.45,
      });
      const spaceBar = new THREE.Mesh(barGeo, spaceMat);
      spaceBar.position.set(cx + 0.56, 0.4, -0.15);
      spaceBar.castShadow = true;
      group.add(spaceBar);

      // Front status indicator cubes: Complete (left) & Optimal (right)
      const compMat = new THREE.MeshStandardMaterial({
        color: algo.completeBool ? '#76b900' : '#f43f5e',
        emissive: algo.completeBool ? '#76b900' : '#f43f5e',
        emissiveIntensity: 0.75,
      });
      const compCube = new THREE.Mesh(indGeo, compMat);
      compCube.position.set(cx - 0.56, 0.46, 1.18);
      group.add(compCube);

      const optMat = new THREE.MeshStandardMaterial({
        color: algo.optimalBool ? '#76b900' : '#f43f5e',
        emissive: algo.optimalBool ? '#76b900' : '#f43f5e',
        emissiveIntensity: 0.75,
      });
      const optCube = new THREE.Mesh(indGeo, optMat);
      optCube.position.set(cx + 0.56, 0.46, 1.18);
      group.add(optCube);

      algoMeshes[algo.id] = {
        cx,
        pedMat,
        selFrame,
        timeBar,
        timeMat,
        spaceBar,
        spaceMat,
        compMat,
        optMat,
      };
    });

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // ARENA 3D', pos: [0, 8.2, 16.5], lookAt: [0, 2.5, -0.4] },
        { id: 'front', label: 'CAM 02 // LOG ELEVATION', pos: [0, 4.2, 19.0], lookAt: [0, 3.2, -0.5] },
        { id: 'side', label: 'CAM 03 // SPACE CONTRAST', pos: [12.5, 7.6, 12.0], lookAt: [0, 2.4, 0] },
      ],
      update: (dt, elapsed, st) => {
        const { metrics: met, selectedId: sel, depthD: dVal, limitL: lVal } = st;
        const logHeight = (val) => {
          const lg = Math.log10(Math.max(1, val));
          return Math.min(7.8, 0.22 + (lg / 14) * 7.2);
        };

        const anchors = [
          { x: -10.2, y: logY(6), z: -2.5, text: '10^6 (1 GB RAM)', color: '#eab308' },
          { x: -10.2, y: logY(9), z: -2.5, text: '10^9 (1 TB RAM)', color: '#f43f5e' },
          { x: -10.2, y: logY(12), z: -2.5, text: '10^12 (1 PB RAM)', color: '#f43f5e' },
        ];

        for (const algo of FIG317_ALGOS) {
          const m = algoMeshes[algo.id];
          const stat = met[algo.id];
          const isSel = algo.id === sel;

          const tH = logHeight(stat.time);
          const sH = logHeight(stat.space);
          m.timeBar.scale.y += (tH - m.timeBar.scale.y) * 0.16;
          m.spaceBar.scale.y += (sH - m.spaceBar.scale.y) * 0.16;

          const timeCol = stat.time >= 1e8 ? '#f43f5e' : stat.time >= 1e5 ? '#38bdf8' : '#38bdf8';
          const spaceCol = algo.isLinearSpace
            ? '#76b900'
            : stat.space >= 1e6
            ? '#f43f5e'
            : '#eab308';

          m.timeMat.color.set(timeCol);
          m.timeMat.emissive.set(timeCol);
          m.timeMat.emissiveIntensity = isSel ? 0.72 : 0.32;

          m.spaceMat.color.set(spaceCol);
          m.spaceMat.emissive.set(spaceCol);
          m.spaceMat.emissiveIntensity = isSel ? 0.8 : 0.38;

          m.selFrame.visible = isSel;
          m.pedMat.color.set(isSel ? '#203042' : '#172030');

          // Dynamic DLS complete indicator when l >= d vs l < d (note AIMA Fig 3.17 still marks DLS "No" in general!)
          if (algo.id === 'DLS') {
            const dlsCut = lVal < dVal;
            m.compMat.color.set(dlsCut ? '#f43f5e' : '#eab308');
            m.compMat.emissive.set(dlsCut ? '#f43f5e' : '#eab308');
          }

          const topY = 0.4 + Math.max(m.timeBar.scale.y, m.spaceBar.scale.y) + 0.45;
          anchors.push({
            x: m.cx,
            y: topY,
            z: -0.15,
            text: `${algo.name} // T:${formatBigCount(stat.time)} | S:${formatBigCount(stat.space)}`,
            color: isSel ? '#76b900' : algo.isLinearSpace ? '#38bdf8' : '#eab308',
          });
        }

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch3-5"
        setupScene={setupScene}
        simState={{ metrics, selectedId, depthD, limitL }}
        statusBadge="MOD 3.5 // AIMA FIGURE 3.17 COMPLEXITY ARENA (LOG10)"
        telemetry={[
          { label: 'SELECTED ALGO', value: selectedAlgo.name, color: '#76b900' },
          {
            label: 'TIME COMPLEXITY',
            value: `${selectedAlgo.timeFormula} (${formatBigCount(selectedStat.time)})`,
            color: '#38bdf8',
          },
          {
            label: 'SPACE / EST RAM',
            value: `${selectedAlgo.spaceFormula} (${formatMemoryAima(selectedStat.space)})`,
            color: selectedAlgo.isLinearSpace ? '#76b900' : '#f43f5e',
          },
          {
            label: 'COMPLETE / OPTIMAL',
            value: `${selectedAlgo.complete} / ${selectedAlgo.optimal}`,
            color: selectedAlgo.completeBool && selectedAlgo.optimalBool ? '#76b900' : '#f43f5e',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 3.5 // AIMA FIGURE 3.17</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>SUMMARY TABLE [P. 81]</span>
          </div>
          <h2 className="slide-h1">Đấu trường Độ phức tạp Hình 3.17 (Time &amp; Space)</h2>
          <p className="slide-lead">
            Mỗi bệ có 2 cột thang <strong>log10</strong>: <strong>Cột trái = Time</strong> (số nút sinh) và <strong>Cột phải = Space</strong> (bộ nhớ tối đa; xanh lá = tuyến tính, đỏ = bùng nổ hàm mũ). Hai đèn phía trước biểu thị <strong>Complete</strong> và <strong>Optimal</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // THAM SỐ KHÔNG GIAN TÌM KIẾM</span>
            <span className="mono">b={branchB}, d={depthD}, m={maxM}, ℓ={limitL}</span>
          </div>

          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>BRANCHING FACTOR b (2..10)</span>
            <span className="mono">b = {branchB}</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={branchB}
            onChange={(e) => setBranchB(Number(e.target.value))}
            className="range-control"
          />

          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>SHALLOWEST GOAL DEPTH d (2..8)</span>
            <span className="mono">d = {depthD}</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={depthD}
            onChange={(e) => setDepthD(Number(e.target.value))}
            className="range-control"
          />

          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>MAX TREE DEPTH m (4..14)</span>
            <span className="mono">m = {maxM}</span>
          </div>
          <input
            type="range"
            min={4}
            max={14}
            step={1}
            value={maxM}
            onChange={(e) => setMaxM(Number(e.target.value))}
            className="range-control"
          />

          <div className="ctrl-title" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>DLS DEPTH LIMIT ℓ (2..8)</span>
            <span className="mono">
              ℓ = {limitL} {limitL < depthD ? '[CUTOFF ℓ < d]' : limitL > depthD ? '[ℓ > d]' : '[ℓ = d]'}
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={limitL}
            onChange={(e) => setLimitL(Number(e.target.value))}
            className="range-control"
          />

          <div className="mode-grid" style={{ marginTop: 2 }}>
            <button
              type="button"
              className="mode-btn cyan"
              onClick={() => applyPreset(10, 5, 10, 4, 'IDS')}
            >
              AIMA IDS vs BFS (b=10, d=5)
            </button>
            <button
              type="button"
              className="mode-btn cyan"
              onClick={() => applyPreset(10, 8, 12, 6, 'BFS')}
            >
              Fig 3.11 RAM Wall (d=8)
            </button>
            <button
              type="button"
              className="mode-btn cyan"
              onClick={() => applyPreset(3, 3, 14, 2, 'DFS')}
            >
              Deep Tree Trap (m=14)
            </button>
          </div>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>02 // CHỌN THUẬT TOÁN SOI CHI TIẾT HÌNH 3.17</span>
            <span className="mono">6 STRATEGIES</span>
          </div>
          <div className="mode-grid">
            {FIG317_ALGOS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`mode-btn ${selectedId === a.id ? 'active' : ''}`}
                onClick={() => setSelectedId(a.id)}
              >
                <span className="mono">{a.name}</span>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  {a.spaceFormula}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={`info-card ${selectedAlgo.completeBool && selectedAlgo.optimalBool ? 'green' : 'rose'}`}>
          <strong className="mono">{selectedAlgo.fullName}: </strong>
          Complete: <strong>{selectedAlgo.complete}</strong> · Optimal: <strong>{selectedAlgo.optimal}</strong> · Time:{' '}
          <span className="mono">{selectedAlgo.timeFormula}</span> ({formatBigCount(selectedStat.time)} nút) · Space:{' '}
          <span className="mono">{selectedAlgo.spaceFormula}</span> ({formatBigCount(selectedStat.space)} nút ≈{' '}
          {formatMemoryAima(selectedStat.space)}).
        </div>

        <div className="info-card cyan">
          <strong className="mono">CONDITIONS (AIMA FIG 3.17) // </strong>
          {selectedAlgo.conditions}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // </strong>
          {selectedAlgo.trap}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// EXPORT CHAPTER 3 LESSONS REGISTRY
// ============================================================================
export const CH3_LESSONS = [
  { id: 'ch3-1', chapter: 3, code: '3.1', title: 'Không gian Trạng thái & Tree vs Graph Search', Component: Lesson3_1 },
  { id: 'ch3-2', chapter: 3, code: '3.2', title: 'BFS (FIFO) & UCS (Priority Queue g)', Component: Lesson3_2 },
  { id: 'ch3-3', chapter: 3, code: '3.3', title: 'DFS (LIFO), DLS & Iterative Deepening (IDS)', Component: Lesson3_3 },
  { id: 'ch3-4', chapter: 3, code: '3.4', title: 'Bidirectional Search (Hai mặt sóng 3D)', Component: Lesson3_4 },
  { id: 'ch3-5', chapter: 3, code: '3.5', title: 'Đấu trường Độ phức tạp Hình 3.17 (Time & Space)', Component: Lesson3_5 },
];
