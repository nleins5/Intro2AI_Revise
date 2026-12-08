import React, { useState, useEffect, useCallback, useMemo } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';

// ============================================================================
// SHARED 3D BUILDER HELPERS (ALLOCATED STRICTLY INSIDE setupScene!)
// ============================================================================
function buildDirectedEdge(THREE, parent, fromArr, toArr, { color = '#475569', radius = 0.055, headScale = 1.0 } = {}) {
  const from = new THREE.Vector3(...fromArr);
  const to = new THREE.Vector3(...toArr);
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const unit = dir.clone().normalize();

  const headLen = 0.34 * headScale;
  const shaftLen = Math.max(0.05, len - headLen - 0.55);

  const edgeGroup = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.35,
    transparent: true,
    opacity: 0.92,
  });

  const shaftGeo = new THREE.CylinderGeometry(radius, radius, shaftLen, 10);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.y = 0.28 + shaftLen / 2;
  edgeGroup.add(shaft);

  const headGeo = new THREE.ConeGeometry(radius * 2.55, headLen, 12);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = 0.28 + shaftLen + headLen / 2;
  edgeGroup.add(head);

  edgeGroup.position.copy(from);
  edgeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
  parent.add(edgeGroup);

  return {
    group: edgeGroup,
    shaft,
    head,
    mat,
    from,
    to,
    mid: new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5),
  };
}

// ============================================================================
// LESSON 10.1 — MẠNG NGỮ NGHĨA (SEMANTIC NETWORKS) & KẾ THỪA NGOẠI LỆ
// ============================================================================
const SEMANTIC_NODES = {
  // Left Hierarchy: AIMA Fig 10.9 (Persons / Legs / HasMother)
  Persons: { pos: [-3.8, 5.2, 0.0], kind: 'category', label: 'Persons [CATEGORY]', color: '#38bdf8' },
  Legs2: { pos: [-7.4, 5.2, 0.0], kind: 'prop', label: '[BOX] Legs = 2 (DEFAULT)', color: '#76b900' },
  FemalePersons: { pos: [-5.6, 3.2, 0.4], kind: 'category', label: 'FemalePersons', color: '#38bdf8' },
  MalePersons: { pos: [-2.0, 3.2, 0.4], kind: 'category', label: 'MalePersons', color: '#38bdf8' },
  Mary: { pos: [-5.6, 1.2, 1.0], kind: 'instance', label: 'Mary [INSTANCE]', color: '#a78bfa' },
  John: { pos: [-2.8, 1.2, 1.0], kind: 'instance', label: 'John [INSTANCE]', color: '#a78bfa' },
  JohnLegs1: { pos: [-2.8, 1.2, 3.3], kind: 'override', label: 'Legs = 1 [OVERRIDE]', color: '#f43f5e' },
  LongJohnSilver: { pos: [-0.4, 1.2, -1.0], kind: 'instance', label: 'LongJohnSilver', color: '#a78bfa' },
  SilverLegs1: { pos: [-0.4, 1.2, -3.4], kind: 'override', label: 'Legs = 1 [OVERRIDE]', color: '#eab308' },

  // Right Hierarchy: Birds / Penguins / Opus (Classic Default Override)
  Birds: { pos: [4.2, 5.2, 0.0], kind: 'category', label: 'Birds [CATEGORY]', color: '#38bdf8' },
  FliesTrue: { pos: [7.6, 5.2, 0.0], kind: 'prop', label: '[BOX] Flies = TRUE', color: '#76b900' },
  Penguins: { pos: [5.4, 3.2, 0.4], kind: 'category', label: 'Penguins [SUBCLASS]', color: '#38bdf8' },
  FliesFalse: { pos: [8.4, 3.2, 0.4], kind: 'override', label: '[BOX] Flies = FALSE', color: '#eab308' },
  Tweety: { pos: [2.8, 1.2, 0.9], kind: 'instance', label: 'Tweety [INSTANCE]', color: '#a78bfa' },
  Opus: { pos: [5.4, 1.2, 0.9], kind: 'instance', label: 'Opus [INSTANCE]', color: '#a78bfa' },
};

const SEMANTIC_EDGES = [
  { id: 'e_fem_per', from: 'FemalePersons', to: 'Persons', label: 'SubsetOf', type: 'subset' },
  { id: 'e_mal_per', from: 'MalePersons', to: 'Persons', label: 'SubsetOf', type: 'subset' },
  { id: 'e_per_legs', from: 'Persons', to: 'Legs2', label: 'Legs [1-BOX]', type: 'singlebox' },
  { id: 'e_per_mom', from: 'Persons', to: 'FemalePersons', label: 'HasMother [2-BOX]', type: 'doublebox' },
  { id: 'e_mary_fem', from: 'Mary', to: 'FemalePersons', label: 'MemberOf', type: 'member' },
  { id: 'e_john_mal', from: 'John', to: 'MalePersons', label: 'MemberOf', type: 'member' },
  { id: 'e_mary_john', from: 'Mary', to: 'John', label: 'SisterOf', type: 'rel' },
  { id: 'e_silv_mal', from: 'LongJohnSilver', to: 'MalePersons', label: 'MemberOf', type: 'member' },
  { id: 'e_john_ov', from: 'John', to: 'JohnLegs1', label: 'Legs [OVERRIDE]', type: 'override', flag: 'johnOverride' },
  { id: 'e_silv_ov', from: 'LongJohnSilver', to: 'SilverLegs1', label: 'Legs [OVERRIDE]', type: 'override', flag: 'silverOverride' },

  { id: 'e_pen_brd', from: 'Penguins', to: 'Birds', label: 'SubsetOf', type: 'subset' },
  { id: 'e_brd_fly', from: 'Birds', to: 'FliesTrue', label: 'Flies [1-BOX]', type: 'singlebox' },
  { id: 'e_pen_ov', from: 'Penguins', to: 'FliesFalse', label: 'Flies [OVERRIDE]', type: 'override', flag: 'penguinOverride' },
  { id: 'e_twt_brd', from: 'Tweety', to: 'Birds', label: 'MemberOf', type: 'member' },
  { id: 'e_ops_pen', from: 'Opus', to: 'Penguins', label: 'MemberOf', type: 'member' },
];

const SEMANTIC_QUERIES = [
  { id: 'legs_john', label: 'Legs(John)', start: 'John', prop: 'Legs' },
  { id: 'legs_silver', label: 'Legs(LongJohnSilver)', start: 'LongJohnSilver', prop: 'Legs' },
  { id: 'flies_tweety', label: 'Flies(Tweety)', start: 'Tweety', prop: 'Flies' },
  { id: 'flies_opus', label: 'Flies(Opus)', start: 'Opus', prop: 'Flies' },
];

function computeInheritanceTrace(queryId, overrides) {
  if (queryId === 'legs_john') {
    if (overrides.johnOverride) {
      return {
        pathNodes: ['John', 'JohnLegs1'],
        pathEdges: ['e_john_ov'],
        result: 'Legs(John) = 1',
        mechanism: 'OVERRIDDEN (SPECIFIC FACT)',
        isOverride: true,
        steps: [
          'Bắt đầu tại nút cá thể John. Kiểm tra thuộc tính cục bộ Legs...',
          'TÌM THẤY liên kết trực tiếp Legs(John, 1)! Thuật toán DỪNG NGAY, ghi đè mặc định Legs=2 của Persons (AIMA tr. 352).',
        ],
      };
    }
    return {
      pathNodes: ['John', 'MalePersons', 'Persons', 'Legs2'],
      pathEdges: ['e_john_mal', 'e_mal_per', 'e_per_legs'],
      result: 'Legs(John) = 2',
      mechanism: 'INHERITED DEFAULT (SINGLE-BOX)',
      isOverride: false,
      steps: [
        'Bắt đầu tại John. Không có liên kết Legs trực tiếp → leo cung MemberOf.',
        'Đến phạm trù MalePersons. Chưa có thuộc tính Legs → tiếp tục leo cung SubsetOf.',
        'Đến phạm trù Persons. Phát hiện liên kết hộp đơn (single-boxed) Legs!',
        'KẾ THỪA thành công: ∀x x ∈ Persons ⇒ Legs(x, 2) → kết luận Legs(John) = 2.',
      ],
    };
  }

  if (queryId === 'legs_silver') {
    if (overrides.silverOverride) {
      return {
        pathNodes: ['LongJohnSilver', 'SilverLegs1'],
        pathEdges: ['e_silv_ov'],
        result: 'Legs(LongJohnSilver) = 1',
        mechanism: 'OVERRIDDEN (SPECIFIC FACT)',
        isOverride: true,
        steps: [
          'Bắt đầu tại LongJohnSilver. Kiểm tra liên kết trực tiếp trước khi leo cây kế thừa...',
          'TÌM THẤY ngoại lệ trực tiếp Legs = 1! Dừng ngay (1 bước), không leo lên Persons, không gây mâu thuẫn KB.',
        ],
      };
    }
    return {
      pathNodes: ['LongJohnSilver', 'MalePersons', 'Persons', 'Legs2'],
      pathEdges: ['e_silv_mal', 'e_mal_per', 'e_per_legs'],
      result: 'Legs(LongJohnSilver) = 2',
      mechanism: 'INHERITED DEFAULT (SINGLE-BOX)',
      isOverride: false,
      steps: [
        'Bắt đầu tại LongJohnSilver. Ngoại lệ đang TẮT → leo cung MemberOf lên MalePersons.',
        'Tại MalePersons không có Legs → leo cung SubsetOf lên Persons.',
        'Tại Persons phát hiện liên kết hộp đơn Legs.',
        'KẾ THỪA giá trị mặc định: Legs(LongJohnSilver) = 2.',
      ],
    };
  }

  if (queryId === 'flies_tweety') {
    return {
      pathNodes: ['Tweety', 'Birds', 'FliesTrue'],
      pathEdges: ['e_twt_brd', 'e_brd_fly'],
      result: 'Flies(Tweety) = TRUE',
      mechanism: 'INHERITED DEFAULT (SINGLE-BOX)',
      isOverride: false,
      steps: [
        'Bắt đầu tại Tweety. Không có ngoại lệ cục bộ → leo cung MemberOf lên Birds.',
        'Tại Birds gặp liên kết hộp đơn Flies.',
        'KẾ THỪA mặc định: ∀x x ∈ Birds ⇒ Flies(x, TRUE) → Flies(Tweety) = TRUE.',
      ],
    };
  }

  // flies_opus
  if (overrides.penguinOverride) {
    return {
      pathNodes: ['Opus', 'Penguins', 'FliesFalse'],
      pathEdges: ['e_ops_pen', 'e_pen_ov'],
      result: 'Flies(Opus) = FALSE',
      mechanism: 'SUBCLASS OVERRIDE (PENGUINS)',
      isOverride: true,
      steps: [
        'Bắt đầu tại Opus. Leo cung MemberOf lên phạm trù cụ thể Penguins.',
        'Tại Penguins gặp liên kết hộp đơn ghi đè Flies = FALSE!',
        'DỪNG NGAY tại phạm trù cụ thể nhất (Penguins): ghi đè mặc định của Birds → Flies(Opus) = FALSE.',
      ],
    };
  }
  return {
    pathNodes: ['Opus', 'Penguins', 'Birds', 'FliesTrue'],
    pathEdges: ['e_ops_pen', 'e_pen_brd', 'e_brd_fly'],
    result: 'Flies(Opus) = TRUE [UN-OVERRIDDEN]',
    mechanism: 'INHERITED DEFAULT (BIRDS)',
    isOverride: false,
    steps: [
      'Bắt đầu tại Opus. Leo cung MemberOf lên Penguins.',
      'Ngoại lệ của Penguins đang TẮT → tiếp tục leo cung SubsetOf lên Birds.',
      'Tại Birds gặp liên kết hộp đơn Flies = TRUE.',
      'KẾ THỪA từ Birds: Flies(Opus) = TRUE (cho thấy cần ngoại lệ ở Penguins).',
    ],
  };
}

function Lesson10_1() {
  const [queryId, setQueryId] = useState('flies_opus');
  const [overrides, setOverrides] = useState({
    silverOverride: true,
    penguinOverride: true,
    johnOverride: false,
  });
  const [stepIdx, setStepIdx] = useState(0);
  const [autoRunning, setAutoRunning] = useState(false);

  const trace = useMemo(() => computeInheritanceTrace(queryId, overrides), [queryId, overrides]);
  const maxStep = trace.pathNodes.length - 1;
  const isDone = stepIdx >= maxStep;

  useEffect(() => {
    if (!autoRunning) return;
    if (stepIdx >= maxStep) {
      setAutoRunning(false);
      return;
    }
    const id = setTimeout(() => {
      setStepIdx((s) => Math.min(maxStep, s + 1));
    }, 850);
    return () => clearTimeout(id);
  }, [autoRunning, stepIdx, maxStep]);

  const handleSelectQuery = (qId) => {
    setQueryId(qId);
    setStepIdx(0);
    setAutoRunning(false);
  };

  const toggleOverride = (key) => {
    setOverrides((prev) => ({ ...prev, [key]: !prev[key] }));
    setStepIdx(0);
    setAutoRunning(false);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    // Subtle platform slabs separating left (Persons) and right (Birds) ontologies
    const leftPad = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.14, 9.2),
      new THREE.MeshStandardMaterial({ color: '#101722', roughness: 0.85, metalness: 0.15 })
    );
    leftPad.position.set(-3.6, 0.07, 0);
    leftPad.receiveShadow = true;
    group.add(leftPad);

    const rightPad = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.14, 6.2),
      new THREE.MeshStandardMaterial({ color: '#101722', roughness: 0.85, metalness: 0.15 })
    );
    rightPad.position.set(5.4, 0.07, 0.3);
    rightPad.receiveShadow = true;
    group.add(rightPad);

    // Build all semantic network nodes
    const nodeMeshes = {};
    const nodeRings = {};
    const catGeo = new THREE.BoxGeometry(1.45, 0.72, 0.86);
    const instGeo = new THREE.CylinderGeometry(0.58, 0.64, 0.64, 24);
    const propGeo = new THREE.OctahedronGeometry(0.56, 0);
    const ringGeo = new THREE.TorusGeometry(0.86, 0.045, 10, 28);

    Object.entries(SEMANTIC_NODES).forEach(([key, def]) => {
      const geo = def.kind === 'category' ? catGeo : def.kind === 'instance' ? instGeo : propGeo;
      const mat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.25,
        roughness: 0.35,
        metalness: 0.45,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...def.pos);
      mesh.castShadow = true;
      group.add(mesh);
      nodeMeshes[key] = mesh;

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 1.0,
        transparent: true,
        opacity: 0.0,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(def.pos[0], def.pos[1] - 0.42, def.pos[2]);
      group.add(ring);
      nodeRings[key] = ring;
    });

    // Build all directed semantic edges + single-box / double-box visual collars
    const edgeObjs = {};
    const singleBoxGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const doubleBoxOuterGeo = new THREE.BoxGeometry(0.58, 0.58, 0.58);

    SEMANTIC_EDGES.forEach((e) => {
      const fromPos = SEMANTIC_NODES[e.from].pos;
      const toPos = SEMANTIC_NODES[e.to].pos;
      const baseColor =
        e.type === 'override'
          ? '#eab308'
          : e.type === 'singlebox'
          ? '#76b900'
          : e.type === 'doublebox'
          ? '#a78bfa'
          : e.type === 'rel'
          ? '#64748b'
          : '#38bdf8';

      const edgeObj = buildDirectedEdge(THREE, group, fromPos, toPos, {
        color: baseColor,
        radius: e.type === 'override' ? 0.068 : 0.052,
      });
      edgeObj.meta = e;
      edgeObj.baseColor = baseColor;

      if (e.type === 'singlebox' || e.type === 'doublebox') {
        const collarMat = new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: 0.55,
          wireframe: true,
        });
        const collar = new THREE.Mesh(singleBoxGeo, collarMat);
        collar.position.copy(edgeObj.mid);
        group.add(collar);
        edgeObj.collar = collar;

        if (e.type === 'doublebox') {
          const outer = new THREE.Mesh(doubleBoxOuterGeo, collarMat);
          outer.position.copy(edgeObj.mid);
          group.add(outer);
          edgeObj.outerCollar = outer;
        }
      }
      edgeObjs[e.id] = edgeObj;
    });

    // Causal traversal pulse sphere + halo
    const pulseMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#76b900',
      emissiveIntensity: 1.8,
    });
    const pulseSphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), pulseMat);
    group.add(pulseSphere);

    // Pre-allocated animation helpers
    const pulsePos = new THREE.Vector3();
    let prevStepIdx = 0;
    let hopProgress = 1.0;

    return {
      cameras: [
        { id: 'all', label: 'CAM 01 // FULL ONTOLOGY', pos: [0.6, 7.6, 15.6], lookAt: [0.6, 2.8, 0] },
        { id: 'persons', label: 'CAM 02 // PERSONS (FIG 10.9)', pos: [-3.8, 5.2, 10.6], lookAt: [-3.8, 2.9, 0] },
        { id: 'birds', label: 'CAM 03 // BIRDS & PENGUINS', pos: [5.4, 5.2, 9.8], lookAt: [5.4, 2.9, 0] },
      ],
      update: (dt, elapsed, st) => {
        const { trace: tr, stepIdx: sIdx, overrides: ov } = st;

        if (sIdx !== prevStepIdx) {
          hopProgress = sIdx > prevStepIdx ? 0.0 : 1.0;
          prevStepIdx = sIdx;
        }
        if (hopProgress < 1.0) {
          hopProgress = Math.min(1.0, hopProgress + dt * 2.1);
        }

        // Visibility of toggleable override nodes & edges
        nodeMeshes.JohnLegs1.visible = ov.johnOverride;
        nodeRings.JohnLegs1.visible = ov.johnOverride;
        nodeMeshes.SilverLegs1.visible = ov.silverOverride;
        nodeRings.SilverLegs1.visible = ov.silverOverride;
        nodeMeshes.FliesFalse.visible = ov.penguinOverride;
        nodeRings.FliesFalse.visible = ov.penguinOverride;

        const visitedNodes = new Set(tr.pathNodes.slice(0, sIdx + 1));
        const activeNodeKey = tr.pathNodes[Math.min(sIdx, tr.pathNodes.length - 1)];
        const visitedEdges = new Set(tr.pathEdges.slice(0, sIdx));

        Object.entries(nodeMeshes).forEach(([key, mesh]) => {
          const def = SEMANTIC_NODES[key];
          const isVisited = visitedNodes.has(key);
          const isActive = key === activeNodeKey;
          const isWinner = isActive && sIdx >= tr.pathNodes.length - 1;

          if (isWinner) {
            const winCol = tr.isOverride ? '#eab308' : '#76b900';
            mesh.material.color.set(winCol);
            mesh.material.emissive.set(winCol);
            mesh.material.emissiveIntensity = 1.25;
            mesh.scale.setScalar(1.18);
          } else if (isActive) {
            mesh.material.color.set('#38bdf8');
            mesh.material.emissive.set('#38bdf8');
            mesh.material.emissiveIntensity = 1.0;
            mesh.scale.setScalar(1.12);
          } else if (isVisited) {
            mesh.material.color.set('#76b900');
            mesh.material.emissive.set('#76b900');
            mesh.material.emissiveIntensity = 0.55;
            mesh.scale.setScalar(1.04);
          } else {
            mesh.material.color.set(def.color);
            mesh.material.emissive.set(def.color);
            mesh.material.emissiveIntensity = 0.12;
            mesh.scale.setScalar(0.96);
          }

          const ring = nodeRings[key];
          ring.material.opacity = isActive ? 0.92 : isVisited ? 0.42 : 0.0;
          ring.material.color.set(isWinner && tr.isOverride ? '#eab308' : '#76b900');
          ring.material.emissive.set(isWinner && tr.isOverride ? '#eab308' : '#76b900');
          if (def.kind === 'prop' || def.kind === 'override') {
            mesh.rotation.y = isActive ? elapsed * 1.4 : 0.4;
          }
        });

        Object.entries(edgeObjs).forEach(([id, obj]) => {
          const flag = obj.meta.flag;
          const visible = !flag || Boolean(ov[flag]);
          obj.group.visible = visible;
          if (obj.collar) obj.collar.visible = visible;
          if (obj.outerCollar) obj.outerCollar.visible = visible;
          if (!visible) return;

          const active = visitedEdges.has(id);
          const isCurrent = sIdx > 0 && tr.pathEdges[sIdx - 1] === id;
          if (isCurrent) {
            const col = tr.isOverride && sIdx === tr.pathEdges.length ? '#eab308' : '#76b900';
            obj.mat.color.set(col);
            obj.mat.emissive.set(col);
            obj.mat.emissiveIntensity = 1.25;
            obj.mat.opacity = 1.0;
          } else if (active) {
            obj.mat.color.set('#76b900');
            obj.mat.emissive.set('#76b900');
            obj.mat.emissiveIntensity = 0.7;
            obj.mat.opacity = 0.95;
          } else {
            obj.mat.color.set(obj.baseColor);
            obj.mat.emissive.set(obj.baseColor);
            obj.mat.emissiveIntensity = 0.12;
            obj.mat.opacity = 0.36;
          }
        });

        // Position causal pulse sphere along active hop edge
        if (sIdx === 0) {
          const startPos = SEMANTIC_NODES[tr.pathNodes[0]].pos;
          pulseSphere.position.set(startPos[0], startPos[1] + 0.65, startPos[2]);
          pulseMat.emissive.set('#38bdf8');
        } else {
          const prevKey = tr.pathNodes[sIdx - 1];
          const curKey = tr.pathNodes[sIdx];
          const pA = SEMANTIC_NODES[prevKey].pos;
          const pB = SEMANTIC_NODES[curKey].pos;
          pulsePos.set(
            pA[0] + (pB[0] - pA[0]) * hopProgress,
            pA[1] + (pB[1] - pA[1]) * hopProgress + 0.55 * Math.sin(hopProgress * Math.PI),
            pA[2] + (pB[2] - pA[2]) * hopProgress
          );
          pulseSphere.position.copy(pulsePos);
          pulseMat.emissive.set(tr.isOverride && sIdx === tr.pathNodes.length - 1 ? '#eab308' : '#76b900');
        }

        // 3D labels
        const anchors = Object.entries(SEMANTIC_NODES).map(([key, def]) => {
          const hidden =
            (key === 'JohnLegs1' && !ov.johnOverride) ||
            (key === 'SilverLegs1' && !ov.silverOverride) ||
            (key === 'FliesFalse' && !ov.penguinOverride);
          const isActive = key === activeNodeKey;
          const isVisited = visitedNodes.has(key);
          return {
            x: def.pos[0],
            y: def.pos[1] + 0.62,
            z: def.pos[2],
            visible: !hidden,
            text: def.label,
            color: isActive ? (tr.isOverride && sIdx === tr.pathNodes.length - 1 ? '#eab308' : '#76b900') : isVisited ? '#38bdf8' : '#475569',
            textColor: isActive ? '#ffffff' : '#cbd5e1',
          };
        });

        // Add edge label for the double-boxed HasMother relation (AIMA Fig 10.9 highlight)
        anchors.push({
          x: -4.75,
          y: 4.35,
          z: 0.25,
          text: 'HasMother [2-BOX]',
          color: '#a78bfa',
          textColor: '#ddd6fe',
        });

        return anchors;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch10-1"
        setupScene={setupScene}
        simState={{ trace, stepIdx, overrides }}
        statusBadge="MOD 10.1 // SEMANTIC NETWORKS & INHERITANCE (FIG 10.9)"
        telemetry={[
          { label: 'QUERY', value: SEMANTIC_QUERIES.find((q) => q.id === queryId)?.label, color: '#38bdf8' },
          { label: 'HOP PROGRESS', value: `${stepIdx} / ${maxStep}` },
          {
            label: 'RESOLVED RESULT',
            value: isDone ? trace.result : 'TRAVERSING...',
            color: isDone ? (trace.isOverride ? '#eab308' : '#76b900') : '#94a3b8',
          },
          {
            label: 'MECHANISM',
            value: isDone ? trace.mechanism : 'CLIMBING HIERARCHY',
            color: trace.isOverride ? '#eab308' : '#76b900',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 10.1 // AIMA SECTION 10.6</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 10.9 [PP. 349–354]</span>
          </div>
          <h2 className="slide-h1">Mạng Ngữ nghĩa (Semantic Networks) & Kế thừa Ngoại lệ</h2>
          <p className="slide-lead">
            Thuật toán kế thừa đi từ nút cá thể theo cung <strong>MemberOf</strong> rồi <strong>SubsetOf</strong> lên trên cho đến khi gặp thuộc tính hộp đơn (single-boxed) hoặc dừng sớm nếu gặp giá trị <strong>ghi đè (override)</strong> cụ thể hơn.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN TRUY VẤN KẾ THỪA (QUERY)</span>
            <span className="mono">TOP-DOWN OVERRIDE</span>
          </div>
          <div className="mode-grid">
            {SEMANTIC_QUERIES.map((q) => (
              <button
                key={q.id}
                type="button"
                className={`mode-btn ${queryId === q.id ? 'active' : ''}`}
                onClick={() => handleSelectQuery(q.id)}
              >
                <span className="mono">{q.label}</span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // BẬT / TẮT LIÊN KẾT NGOẠI LỆ (DEFAULT OVERRIDE)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button
              type="button"
              className={`mode-btn cyan ${overrides.penguinOverride ? 'active' : ''}`}
              onClick={() => toggleOverride('penguinOverride')}
            >
              <span>Penguins → Flies = FALSE (Ghi đè cấp phạm trù)</span>
              <span className="mono">{overrides.penguinOverride ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${overrides.silverOverride ? 'active' : ''}`}
              onClick={() => toggleOverride('silverOverride')}
            >
              <span>LongJohnSilver → Legs = 1 (Ghi đè cấp cá thể)</span>
              <span className="mono">{overrides.silverOverride ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${overrides.johnOverride ? 'active' : ''}`}
              onClick={() => toggleOverride('johnOverride')}
            >
              <span>John → Legs = 1 (Ví dụ AIMA tr. 352)</span>
              <span className="mono">{overrides.johnOverride ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setAutoRunning(false);
                setStepIdx((s) => Math.min(maxStep, s + 1));
              }}
            >
              BƯỚC KẾ TIẾP (STEP +1)
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                if (isDone) setStepIdx(0);
                setAutoRunning(true);
              }}
            >
              CHẠY TỰ ĐỘNG
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setAutoRunning(false);
                setStepIdx(0);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${isDone ? (trace.isOverride ? 'amber' : 'green') : 'cyan'}`}>
          <strong className="mono">STEP {stepIdx}/{maxStep} // </strong>
          {trace.steps[Math.min(stepIdx, trace.steps.length - 1)]}
        </div>

        <div className="info-card green">
          <strong className="mono">AIMA FIG 10.9 // PHÂN BIỆT HỘP ĐƠN & HỘP ĐÔI: </strong>
          Liên kết <strong>hộp đơn (single-boxed)</strong> <code>Legs = 2</code> khẳng định thuộc tính của <em>mọi thành viên</em> (∀x x ∈ Persons ⇒ Legs(x, 2)), không phải bản thân category có 2 chân. Liên kết <strong>hộp đôi (double-boxed)</strong> <code>HasMother</code> khẳng định mọi người đều có mẹ là nữ (∀x x ∈ Persons ⇒ [∀y HasMother(x,y) ⇒ y ∈ FemalePersons]).
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // HẠN CHẾ & DESCRIPTION LOGIC: </strong>
          Semantic Network chỉ biểu diễn trực tiếp quan hệ <strong>nhị phân</strong>, thiếu phủ định (¬), tuyển (∨) và lượng từ tồn tại (∃); đa kế thừa (multiple inheritance) dễ xung đột giá trị. Hệ tiến hóa <strong>Description Logic (CLASSIC)</strong> tập trung vào hai tác vụ <strong>Subsumption</strong> và <strong>Classification</strong> giải trong thời gian đa thức.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 13.1 — XÁC SUẤT, ĐỊNH LÝ BAYES & MẠNG BAYES 3D (ALARM / CAVITY)
// ============================================================================
// Exact AIMA Table 13.3 Full Joint Distribution (sum = 1.000)
const JOINT_CELLS = [
  { id: 'c_t_ca', cavity: true, toothache: true, catchP: true, p: 0.108, col: 0, row: 0, label: 'C, T, Ca' },
  { id: 'c_t_nca', cavity: true, toothache: true, catchP: false, p: 0.012, col: 1, row: 0, label: 'C, T, ¬Ca' },
  { id: 'c_nt_ca', cavity: true, toothache: false, catchP: true, p: 0.072, col: 2, row: 0, label: 'C, ¬T, Ca' },
  { id: 'c_nt_nca', cavity: true, toothache: false, catchP: false, p: 0.008, col: 3, row: 0, label: 'C, ¬T, ¬Ca' },
  { id: 'nc_t_ca', cavity: false, toothache: true, catchP: true, p: 0.016, col: 0, row: 1, label: '¬C, T, Ca' },
  { id: 'nc_t_nca', cavity: false, toothache: true, catchP: false, p: 0.064, col: 1, row: 1, label: '¬C, T, ¬Ca' },
  { id: 'nc_nt_ca', cavity: false, toothache: false, catchP: true, p: 0.144, col: 2, row: 1, label: '¬C, ¬T, Ca' },
  { id: 'nc_nt_nca', cavity: false, toothache: false, catchP: false, p: 0.576, col: 3, row: 1, label: '¬C, ¬T, ¬Ca' },
];

// Exact Enumeration over AIMA Fig 14.2 Bayesian Network (32 atomic states)
function computeAlarmBayesNet(priorB, evJ, evM, evE) {
  const pETrue = 0.002;
  const pAGivenBE = (b, e) => {
    if (b && e) return 0.95;
    if (b && !e) return 0.94;
    if (!b && e) return 0.29;
    return 0.001;
  };
  const pJGivenA = (a) => (a ? 0.9 : 0.05);
  const pMGivenA = (a) => (a ? 0.7 : 0.01);

  let totalE = 0;
  const acc = { B: 0, E: 0, A: 0, J: 0, M: 0 };

  for (const b of [true, false]) {
    const pB = b ? priorB : 1 - priorB;
    for (const e of [true, false]) {
      if (evE === 'true' && !e) continue;
      if (evE === 'false' && e) continue;
      const pE = e ? pETrue : 1 - pETrue;

      for (const a of [true, false]) {
        const pa = pAGivenBE(b, e);
        const pA = a ? pa : 1 - pa;

        for (const j of [true, false]) {
          if (evJ === 'true' && !j) continue;
          if (evJ === 'false' && j) continue;
          const pj = pJGivenA(a);
          const pJ = j ? pj : 1 - pj;

          for (const m of [true, false]) {
            if (evM === 'true' && !m) continue;
            if (evM === 'false' && m) continue;
            const pm = pMGivenA(a);
            const pM = m ? pm : 1 - pm;

            const joint = pB * pE * pA * pJ * pM;
            totalE += joint;
            if (b) acc.B += joint;
            if (e) acc.E += joint;
            if (a) acc.A += joint;
            if (j) acc.J += joint;
            if (m) acc.M += joint;
          }
        }
      }
    }
  }

  const norm = totalE > 1e-12 ? 1 / totalE : 0;
  return {
    pEvidence: totalE,
    alpha: norm,
    post: {
      B: acc.B * norm,
      E: acc.E * norm,
      A: acc.A * norm,
      J: acc.J * norm,
      M: acc.M * norm,
    },
  };
}

const BN_LAYOUT = {
  B: { pos: [-3.4, 0.35, -3.2], label: 'Burglary (B)' },
  E: { pos: [3.4, 0.35, -3.2], label: 'Earthquake (E)' },
  A: { pos: [0.0, 0.35, 0.0], label: 'Alarm (A)' },
  J: { pos: [-3.2, 0.35, 3.3], label: 'JohnCalls (J)' },
  M: { pos: [3.2, 0.35, 3.3], label: 'MaryCalls (M)' },
};

function Lesson13_1() {
  const [modelMode, setModelMode] = useState('bayesnet'); // 'joint' | 'bayesnet'

  // Model A (Full Joint) evidence state
  const [evToothache, setEvToothache] = useState('true'); // 'any' | 'true' | 'false'
  const [evCatch, setEvCatch] = useState('any'); // 'any' | 'true' | 'false'

  // Model B (Alarm Bayes Net) evidence + prior state
  const [priorB, setPriorB] = useState(0.001);
  const [evJ, setEvJ] = useState('true'); // 'any' | 'true' | 'false'
  const [evM, setEvM] = useState('true'); // 'any' | 'true' | 'false'
  const [evE, setEvE] = useState('any'); // 'any' | 'true' | 'false'

  const jointResult = useMemo(() => {
    let pCav = 0;
    let pNotCav = 0;
    const compat = JOINT_CELLS.map((cell) => {
      const okT = evToothache === 'any' || (evToothache === 'true' ? cell.toothache : !cell.toothache);
      const okC = evCatch === 'any' || (evCatch === 'true' ? cell.catchP : !cell.catchP);
      const active = okT && okC;
      if (active) {
        if (cell.cavity) pCav += cell.p;
        else pNotCav += cell.p;
      }
      return active;
    });
    const pE = pCav + pNotCav;
    const alpha = pE > 1e-9 ? 1 / pE : 0;
    return {
      compat,
      pCavRaw: pCav,
      pNotCavRaw: pNotCav,
      pE,
      alpha,
      pCavPost: pCav * alpha,
      pNotCavPost: pNotCav * alpha,
    };
  }, [evToothache, evCatch]);

  const bnResult = useMemo(() => computeAlarmBayesNet(priorB, evJ, evM, evE), [priorB, evJ, evM, evE]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    // ---- GROUP A: FULL JOINT 3D BAR MATRIX ----
    const jointGroup = new THREE.Group();
    group.add(jointGroup);

    const matrixBase = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.2, 4.6),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    matrixBase.position.set(-1.3, 0.1, 0);
    matrixBase.receiveShadow = true;
    jointGroup.add(matrixBase);

    const barGeo = new THREE.BoxGeometry(1.35, 1.0, 1.35);
    barGeo.translate(0, 0.5, 0);
    const cellBars = JOINT_CELLS.map((cell) => {
      const x = -4.3 + cell.col * 2.0;
      const z = cell.row === 0 ? -1.1 : 1.1;
      const mat = new THREE.MeshStandardMaterial({
        color: cell.cavity ? '#76b900' : '#38bdf8',
        emissive: cell.cavity ? '#76b900' : '#38bdf8',
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.35,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(barGeo, mat);
      mesh.position.set(x, 0.2, z);
      mesh.castShadow = true;
      jointGroup.add(mesh);
      return { mesh, mat, x, z, cell };
    });

    // Normalized Posterior Tower (right side of Model A)
    const postBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.2, 3.6),
      new THREE.MeshStandardMaterial({ color: '#131d2c', roughness: 0.75 })
    );
    postBase.position.set(5.4, 0.1, 0);
    jointGroup.add(postBase);

    const postCavMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const postNotCavMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const postCavBar = new THREE.Mesh(barGeo, postCavMat);
    postCavBar.position.set(4.5, 0.2, 0);
    jointGroup.add(postCavBar);

    const postNotCavBar = new THREE.Mesh(barGeo, postNotCavMat);
    postNotCavBar.position.set(6.3, 0.2, 0);
    jointGroup.add(postNotCavBar);

    // ---- GROUP B: ALARM BAYESIAN NETWORK 3D ----
    const bayesGroup = new THREE.Group();
    group.add(bayesGroup);

    const pedestalGeo = new THREE.CylinderGeometry(1.05, 1.18, 0.35, 28);
    const frameGeo = new THREE.CylinderGeometry(0.66, 0.66, 4.6, 20, 1, true);
    frameGeo.translate(0, 2.3, 0);
    const fillGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.0, 24);
    fillGeo.translate(0, 0.5, 0);
    const evRingGeo = new THREE.TorusGeometry(1.12, 0.06, 10, 32);

    const bnNodes = {};
    Object.entries(BN_LAYOUT).forEach(([id, def]) => {
      const pedMat = new THREE.MeshStandardMaterial({ color: '#172030', roughness: 0.4, metalness: 0.5 });
      const ped = new THREE.Mesh(pedestalGeo, pedMat);
      ped.position.set(def.pos[0], 0.18, def.pos[2]);
      ped.receiveShadow = true;
      bayesGroup.add(ped);

      const frameMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        wireframe: true,
        transparent: true,
        opacity: 0.32,
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(def.pos[0], 0.36, def.pos[2]);
      bayesGroup.add(frame);

      const fillMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.55,
        roughness: 0.25,
      });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      fill.position.set(def.pos[0], 0.36, def.pos[2]);
      fill.castShadow = true;
      bayesGroup.add(fill);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#eab308',
        emissive: '#eab308',
        emissiveIntensity: 1.0,
        transparent: true,
        opacity: 0,
      });
      const ring = new THREE.Mesh(evRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(def.pos[0], 0.4, def.pos[2]);
      bayesGroup.add(ring);

      bnNodes[id] = { fill, fillMat, ring, ringMat, curH: 0.1, def };
    });

    // Directed Causal Arrows in Bayes Net
    const bnEdgeDefs = [
      ['B', 'A'],
      ['E', 'A'],
      ['A', 'J'],
      ['A', 'M'],
    ];
    const bnEdges = bnEdgeDefs.map(([u, v]) => {
      const pU = BN_LAYOUT[u].pos;
      const pV = BN_LAYOUT[v].pos;
      return buildDirectedEdge(THREE, bayesGroup, [pU[0], 0.55, pU[2]], [pV[0], 0.55, pV[2]], {
        color: '#38bdf8',
        radius: 0.065,
        headScale: 1.15,
      });
    });

    // Causal inference pulse orbs (triggered when evidence/prior changes!)
    const pulseOrbs = bnEdges.map(() => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#76b900', emissiveIntensity: 1.8 })
      );
      m.visible = false;
      bayesGroup.add(m);
      return m;
    });

    let lastSig = '';
    let pulseTimer = 0;

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // 3D OVERVIEW', pos: [0.4, 8.2, 13.8], lookAt: [0.4, 1.8, 0] },
        { id: 'front', label: 'CAM 02 // FRONT METERS', pos: [0.4, 4.4, 13.2], lookAt: [0.4, 2.2, 0] },
        { id: 'top', label: 'CAM 03 // TOP DAG VIEW', pos: [0.4, 14.5, 4.0], lookAt: [0.4, 0.5, 0] },
      ],
      update: (dt, elapsed, st) => {
        const isJoint = st.modelMode === 'joint';
        jointGroup.visible = isJoint;
        bayesGroup.visible = !isJoint;

        if (isJoint) {
          const jr = st.jointResult;
          cellBars.forEach((b, idx) => {
            const active = jr.compat[idx];
            const targetH = Math.max(0.12, b.cell.p * 8.2);
            b.mesh.scale.y += (targetH - b.mesh.scale.y) * 0.16;
            b.mat.opacity = active ? 0.96 : 0.18;
            b.mat.emissiveIntensity = active ? 0.55 : 0.02;
            const col = active ? (b.cell.cavity ? '#76b900' : '#38bdf8') : '#334155';
            b.mat.color.set(col);
            b.mat.emissive.set(col);
          });

          const tCav = Math.max(0.08, jr.pCavPost * 4.8);
          const tNot = Math.max(0.08, jr.pNotCavPost * 4.8);
          postCavBar.scale.y += (tCav - postCavBar.scale.y) * 0.16;
          postNotCavBar.scale.y += (tNot - postNotCavBar.scale.y) * 0.16;

          const anchors = cellBars.map((b, idx) => ({
            x: b.x,
            y: 0.45 + b.mesh.scale.y,
            z: b.z,
            text: `${b.cell.label}: ${b.cell.p.toFixed(3)}`,
            color: jr.compat[idx] ? (b.cell.cavity ? '#76b900' : '#38bdf8') : '#334155',
            textColor: jr.compat[idx] ? '#ffffff' : '#64748b',
          }));

          anchors.push(
            {
              x: 4.5,
              y: 0.65 + postCavBar.scale.y,
              z: 0,
              text: `P(Cavity|E) = ${(jr.pCavPost * 100).toFixed(1)}%`,
              color: '#76b900',
              textColor: '#ffffff',
            },
            {
              x: 6.3,
              y: 0.65 + postNotCavBar.scale.y,
              z: 0,
              text: `P(¬Cavity|E) = ${(jr.pNotCavPost * 100).toFixed(1)}%`,
              color: '#38bdf8',
              textColor: '#e2e8f0',
            }
          );
          return anchors;
        }

        // Model B: Alarm Bayesian Network
        const sig = `${st.priorB}|${st.evJ}|${st.evM}|${st.evE}`;
        if (sig !== lastSig) {
          lastSig = sig;
          pulseTimer = 0.001;
        }
        if (pulseTimer > 0) {
          pulseTimer += dt * 1.4;
          if (pulseTimer >= 1.0) pulseTimer = 0;
        }

        const evMap = { B: 'any', E: st.evE, A: 'any', J: st.evJ, M: st.evM };
        const post = st.bnResult.post;

        Object.entries(bnNodes).forEach(([id, node]) => {
          const p = post[id];
          const targetH = Math.max(0.06, p * 4.6);
          node.curH += (targetH - node.curH) * 0.16;
          node.fill.scale.y = node.curH;

          const evState = evMap[id];
          if (evState === 'true') {
            node.fillMat.color.set('#eab308');
            node.fillMat.emissive.set('#eab308');
            node.fillMat.emissiveIntensity = 0.75;
            node.ringMat.color.set('#eab308');
            node.ringMat.emissive.set('#eab308');
            node.ringMat.opacity = 0.9;
          } else if (evState === 'false') {
            node.fillMat.color.set('#f43f5e');
            node.fillMat.emissive.set('#f43f5e');
            node.fillMat.emissiveIntensity = 0.4;
            node.ringMat.color.set('#f43f5e');
            node.ringMat.emissive.set('#f43f5e');
            node.ringMat.opacity = 0.85;
          } else {
            const col = id === 'B' ? '#76b900' : '#38bdf8';
            node.fillMat.color.set(col);
            node.fillMat.emissive.set(col);
            node.fillMat.emissiveIntensity = 0.45 + p * 0.5;
            node.ringMat.opacity = 0.0;
          }
        });

        bnEdges.forEach((edge, i) => {
          const orb = pulseOrbs[i];
          if (pulseTimer > 0) {
            orb.visible = true;
            orb.position.lerpVectors(edge.from, edge.to, pulseTimer);
            orb.position.y += 0.25;
            edge.mat.emissiveIntensity = 0.85;
          } else {
            orb.visible = false;
            edge.mat.emissiveIntensity = 0.25;
          }
        });

        return Object.entries(bnNodes).map(([id, node]) => {
          const evState = evMap[id];
          const evTag = evState === 'true' ? ' [EVIDENCE: T]' : evState === 'false' ? ' [EVIDENCE: F]' : '';
          return {
            x: node.def.pos[0],
            y: 0.72 + node.curH,
            z: node.def.pos[2],
            text: `${node.def.label}: ${(post[id] * 100).toFixed(2)}%${evTag}`,
            color: evState === 'true' ? '#eab308' : evState === 'false' ? '#f43f5e' : id === 'B' ? '#76b900' : '#38bdf8',
            textColor: '#ffffff',
          };
        });
      },
    };
  }, []);

  const triToggle = (label, value, setter) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
      <span className="mono" style={{ fontSize: 11.5 }}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {[
          { k: 'any', t: 'ANY' },
          { k: 'true', t: 'TRUE' },
          { k: 'false', t: 'FALSE' },
        ].map((opt) => (
          <button
            key={opt.k}
            type="button"
            className={`mode-btn ${opt.k === 'true' ? '' : 'cyan'} ${value === opt.k ? 'active' : ''}`}
            style={{ padding: '4px 9px', fontSize: 11 }}
            onClick={() => setter(opt.k)}
          >
            <span className="mono">{opt.t}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch13-1"
        setupScene={setupScene}
        simState={{ modelMode, jointResult, bnResult, priorB, evJ, evM, evE }}
        statusBadge={
          modelMode === 'joint'
            ? 'MOD 13.1 // FULL JOINT DISTRIBUTION 3D (TABLE 13.3)'
            : 'MOD 13.1 // BAYESIAN NETWORK ENUMERATION (FIG 14.2)'
        }
        telemetry={
          modelMode === 'joint'
            ? [
                { label: 'P(CAVITY | E)', value: `${(jointResult.pCavPost * 100).toFixed(2)}%`, color: '#76b900' },
                { label: 'P(¬CAVITY | E)', value: `${(jointResult.pNotCavPost * 100).toFixed(2)}%`, color: '#38bdf8' },
                { label: 'EVIDENCE P(E)', value: jointResult.pE.toFixed(4) },
                { label: 'NORM FACTOR α', value: jointResult.alpha.toFixed(2), color: '#eab308' },
              ]
            : [
                { label: 'P(BURGLARY | E)', value: `${(bnResult.post.B * 100).toFixed(2)}%`, color: '#76b900' },
                { label: 'P(ALARM | E)', value: `${(bnResult.post.A * 100).toFixed(2)}%`, color: '#38bdf8' },
                { label: 'P(EARTHQUAKE | E)', value: `${(bnResult.post.E * 100).toFixed(2)}%`, color: '#eab308' },
                { label: 'EXACT STATES', value: '32 / 32 ENUM' },
              ]
        }
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 13.1 // AIMA CH. 13 & 14.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>TABLE 13.3 & FIG 14.2</span>
          </div>
          <h2 className="slide-h1">Xác suất, Định lý Bayes & Mạng Bayes 3D</h2>
          <p className="slide-lead">
            Chuyển đổi giữa <strong>Bảng Phân phối Đồng thời Đầy đủ (O(2ⁿ))</strong> và <strong>Mạng Bayes Nhân quả 5 nút (Alarm)</strong> để kiểm chứng chính xác phép chuẩn hóa α và hiệu ứng <strong>Explaining Away</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN MÔ HÌNH SUY DIỄN XÁC SUẤT</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${modelMode === 'bayesnet' ? 'active' : ''}`}
              onClick={() => setModelMode('bayesnet')}
            >
              <span>Mạng Bayes 3D (Alarm Fig 14.2)</span>
            </button>
            <button
              type="button"
              className={`mode-btn ${modelMode === 'joint' ? 'active' : ''}`}
              onClick={() => setModelMode('joint')}
            >
              <span>Full Joint 3D (Cavity Table 13.3)</span>
            </button>
          </div>

          {modelMode === 'joint' ? (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // CHỌN BẰNG CHỨNG (EVIDENCE FILTER)</span>
                <span className="mono">8 ATOMIC WORLDS</span>
              </div>
              {triToggle('Toothache (Đau răng)', evToothache, setEvToothache)}
              {triToggle('Catch (Mắc dụng cụ)', evCatch, setEvCatch)}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <nve-button
                  interaction="emphasis"
                  size="sm"
                  onClick={() => {
                    setEvToothache('true');
                    setEvCatch('any');
                  }}
                >
                  AIMA: P(C|T) = 0.60
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setEvToothache('true');
                    setEvCatch('true');
                  }}
                >
                  AIMA: P(C|T,Ca) = 0.871
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setEvToothache('any');
                    setEvCatch('any');
                  }}
                >
                  PRIOR: P(C) = 0.20
                </nve-button>
              </div>
            </>
          ) : (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // TIÊN NGHIỆM P(BURGLARY) & BẰNG CHỨNG</span>
                <span className="mono">P(B) = {priorB.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.001}
                max={0.25}
                step={0.001}
                value={priorB}
                onChange={(e) => setPriorB(Number(e.target.value))}
                className="range-control"
              />
              {triToggle('JohnCalls (J)', evJ, setEvJ)}
              {triToggle('MaryCalls (M)', evM, setEvM)}
              {triToggle('Earthquake (E)', evE, setEvE)}

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <nve-button
                  interaction="emphasis"
                  size="sm"
                  onClick={() => {
                    setPriorB(0.001);
                    setEvJ('true');
                    setEvM('true');
                    setEvE('any');
                  }}
                >
                  J=T, M=T (28.4%)
                </nve-button>
                <nve-button
                  interaction="destructive"
                  size="sm"
                  onClick={() => {
                    setPriorB(0.001);
                    setEvJ('true');
                    setEvM('true');
                    setEvE('true');
                  }}
                >
                  EXPLAINING AWAY (+E=T → 0.33%)
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setPriorB(0.001);
                    setEvJ('any');
                    setEvM('any');
                    setEvE('any');
                  }}
                >
                  ĐẶT LẠI
                </nve-button>
              </div>
            </>
          )}
        </div>

        {modelMode === 'joint' ? (
          <div className="info-card green">
            <strong className="mono">EXACT CALCULATION // </strong>
            P(Cavity | E) = α · ⟨{jointResult.pCavRaw.toFixed(3)}, {jointResult.pNotCavRaw.toFixed(3)}⟩ với α = 1/{jointResult.pE.toFixed(3)} = {jointResult.alpha.toFixed(2)} → <strong>{(jointResult.pCavPost * 100).toFixed(2)}%</strong>. Các thế giới nguyên tử không khớp bằng chứng bị làm mờ ngay trên lưới 3D.
          </div>
        ) : (
          <div className={`info-card ${evE === 'true' && evJ === 'true' && evM === 'true' ? 'amber' : 'green'}`}>
            <strong className="mono">
              {evE === 'true' && evJ === 'true' && evM === 'true'
                ? 'EXPLAINING AWAY TRIGGERED // '
                : 'BAYES NET ENUMERATION // '}
            </strong>
            {evE === 'true' && evJ === 'true' && evM === 'true'
              ? `Khi John và Mary cùng gọi báo chuông kêu, P(Burglary) = 28.42%. Nhưng khi biết thêm có Động đất (E=TRUE), nguyên nhân Động đất đã giải thích được tiếng chuông → P(Burglary) tụt mạnh xuống còn ${(bnResult.post.B * 100).toFixed(2)}%!`
              : `Động cơ liệt kê chính xác toàn bộ 32 trạng thái (B,E,A,J,M). Mạng Bayes phân rã tích P(B)P(E)P(A|B,E)P(J|A)P(M|A) chỉ cần 10 tham số độc lập thay vì 2⁵−1 = 31 số.`}
          </div>
        )}

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // BẪY CHƯƠNG 13–14: </strong>
          (1) Ba lý do FOL thất bại trong chẩn đoán: <strong>Laziness, Theoretical ignorance, Practical ignorance</strong>. (2) Chiều nhân quả <code>P(effect | cause)</code> bền vững hơn chiều chẩn đoán khi tiên nghiệm thay đổi (dịch bệnh). (3) Độc lập có điều kiện (Naive Bayes) giảm bảng từ <strong>O(2ⁿ) xuống O(n)</strong>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 14.1 — CERTAINTY FACTOR (MYCIN) & HỆ SUY DIỄN MỜ (FUZZY LOGIC)
// ============================================================================
function triMF(x, a, b, c) {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  return x < b ? (x - a) / (b - a) : (c - x) / (c - b);
}

function trapMF(x, a, b, c, d) {
  if (x <= a && a < b) return 0;
  if (x >= d && c < d) return 0;
  if (x >= b && x <= c) return 1;
  if (x > a && x < b) return (x - a) / (b - a);
  if (x > c && x < d) return (d - x) / (d - c);
  return 0;
}

const FUZZY_BINS = 40;

function evaluateFuzzyController(temp, load) {
  const muCold = trapMF(temp, -1, 0, 25, 55);
  const muWarm = triMF(temp, 25, 55, 85);
  const muHot = trapMF(temp, 55, 85, 100, 101);

  const muLowLoad = trapMF(load, -1, 0, 30, 70);
  const muHighLoad = trapMF(load, 30, 70, 100, 101);

  // Rules using exact AIMA min (AND) / max (OR)
  const wSlow = Math.min(muCold, muLowLoad); // IF Cold AND LowLoad THEN Slow
  const wMed = Math.max(muWarm, Math.min(muCold, muHighLoad)); // IF Warm OR (Cold AND HighLoad) THEN Medium
  const wFast = Math.max(muHot, Math.min(muWarm, muHighLoad)); // IF Hot OR (Warm AND HighLoad) THEN Fast

  const bins = [];
  let num = 0;
  let den = 0;
  for (let i = 0; i < FUZZY_BINS; i++) {
    const z = ((i + 0.5) / FUZZY_BINS) * 100;
    const sSlow = Math.min(wSlow, trapMF(z, -1, 0, 20, 48));
    const sMed = Math.min(wMed, triMF(z, 24, 50, 76));
    const sFast = Math.min(wFast, trapMF(z, 52, 80, 100, 101));
    const muAgg = Math.max(sSlow, sMed, sFast);
    const dom = sFast >= sMed && sFast >= sSlow ? 'fast' : sMed >= sSlow ? 'med' : 'slow';
    bins.push({ z, muAgg, dom });
    num += z * muAgg;
    den += muAgg;
  }
  const centroid = den > 1e-6 ? num / den : 50;
  const contradictionHot = Math.min(muHot, 1 - muHot);

  return {
    muCold,
    muWarm,
    muHot,
    muLowLoad,
    muHighLoad,
    wSlow,
    wMed,
    wFast,
    bins,
    centroid,
    contradictionHot,
  };
}

function combineMYCIN(cf1, cf2) {
  if (cf1 >= 0 && cf2 >= 0) {
    return {
      value: cf1 + cf2 * (1 - cf1),
      branch: 'CẢ HAI DƯƠNG: CF1 + CF2·(1 − CF1)',
    };
  }
  if (cf1 <= 0 && cf2 <= 0) {
    return {
      value: cf1 + cf2 * (1 + cf1),
      branch: 'CẢ HAI ÂM: CF1 + CF2·(1 + CF1)',
    };
  }
  const denom = 1 - Math.min(Math.abs(cf1), Math.abs(cf2));
  if (denom < 1e-6) {
    return {
      value: 0,
      branch: 'ĐỐI NGHỊCH TUYỆT ĐỐI (±1): 0.00',
    };
  }
  return {
    value: (cf1 + cf2) / denom,
    branch: 'TRÁI DẤU: (CF1 + CF2) / (1 − min(|CF1|, |CF2|))',
  };
}

function Lesson14_1() {
  const [engineMode, setEngineMode] = useState('fuzzy'); // 'fuzzy' | 'mycin'
  const [temp, setTemp] = useState(68);
  const [load, setLoad] = useState(55);
  const [cf1, setCf1] = useState(0.6);
  const [cf2, setCf2] = useState(0.5);

  const fuzzy = useMemo(() => evaluateFuzzyController(temp, load), [temp, load]);
  const mycin = useMemo(() => combineMYCIN(cf1, cf2), [cf1, cf2]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 40, 40);

    // ---- ENGINE A: 3-PHASE FUZZY LOGIC CONTROLLER 3D ----
    const fuzzyGroup = new THREE.Group();
    group.add(fuzzyGroup);

    // Stage 1 Pad (Input Membership Curves) at x = -5.5
    const s1Pad = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.16, 3.6),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    s1Pad.position.set(-5.5, 0.08, 0);
    fuzzyGroup.add(s1Pad);

    const makeCurveRibbon = (fn, color, zOff) => {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const tVal = (i / 40) * 100;
        const x = -7.8 + (tVal / 100) * 4.6;
        const y = 0.25 + fn(tVal) * 2.8;
        pts.push(new THREE.Vector3(x, y, zOff));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color });
      const line = new THREE.Line(geo, mat);
      fuzzyGroup.add(line);
      return line;
    };
    makeCurveRibbon((t) => trapMF(t, -1, 0, 25, 55), '#38bdf8', -0.65);
    makeCurveRibbon((t) => triMF(t, 25, 55, 85), '#eab308', 0.0);
    makeCurveRibbon((t) => trapMF(t, 55, 85, 100, 101), '#f43f5e', 0.65);

    // Vertical Temp Scanner Plane + 3 tracking beads
    const scanPlane = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 3.1, 2.2),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38bdf8',
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.32,
      })
    );
    scanPlane.position.set(-5.5, 1.75, 0);
    fuzzyGroup.add(scanPlane);

    const beadGeo = new THREE.SphereGeometry(0.16, 14, 14);
    const beadCold = new THREE.Mesh(
      beadGeo,
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2 })
    );
    const beadWarm = new THREE.Mesh(
      beadGeo,
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#eab308', emissiveIntensity: 1.2 })
    );
    const beadHot = new THREE.Mesh(
      beadGeo,
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 1.2 })
    );
    fuzzyGroup.add(beadCold, beadWarm, beadHot);

    // Stage 2 Pad (Fuzzy Rule Firing Bars) at x = -0.3
    const s2Pad = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.16, 3.6),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    s2Pad.position.set(-0.3, 0.08, 0);
    fuzzyGroup.add(s2Pad);

    const ruleBarGeo = new THREE.BoxGeometry(0.76, 1.0, 0.95);
    ruleBarGeo.translate(0, 0.5, 0);
    const ruleColors = ['#38bdf8', '#eab308', '#f43f5e'];
    const ruleBars = ruleColors.map((col, idx) => {
      const m = new THREE.Mesh(
        ruleBarGeo,
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5, roughness: 0.3 })
      );
      m.position.set(-1.35 + idx * 1.05, 0.16, 0);
      m.castShadow = true;
      fuzzyGroup.add(m);
      return m;
    });

    // Stage 3 Pad (Aggregated Clipped Output + Centroid + Fan Rotor) at x = +5.2
    const s3Pad = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.16, 4.2),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    s3Pad.position.set(5.2, 0.08, 0);
    fuzzyGroup.add(s3Pad);

    const aggBinGeo = new THREE.BoxGeometry(0.11, 1.0, 0.9);
    aggBinGeo.translate(0, 0.5, 0);
    const aggBins = [];
    for (let i = 0; i < FUZZY_BINS; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const m = new THREE.Mesh(aggBinGeo, mat);
      const bx = 2.75 + ((i + 0.5) / FUZZY_BINS) * 4.9;
      m.position.set(bx, 0.16, 0.45);
      fuzzyGroup.add(m);
      aggBins.push({ mesh: m, mat });
    }

    // Centroid Cursor Needle
    const centroidNeedle = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 3.45, 1.35),
      new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.78,
      })
    );
    centroidNeedle.position.set(5.2, 1.9, 0.45);
    fuzzyGroup.add(centroidNeedle);

    // Real spinning 3D Cooling Fan driven strictly by Centroid RPM!
    const fanHubGroup = new THREE.Group();
    fanHubGroup.position.set(5.2, 2.35, -1.55);
    const hubMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.25, 18),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.25 })
    );
    hubMesh.rotation.x = Math.PI / 2;
    fanHubGroup.add(hubMesh);
    const bladeGeo = new THREE.BoxGeometry(0.24, 1.05, 0.05);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.55,
    });
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      const ang = (b * Math.PI) / 2;
      blade.position.set(Math.cos(ang) * 0.62, Math.sin(ang) * 0.62, 0);
      blade.rotation.z = ang + Math.PI / 2;
      fanHubGroup.add(blade);
    }
    fuzzyGroup.add(fanHubGroup);

    // ---- ENGINE B: MYCIN CERTAINTY FACTOR 3D GAUGE ----
    const mycinGroup = new THREE.Group();
    group.add(mycinGroup);

    // Zero-horizon glass reference deck at y = 3.0
    const zeroPlane = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.08, 4.2),
      new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#1e293b',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.7,
      })
    );
    zeroPlane.position.set(0, 3.0, 0);
    mycinGroup.add(zeroPlane);

    const cfBarGeo = new THREE.BoxGeometry(1.45, 1.0, 1.45);
    cfBarGeo.translate(0, 0.5, 0);
    const makeCfColumn = (xPos, scaleW = 1.0) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.65 * scaleW, 5.2, 1.65 * scaleW),
        new THREE.MeshStandardMaterial({ color: '#475569', wireframe: true, transparent: true, opacity: 0.28 })
      );
      frame.position.set(xPos, 3.0, 0);
      mycinGroup.add(frame);

      const mat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.7,
        roughness: 0.25,
      });
      const bar = new THREE.Mesh(cfBarGeo, mat);
      bar.position.set(xPos, 3.0, 0);
      bar.scale.set(scaleW, 0.5, scaleW);
      mycinGroup.add(bar);
      return { bar, mat, curVal: 0, xPos };
    };

    const colCF1 = makeCfColumn(-3.6, 0.95);
    const colCF2 = makeCfColumn(-0.4, 0.95);
    const colComb = makeCfColumn(3.5, 1.28);

    // Combining rail links
    buildDirectedEdge(THREE, mycinGroup, [-2.7, 3.05, 0], [2.4, 3.05, 0], { color: '#38bdf8', radius: 0.05 });

    return {
      cameras: [
        { id: 'overview', label: 'CAM 01 // FULL CONSOLE', pos: [0.0, 6.2, 14.8], lookAt: [0.0, 2.2, 0] },
        { id: 'output', label: 'CAM 02 // OUTPUT STAGE', pos: [5.0, 4.4, 8.6], lookAt: [5.0, 1.8, 0] },
      ],
      update: (dt, elapsed, st) => {
        const isFuzzy = st.engineMode === 'fuzzy';
        fuzzyGroup.visible = isFuzzy;
        mycinGroup.visible = !isFuzzy;

        if (isFuzzy) {
          const fz = st.fuzzy;
          const tx = -7.8 + (st.temp / 100) * 4.6;
          scanPlane.position.x += (tx - scanPlane.position.x) * 0.22;

          beadCold.position.set(scanPlane.position.x, 0.25 + fz.muCold * 2.8, -0.65);
          beadWarm.position.set(scanPlane.position.x, 0.25 + fz.muWarm * 2.8, 0.0);
          beadHot.position.set(scanPlane.position.x, 0.25 + fz.muHot * 2.8, 0.65);

          const weights = [fz.wSlow, fz.wMed, fz.wFast];
          ruleBars.forEach((bar, i) => {
            const th = Math.max(0.06, weights[i] * 2.9);
            bar.scale.y += (th - bar.scale.y) * 0.2;
          });

          fz.bins.forEach((bin, i) => {
            const obj = aggBins[i];
            const th = Math.max(0.04, bin.muAgg * 2.9);
            obj.mesh.scale.y += (th - obj.mesh.scale.y) * 0.22;
            const c = bin.dom === 'fast' ? '#f43f5e' : bin.dom === 'med' ? '#eab308' : '#38bdf8';
            obj.mat.color.set(c);
            obj.mat.emissive.set(c);
            obj.mat.emissiveIntensity = bin.muAgg > 0.02 ? 0.55 : 0.05;
          });

          const cx = 2.75 + (fz.centroid / 100) * 4.9;
          centroidNeedle.position.x += (cx - centroidNeedle.position.x) * 0.2;

          // Fan rotation angular speed directly proportional to crisp defuzzified output!
          fanHubGroup.rotation.z -= dt * (0.6 + (fz.centroid / 100) * 10.5);

          return [
            { x: -5.5, y: 3.65, z: 0, text: `1. FUZZIFY // T=${st.temp}°C (C:${fz.muCold.toFixed(2)} W:${fz.muWarm.toFixed(2)} H:${fz.muHot.toFixed(2)})`, color: '#38bdf8' },
            { x: -0.3, y: 3.45, z: 0, text: `2. RULES (MIN/MAX) // S:${fz.wSlow.toFixed(2)} M:${fz.wMed.toFixed(2)} F:${fz.wFast.toFixed(2)}`, color: '#eab308' },
            { x: centroidNeedle.position.x, y: 3.85, z: 0.45, text: `3. CENTROID z* = ${fz.centroid.toFixed(1)}% RPM`, color: '#76b900', textColor: '#ffffff' },
          ];
        }

        // Engine B: MYCIN CF
        const cols = [
          { obj: colCF1, target: st.cf1 },
          { obj: colCF2, target: st.cf2 },
          { obj: colComb, target: st.mycin.value },
        ];
        cols.forEach(({ obj, target }) => {
          obj.curVal += (target - obj.curVal) * 0.2;
          const h = obj.curVal * 2.45;
          const absH = Math.max(0.05, Math.abs(h));
          obj.bar.scale.y = absH;
          obj.bar.position.y = h >= 0 ? 3.0 : 3.0 - absH;
          const col = obj.curVal > 0.02 ? '#76b900' : obj.curVal < -0.02 ? '#f43f5e' : '#94a3b8';
          obj.mat.color.set(col);
          obj.mat.emissive.set(col);
        });

        return [
          { x: -3.6, y: st.cf1 >= 0 ? 3.4 + st.cf1 * 2.45 : 2.5 + st.cf1 * 2.45, z: 0, text: `CF1 = ${st.cf1 >= 0 ? '+' : ''}${st.cf1.toFixed(2)}`, color: st.cf1 >= 0 ? '#76b900' : '#f43f5e' },
          { x: -0.4, y: st.cf2 >= 0 ? 3.4 + st.cf2 * 2.45 : 2.5 + st.cf2 * 2.45, z: 0, text: `CF2 = ${st.cf2 >= 0 ? '+' : ''}${st.cf2.toFixed(2)}`, color: st.cf2 >= 0 ? '#76b900' : '#f43f5e' },
          { x: 3.5, y: st.mycin.value >= 0 ? 3.55 + st.mycin.value * 2.45 : 2.4 + st.mycin.value * 2.45, z: 0, text: `CF_COMBINED = ${st.mycin.value >= 0 ? '+' : ''}${st.mycin.value.toFixed(3)}`, color: '#38bdf8', textColor: '#ffffff' },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch14-1"
        setupScene={setupScene}
        simState={{ engineMode, temp, load, fuzzy, cf1, cf2, mycin }}
        statusBadge={
          engineMode === 'fuzzy'
            ? 'MOD 14.1 // 3-PHASE FUZZY LOGIC CONTROLLER 3D (SEC 14.7)'
            : 'MOD 14.1 // MYCIN CERTAINTY FACTOR COMBINATOR (SEC 14.7)'
        }
        telemetry={
          engineMode === 'fuzzy'
            ? [
                { label: 'CRISP INPUTS', value: `T:${temp}°C · L:${load}%`, color: '#38bdf8' },
                { label: 'μ(COLD/WARM/HOT)', value: `${fuzzy.muCold.toFixed(2)} / ${fuzzy.muWarm.toFixed(2)} / ${fuzzy.muHot.toFixed(2)}` },
                { label: 'CENTROID FAN z*', value: `${fuzzy.centroid.toFixed(1)}% RPM`, color: '#76b900' },
                { label: 'T(HOT ∧ ¬HOT)', value: fuzzy.contradictionHot.toFixed(2), color: fuzzy.contradictionHot > 0 ? '#f43f5e' : '#94a3b8' },
              ]
            : [
                { label: 'CF1 (RULE 1)', value: `${cf1 >= 0 ? '+' : ''}${cf1.toFixed(2)}`, color: cf1 >= 0 ? '#76b900' : '#f43f5e' },
                { label: 'CF2 (RULE 2)', value: `${cf2 >= 0 ? '+' : ''}${cf2.toFixed(2)}`, color: cf2 >= 0 ? '#76b900' : '#f43f5e' },
                { label: 'MYCIN COMBINED', value: `${mycin.value >= 0 ? '+' : ''}${mycin.value.toFixed(3)}`, color: '#38bdf8' },
                { label: 'RANGE', value: '[-1.00 .. +1.00]' },
              ]
        }
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 14.1 // AIMA SECTION 14.7</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>[PP. 522–527]</span>
          </div>
          <h2 className="slide-h1">Certainty Factor (MYCIN) & Hệ Suy diễn Mờ (Fuzzy Logic)</h2>
          <p className="slide-lead">
            So sánh trực quan hai phương pháp <strong>truth-functional</strong> kinh điển: <strong>Hệ điều khiển Mờ 3 pha</strong> (Mờ hóa → Luật MIN/MAX → Giải mờ Trọng tâm) và <strong>Công thức kết hợp MYCIN CF</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN ĐỘNG CƠ MÔ PHỎNG</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${engineMode === 'fuzzy' ? 'active' : ''}`}
              onClick={() => setEngineMode('fuzzy')}
            >
              <span>Fuzzy Logic Controller 3D</span>
            </button>
            <button
              type="button"
              className={`mode-btn ${engineMode === 'mycin' ? 'active' : ''}`}
              onClick={() => setEngineMode('mycin')}
            >
              <span>MYCIN Certainty Factor</span>
            </button>
          </div>

          {engineMode === 'fuzzy' ? (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // ĐẦU VÀO RÕ (CRISP TEMPERATURE)</span>
                <span className="mono">{temp}°C</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={temp}
                onChange={(e) => setTemp(Number(e.target.value))}
                className="range-control"
              />

              <div className="ctrl-title">
                <span>03 // TẢI HỆ THỐNG (CRISP SYSTEM LOAD)</span>
                <span className="mono">{load}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={load}
                onChange={(e) => setLoad(Number(e.target.value))}
                className="range-control"
              />

              <div className="info-card cyan" style={{ padding: '8px 10px', fontSize: 11.8 }}>
                <div className="mono">R1 [SLOW]: min(Cold={fuzzy.muCold.toFixed(2)}, LowL={fuzzy.muLowLoad.toFixed(2)}) = {fuzzy.wSlow.toFixed(2)}</div>
                <div className="mono">R2 [MED]:  max(Warm={fuzzy.muWarm.toFixed(2)}, Cold∧HighL) = {fuzzy.wMed.toFixed(2)}</div>
                <div className="mono">R3 [FAST]: max(Hot={fuzzy.muHot.toFixed(2)}, Warm∧HighL) = {fuzzy.wFast.toFixed(2)}</div>
              </div>
            </>
          ) : (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // HỆ SỐ CHẮC CHẮN CF1</span>
                <span className="mono">{cf1 >= 0 ? '+' : ''}{cf1.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={cf1}
                onChange={(e) => setCf1(Number(e.target.value))}
                className="range-control"
              />

              <div className="ctrl-title">
                <span>03 // HỆ SỐ CHẮC CHẮN CF2</span>
                <span className="mono">{cf2 >= 0 ? '+' : ''}{cf2.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={cf2}
                onChange={(e) => setCf2(Number(e.target.value))}
                className="range-control"
              />

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
                <nve-button interaction="emphasis" size="sm" onClick={() => { setCf1(0.6); setCf2(0.5); }}>
                  +0.6 & +0.5 → +0.80
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => { setCf1(-0.6); setCf2(-0.4); }}>
                  −0.6 & −0.4 → −0.76
                </nve-button>
                <nve-button size="sm" container="flat" onClick={() => { setCf1(0.7); setCf2(-0.5); }}>
                  TRÁI DẤU (+0.7, −0.5)
                </nve-button>
              </div>
            </>
          )}
        </div>

        <div className={`info-card ${engineMode === 'fuzzy' && fuzzy.contradictionHot > 0 ? 'rose' : 'green'}`}>
          {engineMode === 'fuzzy' ? (
            <>
              <strong className="mono">CENTROID z* = {fuzzy.centroid.toFixed(1)}% // </strong>
              z* = Σ z·μ(z) / Σ μ(z). Lưu ý lỗi <strong>truth-functional</strong> trong sách [tr. 527]: tại T={temp}°C, T(Hot)={fuzzy.muHot.toFixed(2)} ⇒ <strong>T(Hot ∧ ¬Hot) = min({fuzzy.muHot.toFixed(2)}, {(1 - fuzzy.muHot).toFixed(2)}) = {fuzzy.contradictionHot.toFixed(2)}</strong> (mâu thuẫn vẫn có độ đúng khác 0!).
            </>
          ) : (
            <>
              <strong className="mono">MYCIN BRANCH // </strong>
              {mycin.branch} = <strong>{mycin.value >= 0 ? '+' : ''}{mycin.value.toFixed(3)}</strong>. Lưu ý nếu CF1 và CF2 cùng xuất phát từ một bằng chứng tương quan, công thức vẫn cộng dồn gây <strong>overcounting (đếm trùng bằng chứng)</strong>.
            </>
          )}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // TRỰC GIAO GIỮA XÁC SUẤT & MỜ [TR. 523–527]: </strong>
          <strong>Fuzzy logic</strong> xử lý <em>vagueness (degree of truth)</em>, KHÔNG phải bất định về thế giới (<em>uncertainty / degree of belief</em>). <strong>Certainty factors (MYCIN)</strong> không còn được khuyến nghị do không xử lý được <em>explaining away</em> và lỗi <em>overcounting</em>. <strong>Dempster-Shafer</strong> phân biệt ignorance với uncertainty (ví dụ đồng xu: <code>Bel(Heads)=0.9×0.5=0.45</code>).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 20.1 — MẠNG NƠ-RON ĐA LỚP (MLP 2-3-1) & BACKPROPAGATION 3D THỰC TẾ
// ============================================================================
const MLP_DATASETS = {
  XOR: [
    { x: [0, 0], y: 0 },
    { x: [0, 1], y: 1 },
    { x: [1, 0], y: 1 },
    { x: [1, 1], y: 0 },
  ],
  AND: [
    { x: [0, 0], y: 0 },
    { x: [0, 1], y: 0 },
    { x: [1, 0], y: 0 },
    { x: [1, 1], y: 1 },
  ],
  OR: [
    { x: [0, 0], y: 0 },
    { x: [0, 1], y: 1 },
    { x: [1, 0], y: 1 },
    { x: [1, 1], y: 1 },
  ],
};

function createInitialMLP() {
  return {
    wIH: [
      [1.35, -1.25, 0.9],
      [-1.15, 1.4, 0.95],
    ],
    bH: [-0.35, -0.35, -1.25],
    wHO: [1.3, 1.25, -1.45],
    bO: -0.3,
  };
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
}

function forwardMLP(net, x) {
  const inH = [0, 0, 0];
  const aH = [0, 0, 0];
  for (let j = 0; j < 3; j++) {
    inH[j] = net.bH[j] + net.wIH[0][j] * x[0] + net.wIH[1][j] * x[1];
    aH[j] = sigmoid(inH[j]);
  }
  const inO = net.bO + net.wHO[0] * aH[0] + net.wHO[1] * aH[1] + net.wHO[2] * aH[2];
  const aO = sigmoid(inO);
  return { inH, aH, inO, aO };
}

function computeDatasetMSE(net, data) {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const out = forwardMLP(net, data[i].x).aO;
    const err = data[i].y - out;
    sum += 0.5 * err * err;
  }
  return sum / data.length;
}

function trainEpochsMLP(net, data, epochs, lr) {
  const next = {
    wIH: [net.wIH[0].slice(), net.wIH[1].slice()],
    bH: net.bH.slice(),
    wHO: net.wHO.slice(),
    bO: net.bO,
  };
  let lastDeltaO = 0;
  let lastDeltaH = [0, 0, 0];

  for (let ep = 0; ep < epochs; ep++) {
    for (let s = 0; s < data.length; s++) {
      const { x, y } = data[s];
      const { aH, aO } = forwardMLP(next, x);
      // Exact AIMA Eq. (20.14)-(20.16)
      const err = y - aO;
      const deltaO = err * aO * (1 - aO);
      const deltaH = [0, 0, 0];
      for (let j = 0; j < 3; j++) {
        deltaH[j] = aH[j] * (1 - aH[j]) * next.wHO[j] * deltaO;
      }
      // Update Hidden -> Output weights
      for (let j = 0; j < 3; j++) {
        next.wHO[j] += lr * deltaO * aH[j];
      }
      next.bO += lr * deltaO;
      // Update Input -> Hidden weights
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 3; j++) {
          next.wIH[i][j] += lr * deltaH[j] * x[i];
        }
      }
      for (let j = 0; j < 3; j++) {
        next.bH[j] += lr * deltaH[j];
      }
      lastDeltaO = deltaO;
      lastDeltaH = deltaH;
    }
  }
  return { net: next, lastDeltaO, lastDeltaH };
}

const MLP_POS = {
  in: [
    [-4.8, 3.65, 0.0],
    [-4.8, 1.35, 0.0],
  ],
  hid: [
    [0.0, 4.35, -0.35],
    [0.0, 2.5, 0.35],
    [0.0, 0.65, -0.35],
  ],
  out: [4.8, 2.5, 0.0],
};

function Lesson20_1() {
  const [task, setTask] = useState('XOR');
  const [sampleIdx, setSampleIdx] = useState(1); // [0,1] -> 1 for XOR
  const [lr, setLr] = useState(1.8);
  const [net, setNet] = useState(() => createInitialMLP());
  const [epoch, setEpoch] = useState(0);
  const [mseHistory, setMseHistory] = useState(() => [computeDatasetMSE(createInitialMLP(), MLP_DATASETS.XOR)]);
  const [pulseState, setPulseState] = useState({ dir: 'forward', seq: 1 }); // dir: 'forward' | 'backward'

  const dataset = MLP_DATASETS[task];
  const activeSample = dataset[sampleIdx];
  const fwd = useMemo(() => forwardMLP(net, activeSample.x), [net, activeSample]);
  const mse = useMemo(() => computeDatasetMSE(net, dataset), [net, dataset]);

  // Exact gradients for currently selected sample (for display in inspector!)
  const sampleGrad = useMemo(() => {
    const err = activeSample.y - fwd.aO;
    const dO = err * fwd.aO * (1 - fwd.aO);
    const dH = [0, 1, 2].map((j) => fwd.aH[j] * (1 - fwd.aH[j]) * net.wHO[j] * dO);
    return { err, dO, dH };
  }, [activeSample, fwd, net]);

  const handleReset = (nextTask = task) => {
    const fresh = createInitialMLP();
    setTask(nextTask);
    setNet(fresh);
    setEpoch(0);
    setMseHistory([computeDatasetMSE(fresh, MLP_DATASETS[nextTask])]);
    setPulseState((p) => ({ dir: 'forward', seq: p.seq + 1 }));
  };

  const handleTrain = (numEpochs) => {
    const { net: updated } = trainEpochsMLP(net, dataset, numEpochs, lr);
    const nextMse = computeDatasetMSE(updated, dataset);
    setNet(updated);
    setEpoch((e) => e + numEpochs);
    setMseHistory((hist) => [...hist, nextMse].slice(-12));
    setPulseState((p) => ({ dir: 'backward', seq: p.seq + 1 }));
  };

  const triggerForward = (idx = sampleIdx) => {
    setSampleIdx(idx);
    setPulseState((p) => ({ dir: 'forward', seq: p.seq + 1 }));
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    // 3 Layer Floor Strips
    [
      { x: -4.8, col: '#172233' },
      { x: 0.0, col: '#182436' },
      { x: 4.8, col: '#172233' },
    ].forEach((strip) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.12, 3.6),
        new THREE.MeshStandardMaterial({ color: strip.col, roughness: 0.8 })
      );
      m.position.set(strip.x, 0.06, 0);
      group.add(m);
    });

    // Neuron spheres (2 Input, 3 Hidden, 1 Output)
    const sphereGeo = new THREE.SphereGeometry(0.46, 24, 24);
    const ringGeo = new THREE.TorusGeometry(0.62, 0.04, 10, 28);

    const makeNeuron = (pos) => {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.35,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(...pos);
      mesh.castShadow = true;
      group.add(mesh);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.9,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(...pos);
      group.add(ring);

      return { mesh, mat, ring, ringMat, pos: new THREE.Vector3(...pos) };
    };

    const inNeurons = MLP_POS.in.map(makeNeuron);
    const hidNeurons = MLP_POS.hid.map(makeNeuron);
    const outNeuron = makeNeuron(MLP_POS.out);

    // 9 Live Weight Cylinders (6 IH + 3 HO) + 9 Signal Pulse Orbs
    const unitUp = new THREE.Vector3(0, 1, 0);
    const synapses = [];
    const pulseGeo = new THREE.SphereGeometry(0.14, 12, 12);

    const makeSynapse = (fromArr, toArr, layer, iIdx, jIdx) => {
      const from = new THREE.Vector3(...fromArr);
      const to = new THREE.Vector3(...toArr);
      const dir = new THREE.Vector3().subVectors(to, from);
      const len = dir.length();
      const cylGeo = new THREE.CylinderGeometry(1.0, 1.0, len - 0.92, 10);
      const mat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.3,
      });
      const cyl = new THREE.Mesh(cylGeo, mat);
      cyl.position.addVectors(from, to).multiplyScalar(0.5);
      cyl.quaternion.setFromUnitVectors(unitUp, dir.clone().normalize());
      group.add(cyl);

      const orbMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#38bdf8',
        emissiveIntensity: 1.8,
      });
      const orb = new THREE.Mesh(pulseGeo, orbMat);
      orb.visible = false;
      group.add(orb);

      synapses.push({ cyl, mat, orb, orbMat, from, to, layer, iIdx, jIdx });
    };

    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 3; j++) {
        makeSynapse(MLP_POS.in[i], MLP_POS.hid[j], 'ih', i, j);
      }
    }
    for (let j = 0; j < 3; j++) {
      makeSynapse(MLP_POS.hid[j], MLP_POS.out, 'ho', j, 0);
    }

    // 12-Bar Live MSE Loss History Rack behind the network (z = -3.8)
    const lossRack = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.14, 1.2),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    lossRack.position.set(0, 0.07, -3.8);
    group.add(lossRack);

    const histBarGeo = new THREE.BoxGeometry(0.45, 1.0, 0.45);
    histBarGeo.translate(0, 0.5, 0);
    const histBars = [];
    for (let k = 0; k < 12; k++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#f43f5e',
        emissive: '#f43f5e',
        emissiveIntensity: 0.55,
      });
      const m = new THREE.Mesh(histBarGeo, mat);
      m.position.set(-3.3 + k * 0.6, 0.14, -3.8);
      m.scale.y = 0.05;
      m.visible = false;
      group.add(m);
      histBars.push({ mesh: m, mat });
    }

    let lastSeq = -1;
    let animT = 1.0;
    let animDir = 'forward';

    return {
      cameras: [
        { id: 'front', label: 'CAM 01 // NETWORK FRONT', pos: [0.0, 4.6, 13.4], lookAt: [0.0, 2.4, -0.4] },
        { id: 'iso', label: 'CAM 02 // 3D SYNAPSES', pos: [6.8, 6.2, 11.4], lookAt: [0.0, 2.3, -0.6] },
        { id: 'loss', label: 'CAM 03 // MSE RACK', pos: [0.0, 5.2, -10.8], lookAt: [0.0, 1.6, -2.5] },
      ],
      update: (dt, elapsed, st) => {
        if (st.pulseState.seq !== lastSeq) {
          lastSeq = st.pulseState.seq;
          animDir = st.pulseState.dir;
          animT = 0.0;
        }
        if (animT < 1.0) {
          animT = Math.min(1.0, animT + dt * 1.15);
        }

        // Update Neurons strictly from live activations!
        st.activeSample.x.forEach((xv, i) => {
          const n = inNeurons[i];
          const col = xv > 0.5 ? '#76b900' : '#334155';
          n.mat.color.set(col);
          n.mat.emissive.set(col);
          n.mat.emissiveIntensity = xv > 0.5 ? 0.95 : 0.15;
          n.ringMat.color.set('#38bdf8');
        });

        st.fwd.aH.forEach((av, j) => {
          const n = hidNeurons[j];
          n.mat.color.setRGB(0.12 + av * 0.38, 0.25 + av * 0.55, 0.35 + (1 - av) * 0.4);
          n.mat.emissive.setRGB(0.1 + av * 0.36, 0.22 + av * 0.5, 0.2);
          n.mat.emissiveIntensity = 0.2 + av * 0.9;
          n.mesh.scale.setScalar(0.86 + av * 0.26);
        });

        const outA = st.fwd.aO;
        const targetMatch = Math.abs(st.activeSample.y - outA) < 0.2;
        const outCol = targetMatch ? '#76b900' : '#f43f5e';
        outNeuron.mat.color.set(outCol);
        outNeuron.mat.emissive.set(outCol);
        outNeuron.mat.emissiveIntensity = 0.35 + outA * 0.85;
        outNeuron.ringMat.color.set(outCol);
        outNeuron.mesh.scale.setScalar(0.92 + outA * 0.26);

        // Update all 9 Weight Cylinders + Causal Pulses
        synapses.forEach((syn) => {
          const w = syn.layer === 'ih' ? st.net.wIH[syn.iIdx][syn.jIdx] : st.net.wHO[syn.iIdx];
          const thick = 0.025 + Math.min(0.16, Math.abs(w) * 0.024);
          syn.cyl.scale.set(thick, 1.0, thick);
          const col = w >= 0 ? '#76b900' : '#f43f5e';
          syn.mat.color.set(col);
          syn.mat.emissive.set(col);
          syn.mat.emissiveIntensity = Math.min(1.1, 0.18 + Math.abs(w) * 0.14);

          // Causal directional pulse orbs (Left->Right for Forward, Right->Left for Backprop!)
          if (animT < 1.0) {
            if (animDir === 'forward') {
              if (syn.layer === 'ih' && animT <= 0.5) {
                syn.orb.visible = true;
                syn.orb.position.lerpVectors(syn.from, syn.to, animT * 2.0);
                syn.orbMat.emissive.set('#38bdf8');
              } else if (syn.layer === 'ho' && animT > 0.5) {
                syn.orb.visible = true;
                syn.orb.position.lerpVectors(syn.from, syn.to, (animT - 0.5) * 2.0);
                syn.orbMat.emissive.set('#76b900');
              } else {
                syn.orb.visible = false;
              }
            } else {
              // Backprop Right -> Left!
              if (syn.layer === 'ho' && animT <= 0.5) {
                syn.orb.visible = true;
                syn.orb.position.lerpVectors(syn.to, syn.from, animT * 2.0);
                syn.orbMat.emissive.set('#f43f5e');
              } else if (syn.layer === 'ih' && animT > 0.5) {
                syn.orb.visible = true;
                syn.orb.position.lerpVectors(syn.to, syn.from, (animT - 0.5) * 2.0);
                syn.orbMat.emissive.set('#eab308');
              } else {
                syn.orb.visible = false;
              }
            }
          } else {
            syn.orb.visible = false;
          }
        });

        // Update 3D MSE History Rack
        histBars.forEach((hb, k) => {
          if (k < st.mseHistory.length) {
            const val = st.mseHistory[k];
            hb.mesh.visible = true;
            const th = Math.max(0.08, Math.min(3.4, val * 16.0));
            hb.mesh.scale.y += (th - hb.mesh.scale.y) * 0.2;
            const col = val < 0.015 ? '#76b900' : val < 0.08 ? '#eab308' : '#f43f5e';
            hb.mat.color.set(col);
            hb.mat.emissive.set(col);
          } else {
            hb.mesh.visible = false;
          }
        });

        return [
          { x: -4.8, y: 4.3, z: 0, text: `x1 = ${st.activeSample.x[0]}`, color: '#38bdf8' },
          { x: -4.8, y: 2.0, z: 0, text: `x2 = ${st.activeSample.x[1]}`, color: '#38bdf8' },
          { x: 0.0, y: 5.0, z: -0.35, text: `h1 = ${st.fwd.aH[0].toFixed(2)} (wO:${st.net.wHO[0].toFixed(1)})`, color: '#76b900' },
          { x: 0.0, y: 3.15, z: 0.35, text: `h2 = ${st.fwd.aH[1].toFixed(2)} (wO:${st.net.wHO[1].toFixed(1)})`, color: '#76b900' },
          { x: 0.0, y: 1.3, z: -0.35, text: `h3 = ${st.fwd.aH[2].toFixed(2)} (wO:${st.net.wHO[2].toFixed(1)})`, color: '#76b900' },
          {
            x: 4.8,
            y: 3.25,
            z: 0,
            text: `OUT ŷ = ${outA.toFixed(3)} (Target y = ${st.activeSample.y})`,
            color: targetMatch ? '#76b900' : '#f43f5e',
            textColor: '#ffffff',
          },
          { x: 0.0, y: 2.8, z: -3.8, text: `MSE HISTORY // EP ${st.epoch} · LOSS ${st.mse.toFixed(4)}`, color: '#eab308' },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch20-1"
        setupScene={setupScene}
        simState={{ net, activeSample, fwd, mse, epoch, mseHistory, pulseState }}
        statusBadge={`MOD 20.1 // 3D MLP (2-3-1) + REAL BACKPROPAGATION [${task}]`}
        telemetry={[
          { label: 'TASK / EPOCH', value: `${task} · EP ${epoch}`, color: '#38bdf8' },
          { label: 'MSE LOSS', value: mse.toFixed(5), color: mse < 0.015 ? '#76b900' : '#f43f5e' },
          { label: 'OUTPUT ŷ / TARGET y', value: `${fwd.aO.toFixed(3)} / ${activeSample.y}`, color: Math.abs(activeSample.y - fwd.aO) < 0.2 ? '#76b900' : '#eab308' },
          { label: 'OUTPUT DELTA δ_o', value: sampleGrad.dO.toFixed(4), color: '#a78bfa' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 20.1 // AIMA SECTION 20.5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 20.25 [PP. 736–747]</span>
          </div>
          <h2 className="slide-h1">Mạng Nơ-ron Đa lớp (MLP) & Backpropagation 3D Thực tế</h2>
          <p className="slide-lead">
            Độ dày và màu các trục trọng số 3D (<strong>Xanh = Dương</strong>, <strong>Đỏ = Âm</strong>) cập nhật trực tiếp theo công thức lan truyền ngược thực tế. Perceptron đơn lớp không tách được <strong>XOR</strong>, nhưng mạng 2-3-1 học chính xác!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN HÀM LOGIC (TRUTH TABLE)</span>
            <span className="mono">2-3-1 SIGMOID</span>
          </div>
          <div className="mode-grid">
            {['XOR', 'AND', 'OR'].map((t) => (
              <button
                key={t}
                type="button"
                className={`mode-btn ${task === t ? 'active' : ''}`}
                onClick={() => handleReset(t)}
              >
                <span className="mono">{t} {t === 'XOR' ? '(Non-linear)' : '(Linear)'}</span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // CHỌN ĐẦU VÀO & BẮN XUNG FORWARD PASS</span>
          </div>
          <div className="mode-grid">
            {dataset.map((row, idx) => {
              const pred = forwardMLP(net, row.x).aO;
              const ok = Math.abs(row.y - pred) < 0.2;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`mode-btn cyan ${sampleIdx === idx ? 'active' : ''}`}
                  style={{ padding: '5px 8px', fontSize: 11 }}
                  onClick={() => triggerForward(idx)}
                >
                  <span className="mono">
                    [{row.x[0]},{row.x[1]}]→{row.y} (ŷ={pred.toFixed(2)} {ok ? 'OK' : 'ERR'})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="ctrl-title" style={{ marginTop: 2 }}>
            <span>03 // LEARNING RATE (α / η)</span>
            <span className="mono">η = {lr.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.3}
            max={3.0}
            step={0.1}
            value={lr}
            onChange={(e) => setLr(Number(e.target.value))}
            className="range-control"
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <nve-button size="sm" container="flat" onClick={() => triggerForward(sampleIdx)}>
              FORWARD PASS
            </nve-button>
            <nve-button interaction="emphasis" size="sm" onClick={() => handleTrain(1)}>
              BACKPROP +1 EPOCH
            </nve-button>
            <nve-button interaction="emphasis" size="sm" onClick={() => handleTrain(100)}>
              TRAIN +100 EPOCHS
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => handleReset(task)}>
              RESET WEIGHTS
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${mse < 0.015 ? 'green' : 'cyan'}`}>
          <strong className="mono">LIVE BACKPROP EQUATIONS // </strong>
          Err = y − ŷ = {sampleGrad.err.toFixed(3)} · δ_out = Err·ŷ(1−ŷ) = {sampleGrad.dO.toFixed(4)} · δ_hid = [{sampleGrad.dH.map((d) => d.toFixed(3)).join(', ')}]. Cập nhật: W ← W + η·δ·a_prev.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // AIMA SEC 20.5 [TR. 737–746]: </strong>
          (1) Bias weight W₀ nối với đầu vào cố định <strong>a₀ = −1</strong>. (2) Hàm kích hoạt bắt buộc phải <strong>phi tuyến</strong>, nếu không mạng đa lớp sụp về hàm tuyến tính. (3) Chỉ cần <strong>1 lớp ẩn đủ lớn</strong> để xấp xỉ mọi hàm liên tục; <strong>2 lớp ẩn</strong> cho cả hàm gián đoạn. (4) Mỗi <strong>epoch</strong> là một lượt đi qua toàn bộ tập huấn luyện.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 20.2 — BỀ MẶT HÀM MẤT MÁT 3D: GRADIENT DESCENT & LEARNING RATE
// ============================================================================
const LOSS_A = 0.55; // Gentle valley axis (w1)
const LOSS_B = 2.0;  // Steep valley axis (w2) -> exact critical η = 2 / LOSS_B = 1.00!

function evalLossSurface(w1, w2, activation) {
  const smooth = 0.5 * (LOSS_A * w1 * w1 + LOSS_B * w2 * w2);
  if (activation === 'step') {
    // Stepped zero-gradient plateau surface representing non-differentiable Threshold/Step unit
    return Math.floor(smooth * 0.75) / 0.75 + 0.35;
  }
  return smooth;
}

function evalLossGrad(w1, w2, activation) {
  if (activation === 'step') {
    // Derivative of Step/Threshold function g'(in) = 0 everywhere on flat terraces!
    return { g1: 0, g2: 0 };
  }
  return { g1: LOSS_A * w1, g2: LOSS_B * w2 };
}

const GD_START = { w1: -2.55, w2: 1.75 };
const MAX_TRAIL = 50;

function Lesson20_2() {
  const [activation, setActivation] = useState('sigmoid'); // 'sigmoid' | 'step'
  const [lr, setLr] = useState(0.25);
  const [history, setHistory] = useState([GD_START]);
  const [runLeft, setRunLeft] = useState(0);

  const cur = history[history.length - 1];
  const curLoss = evalLossSurface(cur.w1, cur.w2, activation);
  const grad = evalLossGrad(cur.w1, cur.w2, activation);
  const gradNorm = Math.hypot(grad.g1, grad.g2);

  const diverged = Math.abs(cur.w1) > 4.2 || Math.abs(cur.w2) > 4.2;
  const converged = activation === 'sigmoid' && curLoss < 0.015;

  const regimeLabel =
    activation === 'step'
      ? 'ZERO GRADIENT (STUCK ON PLATEAU)'
      : diverged
      ? 'DIVERGED (EXPLODED!)'
      : converged
      ? 'CONVERGED AT MINIMUM'
      : lr >= 1.0
      ? 'UNSTABLE / DIVERGING (η ≥ 1.0)'
      : lr >= 0.65
      ? 'OSCILLATING (ZIG-ZAG)'
      : lr <= 0.06
      ? 'TOO SLOW (TINY STEPS)'
      : 'OPTIMAL DESCENT';

  const stepOnce = useCallback(() => {
    setHistory((prev) => {
      const last = prev[prev.length - 1];
      if (Math.abs(last.w1) > 5.0 || Math.abs(last.w2) > 5.0) return prev;
      const { g1, g2 } = evalLossGrad(last.w1, last.w2, activation);
      const nextW1 = last.w1 - lr * g1;
      const nextW2 = last.w2 - lr * g2;
      return [...prev, { w1: nextW1, w2: nextW2 }].slice(-MAX_TRAIL);
    });
  }, [activation, lr]);

  useEffect(() => {
    if (runLeft <= 0) return;
    if (diverged || converged) {
      setRunLeft(0);
      return;
    }
    const id = setTimeout(() => {
      stepOnce();
      setRunLeft((n) => n - 1);
    }, 240);
    return () => clearTimeout(id);
  }, [runLeft, diverged, converged, stepOnce]);

  const handleReset = (nextAct = activation, nextLr = lr) => {
    setRunLeft(0);
    setActivation(nextAct);
    setLr(nextLr);
    setHistory([GD_START]);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 40, 40);

    // Pre-allocated 3D Loss Surface Geometry (36x36 grid, w1,w2 in [-3.2, 3.2])
    const surfaceGeo = new THREE.PlaneGeometry(8.0, 8.0, 36, 36);
    surfaceGeo.rotateX(-Math.PI / 2);
    const posAttr = surfaceGeo.attributes.position;
    const colorArr = new Float32Array(posAttr.count * 3);
    const colorAttr = new THREE.BufferAttribute(colorArr, 3);
    surfaceGeo.setAttribute('color', colorAttr);

    const surfaceMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
    group.add(surfaceMesh);

    const wireMat = new THREE.MeshBasicMaterial({
      color: '#94a3b8',
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });
    const wireMesh = new THREE.Mesh(surfaceGeo, wireMat);
    wireMesh.position.y = 0.015;
    group.add(wireMesh);

    // Global Minimum Beacon Ring at (0, 0)
    const minRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.055, 10, 28),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 1.4 })
    );
    minRing.rotation.x = Math.PI / 2;
    minRing.position.set(0, 0.12, 0);
    group.add(minRing);

    // Glowing Weight Ball
    const ballMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#38bdf8',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 22), ballMat);
    ball.castShadow = true;
    group.add(ball);

    // Pre-allocated Trajectory Trail Line + Node Dots
    const trailBuf = new Float32Array(MAX_TRAIL * 3);
    const trailGeo = new THREE.BufferGeometry();
    const trailPosAttr = new THREE.BufferAttribute(trailBuf, 3);
    trailGeo.setAttribute('position', trailPosAttr);
    trailGeo.setDrawRange(0, 1);
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: '#eab308' })
    );
    group.add(trailLine);

    const dotGeo = new THREE.SphereGeometry(0.1, 10, 10);
    const dotMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#eab308',
      emissiveIntensity: 0.9,
    });
    const trailDots = [];
    for (let i = 0; i < MAX_TRAIL; i++) {
      const d = new THREE.Mesh(dotGeo, dotMat);
      d.visible = false;
      group.add(d);
      trailDots.push(d);
    }

    // Pre-allocated Gradient Step Direction Arrow (-η ∇L)
    const arrowGroup = new THREE.Group();
    const arrowMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 1.2,
    });
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.0, 10), arrowMat);
    arrowShaft.position.y = 0.5;
    arrowGroup.add(arrowShaft);
    const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 12), arrowMat);
    arrowHead.position.y = 1.15;
    arrowGroup.add(arrowHead);
    group.add(arrowGroup);

    // Pre-allocated helper math objects (ZERO allocations inside update!)
    const tmpFrom = new THREE.Vector3();
    const tmpTo = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const unitUp = new THREE.Vector3(0, 1, 0);
    let lastAct = null;

    const mapWToScene = (w1, w2, act) => {
      const cw1 = Math.max(-3.2, Math.min(3.2, w1));
      const cw2 = Math.max(-3.2, Math.min(3.2, w2));
      const sx = cw1 / 0.8;
      const sz = cw2 / 0.8;
      const loss = evalLossSurface(cw1, cw2, act);
      const sy = Math.min(5.6, loss * 0.44);
      return { sx, sy, sz };
    };

    const rebuildSurface = (act) => {
      for (let i = 0; i < posAttr.count; i++) {
        const sx = posAttr.getX(i);
        const sz = posAttr.getZ(i);
        const w1 = sx * 0.8;
        const w2 = sz * 0.8;
        const loss = evalLossSurface(w1, w2, act);
        const sy = Math.min(5.6, loss * 0.44);
        posAttr.setY(i, sy);

        const t = Math.min(1.0, sy / 4.8);
        // Deep cyan-emerald at valley bottom -> amber mid-slope -> rose/crimson high rim
        const r = t < 0.5 ? 0.08 + t * 1.45 : 0.8 + (t - 0.5) * 0.35;
        const g = t < 0.5 ? 0.48 + t * 0.45 : 0.7 - (t - 0.5) * 1.05;
        const b = t < 0.5 ? 0.42 - t * 0.55 : 0.14 + (t - 0.5) * 0.32;
        colorAttr.setXYZ(i, r, g, b);
      }
      posAttr.needsUpdate = true;
      colorAttr.needsUpdate = true;
      surfaceGeo.computeVertexNormals();
    };

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // 3D LOSS BOWL', pos: [7.8, 7.2, 9.6], lookAt: [0, 1.5, 0] },
        { id: 'valley', label: 'CAM 02 // STEEP AXIS (w2)', pos: [9.8, 4.8, 1.2], lookAt: [0, 1.6, 0] },
        { id: 'top', label: 'CAM 03 // CONTOUR TOP', pos: [0, 13.5, 2.2], lookAt: [0, 0.5, 0] },
      ],
      update: (dt, elapsed, st) => {
        if (st.activation !== lastAct) {
          rebuildSurface(st.activation);
          lastAct = st.activation;
        }

        // Position trail dots & polyline
        const hist = st.history;
        for (let i = 0; i < MAX_TRAIL; i++) {
          if (i < hist.length) {
            const p = mapWToScene(hist[i].w1, hist[i].w2, st.activation);
            trailPosAttr.setXYZ(i, p.sx, p.sy + 0.14, p.sz);
            trailDots[i].position.set(p.sx, p.sy + 0.14, p.sz);
            trailDots[i].visible = i < hist.length - 1;
          } else {
            trailDots[i].visible = false;
          }
        }
        trailPosAttr.needsUpdate = true;
        trailGeo.setDrawRange(0, hist.length);

        // Smoothly glide weight ball to current step
        const latest = hist[hist.length - 1];
        const bp = mapWToScene(latest.w1, latest.w2, st.activation);
        ball.position.x += (bp.sx - ball.position.x) * 0.25;
        ball.position.y += (bp.sy + 0.3 - ball.position.y) * 0.25;
        ball.position.z += (bp.sz - ball.position.z) * 0.25;

        const ballCol =
          st.activation === 'step'
            ? '#f43f5e'
            : st.diverged
            ? '#f43f5e'
            : st.converged
            ? '#76b900'
            : st.lr >= 0.65
            ? '#eab308'
            : '#38bdf8';
        ballMat.emissive.set(ballCol);

        // Gradient step vector arrow
        const g = evalLossGrad(latest.w1, latest.w2, st.activation);
        const stepDx = -st.lr * g.g1;
        const stepDz = -st.lr * g.g2;
        const stepMag = Math.hypot(stepDx, stepDz);
        if (stepMag > 0.04 && !st.diverged) {
          arrowGroup.visible = true;
          const np = mapWToScene(latest.w1 + stepDx, latest.w2 + stepDz, st.activation);
          tmpFrom.set(bp.sx, bp.sy + 0.34, bp.sz);
          tmpTo.set(np.sx, np.sy + 0.34, np.sz);
          tmpDir.subVectors(tmpTo, tmpFrom);
          const dLen = Math.min(2.6, tmpDir.length());
          if (dLen > 0.08) {
            arrowGroup.position.copy(tmpFrom);
            arrowGroup.quaternion.setFromUnitVectors(unitUp, tmpDir.normalize());
            arrowShaft.scale.y = Math.max(0.2, dLen - 0.32);
            arrowShaft.position.y = arrowShaft.scale.y * 0.5;
            arrowHead.position.y = arrowShaft.scale.y + 0.16;
            arrowMat.color.set(ballCol);
            arrowMat.emissive.set(ballCol);
          } else {
            arrowGroup.visible = false;
          }
        } else {
          arrowGroup.visible = false;
        }

        minRing.position.y = st.activation === 'step' ? 0.42 : 0.08;

        return [
          {
            x: ball.position.x,
            y: ball.position.y + 0.65,
            z: ball.position.z,
            text:
              st.activation === 'step'
                ? `STUCK! ∇L = 0 [STEP PLATEAU]`
                : `w=(${latest.w1.toFixed(2)}, ${latest.w2.toFixed(2)}) · L=${st.curLoss.toFixed(2)}`,
            color: ballCol,
            textColor: '#ffffff',
          },
          { x: 0, y: 0.72, z: 0, text: 'GLOBAL MIN (0, 0)', color: '#76b900' },
          { x: 4.1, y: 2.0, z: 0, text: 'AXIS w1 (GENTLE)', color: '#38bdf8' },
          { x: 0, y: 3.4, z: 4.1, text: 'AXIS w2 (STEEP)', color: '#eab308' },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch20-2"
        setupScene={setupScene}
        simState={{ activation, lr, history, curLoss, diverged, converged }}
        statusBadge="MOD 20.2 // 3D LOSS SURFACE & GRADIENT DESCENT STABILITY"
        telemetry={[
          { label: 'STEP / REGIME', value: `#${history.length - 1} · ${regimeLabel}`, color: diverged || activation === 'step' ? '#f43f5e' : converged ? '#76b900' : '#eab308' },
          { label: 'LEARNING RATE η', value: lr.toFixed(2), color: '#38bdf8' },
          { label: 'LOSS L(w1, w2)', value: diverged ? 'OVERFLOW' : curLoss.toFixed(4), color: converged ? '#76b900' : '#f8fafc' },
          { label: 'GRADIENT |∇L|', value: gradNorm.toFixed(4), color: gradNorm === 0 ? '#f43f5e' : '#76b900' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 20.2 // WEIGHT-SPACE OPTIMIZATION</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>AIMA SEC 20.5 [PP. 737–742]</span>
          </div>
          <h2 className="slide-h1">Bề mặt Hàm Mất mát 3D: Gradient Descent & Learning Rate</h2>
          <p className="slide-lead">
            Học mạng nơ-ron là tìm kiếm trong <strong>không gian trọng số (weight space)</strong> để tối thiểu hóa sai số <code>L(w)</code>. Thử bốn chế độ tốc độ học <code>η</code> và so sánh hàm kích hoạt <strong>Sigmoid</strong> (khả vi mượt) với <strong>Step</strong> (đạo hàm bằng 0)!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN HÀM KÍCH HOẠT (ACTIVATION SURFACE)</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${activation === 'sigmoid' ? 'active' : ''}`}
              onClick={() => handleReset('sigmoid', lr)}
            >
              <span>Sigmoid (Khả vi mượt: g&apos; = g(1−g))</span>
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${activation === 'step' ? 'active' : ''}`}
              onClick={() => handleReset('step', lr)}
            >
              <span>Step / Threshold (Bậc thang: g&apos; = 0)</span>
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // CHỌN TỐC ĐỘ HỌC (LEARNING RATE η)</span>
            <span className="mono">η = {lr.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.02}
            max={1.2}
            step={0.01}
            value={lr}
            onChange={(e) => setLr(Number(e.target.value))}
            className="range-control"
          />

          <div className="mode-grid">
            {[
              { v: 0.03, label: '0.03 (Quá chậm)' },
              { v: 0.25, label: '0.25 (Tối ưu)' },
              { v: 0.95, label: '0.95 (Dao động)' },
              { v: 1.12, label: '1.12 (Phân kỳ)' },
            ].map((p) => (
              <button
                key={p.v}
                type="button"
                className={`mode-btn cyan ${Math.abs(lr - p.v) < 0.005 ? 'active' : ''}`}
                style={{ padding: '5px 8px', fontSize: 11 }}
                onClick={() => handleReset('sigmoid', p.v)}
              >
                <span className="mono">η={p.label}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <nve-button interaction="emphasis" size="sm" onClick={() => { setRunLeft(0); stepOnce(); }}>
              GD STEP +1
            </nve-button>
            <nve-button interaction="emphasis" size="sm" onClick={() => setRunLeft(15)}>
              RUN 15 STEPS
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => handleReset(activation, lr)}>
              RESET BALL
            </nve-button>
          </div>
        </div>

        <div
          className={`info-card ${
            activation === 'step' || diverged ? 'rose' : converged ? 'green' : lr >= 0.65 ? 'amber' : 'cyan'
          }`}
        >
          <strong className="mono">TRACE // {regimeLabel}: </strong>
          {activation === 'step'
            ? 'Hàm Step phẳng trên mọi bậc thang nên đạo hàm g\'(in) = 0 khắp nơi (không xác định tại vách đứng). Công thức w ← w − η·∇L trả về Δw = 0 → quả cầu đứng yên bất động dù bấm GD STEP!'
            : diverged
            ? `Với η = ${lr.toFixed(2)} ≥ 2/b (ngưỡng ổn định = 1.00), hệ số nhân dọc trục dốc (1 − 2η) có trị tuyệt đối lớn hơn 1 → bước nhảy vượt qua đáy thung lũng và văng ra vô cực!`
            : lr >= 0.65
            ? `Với η = ${lr.toFixed(2)}, hệ số dọc trục w2 mang dấu âm (−0.90 ở η=0.95) khiến quả cầu bật qua lại zig-zag liên tục hai bên sườn dốc trước khi tụ về đáy.`
            : lr <= 0.06
            ? `Với η = ${lr.toFixed(2)}, mỗi bước dịch chuyển quá nhỏ → hội tụ cực kỳ chậm dù bề mặt hoàn toàn lồi.`
            : `Tốc độ học η = ${lr.toFixed(2)} nằm trong vùng tối ưu: w_new = w − η·∇L tiến thẳng và hội tụ mượt về cực tiểu toàn cục (0, 0).`}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // VÌ SAO DÙNG SIGMOID & OVERFITTING: </strong>
          Hàm <strong>Sigmoid</strong> <code>g(x) = 1/(1+e⁻ˣ)</code> khả vi tại mọi điểm với đạo hàm gọn <code>g&apos; = g(1−g)</code>, giúp tính gradient chính xác cho Gradient Descent và Backpropagation. Trong thực tế mạng đa lớp có nhiều <strong>cực tiểu cục bộ (local minima)</strong> và dễ <strong>overfitting</strong> khi quá nhiều nơ-ron ẩn (khắc phục bằng <strong>cross-validation</strong> hoặc giữ trọng số nhỏ).
        </div>
      </div>
    </div>
  );
}

export const CH10_20_LESSONS = [
  { id: 'ch10-1', chapter: 10, code: '10.1', title: 'Mạng Ngữ nghĩa (Semantic Networks) & Kế thừa Ngoại lệ', Component: Lesson10_1 },
  { id: 'ch13-1', chapter: 10, code: '13.1', title: 'Xác suất, Định lý Bayes & Mạng Bayes 3D (Alarm / Cavity)', Component: Lesson13_1 },
  { id: 'ch14-1', chapter: 10, code: '14.1', title: 'Certainty Factor (MYCIN) & Hệ Suy diễn Mờ (Fuzzy Logic)', Component: Lesson14_1 },
  { id: 'ch20-1', chapter: 10, code: '20.1', title: 'Mạng Nơ-ron Đa lớp (MLP) & Backpropagation 3D Thực tế', Component: Lesson20_1 },
  { id: 'ch20-2', chapter: 10, code: '20.2', title: 'Bề mặt Hàm Mất mát 3D: Gradient Descent & Learning Rate', Component: Lesson20_2 },
];
