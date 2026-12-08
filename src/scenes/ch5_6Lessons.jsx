import React, { useState, useEffect, useCallback, useMemo } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';

// ============================================================================
// SHARED CONSTANTS — AUSTRALIA MAP CSP (AIMA CH.5 FIG 5.1) & 3D GEOMETRY HELPERS
// ============================================================================
const AU_VARS = ['WA', 'NT', 'Q', 'NSW', 'V', 'SA', 'T'];
const AU_NAIVE_ORDER = ['WA', 'NT', 'NSW', 'V', 'Q', 'SA', 'T'];
const AU_CANONICAL_TIE = ['SA', 'NT', 'Q', 'NSW', 'WA', 'V', 'T'];
const AU_COLORS = ['R', 'G', 'B'];

const COLOR_META = {
  R: { name: 'Đỏ', short: 'R', hex: '#ef4444', emissive: '#b91c1c' },
  G: { name: 'Lục', short: 'G', hex: '#76b900', emissive: '#4d7c0f' },
  B: { name: 'Lam', short: 'B', hex: '#38bdf8', emissive: '#0284c7' },
};

const AU_REGIONS = {
  WA: { name: 'Western Australia', x: -4.5, z: -0.2, w: 2.5, d: 3.5, deg: 2 },
  NT: { name: 'Northern Territory', x: -1.1, z: -2.5, w: 2.0, d: 2.0, deg: 3 },
  SA: { name: 'South Australia', x: -0.9, z: 0.7, w: 2.3, d: 2.1, deg: 5 },
  Q: { name: 'Queensland', x: 2.7, z: -2.1, w: 2.4, d: 2.2, deg: 3 },
  NSW: { name: 'New South Wales', x: 3.1, z: 0.9, w: 2.2, d: 1.8, deg: 3 },
  V: { name: 'Victoria', x: 2.4, z: 3.3, w: 1.9, d: 1.3, deg: 2 },
  T: { name: 'Tasmania', x: 2.7, z: 5.5, w: 1.3, d: 1.05, deg: 0 },
};

const AU_EDGES = [
  ['WA', 'NT'],
  ['WA', 'SA'],
  ['NT', 'SA'],
  ['NT', 'Q'],
  ['SA', 'Q'],
  ['SA', 'NSW'],
  ['SA', 'V'],
  ['Q', 'NSW'],
  ['NSW', 'V'],
];

const AU_ADJ = {
  WA: ['NT', 'SA'],
  NT: ['WA', 'SA', 'Q'],
  Q: ['NT', 'SA', 'NSW'],
  NSW: ['Q', 'SA', 'V'],
  V: ['SA', 'NSW'],
  SA: ['WA', 'NT', 'Q', 'NSW', 'V'],
  T: [],
};

function edgeKey(u, v) {
  return u < v ? `${u}-${v}` : `${v}-${u}`;
}

function buildEdgeBar(THREE, p1, p2, radius, material) {
  const start = new THREE.Vector3(...p1);
  const end = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function formatBound(v) {
  if (v === -Infinity) return '−∞';
  if (v === Infinity) return '+∞';
  return String(v);
}

function getLegalValues(v, assignment) {
  const used = new Set();
  for (const nb of AU_ADJ[v]) {
    if (assignment[nb]) used.add(assignment[nb]);
  }
  return AU_COLORS.filter((c) => !used.has(c));
}

function computeAllLegalDomains(assignment) {
  const res = {};
  for (const v of AU_VARS) {
    if (assignment[v]) {
      res[v] = [assignment[v]];
    } else {
      res[v] = getLegalValues(v, assignment);
    }
  }
  return res;
}

function formatDomainSet(arr) {
  if (!arr || arr.length === 0) return '∅';
  return `{${arr.join(',')}}`;
}

// ============================================================================
// LESSON 5.1 — REAL CSP BACKTRACKING TRACE GENERATOR (NAIVE vs MRV+DEG+LCV)
// ============================================================================
function generateCspTrace(strategy, preAssign) {
  const trace = [];
  const initAssign = {};
  if (preAssign.WA) initAssign.WA = preAssign.WA;
  if (preAssign.Q) initAssign.Q = preAssign.Q;

  let assignments = 0;
  let backtracks = 0;
  let checks = 0;
  const MAX_STEPS = 120;

  const pushStep = (payload) => {
    if (trace.length >= MAX_STEPS) return;
    trace.push({
      stepIndex: trace.length,
      assignment: { ...payload.assignment },
      legalDomains: computeAllLegalDomains(payload.assignment),
      conflictEdges: payload.conflictEdges || [],
      activeVar: payload.activeVar || null,
      triedColor: payload.triedColor || null,
      action: payload.action,
      heuristicNote: payload.heuristicNote || '',
      message: payload.message,
      stats: { assignments, backtracks, checks },
    });
  };

  const preList = Object.entries(initAssign)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');

  pushStep({
    action: 'INIT',
    assignment: initAssign,
    heuristicNote:
      strategy === 'mrv'
        ? 'Chiến lược: MRV (ít giá trị nhất) → tie-break Degree (nhiều láng giềng chưa gán nhất) → LCV (giá trị ít hạn chế láng giềng nhất).'
        : 'Chiến lược: Thứ tự cố định NAIVE (WA → NT → NSW → V → Q → SA → T), không dùng MRV/Degree/LCV.',
    message: preList
      ? `Khởi tạo CSP bản đồ Úc với phép gán trước {${preList}}. Sẵn sàng chạy Backtracking.`
      : 'Khởi tạo CSP bản đồ Úc (7 biến, miền {R, G, B}, 9 ràng buộc nhị phân). Sẵn sàng chạy Backtracking.',
  });

  function selectVariable(assignment) {
    const unassigned = AU_VARS.filter((v) => !assignment[v]);
    if (unassigned.length === 0) return { variable: null, note: '' };

    if (strategy === 'naive') {
      const variable = AU_NAIVE_ORDER.find((v) => !assignment[v]);
      const legal = getLegalValues(variable, assignment);
      return {
        variable,
        note: `NAIVE chọn cố định ${variable} (miền hợp lệ còn ${legal.length}: ${formatDomainSet(legal)})`,
      };
    }

    // MRV + Degree heuristic
    let bestVar = null;
    let bestMrv = Infinity;
    let bestDeg = -1;

    const summaryParts = [];
    for (const v of AU_CANONICAL_TIE) {
      if (assignment[v]) continue;
      const legal = getLegalValues(v, assignment);
      const unDeg = AU_ADJ[v].filter((nb) => !assignment[nb]).length;
      summaryParts.push(`${v}(${legal.length},d=${unDeg})`);
      if (legal.length < bestMrv || (legal.length === bestMrv && unDeg > bestDeg)) {
        bestMrv = legal.length;
        bestDeg = unDeg;
        bestVar = v;
      }
    }

    return {
      variable: bestVar,
      note: `MRV chọn ${bestVar} [|D|=${bestMrv}, Unassigned-Deg=${bestDeg}] từ ${summaryParts.slice(0, 5).join(' ')}`,
    };
  }

  function orderValues(variable, assignment) {
    const legal = [];
    for (const c of AU_COLORS) {
      let ok = true;
      for (const nb of AU_ADJ[variable]) {
        if (assignment[nb]) {
          checks++;
          if (assignment[nb] === c) {
            ok = false;
            break;
          }
        }
      }
      if (ok) legal.push(c);
    }

    if (strategy !== 'mrv' || legal.length <= 1) {
      return { values: legal, lcvNote: '' };
    }

    // LCV: count how many legal options are ruled out across unassigned neighbors
    const scored = legal.map((c) => {
      let eliminated = 0;
      for (const nb of AU_ADJ[variable]) {
        if (!assignment[nb]) {
          const nbLegal = getLegalValues(nb, assignment);
          if (nbLegal.includes(c)) eliminated++;
        }
      }
      return { c, eliminated };
    });

    scored.sort((a, b) => a.eliminated - b.eliminated);
    return {
      values: scored.map((s) => s.c),
      lcvNote: `LCV: ${scored.map((s) => `${s.c}(loại ${s.eliminated})`).join(' ≤ ')}`,
    };
  }

  function backtrack(assignment) {
    if (trace.length >= MAX_STEPS - 2) return false;
    if (Object.keys(assignment).length === AU_VARS.length) {
      pushStep({
        action: 'SOLVED',
        assignment,
        heuristicNote: `Hoàn tất với ${assignments} lần gán, ${backtracks} lần quay lui (backtracks), ${checks} kiểm tra ràng buộc.`,
        message: `TÌM THẤY NGHIỆM ĐẦY ĐỦ! Mọi vùng kề nhau đều khác màu (${AU_VARS.map((v) => `${v}=${assignment[v]}`).join(', ')}).`,
      });
      return true;
    }

    const { variable, note } = selectVariable(assignment);
    const { values, lcvNote } = orderValues(variable, assignment);

    if (values.length === 0) {
      const cEdges = AU_ADJ[variable]
        .filter((nb) => assignment[nb])
        .map((nb) => edgeKey(variable, nb));
      backtracks++;
      pushStep({
        action: 'CONFLICT',
        activeVar: variable,
        assignment,
        conflictEdges: cEdges,
        heuristicNote: `${note} — NGÕ CỤT (0 giá trị hợp lệ)!`,
        message: `XUNG ĐỘT TẠI ${variable}: Cả 3 màu {R, G, B} đều bị chặn bởi các láng giềng đã gán (${AU_ADJ[variable]
          .filter((nb) => assignment[nb])
          .map((nb) => `${nb}=${assignment[nb]}`)
          .join(', ')}). Kích hoạt quay lui!`,
      });
      return false;
    }

    for (let i = 0; i < values.length; i++) {
      const color = values[i];
      assignment[variable] = color;
      assignments++;
      pushStep({
        action: 'ASSIGN',
        activeVar: variable,
        triedColor: color,
        assignment,
        heuristicNote: lcvNote ? `${note} | ${lcvNote}` : note,
        message: `Gán ${variable} = ${COLOR_META[color].name} (${color}). ${
          i > 0 ? 'Thử nhánh màu thay thế sau khi quay lui.' : 'Thỏa mãn mọi ràng buộc với láng giềng đã gán.'
        }`,
      });

      const ok = backtrack(assignment);
      if (ok) return true;

      delete assignment[variable];
      if (trace.length < MAX_STEPS - 2) {
        const hasMore = i + 1 < values.length;
        if (!hasMore) backtracks++;
        pushStep({
          action: 'BACKTRACK',
          activeVar: variable,
          triedColor: color,
          assignment,
          heuristicNote: hasMore
            ? `Quay lui về ${variable}: xóa ${color}, còn màu thay thế ${values.slice(i + 1).join(', ')}.`
            : `Quay lui khỏi ${variable}: đã thử hết mọi màu khả dĩ, lùi về biến trước đó.`,
          message: hasMore
            ? `QUAY LUI (BACKTRACK) tại ${variable}: hủy phép gán ${variable}=${color} để thử màu kế tiếp.`
            : `QUAY LUI (BACKTRACK) khỏi ${variable}: hủy ${variable}=${color} (hết giá trị hợp lệ), lùi ngược cây tìm kiếm.`,
        });
      }
    }

    return false;
  }

  const workAssign = { ...initAssign };
  const solved = backtrack(workAssign);
  if (!solved) {
    pushStep({
      action: 'UNSAT',
      assignment: initAssign,
      heuristicNote: `Chứng minh VÔ NGHIỆM sau ${assignments} lần gán, ${backtracks} lần quay lui, ${checks} kiểm tra.`,
      message: `BÀI TOÁN VÔ NGHIỆM (UNSATISFIABLE) với phép gán đầu {${preList}}! Vì hai tam giác (WA-NT-SA) và (Q-NT-SA) chung cạnh NT-SA nên WA và Q buộc phải cùng màu trong bài toán 3-tô màu.`,
    });
  }

  return trace;
}

// ============================================================================
// SHARED 3D AUSTRALIA MAP SCENE BUILDER (REUSED BY LESSON 5.1 & LESSON 5.2)
// ============================================================================
function buildAustraliaStage(THREE, group) {
  addCyberGrid(THREE, group, 34, 34);

  // Subtle architectural base slab under Australia continent
  const oceanSlab = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 0.14, 11.4),
    new THREE.MeshStandardMaterial({ color: '#0a1019', roughness: 0.9, metalness: 0.2 })
  );
  oceanSlab.position.set(-0.3, 0.07, 1.2);
  oceanSlab.receiveShadow = true;
  group.add(oceanSlab);

  const regionNodes = {};
  const domainCubes = {};
  const domainGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);

  for (const v of AU_VARS) {
    const cfg = AU_REGIONS[v];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.38,
      metalness: 0.45,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 1.0, cfg.d), bodyMat);
    body.position.set(cfg.x, 0.5, cfg.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Architectural crisp wireframe outline above block for active selection
    const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(cfg.w + 0.14, 1.04, cfg.d + 0.14));
    const outlineMat = new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0 });
    const outline = new THREE.LineSegments(edgesGeo, outlineMat);
    outline.position.set(cfg.x, 0.52, cfg.z);
    group.add(outline);

    // 3 floating domain mini-cubes (R, G, B) hovering above territory
    const cubes = {};
    AU_COLORS.forEach((c, idx) => {
      const m = new THREE.MeshStandardMaterial({
        color: COLOR_META[c].hex,
        emissive: COLOR_META[c].emissive,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.25,
        transparent: true,
        opacity: 1,
      });
      const cube = new THREE.Mesh(domainGeo, m);
      cube.position.set(cfg.x + (idx - 1) * 0.54, 1.85, cfg.z);
      cube.castShadow = true;
      group.add(cube);
      cubes[c] = cube;
    });

    regionNodes[v] = { body, bodyMat, outline, outlineMat, cfg };
    domainCubes[v] = cubes;
  }

  // 9 binary constraint bars
  const edgeMeshes = {};
  for (const [u, v] of AU_EDGES) {
    const ru = AU_REGIONS[u];
    const rv = AU_REGIONS[v];
    const mat = new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.5,
    });
    const bar = buildEdgeBar(THREE, [ru.x, 0.62, ru.z], [rv.x, 0.62, rv.z], 0.085, mat);
    group.add(bar);
    edgeMeshes[edgeKey(u, v)] = { bar, mat, u, v };
  }

  // Directional propagation arrow cone (for Lesson 5.2 AC-3 / FC; hidden when unused)
  const arrowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#38bdf8',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 12), arrowMat);
  arrowCone.visible = false;
  group.add(arrowCone);

  // Wipeout beacon pillar (shown only on empty domain / conflict)
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    emissive: '#f43f5e',
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.55,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.45, 3.6, 16), beaconMat);
  beacon.visible = false;
  group.add(beacon);

  return {
    regionNodes,
    domainCubes,
    edgeMeshes,
    arrowCone,
    arrowMat,
    beacon,
    beaconMat,
    tmpDir: new THREE.Vector3(),
    upVec: new THREE.Vector3(0, 1, 0),
  };
}

// ============================================================================
// LESSON 5.1 — CSP 3D TÔ MÀU ÚC: BACKTRACKING, MRV, DEGREE & LCV
// ============================================================================
function Lesson5_1() {
  const [strategy, setStrategy] = useState('naive'); // 'naive' | 'mrv'
  const [preWA, setPreWA] = useState(''); // '' | 'R' | 'G' | 'B'
  const [preQ, setPreQ] = useState(''); // '' | 'R' | 'G' | 'B'
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const trace = useMemo(
    () => generateCspTrace(strategy, { WA: preWA || null, Q: preQ || null }),
    [strategy, preWA, preQ]
  );

  const safeIdx = Math.min(stepIdx, trace.length - 1);
  const cur = trace[safeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIdx >= trace.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 680);
    return () => clearTimeout(id);
  }, [isPlaying, safeIdx, trace.length]);

  const resetWith = (nextStrat, nextWA, nextQ) => {
    setIsPlaying(false);
    setStrategy(nextStrat);
    setPreWA(nextWA);
    setPreQ(nextQ);
    setStepIdx(0);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildAustraliaStage(THREE, group);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // MAP ISO', pos: [0.1, 10.6, 12.2], lookAt: [0.0, 0.6, 0.7] },
        { id: 'top', label: 'CAM 02 // GRAPH TOP', pos: [0.0, 15.8, 2.2], lookAt: [0.0, 0.2, 0.8] },
        { id: 'hub', label: 'CAM 03 // SA HUB', pos: [-2.6, 5.4, 6.4], lookAt: [-0.4, 0.8, 0.4] },
      ],
      update: (dt, elapsed, st) => {
        const frame = st.frame;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
        const anchors = [];

        // Update 7 territory blocks + floating domain cubes
        for (const v of AU_VARS) {
          const { body, bodyMat, outline, outlineMat, cfg } = stage.regionNodes[v];
          const assignedColor = frame.assignment[v];
          const legal = frame.legalDomains[v] || [];
          const isActive = frame.activeVar === v;
          const isConflict = isActive && frame.action === 'CONFLICT';
          const isBacktrack = isActive && frame.action === 'BACKTRACK';

          let targetH = 0.68;
          if (assignedColor) targetH = 1.15;
          if (isActive) targetH = 1.32;
          if (isConflict) targetH = 1.42;

          body.scale.y += (targetH - body.scale.y) * 0.2;
          body.position.y = body.scale.y * 0.5 + 0.14;
          outline.scale.y = body.scale.y;
          outline.position.y = body.position.y;

          if (isConflict) {
            bodyMat.color.set('#f43f5e');
            bodyMat.emissive.set('#e11d48');
            bodyMat.emissiveIntensity = 0.65 + pulse * 0.55;
            outlineMat.color.set('#f43f5e');
            outlineMat.opacity = 1;
          } else if (isBacktrack) {
            bodyMat.color.set('#eab308');
            bodyMat.emissive.set('#ca8a04');
            bodyMat.emissiveIntensity = 0.55;
            outlineMat.color.set('#eab308');
            outlineMat.opacity = 0.95;
          } else if (assignedColor) {
            bodyMat.color.set(COLOR_META[assignedColor].hex);
            bodyMat.emissive.set(COLOR_META[assignedColor].emissive);
            bodyMat.emissiveIntensity = isActive ? 0.55 : 0.24;
            outlineMat.color.set(isActive ? '#38bdf8' : '#76b900');
            outlineMat.opacity = isActive ? 0.95 : 0;
          } else {
            bodyMat.color.set('#1e293b');
            bodyMat.emissive.set('#0f172a');
            bodyMat.emissiveIntensity = isActive ? 0.45 : 0.08;
            outlineMat.color.set('#38bdf8');
            outlineMat.opacity = isActive ? 0.9 : 0;
          }

          // Floating domain mini-cubes above unassigned territories
          const cubes = stage.domainCubes[v];
          AU_COLORS.forEach((c, idx) => {
            const cube = cubes[c];
            if (assignedColor) {
              cube.visible = false;
            } else {
              cube.visible = true;
              const isLegal = legal.includes(c);
              const targetScale = isLegal ? 1.0 : 0.34;
              cube.scale.setScalar(cube.scale.x + (targetScale - cube.scale.x) * 0.22);
              cube.position.y = body.scale.y + 0.72 + (isLegal ? Math.sin(elapsed * 2.4 + idx) * 0.05 : -0.15);
              cube.material.color.set(isLegal ? COLOR_META[c].hex : '#334155');
              cube.material.emissive.set(isLegal ? COLOR_META[c].emissive : '#000000');
              cube.material.emissiveIntensity = isLegal ? 0.7 : 0;
              cube.material.opacity = isLegal ? 0.98 : 0.28;
            }
          });

          let labelText = `${v} | D=${formatDomainSet(legal)}`;
          let labelColor = '#64748b';
          if (isConflict) {
            labelText = `${v} // DEAD-END [D=∅]`;
            labelColor = '#f43f5e';
          } else if (isBacktrack) {
            labelText = `${v} // BACKTRACK`;
            labelColor = '#eab308';
          } else if (assignedColor) {
            labelText = `${v} = ${assignedColor} [DEG:${cfg.deg}]`;
            labelColor = COLOR_META[assignedColor].hex;
          } else if (isActive) {
            labelText = `${v} [ACTIVE | D=${formatDomainSet(legal)}]`;
            labelColor = '#38bdf8';
          }

          anchors.push({
            x: cfg.x,
            y: body.scale.y + 1.28,
            z: cfg.z,
            text: labelText,
            color: labelColor,
          });
        }

        // Update 9 constraint edges
        const conflictSet = new Set(frame.conflictEdges);
        for (const key of Object.keys(stage.edgeMeshes)) {
          const { mat, u, v } = stage.edgeMeshes[key];
          if (conflictSet.has(key)) {
            mat.color.set('#f43f5e');
            mat.emissive.set('#f43f5e');
            mat.emissiveIntensity = 1.0 + pulse * 0.6;
          } else if (frame.assignment[u] && frame.assignment[v]) {
            mat.color.set('#76b900');
            mat.emissive.set('#4d7c0f');
            mat.emissiveIntensity = 0.45;
          } else if (frame.activeVar === u || frame.activeVar === v) {
            mat.color.set('#38bdf8');
            mat.emissive.set('#0284c7');
            mat.emissiveIntensity = 0.55;
          } else {
            mat.color.set('#334155');
            mat.emissive.set('#0f172a');
            mat.emissiveIntensity = 0.15;
          }
        }

        // Beacon on conflict dead-end
        if (frame.action === 'CONFLICT' && frame.activeVar) {
          const c = AU_REGIONS[frame.activeVar];
          stage.beacon.visible = true;
          stage.beacon.position.set(c.x, 2.2, c.z);
          stage.beaconMat.opacity = 0.3 + pulse * 0.35;
        } else {
          stage.beacon.visible = false;
        }

        return anchors;
      },
    };
  }, []);

  const statusTone =
    cur.action === 'CONFLICT' || cur.action === 'UNSAT'
      ? 'rose'
      : cur.action === 'SOLVED'
      ? 'green'
      : cur.action === 'BACKTRACK'
      ? 'amber'
      : 'cyan';

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch5-1"
        setupScene={setupScene}
        simState={{ frame: cur }}
        statusBadge="MOD 5.1 // AUSTRALIA CSP 3D BACKTRACKING"
        telemetry={[
          {
            label: 'STRATEGY',
            value: strategy === 'mrv' ? 'MRV + DEG + LCV' : 'NAIVE ORDER',
            color: strategy === 'mrv' ? '#76b900' : '#eab308',
          },
          { label: 'STEP', value: `${safeIdx} / ${trace.length - 1}` },
          {
            label: 'BACKTRACKS',
            value: String(cur.stats.backtracks),
            color: cur.stats.backtracks > 0 ? '#f43f5e' : '#76b900',
          },
          { label: 'CHECKS', value: String(cur.stats.checks), color: '#38bdf8' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 5.1 // AIMA SECTION 5.1–5.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 5.1–5.5 [PP. 137–144]
            </span>
          </div>
          <h2 className="slide-h1">CSP 3D Tô màu Úc: Backtracking, MRV, Degree &amp; LCV</h2>
          <p className="slide-lead">
            Mỗi khối 3D là một <strong>biến</strong> kèm 3 khối miền giá trị {'{R, G, B}'} lơ lửng phía trên. So sánh thứ tự ngây thơ (dính ngõ cụt tại <strong>SA</strong> và phải quay lui nhiều lần) với <strong>MRV + Degree + LCV</strong> (chọn <strong>SA</strong> degree 5 trước → 0 backtracks).
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHIẾN LƯỢC CHỌN BIẾN &amp; GIÁ TRỊ</span>
            <span className="mono">{strategy === 'mrv' ? 'OPTIMAL HEURISTIC' : 'CHRONOLOGICAL'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <button
              type="button"
              className={`mode-btn ${strategy === 'naive' ? 'active' : ''}`}
              onClick={() => resetWith('naive', preWA, preQ)}
            >
              <span>NAIVE ORDER (WA → NT → NSW → V → Q → SA → T)</span>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                BACKTRACKS
              </span>
            </button>
            <button
              type="button"
              className={`mode-btn ${strategy === 'mrv' ? 'active' : ''}`}
              onClick={() => resetWith('mrv', preWA, preQ)}
            >
              <span>MRV + DEGREE + LCV (FAIL-FIRST)</span>
              <span className="mono" style={{ fontSize: 10.5, color: '#76b900' }}>
                AIMA OPTIMAL
              </span>
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // GÁN MÀU TRƯỚC (KIỂM THỬ NHÂN QUẢ)</span>
            <span className="mono">
              {preWA || preQ ? `${preWA ? `WA=${preWA} ` : ''}${preQ ? `Q=${preQ}` : ''}` : 'TỰ DO'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 44 }}>
                WA =
              </span>
              <div className="mode-grid" style={{ flex: 1 }}>
                {['', 'R', 'G', 'B'].map((c) => (
                  <button
                    key={`wa-${c}`}
                    type="button"
                    className={`mode-btn cyan ${preWA === c ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => resetWith(strategy, c, preQ)}
                  >
                    {c === '' ? 'TRỐNG' : `${c} (${COLOR_META[c].name})`}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 44 }}>
                Q =
              </span>
              <div className="mode-grid" style={{ flex: 1 }}>
                {['', 'R', 'G', 'B'].map((c) => (
                  <button
                    key={`q-${c}`}
                    type="button"
                    className={`mode-btn cyan ${preQ === c ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => resetWith(strategy, preWA, c)}
                  >
                    {c === '' ? 'TRỐNG' : `${c} (${COLOR_META[c].name})`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setIsPlaying(false);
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
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
            <nve-button
              interaction="destructive"
              size="sm"
              container="flat"
              onClick={() => resetWith(strategy, 'R', 'G')}
            >
              THỬ BẪY UNSAT (WA=R, Q=G)
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${statusTone}`}>
          <strong className="mono">
            STEP {safeIdx}/{trace.length - 1} [{cur.action}] //{' '}
          </strong>
          {cur.message}
        </div>

        <div className="info-card cyan">
          <strong className="mono">HEURISTIC TRACE // </strong>
          {cur.heuristicNote}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          <strong>MRV</strong> và <strong>Degree</strong> dùng để chọn <strong>biến</strong> (fail-first — thất bại sớm để cắt nhánh sớm; SA có degree = 5 cao nhất, T có degree = 0 độc lập). Ngược lại, <strong>LCV</strong> dùng để chọn <strong>giá trị</strong> (chọn màu loại ít lựa chọn nhất của láng giềng để giữ tối đa cơ hội thành công). Nhờ tính giao hoán (commutativity), mỗi tầng chỉ mở rộng 1 biến → giảm từ n!·dⁿ xuống dⁿ lá.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 5.2 — REAL FORWARD CHECKING vs AC-3 TRACE GENERATOR
// ============================================================================
const PROP_SCENARIOS = [
  {
    id: 'ex58',
    label: 'AIMA EX 5.8 // WA=R, V=B',
    tag: 'FC BỎ SÓT · AC-3 BẮT ĐƯỢC',
    assigned: { WA: 'R', V: 'B' },
    desc: 'Bài tập kinh điển AIMA 5.8: FC chỉ xóa miền láng giềng trực tiếp (SA={G}, NT={G,B}, NSW={R,G}) rồi dừng mà không thấy mâu thuẫn dây chuyền. AC-3 lan truyền cung SA → NT, Q, NSW và chứng minh miền rỗng ngay lập tức.',
  },
  {
    id: 'fig56_2',
    label: 'AIMA FIG 5.6 // WA=R, Q=G',
    tag: 'NT={B} & SA={B} KỀ NHAU',
    assigned: { WA: 'R', Q: 'G' },
    desc: 'Sau khi gán WA=R và Q=G, cả NT lẫn SA đều chỉ còn đúng {B} dù chúng kề nhau. Forward Checking KHÔNG phát hiện mâu thuẫn giữa 2 biến chưa gán; AC-3 kiểm tra cung (SA, NT) và phát hiện miền rỗng ngay.',
  },
  {
    id: 'fig56_3',
    label: 'AIMA FIG 5.6 // WA=R, Q=G, V=B',
    tag: 'CẢ FC & AC-3 BẮT WIPEOUT SA',
    assigned: { WA: 'R', Q: 'G', V: 'B' },
    desc: 'Khi gán thêm V=B, SA tiếp giáp đồng thời WA=R, Q=G, V=B nên ngay cả Forward Checking cũng xóa sạch miền SA (D[SA] = ∅) và ép quay lui ngay lập tức.',
  },
  {
    id: 'consistent',
    label: 'HỢP LỆ // WA=R, Q=R',
    tag: 'ARC-CONSISTENT (HÀNG ĐỢI RỖNG)',
    assigned: { WA: 'R', Q: 'R' },
    desc: 'Trạng thái khả thi: AC-3 duyệt toàn bộ các cung bị ảnh hưởng, xác nhận mọi cung đều nhất quán (2-consistent) rồi kết thúc với hàng đợi rỗng. Lưu ý thi: Arc-consistent KHÔNG đồng nghĩa đã gán xong nghiệm!',
  },
];

function cloneDomains(d) {
  const out = {};
  for (const k of AU_VARS) out[k] = [...d[k]];
  return out;
}

function generatePropagationTrace(algo, scenarioId) {
  const sc = PROP_SCENARIOS.find((s) => s.id === scenarioId) || PROP_SCENARIOS[0];
  const assigned = sc.assigned;
  const domains = {};
  for (const v of AU_VARS) {
    domains[v] = assigned[v] ? [assigned[v]] : [...AU_COLORS];
  }

  const trace = [];
  let arcsChecked = 0;
  let valuesPruned = 0;

  const assignedStr = Object.entries(assigned)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');

  trace.push({
    stepIndex: 0,
    action: 'INIT',
    activeArc: null, // [xi, xj] meaning xi revised against xj
    removed: [],
    wipeoutVar: null,
    domains: cloneDomains(domains),
    queuePreview: [],
    queueLen: 0,
    stats: { arcsChecked: 0, valuesPruned: 0 },
    message: `Khởi tạo phép gán bộ phận {${assignedStr}}. Miền các biến chưa gán ban đầu là {R, G, B}.`,
  });

  if (algo === 'fc') {
    const fcPairs = [];
    for (const [x, val] of Object.entries(assigned)) {
      for (const y of AU_ADJ[x]) {
        if (!assigned[y]) fcPairs.push([y, x, val]);
      }
    }

    for (let i = 0; i < fcPairs.length; i++) {
      const [y, x, val] = fcPairs[i];
      arcsChecked++;
      const idx = domains[y].indexOf(val);
      const removed = [];
      if (idx !== -1) {
        domains[y].splice(idx, 1);
        removed.push(val);
        valuesPruned++;
      }

      const remainingQueue = fcPairs.slice(i + 1).map(([a, b]) => `(${a},${b})`);

      if (domains[y].length === 0) {
        trace.push({
          stepIndex: trace.length,
          action: 'WIPEOUT',
          activeArc: [y, x],
          removed,
          wipeoutVar: y,
          domains: cloneDomains(domains),
          queuePreview: remainingQueue.slice(0, 7),
          queueLen: remainingQueue.length,
          stats: { arcsChecked, valuesPruned },
          message: `FC WIPEOUT! Cung (${y} ← ${x}=${val}) xóa giá trị cuối cùng ${val} khỏi ${y} → D[${y}] = ∅! Phát hiện vô nghiệm sớm.`,
        });
        return trace;
      }

      trace.push({
        stepIndex: trace.length,
        action: removed.length > 0 ? 'PRUNE' : 'CHECK',
        activeArc: [y, x],
        removed,
        wipeoutVar: null,
        domains: cloneDomains(domains),
        queuePreview: remainingQueue.slice(0, 7),
        queueLen: remainingQueue.length,
        stats: { arcsChecked, valuesPruned },
        message:
          removed.length > 0
            ? `FC kiểm tra láng giềng trực tiếp (${y} ← ${x}=${val}): xóa ${val} khỏi D[${y}] → còn ${formatDomainSet(domains[y])}.`
            : `FC kiểm tra (${y} ← ${x}=${val}): ${val} đã bị xóa trước đó, giữ nguyên D[${y}] = ${formatDomainSet(domains[y])}.`,
      });
    }

    const missed = scenarioId === 'ex58' || scenarioId === 'fig56_2';
    trace.push({
      stepIndex: trace.length,
      action: missed ? 'FC_MISSED' : 'CONSISTENT',
      activeArc: null,
      removed: [],
      wipeoutVar: null,
      domains: cloneDomains(domains),
      queuePreview: [],
      queueLen: 0,
      stats: { arcsChecked, valuesPruned },
      message: missed
        ? `FC DỪNG & BỎ SÓT MÂU THUẪN! Không có miền nào rỗng nên FC kết luận hợp lệ, dù các biến chưa gán đã xung đột ngầm với nhau. Chuyển sang AC-3 để lan truyền sâu hơn!`
        : `FC KẾT THÚC HỢP LỆ! Mọi biến láng giềng của {${assignedStr}} đều còn miền khác rỗng.`,
    });
    return trace;
  }

  // REAL AC-3 (MAC Queue Initialization)
  const queue = [];
  const inQueue = new Set();
  const enqueue = (xi, xj) => {
    const k = `${xi}->${xj}`;
    if (!inQueue.has(k)) {
      inQueue.add(k);
      queue.push([xi, xj]);
    }
  };

  for (const x of Object.keys(assigned)) {
    for (const y of AU_ADJ[x]) {
      enqueue(y, x);
    }
  }

  while (queue.length > 0 && trace.length < 90) {
    const [xi, xj] = queue.shift();
    inQueue.delete(`${xi}->${xj}`);
    arcsChecked++;

    // REVISE(xi, xj): delete x in D[xi] if no y in D[xj] satisfies x != y
    const removed = [];
    const nextDi = [];
    for (const val of domains[xi]) {
      const hasSupport = domains[xj].some((yVal) => yVal !== val);
      if (hasSupport) {
        nextDi.push(val);
      } else {
        removed.push(val);
        valuesPruned++;
      }
    }
    domains[xi] = nextDi;

    if (domains[xi].length === 0) {
      trace.push({
        stepIndex: trace.length,
        action: 'WIPEOUT',
        activeArc: [xi, xj],
        removed,
        wipeoutVar: xi,
        domains: cloneDomains(domains),
        queuePreview: queue.slice(0, 7).map(([a, b]) => `(${a},${b})`),
        queueLen: queue.length,
        stats: { arcsChecked, valuesPruned },
        message: `AC-3 PHÁT HIỆN WIPEOUT! Cung (${xi}, ${xj}): với D[${xj}]=${formatDomainSet(
          domains[xj]
        )}, xóa ${removed.join(',')} khiến D[${xi}] = ∅ → CHỨNG MINH VÔ NGHIỆM NGAY LẬP TỨC!`,
      });
      return trace;
    }

    const addedArcs = [];
    if (removed.length > 0) {
      for (const xk of AU_ADJ[xi]) {
        if (xk !== xj) {
          const k = `${xk}->${xi}`;
          if (!inQueue.has(k)) {
            enqueue(xk, xi);
            addedArcs.push(`(${xk},${xi})`);
          }
        }
      }
    }

    trace.push({
      stepIndex: trace.length,
      action: removed.length > 0 ? 'PRUNE' : 'CHECK',
      activeArc: [xi, xj],
      removed,
      wipeoutVar: null,
      domains: cloneDomains(domains),
      queuePreview: queue.slice(0, 7).map(([a, b]) => `(${a},${b})`),
      queueLen: queue.length,
      stats: { arcsChecked, valuesPruned },
      message:
        removed.length > 0
          ? `REVISE(${xi}, ${xj}): D[${xj}]=${formatDomainSet(domains[xj])} loại ${removed.join(',')} khỏi ${xi} → D[${xi}]=${formatDomainSet(
              domains[xi]
            )}. Đẩy lại vào hàng đợi: ${addedArcs.length > 0 ? addedArcs.join(', ') : '(đã có sẵn)'}.`
          : `CHECK(${xi}, ${xj}): mọi giá trị trong D[${xi}]=${formatDomainSet(
              domains[xi]
            )} đều có giá trị hỗ trợ trong D[${xj}]=${formatDomainSet(domains[xj])} → giữ nguyên.`,
    });
  }

  trace.push({
    stepIndex: trace.length,
    action: 'CONSISTENT',
    activeArc: null,
    removed: [],
    wipeoutVar: null,
    domains: cloneDomains(domains),
    queuePreview: [],
    queueLen: 0,
    stats: { arcsChecked, valuesPruned },
    message: `AC-3 KẾT THÚC — HÀNG ĐỢI RỖNG! Mọi cung có hướng đều đạt Arc-Consistency (2-consistent) và không có miền nào rỗng.`,
  });

  return trace;
}

function Lesson5_2() {
  const [algo, setAlgo] = useState('ac3'); // 'fc' | 'ac3'
  const [scenarioId, setScenarioId] = useState('ex58');
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const scenario = PROP_SCENARIOS.find((s) => s.id === scenarioId) || PROP_SCENARIOS[0];
  const trace = useMemo(() => generatePropagationTrace(algo, scenarioId), [algo, scenarioId]);

  const safeIdx = Math.min(stepIdx, trace.length - 1);
  const cur = trace[safeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIdx >= trace.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 760);
    return () => clearTimeout(id);
  }, [isPlaying, safeIdx, trace.length]);

  const switchParams = (nextAlgo, nextScenario) => {
    setIsPlaying(false);
    setAlgo(nextAlgo);
    setScenarioId(nextScenario);
    setStepIdx(0);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildAustraliaStage(THREE, group);

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // ARC GRAPH ISO', pos: [0.1, 10.6, 12.2], lookAt: [0.0, 0.6, 0.7] },
        { id: 'top', label: 'CAM 02 // TOP-DOWN ARCS', pos: [0.0, 15.8, 2.2], lookAt: [0.0, 0.2, 0.8] },
        { id: 'east', label: 'CAM 03 // SA-Q-NSW ZONE', pos: [4.2, 6.0, 6.2], lookAt: [1.1, 0.8, -0.2] },
      ],
      update: (dt, elapsed, st) => {
        const frame = st.frame;
        const assigned = st.assigned;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.6);
        const anchors = [];
        const activeArc = frame.activeArc; // [xi, xj] (xi revised by xj)
        const activeEdgeK = activeArc ? edgeKey(activeArc[0], activeArc[1]) : null;

        for (const v of AU_VARS) {
          const { body, bodyMat, outline, outlineMat, cfg } = stage.regionNodes[v];
          const dom = frame.domains[v] || [];
          const isFixed = Boolean(assigned[v]);
          const isWipeout = frame.wipeoutVar === v || dom.length === 0;
          const isTarget = activeArc && activeArc[0] === v;
          const isSource = activeArc && activeArc[1] === v;
          const isSingletonInferred = !isFixed && dom.length === 1;

          let targetH = 0.72;
          if (isFixed) targetH = 1.2;
          else if (isSingletonInferred) targetH = 1.02;
          if (isTarget || isWipeout) targetH = 1.34;

          body.scale.y += (targetH - body.scale.y) * 0.2;
          body.position.y = body.scale.y * 0.5 + 0.14;
          outline.scale.y = body.scale.y;
          outline.position.y = body.position.y;

          if (isWipeout) {
            bodyMat.color.set('#f43f5e');
            bodyMat.emissive.set('#e11d48');
            bodyMat.emissiveIntensity = 0.7 + pulse * 0.65;
            outlineMat.color.set('#f43f5e');
            outlineMat.opacity = 1;
          } else if (isFixed) {
            const c = assigned[v];
            bodyMat.color.set(COLOR_META[c].hex);
            bodyMat.emissive.set(COLOR_META[c].emissive);
            bodyMat.emissiveIntensity = isSource ? 0.65 : 0.28;
            outlineMat.color.set('#38bdf8');
            outlineMat.opacity = isSource ? 0.9 : 0;
          } else if (isSingletonInferred) {
            const c = dom[0];
            bodyMat.color.set(COLOR_META[c].hex);
            bodyMat.emissive.set(COLOR_META[c].emissive);
            bodyMat.emissiveIntensity = isTarget ? 0.55 : 0.18;
            outlineMat.color.set(isTarget ? '#eab308' : '#38bdf8');
            outlineMat.opacity = isTarget || isSource ? 0.95 : 0.35;
          } else {
            bodyMat.color.set('#1e293b');
            bodyMat.emissive.set('#0f172a');
            bodyMat.emissiveIntensity = isTarget ? 0.45 : 0.08;
            outlineMat.color.set(isTarget ? '#38bdf8' : '#64748b');
            outlineMat.opacity = isTarget || isSource ? 0.9 : 0;
          }

          // Floating domain mini-cubes always visible on unassigned vars so domain collapse is crystal clear!
          const cubes = stage.domainCubes[v];
          AU_COLORS.forEach((c, idx) => {
            const cube = cubes[c];
            if (isFixed) {
              cube.visible = false;
            } else {
              cube.visible = true;
              const inDom = dom.includes(c);
              const targetScale = inDom ? 1.0 : 0.22;
              cube.scale.setScalar(cube.scale.x + (targetScale - cube.scale.x) * 0.22);
              cube.position.y = body.scale.y + 0.72 + (inDom ? Math.sin(elapsed * 2.5 + idx) * 0.05 : -0.2);
              cube.material.color.set(inDom ? COLOR_META[c].hex : '#450a0a');
              cube.material.emissive.set(inDom ? COLOR_META[c].emissive : '#7f1d1d');
              cube.material.emissiveIntensity = inDom ? 0.7 : 0.2;
              cube.material.opacity = inDom ? 1.0 : 0.25;
            }
          });

          let lbl = `${v} | D=${formatDomainSet(dom)}`;
          let lblCol = '#64748b';
          if (isWipeout) {
            lbl = `${v} // WIPEOUT [D=∅]`;
            lblCol = '#f43f5e';
          } else if (isFixed) {
            lbl = `${v} = ${assigned[v]} [FIXED]`;
            lblCol = COLOR_META[assigned[v]].hex;
          } else if (isSingletonInferred) {
            lbl = `${v} → FORCED {${dom[0]}}`;
            lblCol = COLOR_META[dom[0]].hex;
          } else if (isTarget) {
            lbl = `${v} [REVISE] D=${formatDomainSet(dom)}`;
            lblCol = '#38bdf8';
          }

          anchors.push({
            x: cfg.x,
            y: body.scale.y + 1.28,
            z: cfg.z,
            text: lbl,
            color: lblCol,
          });
        }

        // Update constraint bars
        for (const key of Object.keys(stage.edgeMeshes)) {
          const { mat } = stage.edgeMeshes[key];
          if (key === activeEdgeK) {
            const isWipe = frame.action === 'WIPEOUT';
            const isPrune = frame.action === 'PRUNE';
            const col = isWipe ? '#f43f5e' : isPrune ? '#38bdf8' : '#76b900';
            mat.color.set(col);
            mat.emissive.set(col);
            mat.emissiveIntensity = 1.0 + pulse * 0.55;
          } else {
            mat.color.set('#334155');
            mat.emissive.set('#0f172a');
            mat.emissiveIntensity = 0.15;
          }
        }

        // Animated directed arc cone traveling from xj (constrainer) -> xi (revised)
        if (activeArc) {
          const [xi, xj] = activeArc;
          const pFrom = AU_REGIONS[xj];
          const pTo = AU_REGIONS[xi];
          const travel = (elapsed * 1.15) % 1;
          const ax = pFrom.x + (pTo.x - pFrom.x) * (0.18 + travel * 0.64);
          const az = pFrom.z + (pTo.z - pFrom.z) * (0.18 + travel * 0.64);
          stage.arrowCone.visible = true;
          stage.arrowCone.position.set(ax, 1.02, az);
          stage.tmpDir.set(pTo.x - pFrom.x, 0, pTo.z - pFrom.z).normalize();
          stage.arrowCone.quaternion.setFromUnitVectors(stage.upVec, stage.tmpDir);

          const aCol = frame.action === 'WIPEOUT' ? '#f43f5e' : '#38bdf8';
          stage.arrowMat.color.set(aCol);
          stage.arrowMat.emissive.set(aCol);

          anchors.push({
            x: (pFrom.x + pTo.x) * 0.5,
            y: 1.75,
            z: (pFrom.z + pTo.z) * 0.5,
            text:
              frame.action === 'WIPEOUT'
                ? `ARC (${xi}, ${xj}) // WIPEOUT!`
                : frame.removed.length > 0
                ? `ARC (${xi}, ${xj}) // DEL ${frame.removed.join(',')}`
                : `ARC (${xi}, ${xj}) // OK`,
            color: aCol,
          });
        } else {
          stage.arrowCone.visible = false;
        }

        if (frame.wipeoutVar) {
          const wc = AU_REGIONS[frame.wipeoutVar];
          stage.beacon.visible = true;
          stage.beacon.position.set(wc.x, 2.2, wc.z);
          stage.beaconMat.opacity = 0.35 + pulse * 0.35;
        } else {
          stage.beacon.visible = false;
        }

        return anchors;
      },
    };
  }, []);

  const statusTone =
    cur.action === 'WIPEOUT' || cur.action === 'FC_MISSED'
      ? 'rose'
      : cur.action === 'CONSISTENT'
      ? 'green'
      : cur.action === 'PRUNE'
      ? 'cyan'
      : 'amber';

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch5-2"
        setupScene={setupScene}
        simState={{ frame: cur, assigned: scenario.assigned }}
        statusBadge={`MOD 5.2 // ${algo === 'ac3' ? 'AC-3 ARC CONSISTENCY' : 'FORWARD CHECKING'}`}
        telemetry={[
          {
            label: 'ALGORITHM',
            value: algo === 'ac3' ? 'AC-3 (O(n²d³))' : 'FORWARD CHECK',
            color: algo === 'ac3' ? '#38bdf8' : '#eab308',
          },
          { label: 'ARCS CHECKED', value: String(cur.stats.arcsChecked) },
          { label: 'VALUES PRUNED', value: String(cur.stats.valuesPruned), color: '#76b900' },
          {
            label: 'RESULT',
            value:
              cur.action === 'WIPEOUT'
                ? 'WIPEOUT DETECTED'
                : cur.action === 'FC_MISSED'
                ? 'MISSED CONFLICT!'
                : cur.action === 'CONSISTENT'
                ? 'CONSISTENT'
                : `QUEUE: ${cur.queueLen}`,
            color:
              cur.action === 'WIPEOUT' || cur.action === 'FC_MISSED'
                ? '#f43f5e'
                : cur.action === 'CONSISTENT'
                ? '#76b900'
                : '#38bdf8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 5.2 // AIMA SECTION 5.2.2–5.2.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 5.6 &amp; EX 5.8 [PP. 144–146]
            </span>
          </div>
          <h2 className="slide-h1">Lan truyền Ràng buộc: Forward Checking &amp; AC-3</h2>
          <p className="slide-lead">
            Mũi tên cyan chạy dọc cung có hướng <strong>(Xᵢ, Xⱼ)</strong> cho thấy ràng buộc đang lan truyền từ Xⱼ sang lọc miền của Xᵢ. So sánh điểm mù của <strong>Forward Checking</strong> với sức mạnh phát hiện mâu thuẫn dây chuyền của <strong>AC-3</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // THUẬT TOÁN LAN TRUYỀN</span>
            <span className="mono">{algo === 'ac3' ? '2-CONSISTENCY' : '1-HOP ONLY'}</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${algo === 'fc' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchParams('fc', scenarioId)}
            >
              <span>FORWARD CHECKING</span>
              <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                CỤC BỘ
              </span>
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${algo === 'ac3' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchParams('ac3', scenarioId)}
            >
              <span>AC-3 (ARC CONSISTENCY)</span>
              <span className="mono" style={{ fontSize: 10, color: '#38bdf8' }}>
                HÀNG ĐỢI CUNG
              </span>
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // KỊCH BẢN PHÉP GÁN BỘ PHẬN (AIMA)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {PROP_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`mode-btn ${scenarioId === sc.id ? 'active' : ''}`}
                onClick={() => switchParams(algo, sc.id)}
              >
                <span>{sc.label}</span>
                <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {sc.tag}
                </span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setIsPlaying(false);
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
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(trace.length - 1);
              }}
            >
              TỚI KẾT QUẢ
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${statusTone}`}>
          <strong className="mono">
            STEP {safeIdx}/{trace.length - 1} [{cur.action}] //{' '}
          </strong>
          {cur.message}
        </div>

        <div className="info-card cyan">
          <strong className="mono">
            {algo === 'ac3' ? `ARC QUEUE (${cur.queueLen}) // ` : `PENDING NEIGHBORS (${cur.queueLen}) // `}
          </strong>
          <span className="mono" style={{ fontSize: 11.5 }}>
            {cur.queuePreview.length > 0
              ? cur.queuePreview.join(' · ') + (cur.queueLen > cur.queuePreview.length ? ' · ...' : '')
              : 'RỖNG'}
          </span>
          <div
            className="mono"
            style={{
              marginTop: 7,
              paddingTop: 7,
              borderTop: '1px solid var(--border-subtle)',
              fontSize: 11,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px 10px',
            }}
          >
            {AU_VARS.map((v) => (
              <span
                key={v}
                style={{
                  color:
                    cur.domains[v].length === 0
                      ? '#f43f5e'
                      : scenario.assigned[v]
                      ? '#76b900'
                      : cur.domains[v].length === 1
                      ? '#38bdf8'
                      : 'var(--text-main)',
                }}
              >
                {v}:{formatDomainSet(cur.domains[v])}
              </span>
            ))}
          </div>
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          {scenario.desc} Độ phức tạp tệ nhất của AC-3 là <strong>O(n²d³)</strong>; cung là <strong>có hướng</strong> (cung (SA→NSW) nhất quán nhưng (NSW→SA) có thể không). 2-consistency ≡ Arc-consistency; 3-consistency ≡ Path-consistency.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SHARED 3D GAME TREE GEOMETRY & LAYOUT (USED BY LESSON 6.1 & LESSON 6.2)
// ============================================================================
const TREE_ROOT_POS = [0, 5.4, -3.4];
const TREE_MIN_POS = [
  [-5.4, 3.0, 0.2],
  [0.0, 3.0, 0.2],
  [5.4, 3.0, 0.2],
];
const TREE_LEAF_X = [-7.2, -5.4, -3.6, -1.8, 0.0, 1.8, 3.6, 5.4, 7.2];
const TREE_LEAF_Z = 3.9;

function utilityToHeight(u) {
  return Math.max(0.36, 0.55 + ((u + 6) / 26) * 2.45);
}

function buildGameTreeStage(THREE, group) {
  addCyberGrid(THREE, group, 38, 38);

  // Subtle floor bus pads under leaves
  const padGeo = new THREE.BoxGeometry(1.18, 0.14, 1.18);
  const padMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.75, metalness: 0.35 });

  // Root MAX Node (Pyramid pointing UP)
  const rootMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    emissive: '#0f172a',
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.5,
  });
  const rootMesh = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.32, 4), rootMat);
  rootMesh.position.set(...TREE_ROOT_POS);
  rootMesh.rotation.y = Math.PI / 4;
  rootMesh.castShadow = true;
  group.add(rootMesh);

  // Active Halo Ring
  const haloMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#38bdf8',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.06, 12, 32), haloMat);
  haloRing.rotation.x = Math.PI / 2;
  haloRing.visible = false;
  group.add(haloRing);

  // 3 MIN Nodes (Inverted pyramids pointing DOWN) + Root->MIN edges
  const minNodes = [];
  const rootEdges = [];

  for (let b = 0; b < 3; b++) {
    const pos = TREE_MIN_POS[b];
    const mMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.5,
    });
    const mMesh = new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.12, 4), mMat);
    mMesh.position.set(...pos);
    mMesh.rotation.x = Math.PI;
    mMesh.rotation.y = Math.PI / 4;
    mMesh.castShadow = true;
    group.add(mMesh);
    minNodes.push({ mesh: mMesh, mat: mMat, pos });

    const eMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      emissiveIntensity: 0.15,
      roughness: 0.4,
      metalness: 0.5,
    });
    const edgeBar = buildEdgeBar(
      THREE,
      [TREE_ROOT_POS[0], TREE_ROOT_POS[1] - 0.55, TREE_ROOT_POS[2]],
      [pos[0], pos[1] + 0.5, pos[2]],
      0.085,
      eMat
    );
    group.add(edgeBar);
    rootEdges.push({ bar: edgeBar, mat: eMat });
  }

  // 9 Terminal Leaf Utility Pillars + MIN->Leaf edges + Prune Cut X-markers
  const leafPillars = [];
  const leafEdges = [];
  const pruneMarkers = [];
  const pillarGeo = new THREE.BoxGeometry(0.92, 1.0, 0.92);
  const capGeo = new THREE.BoxGeometry(0.96, 0.12, 0.96);
  const slashGeo = new THREE.BoxGeometry(0.86, 0.11, 0.11);

  for (let i = 0; i < 9; i++) {
    const b = Math.floor(i / 3);
    const lx = TREE_LEAF_X[i];
    const lz = TREE_LEAF_Z;

    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(lx, 0.07, lz);
    pad.receiveShadow = true;
    group.add(pad);

    const pMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#0f172a',
      emissiveIntensity: 0.15,
      roughness: 0.35,
      metalness: 0.45,
      transparent: true,
      opacity: 1,
    });
    const pillar = new THREE.Mesh(pillarGeo, pMat);
    pillar.position.set(lx, 0.6, lz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      emissive: '#334155',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const cap = new THREE.Mesh(capGeo, cMat);
    cap.position.set(lx, 1.2, lz);
    group.add(cap);

    leafPillars.push({ pillar, pMat, cap, cMat, x: lx, z: lz, branchIdx: b });

    const leMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      emissiveIntensity: 0.12,
      roughness: 0.4,
      metalness: 0.45,
    });
    const mp = TREE_MIN_POS[b];
    const startPt = [mp[0], mp[1] - 0.5, mp[2]];
    const endPt = [lx, 0.16, lz - 0.48];
    const leBar = buildEdgeBar(THREE, startPt, endPt, 0.06, leMat);
    group.add(leBar);
    leafEdges.push({ bar: leBar, mat: leMat });

    // Pre-allocated 3D crimson X slash marker for Alpha-Beta pruned branches
    const slashGroup = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 1.4,
    });
    const s1 = new THREE.Mesh(slashGeo, sMat);
    s1.rotation.z = Math.PI / 4;
    const s2 = new THREE.Mesh(slashGeo, sMat);
    s2.rotation.z = -Math.PI / 4;
    slashGroup.add(s1);
    slashGroup.add(s2);
    slashGroup.position.set(
      (startPt[0] + endPt[0]) * 0.5,
      (startPt[1] + endPt[1]) * 0.5 + 0.1,
      (startPt[2] + endPt[2]) * 0.5
    );
    slashGroup.visible = false;
    group.add(slashGroup);
    pruneMarkers.push(slashGroup);
  }

  return { rootMesh, rootMat, haloRing, haloMat, minNodes, rootEdges, leafPillars, leafEdges, pruneMarkers };
}

// ============================================================================
// LESSON 6.1 — TÌM KIẾM ĐỐI KHÁNG 3D: CÂY TRÒ CHƠI MINIMAX (AIMA FIG 6.2–6.3)
// ============================================================================
const MINIMAX_PRESETS = [
  {
    id: 'aima',
    name: 'AIMA FIG 6.2 (CHUẨN)',
    desc: 'B:[3,12,8] · C:[2,4,6] · D:[14,5,2] → Gốc = 3 (a1)',
    leaves: [3, 12, 8, 2, 4, 6, 14, 5, 2],
  },
  {
    id: 'trap',
    name: 'BẪY THAM LAM (MIN CHẶN 20)',
    desc: 'B:[4,9,7] · C:[1,20,18] · D:[6,8,5] → Gốc = 5 (a3)',
    leaves: [4, 9, 7, 1, 20, 18, 6, 8, 5],
  },
  {
    id: 'zerosum',
    name: 'ZERO-SUM CÓ ĐIỂM ÂM',
    desc: 'B:[-2,5,1] · C:[4,3,6] · D:[9,-5,2] → Gốc = 3 (a2)',
    leaves: [-2, 5, 1, 4, 3, 6, 9, -5, 2],
  },
];

const BRANCH_NAMES = ['B', 'C', 'D'];
const MOVE_NAMES = ['a1', 'a2', 'a3'];

function generateMinimaxTrace(leaves) {
  const trace = [];
  const minVals = [null, null, null];
  const minDecisiveLeaf = [null, null, null];
  const evaluatedLeaves = [];
  const finishedBranches = [];
  let rootVal = null;
  let bestBranch = null;
  let nodesVisited = 0;

  const snap = (payload) => {
    trace.push({
      stepIndex: trace.length,
      minVals: [...minVals],
      minDecisiveLeaf: [...minDecisiveLeaf],
      evaluatedLeaves: [...evaluatedLeaves],
      finishedBranches: [...finishedBranches],
      rootVal,
      bestBranch,
      nodesVisited,
      ...payload,
    });
  };

  snap({
    action: 'INIT',
    activeType: 'none',
    activeIdx: -1,
    message: 'Cây trò chơi 2-ply (MAX tại gốc A, MIN tại B/C/D, 9 trạng thái lá). Bấm BƯỚC +1 để chạy duyệt DFS hậu tự (post-order) Minimax.',
  });

  nodesVisited++;
  snap({
    action: 'ENTER_MAX',
    activeType: 'root',
    activeIdx: 0,
    message: 'Bắt đầu tại gốc A [MAX]: khởi tạo v(A) = −∞, chuẩn bị mở rộng lần lượt 3 nhánh B (a1), C (a2), D (a3).',
  });

  for (let b = 0; b < 3; b++) {
    nodesVisited++;
    snap({
      action: 'ENTER_MIN',
      activeType: 'min',
      activeIdx: b,
      message: `Đi xuống nhánh ${MOVE_NAMES[b]} → nút ${BRANCH_NAMES[b]} [MIN]: đối thủ MIN muốn tối thiểu hóa điểm số, khởi tạo v(${BRANCH_NAMES[b]}) = +∞.`,
    });

    let curMin = Infinity;
    let decLeaf = b * 3;
    for (let k = 0; k < 3; k++) {
      const li = b * 3 + k;
      const u = leaves[li];
      nodesVisited++;
      evaluatedLeaves.push(li);
      const improved = u < curMin;
      if (improved) {
        curMin = u;
        decLeaf = li;
      }
      minVals[b] = curMin;
      minDecisiveLeaf[b] = decLeaf;

      snap({
        action: 'EVAL_LEAF',
        activeType: 'leaf',
        activeIdx: li,
        message: `Đọc lá ${BRANCH_NAMES[b]}${k + 1} có Utility = ${u}. Cập nhật MIN(${BRANCH_NAMES[b]}) = min(${
          k === 0 ? '+∞' : improved ? 'cũ' : curMin
        }, ${u}) = ${curMin}.`,
      });
    }

    finishedBranches.push(b);
    const rootImproved = rootVal === null || curMin > rootVal;
    if (rootImproved) {
      rootVal = curMin;
      bestBranch = b;
    }

    snap({
      action: 'BACKUP_MIN',
      activeType: 'root',
      activeIdx: b,
      message: `Truyền ngược ${BRANCH_NAMES[b]} = ${curMin} lên gốc A [MAX]. ${
        rootImproved
          ? `Cập nhật MAX(A) = ${rootVal} → nước đi tối ưu tạm thời là ${MOVE_NAMES[b]} (${BRANCH_NAMES[b]})!`
          : `Giữ nguyên MAX(A) = ${rootVal} vì ${curMin} ≤ ${rootVal}.`
      }`,
    });
  }

  snap({
    action: 'DONE',
    activeType: 'done',
    activeIdx: bestBranch,
    message: `HOÀN TẤT MINIMAX! MINIMAX(A) = max(${minVals.join(', ')}) = ${rootVal}. MAX chọn nước đi tối ưu ${MOVE_NAMES[bestBranch]} (A → ${BRANCH_NAMES[bestBranch]}), đã duyệt toàn bộ 9/9 lá (O(bᵐ)).`,
  });

  return trace;
}

function Lesson6_1() {
  const [presetId, setPresetId] = useState('aima');
  const [leaves, setLeaves] = useState(() => [...MINIMAX_PRESETS[0].leaves]);
  const [editLeafIdx, setEditLeafIdx] = useState(3); // default C1 (index 3) — flipping C1 from 2 to >= 4 flips optimal move!
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const trace = useMemo(() => generateMinimaxTrace(leaves), [leaves]);
  const safeIdx = Math.min(stepIdx, trace.length - 1);
  const cur = trace[safeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIdx >= trace.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 620);
    return () => clearTimeout(id);
  }, [isPlaying, safeIdx, trace.length]);

  const applyPreset = (id) => {
    const p = MINIMAX_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setIsPlaying(false);
    setPresetId(id);
    setLeaves([...p.leaves]);
    setStepIdx(0);
  };

  const handleLeafSlider = (val) => {
    setIsPlaying(false);
    const next = [...leaves];
    next[editLeafIdx] = val;
    setLeaves(next);
    // Keep at DONE if user was already viewing solved tree so causal move flip updates live!
    if (safeIdx >= trace.length - 1) {
      setStepIdx(trace.length - 1);
    }
  };

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildGameTreeStage(THREE, group);

    return {
      cameras: [
        { id: 'overview', label: 'CAM 01 // TREE 3D', pos: [0, 8.6, 13.8], lookAt: [0, 2.3, 0.6] },
        { id: 'side', label: 'CAM 02 // ELEVATION', pos: [12.4, 6.4, 8.8], lookAt: [0, 2.2, 0.8] },
        { id: 'top', label: 'CAM 03 // TOP-DOWN', pos: [0, 16.0, 5.4], lookAt: [0, 1.4, 0.9] },
      ],
      update: (dt, elapsed, st) => {
        const frame = st.frame;
        const lv = st.leaves;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.0);
        const anchors = [];
        const isDone = frame.action === 'DONE';

        // Root MAX node styling
        const rootActive = frame.activeType === 'root';
        if (isDone) {
          stage.rootMat.color.set('#76b900');
          stage.rootMat.emissive.set('#76b900');
          stage.rootMat.emissiveIntensity = 0.75 + pulse * 0.25;
        } else if (rootActive) {
          stage.rootMat.color.set('#38bdf8');
          stage.rootMat.emissive.set('#0284c7');
          stage.rootMat.emissiveIntensity = 0.85;
        } else if (frame.rootVal !== null) {
          stage.rootMat.color.set('#475569');
          stage.rootMat.emissive.set('#76b900');
          stage.rootMat.emissiveIntensity = 0.28;
        } else {
          stage.rootMat.color.set('#334155');
          stage.rootMat.emissive.set('#0f172a');
          stage.rootMat.emissiveIntensity = 0.15;
        }

        anchors.push({
          x: TREE_ROOT_POS[0],
          y: TREE_ROOT_POS[1] + 1.05,
          z: TREE_ROOT_POS[2],
          text:
            frame.rootVal !== null
              ? `A [MAX] = ${frame.rootVal}${isDone ? ` → ${MOVE_NAMES[frame.bestBranch]}` : ''}`
              : 'A [MAX] = ?',
          color: isDone ? '#76b900' : rootActive ? '#38bdf8' : '#94a3b8',
        });

        // 3 MIN nodes + Root edges
        for (let b = 0; b < 3; b++) {
          const mn = stage.minNodes[b];
          const re = stage.rootEdges[b];
          const val = frame.minVals[b];
          const isMinActive = frame.activeType === 'min' && frame.activeIdx === b;
          const isBackingUp = frame.action === 'BACKUP_MIN' && frame.activeIdx === b;
          const isWinBranch = isDone && frame.bestBranch === b;
          const isFinished = frame.finishedBranches.includes(b);

          if (isWinBranch) {
            mn.mat.color.set('#76b900');
            mn.mat.emissive.set('#76b900');
            mn.mat.emissiveIntensity = 0.8;
            re.mat.color.set('#76b900');
            re.mat.emissive.set('#76b900');
            re.mat.emissiveIntensity = 1.0 + pulse * 0.4;
          } else if (isMinActive || isBackingUp) {
            mn.mat.color.set('#38bdf8');
            mn.mat.emissive.set('#0284c7');
            mn.mat.emissiveIntensity = 0.85;
            re.mat.color.set('#38bdf8');
            re.mat.emissive.set('#38bdf8');
            re.mat.emissiveIntensity = 0.85;
          } else if (isFinished) {
            mn.mat.color.set('#eab308');
            mn.mat.emissive.set('#a16207');
            mn.mat.emissiveIntensity = 0.35;
            re.mat.color.set('#475569');
            re.mat.emissive.set('#1e293b');
            re.mat.emissiveIntensity = 0.18;
          } else {
            mn.mat.color.set('#334155');
            mn.mat.emissive.set('#0f172a');
            mn.mat.emissiveIntensity = 0.15;
            re.mat.color.set('#334155');
            re.mat.emissive.set('#0f172a');
            re.mat.emissiveIntensity = 0.12;
          }

          anchors.push({
            x: mn.pos[0],
            y: mn.pos[1] + 0.92,
            z: mn.pos[2],
            text: `${BRANCH_NAMES[b]} [MIN | ${MOVE_NAMES[b]}] = ${val !== null ? val : '?'}`,
            color: isWinBranch ? '#76b900' : isMinActive || isBackingUp ? '#38bdf8' : isFinished ? '#eab308' : '#64748b',
          });
        }

        // 9 Terminal Leaf Pillars + Edges
        const evalSet = new Set(frame.evaluatedLeaves);
        for (let i = 0; i < 9; i++) {
          const b = Math.floor(i / 3);
          const k = i % 3;
          const lp = stage.leafPillars[i];
          const le = stage.leafEdges[i];
          const u = lv[i];
          const targetH = utilityToHeight(u);

          lp.pillar.scale.y += (targetH - lp.pillar.scale.y) * 0.22;
          lp.pillar.position.y = lp.pillar.scale.y * 0.5 + 0.14;
          lp.cap.position.y = lp.pillar.scale.y + 0.2;

          const isLeafActive = frame.activeType === 'leaf' && frame.activeIdx === i;
          const isEval = evalSet.has(i);
          const isDecisiveWin = isDone && frame.bestBranch === b && frame.minDecisiveLeaf[b] === i;
          const isEdited = st.editLeafIdx === i;

          if (isDecisiveWin) {
            lp.pMat.color.set('#76b900');
            lp.pMat.emissive.set('#4d7c0f');
            lp.pMat.emissiveIntensity = 0.65 + pulse * 0.35;
            lp.cMat.color.set('#8ee000');
            lp.cMat.emissive.set('#76b900');
            lp.cMat.emissiveIntensity = 1.0;
            le.mat.color.set('#76b900');
            le.mat.emissive.set('#76b900');
            le.mat.emissiveIntensity = 0.95;
          } else if (isLeafActive) {
            lp.pMat.color.set('#38bdf8');
            lp.pMat.emissive.set('#0284c7');
            lp.pMat.emissiveIntensity = 0.85;
            lp.cMat.color.set('#7dd3fc');
            lp.cMat.emissive.set('#38bdf8');
            lp.cMat.emissiveIntensity = 1.1;
            le.mat.color.set('#38bdf8');
            le.mat.emissive.set('#38bdf8');
            le.mat.emissiveIntensity = 0.95;
          } else if (isEval) {
            const isBranchMin = frame.minDecisiveLeaf[b] === i;
            lp.pMat.color.set(isBranchMin ? '#eab308' : u < 0 ? '#9f1239' : '#334155');
            lp.pMat.emissive.set(isBranchMin ? '#a16207' : '#0f172a');
            lp.pMat.emissiveIntensity = isBranchMin ? 0.45 : 0.15;
            lp.cMat.color.set(isBranchMin ? '#facc15' : '#64748b');
            lp.cMat.emissive.set(isBranchMin ? '#eab308' : '#1e293b');
            lp.cMat.emissiveIntensity = isBranchMin ? 0.6 : 0.2;
            le.mat.color.set(isBranchMin ? '#eab308' : '#475569');
            le.mat.emissive.set(isBranchMin ? '#a16207' : '#0f172a');
            le.mat.emissiveIntensity = isBranchMin ? 0.45 : 0.12;
          } else {
            lp.pMat.color.set(u < 0 ? '#4c1d2e' : '#1e293b');
            lp.pMat.emissive.set('#0f172a');
            lp.pMat.emissiveIntensity = 0.1;
            lp.cMat.color.set(isEdited ? '#a78bfa' : '#475569');
            lp.cMat.emissive.set(isEdited ? '#7c3aed' : '#1e293b');
            lp.cMat.emissiveIntensity = isEdited ? 0.7 : 0.15;
            le.mat.color.set('#334155');
            le.mat.emissive.set('#0f172a');
            le.mat.emissiveIntensity = 0.1;
          }

          anchors.push({
            x: lp.x,
            y: lp.pillar.scale.y + 0.62,
            z: lp.z,
            text: `${BRANCH_NAMES[b]}${k + 1}: ${u}`,
            color: isDecisiveWin
              ? '#76b900'
              : isLeafActive
              ? '#38bdf8'
              : isEdited
              ? '#a78bfa'
              : isEval
              ? '#eab308'
              : '#64748b',
          });
        }

        // Halo positioning
        if (frame.activeType === 'root') {
          stage.haloRing.visible = true;
          stage.haloRing.position.set(TREE_ROOT_POS[0], TREE_ROOT_POS[1] - 0.5, TREE_ROOT_POS[2]);
          stage.haloRing.scale.setScalar(1.0 + pulse * 0.12);
          stage.haloMat.color.set('#38bdf8');
          stage.haloMat.emissive.set('#38bdf8');
        } else if (frame.activeType === 'min' && frame.activeIdx >= 0) {
          const p = TREE_MIN_POS[frame.activeIdx];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(p[0], p[1] - 0.5, p[2]);
          stage.haloRing.scale.setScalar(0.88 + pulse * 0.1);
          stage.haloMat.color.set('#38bdf8');
          stage.haloMat.emissive.set('#38bdf8');
        } else if (frame.activeType === 'leaf' && frame.activeIdx >= 0) {
          const lp = stage.leafPillars[frame.activeIdx];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(lp.x, lp.pillar.scale.y + 0.25, lp.z);
          stage.haloRing.scale.setScalar(0.75 + pulse * 0.1);
          stage.haloMat.color.set('#38bdf8');
          stage.haloMat.emissive.set('#38bdf8');
        } else if (isDone && frame.bestBranch !== null) {
          const p = TREE_MIN_POS[frame.bestBranch];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(p[0], p[1] - 0.5, p[2]);
          stage.haloRing.scale.setScalar(0.95 + pulse * 0.12);
          stage.haloMat.color.set('#76b900');
          stage.haloMat.emissive.set('#76b900');
        } else {
          stage.haloRing.visible = false;
        }

        return anchors;
      },
    };
  }, []);

  const editBranch = BRANCH_NAMES[Math.floor(editLeafIdx / 3)];
  const editSub = (editLeafIdx % 3) + 1;

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch6-1"
        setupScene={setupScene}
        simState={{ frame: cur, leaves, editLeafIdx }}
        statusBadge="MOD 6.1 // 3D MINIMAX ADVERSARIAL TREE"
        telemetry={[
          {
            label: 'MINIMAX(A)',
            value: cur.rootVal !== null ? String(cur.rootVal) : '?',
            color: cur.action === 'DONE' ? '#76b900' : '#38bdf8',
          },
          {
            label: 'OPTIMAL MOVE',
            value: cur.bestBranch !== null ? `${MOVE_NAMES[cur.bestBranch]} (A → ${BRANCH_NAMES[cur.bestBranch]})` : '—',
            color: '#76b900',
          },
          { label: 'LEAVES READ', value: `${cur.evaluatedLeaves.length} / 9`, color: '#eab308' },
          { label: 'COMPLEXITY', value: 'O(bᵐ) DFS' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 6.1 // AIMA SECTION 6.1–6.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 6.2–6.3 [PP. 162–166]
            </span>
          </div>
          <h2 className="slide-h1">Tìm kiếm Đối kháng 3D: Cây Trò chơi Minimax</h2>
          <p className="slide-lead">
            Hình chóp hướng lên là <strong>MAX (A)</strong>, 3 chóp ngược là <strong>MIN (B, C, D)</strong>, và 9 trụ dữ liệu là giá trị <strong>Utility</strong> tại trạng thái lá. Thử đổi giá trị lá <strong>C1</strong> hoặc <strong>B1</strong> để thấy quyết định tối ưu ở gốc đổi ngay theo nguyên tắc Minimax!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // BỘ DỮ LIỆU CÂY TRÒ CHƠI</span>
            <span className="mono">2-PLY · b=3</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {MINIMAX_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`mode-btn ${presetId === p.id ? 'active' : ''}`}
                onClick={() => applyPreset(p.id)}
              >
                <span>{p.name}</span>
                <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {p.desc.split('→')[1]?.trim()}
                </span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>
              02 // SỬA GIÁ TRỊ LÁ {editBranch}
              {editSub} (THỬ NGHIỆM NHÂN QUẢ)
            </span>
            <span className="mono" style={{ color: '#a78bfa' }}>
              U({editBranch}
              {editSub}) = {leaves[editLeafIdx]}
            </span>
          </div>

          <div className="mode-grid">
            {[
              { idx: 0, lbl: 'B1' },
              { idx: 3, lbl: 'C1' },
              { idx: 8, lbl: 'D3' },
            ].map((item) => (
              <button
                key={item.idx}
                type="button"
                className={`mode-btn cyan ${editLeafIdx === item.idx ? 'active' : ''}`}
                style={{ flex: 1, padding: '5px 8px', fontSize: 11.5 }}
                onClick={() => setEditLeafIdx(item.idx)}
              >
                <span>LÁ {item.lbl}</span>
                <span className="mono">{leaves[item.idx]}</span>
              </button>
            ))}
          </div>

          <input
            type="range"
            min={-5}
            max={18}
            step={1}
            value={leaves[editLeafIdx]}
            onChange={(e) => handleLeafSlider(Number(e.target.value))}
            className="range-control"
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setIsPlaying(false);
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
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(trace.length - 1);
              }}
            >
              GIẢI NGAY
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${cur.action === 'DONE' ? 'green' : 'cyan'}`}>
          <strong className="mono">
            STEP {safeIdx}/{trace.length - 1} [{cur.action}] //{' '}
          </strong>
          {cur.message}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Minimax giả định đối thủ <strong>MIN chơi tối ưu</strong> (zero-sum, thông tin hoàn hảo). Nếu MIN chơi kém hơn tối ưu thì điểm thực tế của MAX chỉ có thể <strong>tốt hơn hoặc bằng</strong> giá trị Minimax (BT 6.2). Nhược điểm chí mạng: duyệt DFS toàn bộ <strong>O(bᵐ)</strong> nút lá (không gian O(bm) hoặc O(m)).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 6.2 — CẮT TỈA ALPHA-BETA 3D (α ≥ β) & THỨ TỰ DUYỆT (AIMA FIG 6.5)
// ============================================================================
const AB_ORDERINGS = [
  {
    id: 'aima',
    name: 'CHUẨN AIMA (FIG 6.5)',
    tag: 'CẮT 2/9 LÁ',
    branches: [
      { name: 'B', move: 'a1', leaves: [3, 12, 8] },
      { name: 'C', move: 'a2', leaves: [2, 4, 6] },
      { name: 'D', move: 'a3', leaves: [14, 5, 2] },
    ],
    summary: 'Ví dụ gốc AIMA Fig 6.5: B trả về 3 → α(A)=3. Ở C, lá đầu = 2 ≤ α=3 nên CẮT NGAY 2 lá {4, 6}. Ở D, thứ tự 14 → 5 → 2 giảm dần nên không cắt được lá nào.',
  },
  {
    id: 'best',
    name: 'TỐT NHẤT (BEST ORDERING)',
    tag: 'CẮT 4/9 LÁ · O(b^(m/2))',
    branches: [
      { name: 'B', move: 'a1', leaves: [3, 8, 12] },
      { name: 'C', move: 'a2', leaves: [2, 4, 6] },
      { name: 'D', move: 'a3', leaves: [2, 5, 14] },
    ],
    summary: 'Cùng tập giá trị lá nhưng xếp nhánh tốt nhất của MAX (B) lên đầu và lá nhỏ nhất của MIN lên đầu mỗi nhánh → chỉ cần đọc 5/9 lá, CẮT TỚI 4/9 LÁ! Độ phức tạp giảm còn O(b^(m/2)) (nhìn sâu gấp đôi).',
  },
  {
    id: 'worst',
    name: 'TỆ NHẤT (WORST ORDERING)',
    tag: 'CẮT 0/9 LÁ · O(bᵐ)',
    branches: [
      { name: 'D', move: 'a1', leaves: [14, 5, 2] },
      { name: 'C', move: 'a2', leaves: [6, 4, 2] },
      { name: 'B', move: 'a3', leaves: [12, 8, 3] },
    ],
    summary: 'Nhánh yếu (D, C) xét trước và trong mỗi nút MIN các lá lớn bị xếp trước → điều kiện cắt v ≤ α KHÔNG BAO GIỜ xảy ra sớm! Phải đọc toàn bộ 9/9 lá, thoái hóa về O(bᵐ) như Minimax thuần.',
  },
];

function generateAlphaBetaTrace(ordering) {
  const branches = ordering.branches;
  const trace = [];

  const minVals = [null, null, null];
  const minBounds = [null, null, null];
  const minDecisiveLeaf = [null, null, null];
  const evaluatedLeaves = [];
  const prunedLeaves = [];
  const cutoffBranches = [];
  let rootVal = null;
  let rootAlpha = -Infinity;
  const rootBeta = Infinity;
  let bestBranch = null;

  const snap = (payload) => {
    trace.push({
      stepIndex: trace.length,
      minVals: [...minVals],
      minBounds: minBounds.map((x) => (x ? [...x] : null)),
      minDecisiveLeaf: [...minDecisiveLeaf],
      evaluatedLeaves: [...evaluatedLeaves],
      prunedLeaves: [...prunedLeaves],
      cutoffBranches: [...cutoffBranches],
      rootVal,
      rootAlpha,
      rootBeta,
      bestBranch,
      ...payload,
    });
  };

  snap({
    action: 'INIT',
    activeType: 'none',
    activeIdx: -1,
    curAlpha: -Infinity,
    curBeta: Infinity,
    message: `Khởi chạy Alpha-Beta (${ordering.name}) với [α, β] = [−∞, +∞]. Kết quả cuối cùng LUÔN bằng Minimax (= 3), chỉ khác số nhánh cắt được.`,
  });

  snap({
    action: 'ENTER_MAX',
    activeType: 'root',
    activeIdx: 0,
    curAlpha: rootAlpha,
    curBeta: rootBeta,
    message: `Gọi MAX-VALUE(A, α = −∞, β = +∞). α lưu giá trị tốt nhất MAX đã chắc chắn có được dọc đường đi.`,
  });

  for (let b = 0; b < 3; b++) {
    const br = branches[b];
    const alpha = rootAlpha;
    let beta = rootBeta;
    let v = Infinity;
    let decLeaf = b * 3;
    minBounds[b] = [alpha, beta];

    snap({
      action: 'ENTER_MIN',
      activeType: 'min',
      activeIdx: b,
      curAlpha: alpha,
      curBeta: beta,
      message: `Xuống nút ${br.name} [MIN] (${br.move}) truyền biên [α=${formatBound(alpha)}, β=${formatBound(beta)}]. Nếu tìm được v ≤ α (${formatBound(alpha)}) thì cắt ngay nhánh còn lại!`,
    });

    for (let k = 0; k < 3; k++) {
      const li = b * 3 + k;
      const u = br.leaves[k];
      evaluatedLeaves.push(li);
      if (u < v) {
        v = u;
        decLeaf = li;
      }
      if (v < beta) beta = v;
      minVals[b] = v;
      minBounds[b] = [alpha, beta];
      minDecisiveLeaf[b] = decLeaf;

      const remainingCount = 2 - k;
      const triggersCutoff = v <= alpha && remainingCount > 0;

      if (triggersCutoff) {
        const newlyPruned = [];
        for (let r = k + 1; r < 3; r++) {
          const pi = b * 3 + r;
          prunedLeaves.push(pi);
          newlyPruned.push(`${br.name}${r + 1}(${br.leaves[r]})`);
        }
        cutoffBranches.push(b);

        snap({
          action: 'PRUNE',
          activeType: 'leaf',
          activeIdx: li,
          curAlpha: alpha,
          curBeta: beta,
          message: `CẮT TỈA ALPHA! Lá ${br.name}${k + 1} = ${u} → v(${br.name}) = ${v} ≤ α = ${alpha} (α ≥ β: ${alpha} ≥ ${beta}). MAX ở gốc đã có nước ≥ ${alpha} nên KHÔNG BAO GIỜ chọn ${br.name} → CẮT BỎ ${newlyPruned.join(', ')}!`,
        });
        break;
      } else {
        snap({
          action: 'EVAL_LEAF',
          activeType: 'leaf',
          activeIdx: li,
          curAlpha: alpha,
          curBeta: beta,
          message: `Đọc lá ${br.name}${k + 1} = ${u} → v(${br.name}) = ${v}, cập nhật β = ${formatBound(beta)}. ${
            v <= alpha
              ? `v ≤ α nhưng đây là lá cuối của ${br.name} nên không còn lá dư để cắt.`
              : `Chưa cắt vì v = ${v} > α = ${formatBound(alpha)}.`
          }`,
        });
      }
    }

    const rootImproved = rootVal === null || v > rootVal;
    if (rootImproved) {
      rootVal = v;
      bestBranch = b;
    }
    if (v > rootAlpha) rootAlpha = v;

    snap({
      action: 'BACKUP_MIN',
      activeType: 'root',
      activeIdx: b,
      curAlpha: rootAlpha,
      curBeta: rootBeta,
      message: `Trả về ${br.name} = ${v} cho gốc A [MAX]. ${
        rootImproved
          ? `Cập nhật v(A) = ${rootVal} và nâng ngưỡng α(A) = ${rootAlpha}!`
          : `Giữ nguyên v(A) = ${rootVal}, α(A) = ${rootAlpha}.`
      }`,
    });
  }

  snap({
    action: 'DONE',
    activeType: 'done',
    activeIdx: bestBranch,
    curAlpha: rootAlpha,
    curBeta: rootBeta,
    message: `HOÀN TẤT ALPHA-BETA! Giá trị gốc = ${rootVal} (chọn ${branches[bestBranch].move}: A → ${branches[bestBranch].name}), ĐỌC ${evaluatedLeaves.length}/9 lá và CẮT TỈA ${prunedLeaves.length}/9 lá!`,
  });

  return trace;
}

function Lesson6_2() {
  const [orderId, setOrderId] = useState('aima');
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const ordering = AB_ORDERINGS.find((o) => o.id === orderId) || AB_ORDERINGS[0];
  const flatLeaves = useMemo(() => ordering.branches.flatMap((b) => b.leaves), [ordering]);
  const trace = useMemo(() => generateAlphaBetaTrace(ordering), [ordering]);

  const safeIdx = Math.min(stepIdx, trace.length - 1);
  const cur = trace[safeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIdx >= trace.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 760);
    return () => clearTimeout(id);
  }, [isPlaying, safeIdx, trace.length]);

  const selectOrdering = (id) => {
    setIsPlaying(false);
    setOrderId(id);
    setStepIdx(0);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    const stage = buildGameTreeStage(THREE, group);

    return {
      cameras: [
        { id: 'overview', label: 'CAM 01 // PRUNING 3D', pos: [0, 8.6, 13.8], lookAt: [0, 2.3, 0.6] },
        { id: 'side', label: 'CAM 02 // CUTOFF ANGLE', pos: [-11.5, 6.2, 9.2], lookAt: [0, 2.1, 1.0] },
        { id: 'top', label: 'CAM 03 // TOP-DOWN', pos: [0, 16.0, 5.4], lookAt: [0, 1.4, 0.9] },
      ],
      update: (dt, elapsed, st) => {
        const frame = st.frame;
        const ord = st.ordering;
        const lv = st.flatLeaves;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
        const anchors = [];
        const isDone = frame.action === 'DONE';

        // Root MAX Node
        const rootActive = frame.activeType === 'root';
        if (isDone) {
          stage.rootMat.color.set('#76b900');
          stage.rootMat.emissive.set('#76b900');
          stage.rootMat.emissiveIntensity = 0.8;
        } else if (rootActive) {
          stage.rootMat.color.set('#38bdf8');
          stage.rootMat.emissive.set('#0284c7');
          stage.rootMat.emissiveIntensity = 0.85;
        } else {
          stage.rootMat.color.set('#334155');
          stage.rootMat.emissive.set('#0f172a');
          stage.rootMat.emissiveIntensity = 0.2;
        }

        anchors.push({
          x: TREE_ROOT_POS[0],
          y: TREE_ROOT_POS[1] + 1.08,
          z: TREE_ROOT_POS[2],
          text: `A [MAX] v=${frame.rootVal !== null ? frame.rootVal : '?'} | α=${formatBound(
            frame.rootAlpha
          )} β=${formatBound(frame.rootBeta)}`,
          color: isDone ? '#76b900' : rootActive ? '#38bdf8' : '#94a3b8',
        });

        // 3 MIN Nodes + Root edges
        const cutBranchSet = new Set(frame.cutoffBranches);
        for (let b = 0; b < 3; b++) {
          const br = ord.branches[b];
          const mn = stage.minNodes[b];
          const re = stage.rootEdges[b];
          const val = frame.minVals[b];
          const bnd = frame.minBounds[b];
          const isMinActive = frame.activeType === 'min' && frame.activeIdx === b;
          const isBackingUp = frame.action === 'BACKUP_MIN' && frame.activeIdx === b;
          const isWin = isDone && frame.bestBranch === b;
          const hasCut = cutBranchSet.has(b);

          if (isWin) {
            mn.mat.color.set('#76b900');
            mn.mat.emissive.set('#76b900');
            mn.mat.emissiveIntensity = 0.85;
            re.mat.color.set('#76b900');
            re.mat.emissive.set('#76b900');
            re.mat.emissiveIntensity = 1.0 + pulse * 0.4;
          } else if (isMinActive || isBackingUp) {
            mn.mat.color.set('#38bdf8');
            mn.mat.emissive.set('#0284c7');
            mn.mat.emissiveIntensity = 0.85;
            re.mat.color.set('#38bdf8');
            re.mat.emissive.set('#38bdf8');
            re.mat.emissiveIntensity = 0.85;
          } else if (hasCut) {
            mn.mat.color.set('#f43f5e');
            mn.mat.emissive.set('#be123c');
            mn.mat.emissiveIntensity = 0.55;
            re.mat.color.set('#7f1d1d');
            re.mat.emissive.set('#450a0a');
            re.mat.emissiveIntensity = 0.3;
          } else if (val !== null) {
            mn.mat.color.set('#eab308');
            mn.mat.emissive.set('#a16207');
            mn.mat.emissiveIntensity = 0.35;
            re.mat.color.set('#475569');
            re.mat.emissive.set('#1e293b');
            re.mat.emissiveIntensity = 0.18;
          } else {
            mn.mat.color.set('#334155');
            mn.mat.emissive.set('#0f172a');
            mn.mat.emissiveIntensity = 0.15;
            re.mat.color.set('#334155');
            re.mat.emissive.set('#0f172a');
            re.mat.emissiveIntensity = 0.12;
          }

          const boundText = bnd ? `α=${formatBound(bnd[0])} β=${formatBound(bnd[1])}` : 'PENDING';
          anchors.push({
            x: mn.pos[0],
            y: mn.pos[1] + 0.94,
            z: mn.pos[2],
            text: `${br.name} [${br.move}] v=${val !== null ? val : '?'} | ${boundText}${hasCut ? ' CUT!' : ''}`,
            color: isWin ? '#76b900' : hasCut ? '#f43f5e' : isMinActive || isBackingUp ? '#38bdf8' : '#94a3b8',
          });
        }

        // 9 Terminal Leaf Pillars + Prune Slash Markers
        const evalSet = new Set(frame.evaluatedLeaves);
        const prunedSet = new Set(frame.prunedLeaves);

        for (let i = 0; i < 9; i++) {
          const b = Math.floor(i / 3);
          const k = i % 3;
          const br = ord.branches[b];
          const lp = stage.leafPillars[i];
          const le = stage.leafEdges[i];
          const slash = stage.pruneMarkers[i];
          const u = lv[i];

          const isPruned = prunedSet.has(i);
          const isEval = evalSet.has(i);
          const isLeafActive = frame.activeType === 'leaf' && frame.activeIdx === i;
          const isDecisiveWin = isDone && frame.bestBranch === b && frame.minDecisiveLeaf[b] === i;

          const baseH = utilityToHeight(u);
          const targetH = isPruned ? Math.max(0.32, baseH * 0.48) : baseH;
          lp.pillar.scale.y += (targetH - lp.pillar.scale.y) * 0.22;
          lp.pillar.position.y = lp.pillar.scale.y * 0.5 + 0.14;
          lp.cap.position.y = lp.pillar.scale.y + 0.2;

          slash.visible = isPruned;
          if (isPruned) {
            slash.rotation.y = elapsed * 0.8;
          }

          if (isPruned) {
            lp.pMat.color.set('#450a0a');
            lp.pMat.emissive.set('#991b1b');
            lp.pMat.emissiveIntensity = 0.55;
            lp.pMat.opacity = 0.55;
            lp.cMat.color.set('#f43f5e');
            lp.cMat.emissive.set('#e11d48');
            lp.cMat.emissiveIntensity = 0.9;
            le.mat.color.set('#7f1d1d');
            le.mat.emissive.set('#991b1b');
            le.mat.emissiveIntensity = 0.65;
          } else if (isDecisiveWin) {
            lp.pMat.color.set('#76b900');
            lp.pMat.emissive.set('#4d7c0f');
            lp.pMat.emissiveIntensity = 0.7 + pulse * 0.35;
            lp.pMat.opacity = 1;
            lp.cMat.color.set('#8ee000');
            lp.cMat.emissive.set('#76b900');
            lp.cMat.emissiveIntensity = 1.0;
            le.mat.color.set('#76b900');
            le.mat.emissive.set('#76b900');
            le.mat.emissiveIntensity = 0.95;
          } else if (isLeafActive) {
            const cutTrigger = frame.action === 'PRUNE';
            lp.pMat.color.set(cutTrigger ? '#f43f5e' : '#38bdf8');
            lp.pMat.emissive.set(cutTrigger ? '#e11d48' : '#0284c7');
            lp.pMat.emissiveIntensity = 0.9;
            lp.pMat.opacity = 1;
            lp.cMat.color.set(cutTrigger ? '#fb7185' : '#7dd3fc');
            lp.cMat.emissive.set(cutTrigger ? '#f43f5e' : '#38bdf8');
            lp.cMat.emissiveIntensity = 1.1;
            le.mat.color.set(cutTrigger ? '#f43f5e' : '#38bdf8');
            le.mat.emissive.set(cutTrigger ? '#f43f5e' : '#38bdf8');
            le.mat.emissiveIntensity = 0.95;
          } else if (isEval) {
            const isBranchMin = frame.minDecisiveLeaf[b] === i;
            lp.pMat.color.set(isBranchMin ? '#eab308' : '#334155');
            lp.pMat.emissive.set(isBranchMin ? '#a16207' : '#0f172a');
            lp.pMat.emissiveIntensity = isBranchMin ? 0.45 : 0.15;
            lp.pMat.opacity = 1;
            lp.cMat.color.set(isBranchMin ? '#facc15' : '#64748b');
            lp.cMat.emissive.set(isBranchMin ? '#eab308' : '#1e293b');
            lp.cMat.emissiveIntensity = isBranchMin ? 0.6 : 0.2;
            le.mat.color.set(isBranchMin ? '#eab308' : '#475569');
            le.mat.emissive.set(isBranchMin ? '#a16207' : '#0f172a');
            le.mat.emissiveIntensity = isBranchMin ? 0.45 : 0.12;
          } else {
            lp.pMat.color.set('#1e293b');
            lp.pMat.emissive.set('#0f172a');
            lp.pMat.emissiveIntensity = 0.1;
            lp.pMat.opacity = 1;
            lp.cMat.color.set('#475569');
            lp.cMat.emissive.set('#1e293b');
            lp.cMat.emissiveIntensity = 0.15;
            le.mat.color.set('#334155');
            le.mat.emissive.set('#0f172a');
            le.mat.emissiveIntensity = 0.1;
          }

          anchors.push({
            x: lp.x,
            y: lp.pillar.scale.y + 0.64,
            z: lp.z,
            text: isPruned ? `PRUNED [α ≥ β]` : `${br.name}${k + 1}: ${u}`,
            color: isPruned
              ? '#f43f5e'
              : isDecisiveWin
              ? '#76b900'
              : isLeafActive
              ? '#38bdf8'
              : isEval
              ? '#eab308'
              : '#64748b',
          });
        }

        // Halo positioning
        if (frame.activeType === 'root') {
          stage.haloRing.visible = true;
          stage.haloRing.position.set(TREE_ROOT_POS[0], TREE_ROOT_POS[1] - 0.5, TREE_ROOT_POS[2]);
          stage.haloRing.scale.setScalar(1.0 + pulse * 0.12);
          stage.haloMat.color.set('#38bdf8');
          stage.haloMat.emissive.set('#38bdf8');
        } else if (frame.activeType === 'min' && frame.activeIdx >= 0) {
          const p = TREE_MIN_POS[frame.activeIdx];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(p[0], p[1] - 0.5, p[2]);
          stage.haloRing.scale.setScalar(0.88 + pulse * 0.1);
          stage.haloMat.color.set('#38bdf8');
          stage.haloMat.emissive.set('#38bdf8');
        } else if (frame.activeType === 'leaf' && frame.activeIdx >= 0) {
          const lp = stage.leafPillars[frame.activeIdx];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(lp.x, lp.pillar.scale.y + 0.25, lp.z);
          stage.haloRing.scale.setScalar(0.75 + pulse * 0.1);
          const col = frame.action === 'PRUNE' ? '#f43f5e' : '#38bdf8';
          stage.haloMat.color.set(col);
          stage.haloMat.emissive.set(col);
        } else if (isDone && frame.bestBranch !== null) {
          const p = TREE_MIN_POS[frame.bestBranch];
          stage.haloRing.visible = true;
          stage.haloRing.position.set(p[0], p[1] - 0.5, p[2]);
          stage.haloRing.scale.setScalar(0.95 + pulse * 0.12);
          stage.haloMat.color.set('#76b900');
          stage.haloMat.emissive.set('#76b900');
        } else {
          stage.haloRing.visible = false;
        }

        return anchors;
      },
    };
  }, []);

  const tone =
    cur.action === 'PRUNE' ? 'rose' : cur.action === 'DONE' ? 'green' : 'cyan';

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch6-2"
        setupScene={setupScene}
        simState={{ frame: cur, ordering, flatLeaves }}
        statusBadge="MOD 6.2 // ALPHA-BETA PRUNING (α ≥ β)"
        telemetry={[
          {
            label: 'BOUNDS [α, β]',
            value: `[${formatBound(cur.curAlpha)}, ${formatBound(cur.curBeta)}]`,
            color: '#38bdf8',
          },
          {
            label: 'NODES EVALUATED',
            value: `${cur.evaluatedLeaves.length} / 9`,
            color: '#eab308',
          },
          {
            label: 'NODES PRUNED',
            value: `${cur.prunedLeaves.length} / 9`,
            color: cur.prunedLeaves.length > 0 ? '#f43f5e' : '#94a3b8',
          },
          {
            label: 'ROOT RESULT',
            value: cur.rootVal !== null ? `${cur.rootVal} (${ordering.branches[cur.bestBranch].move})` : '—',
            color: '#76b900',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 6.2 // AIMA SECTION 6.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              FIG 6.5–6.7 [PP. 167–171]
            </span>
          </div>
          <h2 className="slide-h1">Cắt tỉa Alpha-Beta 3D (α ≥ β) &amp; Thứ tự Duyệt</h2>
          <p className="slide-lead">
            <strong>α</strong> = giá trị lớn nhất MAX đã bảo đảm dọc đường đi; <strong>β</strong> = giá trị nhỏ nhất MIN đã bảo đảm. Ngay khi <strong>v ≤ α</strong> tại nút MIN (hoặc <strong>v ≥ β</strong> tại MAX, tức <strong>α ≥ β</strong>), toàn bộ nhánh con còn lại bị cắt đỏ mà kết quả gốc không đổi!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // THỨ TỰ LÁ &amp; NHÁNH DUYỆT (MOVE ORDERING)</span>
            <span className="mono">SAME GAME TREE</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {AB_ORDERINGS.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`mode-btn ${orderId === o.id ? 'active' : ''}`}
                onClick={() => selectOrdering(o.id)}
              >
                <span>{o.name}</span>
                <span
                  className="mono"
                  style={{
                    fontSize: 10.5,
                    color: o.id === 'best' ? '#76b900' : o.id === 'worst' ? '#f43f5e' : '#38bdf8',
                  }}
                >
                  {o.tag}
                </span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setIsPlaying(false);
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
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? 'TẠM DỪNG' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(trace.length - 1);
              }}
            >
              TỚI KẾT QUẢ
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${tone}`}>
          <strong className="mono">
            STEP {safeIdx}/{trace.length - 1} [{cur.action}] //{' '}
          </strong>
          {cur.message}
        </div>

        <div className="info-card green">
          <strong className="mono">ORDERING ANALYSIS // </strong>
          {ordering.summary}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Alpha-Beta luôn trả về <strong>cùng nước đi tối ưu như Minimax</strong>. Hiệu quả phụ thuộc mạnh vào thứ tự duyệt: tối ưu đạt <strong>O(b^(m/2))</strong> (hệ số nhánh hiệu dụng √b → nhìn sâu gấp đôi), ngẫu nhiên ~ <strong>O(b^(3m/4))</strong>, tệ nhất <strong>O(bᵐ)</strong> (không cắt được nhánh nào). Quy tắc cắt: tại <strong>MIN</strong> cắt khi <strong>v ≤ α</strong>; tại <strong>MAX</strong> cắt khi <strong>v ≥ β</strong>.
        </div>
      </div>
    </div>
  );
}

export const CH5_6_LESSONS = [
  { id: 'ch5-1', chapter: 5, code: '5.1', title: 'CSP 3D Tô màu Úc: Backtracking, MRV, Degree & LCV', Component: Lesson5_1 },
  { id: 'ch5-2', chapter: 5, code: '5.2', title: 'Lan truyền Ràng buộc: Forward Checking & AC-3', Component: Lesson5_2 },
  { id: 'ch6-1', chapter: 5, code: '6.1', title: 'Tìm kiếm Đối kháng 3D: Cây Trò chơi Minimax', Component: Lesson6_1 },
  { id: 'ch6-2', chapter: 5, code: '6.2', title: 'Cắt tỉa Alpha-Beta 3D (α ≥ β) & Thứ tự Duyệt', Component: Lesson6_2 },
];
