import React, { useState, useEffect, useCallback } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import {
  addCyberGrid,
  build3DCar,
  build3DTruck,
  build3DMotorbike,
  build3DVacuumBot,
} from './sceneHelpers.js';

// ============================================================================
// LESSON 2.1 — AGENT = ARCHITECTURE + PROGRAM & FUNCTION vs PROGRAM (FIG 2.1)
// TRUE CAUSAL 3-PHASE HARDWARE BUS SIMULATION
// ============================================================================
function Lesson2_1() {
  const [programType, setProgramType] = useState('stateless'); // 'stateless' | 'stateful'
  const [world, setWorld] = useState({
    rigLoc: 'A',
    dirtA: true,
    dirtB: true,
  });
  const [mem, setMem] = useState({ A: '?', B: '?' });
  const [history, setHistory] = useState([]);
  const [bus, setBus] = useState({
    phase: 'idle', // 'idle' | 'sensing' | 'computing' | 'actuating'
    progress: 0,
    percept: 'STANDBY',
    action: 'STANDBY',
    overrideNote: '',
  });
  const [trace, setTrace] = useState(
    'Hệ thống đang chờ lệnh. Bấm "ĐỌC SENSOR & CHẠY 1 CHU KỲ" hoặc chủ động đổ bụi vào Ô A / Ô B trên mô hình 3D.'
  );

  // Trigger one genuine hardware perception -> program computation -> physical actuation cycle
  const triggerCycle = (forcedStatus = null) => {
    if (bus.phase !== 'idle') return;

    const loc = world.rigLoc;
    const realDirty = loc === 'A' ? world.dirtA : world.dirtB;
    const sensedDirty = forcedStatus !== null ? forcedStatus === 'Dirty' : realDirty;
    const perceptStr = `[${loc}, ${sensedDirty ? 'Dirty' : 'Clean'}]`;

    const nextMem = {
      ...mem,
      [loc]: sensedDirty ? 'Dirty' : 'Clean',
    };

    let chosenAction = 'NO_OP';
    if (sensedDirty) {
      chosenAction = 'SUCK';
    } else if (programType === 'stateful' && nextMem.A === 'Clean' && nextMem.B === 'Clean') {
      chosenAction = 'NO_OP';
    } else {
      chosenAction = loc === 'A' ? 'MOVE_B' : 'MOVE_A';
    }

    setBus({
      phase: 'sensing',
      progress: 0,
      percept: perceptStr,
      action: chosenAction,
      nextMem,
      forcedStatus,
    });
    setTrace(
      forcedStatus
        ? `PHASE 1/3 [SENSOR BUS]: Cưỡng bức tín hiệu Sensor = ${perceptStr} truyền từ đầu đọc về Agent Program...`
        : `PHASE 1/3 [SENSOR BUS]: Đầu đọc quét bề mặt Ô ${loc} -> phát hiện ${perceptStr}, đang truyền xung về Agent Program...`
    );
  };

  useEffect(() => {
    if (bus.phase === 'idle') return;

    const id = setTimeout(() => {
      const nextP = Math.round((bus.progress + 0.08) * 100) / 100;

      if (bus.phase === 'sensing') {
        if (nextP >= 1) {
          setHistory((h) => [...h, { p: bus.percept, act: bus.action }].slice(-7));
          setMem(bus.nextMem);
          setBus((b) => ({ ...b, phase: 'computing', progress: 0 }));
          setTrace(
            programType === 'stateful'
              ? `PHASE 2/3 [AGENT PROGRAM]: Nhận Percept hiện tại ${bus.percept}, cập nhật thanh ghi nhớ [A=${bus.nextMem.A}, B=${bus.nextMem.B}] -> quyết định lệnh ${bus.action}.`
              : `PHASE 2/3 [AGENT PROGRAM]: Chỉ nhận 1 Percept hiện tại ${bus.percept} (không lưu lịch sử) -> khớp luật xuất lệnh ${bus.action}.`
          );
        } else {
          setBus((b) => ({ ...b, progress: nextP }));
        }
        return;
      }

      if (bus.phase === 'computing') {
        if (nextP >= 0.72) {
          setBus((b) => ({ ...b, phase: 'actuating', progress: 0 }));
          setTrace(
            `PHASE 3/3 [ACTUATOR BUS]: Xuất xung điều khiển ${bus.action} từ Architecture ra cơ cấu chấp hành vật lý...`
          );
        } else {
          setBus((b) => ({ ...b, progress: nextP }));
        }
        return;
      }

      if (bus.phase === 'actuating') {
        if (nextP >= 1) {
          // Physically mutate the 3D environment based on the actuator command!
          setWorld((prev) => {
            if (bus.action === 'SUCK') {
              return prev.rigLoc === 'A' ? { ...prev, dirtA: false } : { ...prev, dirtB: false };
            }
            if (bus.action === 'MOVE_B') {
              return { ...prev, rigLoc: 'B' };
            }
            if (bus.action === 'MOVE_A') {
              return { ...prev, rigLoc: 'A' };
            }
            return prev;
          });

          setMem((prevM) => {
            if (bus.action === 'SUCK') {
              return { ...prevM, [world.rigLoc]: 'Clean' };
            }
            return prevM;
          });

          const wasDrySuck =
            bus.action === 'SUCK' &&
            ((world.rigLoc === 'A' && !world.dirtA) || (world.rigLoc === 'B' && !world.dirtB));

          setTrace(
            wasDrySuck
              ? `HOÀN TẤT CHU KỲ: Cơ cấu hút kích hoạt trên nền Ô ${world.rigLoc} vốn đã sạch (do Sensor gửi Percept giả lập [Dirty]). Agent chỉ hành động theo Percept!`
              : bus.action === 'SUCK'
              ? `HOÀN TẤT CHU KỲ: Đã hút sạch bụi vật lý tại Ô ${world.rigLoc}. Lần quét Sensor kế tiếp tại Ô ${world.rigLoc} sẽ đọc trạng thái mới [Clean].`
              : bus.action === 'NO_OP'
              ? `HOÀN TẤT CHU KỲ: Nhờ thanh ghi nhớ biết cả 2 ô đã sạch, Program phát lệnh NO_OP giữ nguyên cơ cấu, không tốn năng lượng di chuyển.`
              : `HOÀN TẤT CHU KỲ: Gantry đã dịch chuyển đầu đọc/hút sang ${bus.action === 'MOVE_B' ? 'Ô B' : 'Ô A'}.`
          );
          setBus((b) => ({ ...b, phase: 'idle', progress: 0 }));
        } else {
          setBus((b) => ({ ...b, progress: nextP }));
        }
      }
    }, 34);

    return () => clearTimeout(id);
  }, [bus, programType, world]);

  const resetAll = (nextType = programType) => {
    setProgramType(nextType);
    setWorld({ rigLoc: 'A', dirtA: true, dirtB: true });
    setMem({ A: '?', B: '?' });
    setHistory([]);
    setBus({ phase: 'idle', progress: 0, percept: 'STANDBY', action: 'STANDBY' });
    setTrace('Đã đặt lại môi trường vật lý (Ô A bẩn, Ô B bẩn, đầu đọc tại Ô A) và xóa tháp lịch sử P*.');
  };

  const toggleDirt = (zone) => {
    if (bus.phase !== 'idle') return;
    setWorld((w) => {
      const key = zone === 'A' ? 'dirtA' : 'dirtB';
      const nextVal = !w[key];
      setTrace(`MÔI TRƯỜNG BIẾN ĐỔI: Đã ${nextVal ? 'đổ thêm bụi vào' : 'làm sạch'} Ô ${zone}. Bấm đọc Sensor để Agent phản ứng.`);
      return { ...w, [key]: nextVal };
    });
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // 1. Physical Environment Platform on Right (x = 4.1, Zone A at z = -1.35, Zone B at z = +1.35)
    const envBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.24, 5.6),
      new THREE.MeshStandardMaterial({ color: '#131a24', roughness: 0.75 })
    );
    envBase.position.set(4.1, 0.12, 0);
    envBase.receiveShadow = true;
    group.add(envBase);

    const makeZonePad = (zPos) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.14, 2.3),
        new THREE.MeshStandardMaterial({ color: '#2b2318', roughness: 0.65 })
      );
      pad.position.set(4.1, 0.31, zPos);
      pad.receiveShadow = true;
      group.add(pad);

      const dirtCluster = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.62;
        const chunk = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.19),
          new THREE.MeshStandardMaterial({
            color: '#d97706',
            emissive: '#92400e',
            emissiveIntensity: 0.35,
            roughness: 0.85,
          })
        );
        chunk.position.set(4.1 + Math.cos(ang) * r, 0.5, zPos + Math.sin(ang) * (r * 0.75));
        chunk.castShadow = true;
        dirtCluster.add(chunk);
      }
      group.add(dirtCluster);
      return { pad, dirtCluster };
    };

    const zoneA = makeZonePad(-1.38);
    const zoneB = makeZonePad(1.38);

    // Gantry Rail & Physical Sensor/Vacuum Head moving between Zone A and Zone B
    const gantryPost1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 2.9, 0.22),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 })
    );
    gantryPost1.position.set(4.1, 1.45, -2.65);
    const gantryPost2 = gantryPost1.clone();
    gantryPost2.position.set(4.1, 1.45, 2.65);
    const gantryBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 5.5),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7 })
    );
    gantryBeam.position.set(4.1, 2.85, 0);
    group.add(gantryPost1, gantryPost2, gantryBeam);

    const rigHead = build3DVacuumBot(THREE, '#38bdf8');
    rigHead.scale.setScalar(0.72);
    rigHead.position.set(4.1, 1.85, -1.38);
    group.add(rigHead);

    // Scan / Suction vertical beam under Rig Head (only visible during active sensing or sucking!)
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.95, 1.45, 20, 1, true), beamMat);
    beamCone.position.set(4.1, 1.12, -1.38);
    group.add(beamCone);

    // 2. Hardware Bus Rails connecting Environment <-> Architecture/Program
    const sensorRail = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: '#164e63', emissive: '#0891b2', emissiveIntensity: 0.35 })
    );
    sensorRail.position.set(0.85, 2.35, -0.95);

    const actuatorRail = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: '#78350f', emissive: '#b45309', emissiveIntensity: 0.35 })
    );
    actuatorRail.position.set(0.85, 1.45, 0.95);
    group.add(sensorRail, actuatorRail);

    // Sensor & Actuator Port Modules
    const sensorPort = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.75),
      new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#38bdf8', emissiveIntensity: 0.3 })
    );
    sensorPort.position.set(1.5, 2.35, -0.95);

    const actuatorPort = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.75),
      new THREE.MeshStandardMaterial({ color: '#d97706', emissive: '#f59e0b', emissiveIntensity: 0.3 })
    );
    actuatorPort.position.set(1.5, 1.45, 0.95);
    group.add(sensorPort, actuatorPort);

    // Discrete Causal Signal Packets (HIDDEN when idle — only travel when an actual event fires!)
    const perceptPacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.32),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.5 })
    );
    perceptPacket.visible = false;

    const actionPacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.32),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.5 })
    );
    actionPacket.visible = false;
    group.add(perceptPacket, actionPacket);

    // 3. Architecture Slab (Hardware/Runtime) + Agent Program Core (Code) at x = -2.3
    const archSlab = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.85, 3.6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.28 })
    );
    archSlab.position.set(-2.3, 0.48, 0);
    archSlab.castShadow = true;
    group.add(archSlab);

    const progCoreMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.3,
    });
    const progCore = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.65, 2.0), progCoreMat);
    progCore.position.set(-2.3, 1.75, 0);
    progCore.castShadow = true;
    group.add(progCore);

    // Optional Internal State Memory Register sitting next to Program (visible in Stateful mode)
    const memBlock = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.5, 0.8),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.65 })
    );
    memBlock.position.set(-2.3, 2.88, 0);
    group.add(memBlock);

    // 4. Abstract P* Percept History Tower on far left (x = -5.5) representing Agent Function input P*
    const stackBlocks = [];
    for (let i = 0; i < 7; i++) {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.28, 0.9),
        new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#6d28d9', emissiveIntensity: 0.55 })
      );
      blk.position.set(-5.5, 0.22 + i * 0.36, 0);
      blk.visible = false;
      group.add(blk);
      stackBlocks.push(blk);
    }

    return {
      cameras: [
        { id: 'iso', label: '01 // SƠ ĐỒ PHẦN CỨNG 3D', pos: [-0.3, 7.2, 12.4], lookAt: [0.3, 1.6, 0] },
        { id: 'env', label: '02 // CẬN CẢNH Ô A & Ô B', pos: [7.8, 5.4, 5.8], lookAt: [3.8, 1.1, 0] },
      ],
      update: (dt, elapsed, st) => {
        // Environment physical dirt & pad colors
        zoneA.dirtCluster.visible = st.world.dirtA;
        zoneB.dirtCluster.visible = st.world.dirtB;
        zoneA.pad.material.color.set(st.world.dirtA ? '#332616' : '#13281c');
        zoneB.pad.material.color.set(st.world.dirtB ? '#332616' : '#13281c');

        // Smooth physical gantry translation when rigLoc changes (or during MOVE actuation!)
        let targetZ = st.world.rigLoc === 'A' ? -1.38 : 1.38;
        if (st.bus.phase === 'actuating') {
          if (st.bus.action === 'MOVE_B') targetZ = -1.38 + st.bus.progress * 2.76;
          if (st.bus.action === 'MOVE_A') targetZ = 1.38 - st.bus.progress * 2.76;
        }
        rigHead.position.z += (targetZ - rigHead.position.z) * 0.24;
        beamCone.position.z = rigHead.position.z;

        // Beam cone only activates causally during sensing (cyan scan) or SUCK actuation (amber vacuum)
        if (st.bus.phase === 'sensing') {
          beamMat.color.set('#38bdf8');
          beamMat.opacity = 0.38;
        } else if (st.bus.phase === 'actuating' && st.bus.action === 'SUCK') {
          beamMat.color.set('#f59e0b');
          beamMat.opacity = 0.45;
          // Shrink dirt visually as vacuum pulls it up!
          const activeCluster = st.world.rigLoc === 'A' ? zoneA.dirtCluster : zoneB.dirtCluster;
          activeCluster.scale.setScalar(Math.max(0.05, 1 - st.bus.progress));
        } else {
          beamMat.opacity = 0;
          zoneA.dirtCluster.scale.setScalar(1);
          zoneB.dirtCluster.scale.setScalar(1);
        }

        // Causal packet positions along Sensor & Actuator buses (NO fake looping!)
        if (st.bus.phase === 'sensing') {
          perceptPacket.visible = true;
          perceptPacket.position.set(3.2 - st.bus.progress * 4.7, 2.52, -0.95);
          sensorPort.material.emissiveIntensity = 1.2;
        } else {
          perceptPacket.visible = false;
          sensorPort.material.emissiveIntensity = 0.25;
        }

        if (st.bus.phase === 'computing') {
          progCoreMat.emissiveIntensity = 1.25;
          progCore.scale.setScalar(1.04);
        } else {
          progCoreMat.emissiveIntensity = 0.32;
          progCore.scale.setScalar(1.0);
        }

        if (st.bus.phase === 'actuating') {
          actionPacket.visible = true;
          actionPacket.position.set(-1.4 + st.bus.progress * 4.7, 1.62, 0.95);
          actuatorPort.material.emissiveIntensity = 1.2;
        } else {
          actionPacket.visible = false;
          actuatorPort.material.emissiveIntensity = 0.25;
        }

        memBlock.visible = st.programType === 'stateful';

        stackBlocks.forEach((blk, idx) => {
          blk.visible = idx < st.history.length;
        });

        const latest = st.history[st.history.length - 1];

        return [
          {
            x: 4.1,
            y: 3.35,
            z: 0,
            text: `ENVIRONMENT // GANTRY AT ZONE ${st.world.rigLoc}`,
            color: '#38bdf8',
          },
          {
            x: 4.1,
            y: 0.95,
            z: -1.38,
            text: `ZONE A [${st.world.dirtA ? 'DIRTY' : 'CLEAN'}]`,
            color: st.world.dirtA ? '#eab308' : '#76b900',
          },
          {
            x: 4.1,
            y: 0.95,
            z: 1.38,
            text: `ZONE B [${st.world.dirtB ? 'DIRTY' : 'CLEAN'}]`,
            color: st.world.dirtB ? '#eab308' : '#76b900',
          },
          {
            x: 1.2,
            y: 2.95,
            z: -0.95,
            text:
              st.bus.phase === 'sensing'
                ? `SENSOR BUS << TX ${st.bus.percept}`
                : `SENSORS [LAST: ${latest ? latest.p : 'NONE'}]`,
            color: '#38bdf8',
          },
          {
            x: 1.2,
            y: 1.05,
            z: 0.95,
            text:
              st.bus.phase === 'actuating'
                ? `ACTUATOR BUS >> CMD ${st.bus.action}`
                : `ACTUATORS [LAST: ${latest ? latest.act : 'NONE'}]`,
            color: '#eab308',
          },
          {
            x: -2.3,
            y: st.programType === 'stateful' ? 3.45 : 2.85,
            z: 0,
            text:
              st.programType === 'stateful'
                ? `PROGRAM [MEM A=${st.mem.A}, B=${st.mem.B}]`
                : 'AGENT PROGRAM [CURRENT PERCEPT ONLY]',
            color: '#76b900',
          },
          {
            x: -2.3,
            y: 0.25,
            z: 2.05,
            text: 'ARCHITECTURE [HARDWARE + RUNTIME]',
            color: '#94a3b8',
          },
          {
            x: -5.5,
            y: 0.55 + st.history.length * 0.36,
            z: 0,
            text: `P* SEQUENCE [${st.history.length} STEPS]`,
            color: '#a78bfa',
          },
        ];
      },
    };
  }, []);

  const latest = history[history.length - 1];

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-1"
        setupScene={setupScene}
        simState={{ programType, world, mem, history, bus }}
        statusBadge="MOD 2.1 // AGENT = ARCHITECTURE + PROGRAM"
        telemetry={[
          {
            label: 'BUS STATE',
            value: bus.phase.toUpperCase(),
            color: bus.phase === 'idle' ? '#94a3b8' : '#76b900',
          },
          {
            label: 'CURRENT PERCEPT (PROGRAM IN)',
            value: latest ? latest.p : bus.percept,
            color: '#38bdf8',
          },
          {
            label: 'P* LENGTH (FUNCTION IN)',
            value: `${history.length} PERCEPTS`,
            color: '#a78bfa',
          },
          {
            label: 'ACTUATOR COMMAND',
            value: latest ? latest.act : bus.action,
            color: '#eab308',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.1 // AIMA SECTION 2.1 & 2.4</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.1–2.3 [PP. 61–63, 73]</span>
          </div>
          <h2 className="slide-h1">Giải phẫu Tác tử: Architecture + Program & Chu kỳ Nhân quả</h2>
          <p className="slide-lead">
            Mỗi lần bấm quét Sensor, hệ thống thực thi đúng 3 pha phần cứng: <strong>Sensor đọc môi trường 3D thật</strong> → truyền gói Percept về <strong>Program</strong> → xuất lệnh điều khiển <strong>Actuator làm sạch bụi hoặc dịch chuyển Gantry thật</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // CHỌN CHƯƠNG TRÌNH CÀI ĐẶT TRÊN ARCHITECTURE</span>
          </div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${programType === 'stateless' ? 'active' : ''}`}
              onClick={() => resetAll('stateless')}
            >
              Stateless Program (Chỉ xét 1 Percept hiện tại)
            </button>
            <button
              type="button"
              className={`mode-btn ${programType === 'stateful' ? 'active' : ''}`}
              onClick={() => resetAll('stateful')}
            >
              Stateful Program (Tự lưu biến nhớ từ chuỗi P*)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // ĐIỀU KHIỂN CHU KỲ PERCEPT → PROGRAM → ACTUATOR</span>
            <span className="mono">RIG @ ZONE {world.rigLoc}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              disabled={bus.phase !== 'idle'}
              onClick={() => triggerCycle(null)}
            >
              ĐỌC SENSOR & CHẠY 1 CHU KỲ
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => resetAll(programType)}>
              ĐẶT LẠI
            </nve-button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>03 // TÁC ĐỘNG MÔI TRƯỜNG 3D HOẶC CƯỠNG BỨC PERCEPT</span>
          </div>
          <div className="mode-grid">
            <button type="button" className="mode-btn cyan" onClick={() => toggleDirt('A')}>
              {world.dirtA ? 'Ô A: Đang BẨN (Bấm làm sạch)' : 'Ô A: Đang SẠCH (Bấm đổ bụi)'}
            </button>
            <button type="button" className="mode-btn cyan" onClick={() => toggleDirt('B')}>
              {world.dirtB ? 'Ô B: Đang BẨN (Bấm làm sạch)' : 'Ô B: Đang SẠCH (Bấm đổ bụi)'}
            </button>
            <button
              type="button"
              className="mode-btn"
              disabled={bus.phase !== 'idle'}
              onClick={() => triggerCycle('Dirty')}
            >
              Ép Sensor báo [{world.rigLoc}, Dirty]
            </button>
            <button
              type="button"
              className="mode-btn"
              disabled={bus.phase !== 'idle'}
              onClick={() => triggerCycle('Clean')}
            >
              Ép Sensor báo [{world.rigLoc}, Clean]
            </button>
          </div>

          <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            P* = {history.length === 0 ? '(rỗng)' : history.map((x) => `${x.p}->${x.act}`).join(' | ')}
          </div>
        </div>

        <div className="info-card cyan">
          <strong className="mono">TRACE // </strong>
          {trace}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // AGENT = ARCHITECTURE + PROGRAM: </strong>
          <strong>Agent Function</strong> (<code>f : P* -&gt; A</code>) là ánh xạ toán học trừu tượng nhận <strong>toàn bộ chuỗi lịch sử P*</strong> (tháp tím bên trái). Ngược lại, <strong>Agent Program</strong> chạy trên Architecture ở mỗi bước chỉ nhận <strong>1 percept hiện tại</strong> từ Sensor — nếu muốn tận dụng lịch sử thì Program phải tự duy trì cấu trúc dữ liệu nhớ bên trong.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          Khi đề hỏi <em>"Đầu vào của Agent Function là gì?"</em> → chọn <strong>Percept sequence (chuỗi lịch sử cảm nhận P*)</strong>. Khi đề hỏi <em>"Đầu vào trực tiếp của Agent Program tại mỗi bước là gì?"</em> → chọn <strong>Current percept (cảm nhận hiện tại)</strong>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.2 — RATIONALITY != OMNISCIENCE, PERFORMANCE MEASURE TRAP & AUTONOMY
// CAUSAL STEP-BY-STEP EXPERIMENTS
// ============================================================================
function Lesson2_2() {
  const [exp, setExp] = useState('omniscience'); // 'omniscience' | 'measure' | 'autonomy'

  // Exp 1: Crossing street causal state machine
  const [scannedRoad, setScannedRoad] = useState(false);
  const [cargoDrop, setCargoDrop] = useState(true);
  const [crossState, setCrossState] = useState('curb'); // 'curb' | 'scanning' | 'crossing' | 'done'
  const [crossProgress, setCrossProgress] = useState(0);

  // Exp 2: Performance Measure causal optimizer
  const [badMetric, setBadMetric] = useState(true);
  const [vacState, setVacState] = useState({ floorDirty: true, score: 0, step: 0, lastAct: 'STANDBY' });

  // Exp 3: Sphex Wasp vs Autonomous Agent causal perturbation
  const [isAutonomous, setIsAutonomous] = useState(false);
  const [waspStage, setWaspStage] = useState(0); // 0: drag to entrance, 1: inside burrow checking, 2: completed inside
  const [resetCount, setResetCount] = useState(0);
  const [preyShifted, setPreyShifted] = useState(false);

  const [trace, setTrace] = useState(
    'Thí nghiệm 1: Thử bấm "BƯỚC QUA ĐƯỜNG NGAY" khi chưa quét tầm nhìn để so sánh Hành động Phi lý vs Hành động Hợp lý nhưng gặp tai nạn bất khả kháng.'
  );

  useEffect(() => {
    if (crossState !== 'scanning' && crossState !== 'crossing') return;
    const id = setTimeout(() => {
      if (crossState === 'scanning') {
        const p = crossProgress + 0.1;
        if (p >= 1) {
          setScannedRoad(true);
          setCrossState('curb');
          setCrossProgress(0);
          setTrace(
            'HOÀN TẤT INFORMATION GATHERING: Đã quan sát cả 2 chiều đường, xác nhận không có xe tới gần. Bây giờ sang đường là quyết định HỢP LÝ.'
          );
        } else {
          setCrossProgress(p);
        }
      } else if (crossState === 'crossing') {
        const p = crossProgress + 0.06;
        if (p >= 1) {
          setCrossState('done');
          setCrossProgress(1);
          if (!scannedRoad) {
            setTrace(
              'PHÁN QUYẾT: PHI LÝ (IRRATIONAL)! Sang đường mà không thu thập thông tin (không nhìn 2 bên) khiến xe trên đường va phải — thất bại do thiếu hợp lý.'
            );
          } else if (cargoDrop) {
            setTrace(
              'PHÁN QUYẾT: VẪN HỢP LÝ (RATIONAL)! Đã nhìn đường an toàn nhưng mảnh cửa máy bay rơi từ độ cao 10km ngoài khả năng quan sát của P*. Rationality tối đa hóa KỲ VỌNG, không đòi hỏi Toàn tri (Omniscience).'
            );
          } else {
            setTrace('PHÁN QUYẾT: HỢP LÝ (RATIONAL)! Thu thập thông tin đầy đủ và qua đường an toàn.');
          }
        } else {
          setCrossProgress(p);
        }
      }
    }, 45);
    return () => clearTimeout(id);
  }, [crossState, crossProgress, scannedRoad, cargoDrop]);

  const stepVacuumMetric = () => {
    setVacState((prev) => {
      const nextStep = prev.step + 1;
      if (badMetric) {
        // Metric rewards +10 per dirt sucked! Rational agent sucks when dirty, then DUMPS dirt when clean!
        if (prev.floorDirty) {
          setTrace(
            `BƯỚC #${nextStep} [THƯỚC ĐO SAI]: Sàn đang bẩn -> Robot thực thi SUCK() nhận +10 điểm. Hãy bấm bước tiếp theo để xem hành vi tối ưu hóa điểm của nó!`
          );
          return { floorDirty: false, score: prev.score + 10, step: nextStep, lastAct: 'SUCK (+10 PTS)' };
        } else {
          setTrace(
            `BƯỚC #${nextStep} [THƯỚC ĐO SAI]: Sàn đã sạch -> Để kiếm thêm điểm hút bụi ở bước sau, Agent HỢP LÝ chủ động thực thi DUMP_DIRT() đổ ngược bụi ra sàn!`
          );
          return { floorDirty: true, score: prev.score, step: nextStep, lastAct: 'DUMP_DIRT (EXPLOIT)' };
        }
      } else {
        // Metric rewards +5 per clean floor state per step, -1 per action
        if (prev.floorDirty) {
          setTrace(
            `BƯỚC #${nextStep} [THƯỚC ĐO ĐÚNG]: Sàn bẩn -> Robot thực thi SUCK(), sàn sạch nhận +5 điểm.`
          );
          return { floorDirty: false, score: prev.score + 5, step: nextStep, lastAct: 'SUCK (+5 PTS)' };
        } else {
          setTrace(
            `BƯỚC #${nextStep} [THƯỚC ĐO ĐÚNG]: Sàn sạch được chấm +5 điểm/chu kỳ -> Robot thực thi NO_OP đứng yên giữ sàn sạch, không bao giờ đổ bụi ra sàn!`
          );
          return { floorDirty: false, score: prev.score + 5, step: nextStep, lastAct: 'NO_OP (+5 PTS)' };
        }
      }
    });
  };

  const advanceWasp = () => {
    if (waspStage === 0) {
      setPreyShifted(false);
      setWaspStage(1);
      setTrace(
        'GIAI ĐOẠN 2/3: Tác tử để con mồi ở cửa tổ và chui vào trong tổ kiểm tra. Hãy thử bấm "DỊCH CON MỒI RA XA 15CM" ngay lúc này!'
      );
    } else if (waspStage === 1) {
      if (preyShifted && !isAutonomous) {
        const nextR = resetCount + 1;
        setResetCount(nextR);
        setWaspStage(0);
        setPreyShifted(false);
        setTrace(
          `ONG SPHEX LẶP VÔ HẠN (Lần reset #${nextR}): Bước ra thấy mồi lệch vị trí -> kịch bản bẩm sinh buộc quay về Giai đoạn 1 (kéo tới cửa rồi lại chui vào kiểm tra lại từ đầu)!`
        );
      } else if (preyShifted && isAutonomous) {
        setWaspStage(2);
        setPreyShifted(false);
        setTrace(
          'AUTONOMOUS AGENT THÍCH NGHI: Học từ chuỗi Percept rằng tổ vừa mới kiểm tra xong -> bỏ qua bước kiểm tra lặp lại và kéo thẳng con mồi từ vị trí lệch vào trong tổ!'
        );
      } else {
        setWaspStage(2);
        setTrace('HOÀN TẤT GIAI ĐOẠN 3/3: Đã kéo con mồi vào trong tổ thành công.');
      }
    }
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // --- Sub-scene 1: Street Crossing ---
    const streetGroup = new THREE.Group();
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.1, 5.4),
      new THREE.MeshStandardMaterial({ color: '#18202c' })
    );
    road.position.y = 0.05;
    streetGroup.add(road);

    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.12, 0.55),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1' })
      );
      stripe.position.set(0, 0.06, i * 1.05);
      streetGroup.add(stripe);
    }

    const walker = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.55, 0.55),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.35 })
    );
    walker.position.set(0, 0.85, 3.4);
    streetGroup.add(walker);

    const scanCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 4.8, 4),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.22, wireframe: true })
    );
    scanCone.rotation.z = Math.PI / 2;
    scanCone.visible = false;
    streetGroup.add(scanCone);

    const streetCar = build3DCar(THREE, { bodyColor: '#f43f5e' });
    streetCar.rotation.y = Math.PI / 2;
    streetCar.position.set(-6.5, 0.08, 0.6);
    streetGroup.add(streetCar);

    const cargoDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.32, 1.6),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.8 })
    );
    cargoDoor.visible = false;
    streetGroup.add(cargoDoor);
    group.add(streetGroup);

    // --- Sub-scene 2: Vacuum Performance Measure ---
    const vacGroup = new THREE.Group();
    const floorTile = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.18, 6.4),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 })
    );
    floorTile.position.y = 0.09;
    vacGroup.add(floorTile);

    const bot = build3DVacuumBot(THREE, '#eab308');
    bot.position.set(0, 0.18, 0);
    vacGroup.add(bot);

    const dustRing = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const d = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24),
        new THREE.MeshStandardMaterial({ color: '#d97706', emissive: '#92400e', emissiveIntensity: 0.35 })
      );
      d.position.set(Math.cos(a) * 1.65, 0.32, Math.sin(a) * 1.65);
      dustRing.add(d);
    }
    vacGroup.add(dustRing);
    group.add(vacGroup);

    // --- Sub-scene 3: Sphex Wasp vs Autonomous Agent ---
    const waspGroup = new THREE.Group();
    const burrow = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.26, 12, 24),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.4 })
    );
    burrow.rotation.x = Math.PI / 2;
    burrow.position.set(2.8, 0.24, 0);
    waspGroup.add(burrow);

    const agentUnit = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.55, 0.75),
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#ca8a04', emissiveIntensity: 0.45 })
    );
    agentUnit.position.set(-1.0, 0.6, 0);
    waspGroup.add(agentUnit);

    const preyUnit = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 18, 18),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55 })
    );
    preyUnit.position.set(-2.0, 0.42, 0);
    waspGroup.add(preyUnit);
    group.add(waspGroup);

    return {
      cameras: [{ id: 'main', label: '01 // SÂN KHẤU THÍ NGHIỆM 3D', pos: [0, 7.4, 12.0], lookAt: [0, 1.1, 0] }],
      update: (dt, elapsed, st) => {
        streetGroup.visible = st.exp === 'omniscience';
        vacGroup.visible = st.exp === 'measure';
        waspGroup.visible = st.exp === 'autonomy';

        if (st.exp === 'omniscience') {
          if (st.crossState === 'scanning') {
            walker.position.set(0, 0.85, 3.4);
            const lookAng = st.crossProgress < 0.5 ? -1.1 : 1.1;
            walker.rotation.y = lookAng;
            scanCone.visible = true;
            scanCone.position.set(lookAng < 0 ? -2.4 : 2.4, 1.1, 2.0);
            scanCone.rotation.z = lookAng < 0 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            scanCone.visible = false;
            walker.rotation.y = 0;
          }

          if (st.crossState === 'curb') {
            walker.position.set(0, 0.85, 3.4);
            streetCar.visible = !st.scannedRoad;
            streetCar.position.x = -5.8;
            cargoDoor.visible = false;
          } else if (st.crossState === 'crossing' || st.crossState === 'done') {
            walker.position.z = 3.4 - st.crossProgress * 6.4;
            if (!st.scannedRoad) {
              streetCar.visible = true;
              streetCar.position.x = -5.8 + st.crossProgress * 5.8;
              cargoDoor.visible = false;
            } else {
              streetCar.visible = false;
              if (st.cargoDrop) {
                cargoDoor.visible = true;
                cargoDoor.position.set(0, Math.max(0.5, 9.5 - st.crossProgress * 9.0), walker.position.z);
              } else {
                cargoDoor.visible = false;
              }
            }
          }

          const labels = [
            {
              x: 0,
              y: 2.15,
              z: walker.position.z,
              text:
                st.crossState === 'scanning'
                  ? 'SENSOR SCANNING LEFT/RIGHT [INFO GATHERING]'
                  : st.scannedRoad
                  ? 'AGENT [ROAD VERIFIED CLEAR]'
                  : 'AGENT [UNVERIFIED ROAD STATE]',
              color: st.scannedRoad ? '#76b900' : '#eab308',
            },
          ];
          if (!st.scannedRoad && (st.crossState === 'crossing' || st.crossState === 'done')) {
            labels.push({
              x: streetCar.position.x,
              y: 1.9,
              z: 0.6,
              text: 'ONCOMING VEHICLE [IRRATIONAL COLLISION]',
              color: '#f43f5e',
            });
          }
          if (st.scannedRoad && st.cargoDrop && cargoDoor.visible) {
            labels.push({
              x: 0,
              y: cargoDoor.position.y + 0.85,
              z: cargoDoor.position.z,
              text: 'UNOBSERVABLE 10KM DEBRIS [RATIONAL != OMNISCIENT]',
              color: '#f43f5e',
            });
          }
          return labels;
        }

        if (st.exp === 'measure') {
          dustRing.visible = st.vacState.floorDirty;
          floorTile.material.color.set(st.vacState.floorDirty ? '#332616' : '#13281c');
          bot.userData.ringMat.color.set(st.badMetric ? '#f43f5e' : '#76b900');
          bot.userData.ringMat.emissive.set(st.badMetric ? '#e11d48' : '#76b900');
          return [
            {
              x: 0,
              y: 1.65,
              z: 0,
              text: `STEP #${st.vacState.step} // LAST CMD: ${st.vacState.lastAct} // SCORE: ${st.vacState.score}`,
              color: st.badMetric ? '#f43f5e' : '#76b900',
            },
            {
              x: 0,
              y: 0.65,
              z: 2.6,
              text: st.vacState.floorDirty ? 'FLOOR STATE: DIRTY' : 'FLOOR STATE: CLEAN',
              color: st.vacState.floorDirty ? '#eab308' : '#76b900',
            },
          ];
        }

        // Sub-scene 3: Wasp vs Autonomous Agent
        let targetAgentX = 0.8;
        let targetPreyX = 0.8;
        if (st.waspStage === 0) {
          targetAgentX = 0.2;
          targetPreyX = -0.8;
        } else if (st.waspStage === 1) {
          targetAgentX = 2.8; // inside burrow inspecting
          targetPreyX = st.preyShifted ? -2.4 : 1.05; // shifted 15cm back vs waiting at entrance!
        } else {
          targetAgentX = 2.8;
          targetPreyX = 2.8; // successfully pulled inside burrow!
        }
        agentUnit.position.x += (targetAgentX - agentUnit.position.x) * 0.18;
        preyUnit.position.x += (targetPreyX - preyUnit.position.x) * 0.18;
        agentUnit.material.color.set(st.isAutonomous ? '#76b900' : '#eab308');
        agentUnit.material.emissive.set(st.isAutonomous ? '#76b900' : '#ca8a04');

        return [
          {
            x: agentUnit.position.x,
            y: 1.55,
            z: 0,
            text: st.isAutonomous
              ? `AUTONOMOUS AGENT [STAGE ${st.waspStage + 1}/3]`
              : `SPHEX FSM [STAGE ${st.waspStage + 1}/3 | RESETS: ${st.resetCount}]`,
            color: st.isAutonomous ? '#76b900' : '#eab308',
          },
          {
            x: preyUnit.position.x,
            y: 1.1,
            z: 0.4,
            text: st.preyShifted ? 'PREY [DISPLACED -15CM]' : 'PREY OBJECT',
            color: st.preyShifted ? '#f43f5e' : '#38bdf8',
          },
          { x: 2.8, y: 1.0, z: -1.1, text: 'TARGET BURROW', color: '#94a3b8' },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-2"
        setupScene={setupScene}
        simState={{
          exp,
          scannedRoad,
          cargoDrop,
          crossState,
          crossProgress,
          badMetric,
          vacState,
          isAutonomous,
          waspStage,
          resetCount,
          preyShifted,
        }}
        statusBadge="MOD 2.2 // RATIONALITY, PERFORMANCE METRICS & AUTONOMY"
        telemetry={[
          { label: 'RATIONALITY TARGET', value: 'EXPECTED PERFORMANCE', color: '#76b900' },
          { label: 'OMNISCIENCE TARGET', value: 'ACTUAL OUTCOME', color: '#eab308' },
          { label: '4 RATIONAL FACTORS', value: 'P · PRIOR · ACTIONS · P*' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.2 // AIMA SECTION 2.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>CONCEPT OF RATIONALITY [PP. 63–67]</span>
          </div>
          <h2 className="slide-h1">Ba Thí nghiệm Nhân quả về Tính Hợp lý (Rationality)</h2>
          <p className="slide-lead">
            Chọn từng thí nghiệm và tự kích hoạt các bước tương tác để kiểm chứng sự khác biệt giữa <strong>Hợp lý vs Toàn tri</strong>, <strong>Bẫy hàm chấm điểm</strong> và <strong>Tính tự chủ (Autonomy)</strong>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CHỌN THÍ NGHIỆM TRONG MỤC 2.2</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <button
              type="button"
              className={`mode-btn ${exp === 'omniscience' ? 'active' : ''}`}
              onClick={() => {
                setExp('omniscience');
                setTrace('Thí nghiệm 1: Thử qua đường ngay hoặc quét tầm nhìn 2 bên trước khi qua đường.');
              }}
            >
              01 // Sang đường & Mảnh vỡ rơi từ 10km (Rationality != Omniscience)
            </button>
            <button
              type="button"
              className={`mode-btn ${exp === 'measure' ? 'active' : ''}`}
              onClick={() => {
                setExp('measure');
                setTrace('Thí nghiệm 2: Bấm "CHẠY 1 BƯỚC TỐI ƯU ĐIỂM" để xem Robot khai thác kẽ hở hàm chấm điểm.');
              }}
            >
              02 // Robot hút bụi đổ ngược ra sàn (Performance Measure Trap)
            </button>
            <button
              type="button"
              className={`mode-btn ${exp === 'autonomy' ? 'active' : ''}`}
              onClick={() => {
                setExp('autonomy');
                setTrace('Thí nghiệm 3: Đưa ong Sphex vào tổ kiểm tra rồi dịch con mồi ra xa 15cm.');
              }}
            >
              03 // Ong Sphex bị kẹt kịch bản cứng (Autonomy)
            </button>
          </div>

          {exp === 'omniscience' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // THAO TÁC CỦA AGENT TRƯỚC KHI QUA ĐƯỜNG</span>
                <span className="mono">{scannedRoad ? 'ĐÃ QUÉT ĐƯỜNG' : 'CHƯA QUÉT ĐƯỜNG'}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <nve-button
                  size="sm"
                  disabled={crossState !== 'curb'}
                  onClick={() => {
                    setCrossState('scanning');
                    setCrossProgress(0);
                  }}
                >
                  1. QUÉT TẦM NHÌN 2 BÊN
                </nve-button>
                <nve-button
                  interaction="emphasis"
                  size="sm"
                  disabled={crossState !== 'curb'}
                  onClick={() => {
                    setCrossState('crossing');
                    setCrossProgress(0);
                  }}
                >
                  2. BƯỚC QUA ĐƯỜNG
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setScannedRoad(false);
                    setCrossState('curb');
                    setCrossProgress(0);
                  }}
                >
                  ĐẶT LẠI
                </nve-button>
              </div>
              <button
                type="button"
                className={`mode-btn cyan ${cargoDrop ? 'active' : ''}`}
                onClick={() => setCargoDrop((c) => !c)}
              >
                {cargoDrop
                  ? 'Biến cố bất khả kháng: BẬT (Rơi mảnh cửa máy bay từ 10km)'
                  : 'Biến cố bất khả kháng: TẮT'}
              </button>
            </>
          )}

          {exp === 'measure' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // CHỌN HÀM CHẤM ĐIỂM & CHẠY TỪNG BƯỚC</span>
                <span className="mono">SCORE: {vacState.score}</span>
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${badMetric ? 'active' : ''}`}
                  onClick={() => {
                    setBadMetric(true);
                    setVacState({ floorDirty: true, score: 0, step: 0, lastAct: 'STANDBY' });
                  }}
                >
                  Hàm SAI: +10đ mỗi lần hút bụi
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${!badMetric ? 'active' : ''}`}
                  onClick={() => {
                    setBadMetric(false);
                    setVacState({ floorDirty: true, score: 0, step: 0, lastAct: 'STANDBY' });
                  }}
                >
                  Hàm ĐÚNG: +5đ mỗi bước sàn sạch
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <nve-button interaction="emphasis" size="sm" onClick={stepVacuumMetric}>
                  CHẠY 1 BƯỚC TỐI ƯU ĐIỂM
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => setVacState({ floorDirty: true, score: 0, step: 0, lastAct: 'STANDBY' })}
                >
                  ĐẶT LẠI
                </nve-button>
              </div>
            </>
          )}

          {exp === 'autonomy' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // ĐIỀU KHIỂN KỊCH BẢN & DỊCH CHUYỂN CON MỒI</span>
                <span className="mono">RESETS: {resetCount}</span>
              </div>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${!isAutonomous ? 'active' : ''}`}
                  onClick={() => {
                    setIsAutonomous(false);
                    setWaspStage(0);
                    setResetCount(0);
                    setPreyShifted(false);
                  }}
                >
                  Ong Sphex (FSM cứng bẩm sinh)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${isAutonomous ? 'active' : ''}`}
                  onClick={() => {
                    setIsAutonomous(true);
                    setWaspStage(0);
                    setResetCount(0);
                    setPreyShifted(false);
                  }}
                >
                  Autonomous Agent (Tự học từ Percept)
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <nve-button interaction="emphasis" size="sm" disabled={waspStage === 2} onClick={advanceWasp}>
                  TIẾN HÀNH BƯỚC TIẾP THEO
                </nve-button>
                <nve-button
                  interaction="destructive"
                  size="sm"
                  disabled={waspStage !== 1 || preyShifted}
                  onClick={() => {
                    setPreyShifted(true);
                    setTrace('ĐÃ TÁC ĐỘNG MÔI TRƯỜNG: Kéo lùi con mồi ra xa cửa tổ 15cm trong lúc tác tử đang ở trong tổ!');
                  }}
                >
                  DỊCH CON MỒI RA XA 15CM
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setWaspStage(0);
                    setResetCount(0);
                    setPreyShifted(false);
                  }}
                >
                  ĐẶT LẠI
                </nve-button>
              </div>
            </>
          )}
        </div>

        <div className="info-card cyan">
          <strong className="mono">TRACE // </strong>
          {trace}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // 4 YẾU TỐ XÁC ĐỊNH TÍNH HỢP LÝ [TR. 64]: </strong>
          (1) Performance measure định nghĩa thành công; (2) Prior knowledge về môi trường; (3) Tập Actions tác tử có thể thực hiện; (4) Chuỗi Percept sequence từ đầu tới hiện tại. Thiết kế Performance measure phải đo theo <strong>trạng thái môi trường mong muốn</strong>, không đo theo hành vi trung gian.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.3 — BUỒNG LÁI 3D TAXI TỰ LÁI: PEAS & PARTIAL OBSERVABILITY
// CAUSAL BLIND-SPOT CUT-OUT MANEUVER & LINE-OF-SIGHT GEOMETRY
// ============================================================================
function Lesson2_3() {
  const [partialObs, setPartialObs] = useState(true);
  const [showBelief, setShowBelief] = useState(true);
  const [rainy, setRainy] = useState(false);
  const [steerTarget, setSteerTarget] = useState(0); // -1 left, 0 center, +1 right
  const [cutOutPhase, setCutOutPhase] = useState('cruising'); // 'cruising' | 'emerging' | 'resolved'
  const [cutOutTime, setCutOutTime] = useState(0);
  const [peasFocus, setPeasFocus] = useState('S');
  const [trace, setTrace] = useState(
    'Đang chạy ở Làn Giữa sau xe tải. Các tia LiDAR bị thùng xe tải chặn tạo vùng khuất. Hãy đánh lái chuyển làn để mở góc quét hoặc kích hoạt tình huống Xe máy lách ra khỏi điểm mù!'
  );

  useEffect(() => {
    if (cutOutPhase !== 'emerging') return;
    const id = setTimeout(() => {
      const nextT = Math.round((cutOutTime + 0.05) * 100) / 100;
      if (nextT >= 1.6) {
        setCutOutPhase('resolved');
        if (!partialObs || steerTarget !== 0) {
          setTrace(
            'KẾT QUẢ TÌNH HUỐNG: Tia LiDAR đã thấy trực tiếp xe máy trước khi cắt làn -> Taxi chủ động điều tốc an toàn (Độ giảm tốc êm -1.8 m/s²).'
          );
        } else if (showBelief) {
          setTrace(
            'KẾT QUẢ TÌNH HUỐNG [MODEL-BASED BELIEF]: Dù xe máy khuất sau xe tải, trạng thái niềm tin (Belief State) đã dự đoán trước quỹ đạo -> Taxi giảm tốc dự phòng sớm (-2.4 m/s²), giữ khoảng cách an toàn!'
          );
        } else {
          setTrace(
            'CẢNH BÁO NGUY HIỂM [SIMPLE REFLEX MÙ ĐIỂM MÙ]: Không có Belief State -> Taxi chỉ phát hiện xe máy ở cự ly gần ngay khi vọt khỏi bóng xe tải, buộc PHANH KHẨN CẤP (-8.6 m/s², mất điểm êm ái PEAS)!'
          );
        }
      } else {
        setCutOutTime(nextT);
      }
    }, 45);
    return () => clearTimeout(id);
  }, [cutOutPhase, cutOutTime, partialObs, steerTarget, showBelief]);

  const triggerCutOut = () => {
    setCutOutTime(0);
    setCutOutPhase('emerging');
    setTrace('TÌNH HUỐNG KÍCH HOẠT: Xe máy từ vùng khuất sau mũi xe tải bất ngờ đánh lái cắt sang phải và giảm tốc!');
  };

  const setupScene = useCallback(({ THREE, group, scene }) => {
    const asphalt = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 180),
      new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.88 })
    );
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.z = -35;
    asphalt.receiveShadow = true;
    group.add(asphalt);

    for (const sx of [-6.7, 6.7]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.24, 180),
        new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.3 })
      );
      curb.position.set(sx, 0.12, -35);
      group.add(curb);
    }

    const dashes = [];
    const dashGeo = new THREE.BoxGeometry(0.15, 0.04, 2.6);
    const dashMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1' });
    for (const lx of [-2.2, 2.2]) {
      for (let i = 0; i < 18; i++) {
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.position.set(lx, 0.03, 18 - i * 8);
        group.add(d);
        dashes.push(d);
      }
    }

    const taxi = build3DCar(THREE, { bodyColor: '#76b900', isTaxi: true });
    taxi.position.set(0, 0, 6);
    group.add(taxi);

    const truck = build3DTruck(THREE);
    truck.position.set(0, 0, -9);
    group.add(truck);

    const realMoto = build3DMotorbike(THREE, { ghost: false });
    realMoto.position.set(0.15, 0, -17.5);
    group.add(realMoto);

    const ghostMoto = build3DMotorbike(THREE, { ghost: true });
    ghostMoto.position.set(0.15, 0, -17.5);
    group.add(ghostMoto);

    const leftCar = build3DCar(THREE, { bodyColor: '#38bdf8' });
    leftCar.position.set(-4.3, 0, -15);
    group.add(leftCar);

    const NUM_RAYS = 33;
    const rayGeo = new THREE.BufferGeometry();
    const rayPositions = new Float32Array(NUM_RAYS * 2 * 3);
    rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPositions, 3));
    const rayLines = new THREE.LineSegments(
      rayGeo,
      new THREE.LineBasicMaterial({ color: '#76b900', transparent: true, opacity: 0.68 })
    );
    group.add(rayLines);

    const shadowShape = new THREE.Mesh(
      new THREE.ConeGeometry(4.0, 21, 4),
      new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      })
    );
    shadowShape.rotation.x = Math.PI / 2;
    shadowShape.rotation.y = Math.PI / 4;
    shadowShape.position.set(0, 1.1, -22);
    group.add(shadowShape);

    return {
      cameras: [
        { id: 'cockpit', label: '01 // COCKPIT GHẾ LÁI', dynamic: true, lockOrbit: true },
        { id: 'chase', label: '02 // GÓC NHÌN SAU XE 360', pos: [0, 5.4, 15.6], lookAt: [0, 1.2, -8] },
        { id: 'lidar', label: '03 // BẢN ĐỒ TIA LIDAR', pos: [0, 26, -5], lookAt: [0, 0, -9] },
      ],
      update: (dt, elapsed, st, camMode, { camera }) => {
        scene.fog.density = st.rainy ? 0.036 : 0.01;

        const emergencyBrake =
          (st.cutOutPhase === 'emerging' || st.cutOutPhase === 'resolved') &&
          st.partialObs &&
          !st.showBelief &&
          st.steerTarget === 0 &&
          st.cutOutTime > 0.7;

        const roadSpeed = emergencyBrake ? 6 : st.showBelief && st.cutOutPhase !== 'cruising' ? 12 : 20;
        dashes.forEach((d) => {
          d.position.z += dt * roadSpeed;
          if (d.position.z > 18) d.position.z -= 144;
        });

        const desiredX = st.steerTarget * 4.3;
        taxi.position.x += (desiredX - taxi.position.x) * 0.09;
        const steerDiff = desiredX - taxi.position.x;
        taxi.rotation.y = -steerDiff * 0.08;
        // Nose dive pitch when emergency braking!
        const targetPitch = emergencyBrake ? -0.085 : 0;
        taxi.rotation.x += (targetPitch - taxi.rotation.x) * 0.18;

        if (taxi.userData.steering) {
          taxi.userData.steering.rotation.z = -steerDiff * 0.55;
        }
        if (taxi.userData.lidar) {
          taxi.userData.lidar.rotation.y += dt * 7;
        }

        truck.position.z = -9;
        truck.userData.brakeMat.emissiveIntensity = st.cutOutPhase !== 'cruising' ? 2.0 : 0.25;

        // Causal motorbike trajectory: hidden at x=0.1, z=-17.2 during cruise; cuts out to x=2.35, z=-4.5 when triggered!
        let motoX = 0.1;
        let motoZ = -17.2;
        if (st.cutOutPhase === 'emerging' || st.cutOutPhase === 'resolved') {
          const u = Math.min(1, st.cutOutTime / 1.6);
          motoX = 0.1 + u * 2.25;
          motoZ = -17.2 + u * 12.6;
        }
        realMoto.position.set(motoX, 0, motoZ);
        ghostMoto.position.set(motoX, 0, motoZ);

        leftCar.position.z = -24 + ((elapsed * 8.5) % 36);

        // Exact geometric ray-occlusion test from Taxi LiDAR (tx, tz) through Truck bounding box to Motorbike (motoX, motoZ)
        const tx = taxi.position.x;
        const tz = taxi.position.z - 0.2;
        let isOccludedByTruck = false;
        if (motoZ < truck.position.z + 2.5) {
          const tRatio = (truck.position.z - tz) / (motoZ - tz);
          if (tRatio > 0 && tRatio < 1) {
            const rayXAtTruck = tx + (motoX - tx) * tRatio;
            isOccludedByTruck = Math.abs(rayXAtTruck - truck.position.x) < 1.32;
          }
        }
        const isOccludedByRain = st.rainy && Math.abs(motoZ - tz) > 20;
        const motoHidden = isOccludedByTruck || isOccludedByRain;

        if (st.partialObs) {
          truck.userData.cargoMat.transparent = false;
          truck.userData.cargoMat.opacity = 1;
          realMoto.visible = !motoHidden;
          ghostMoto.visible = motoHidden && st.showBelief;
          shadowShape.visible = true;
          shadowShape.position.set(
            truck.position.x + (truck.position.x - tx) * 0.45,
            1.1,
            truck.position.z - 12.5
          );
        } else {
          truck.userData.cargoMat.transparent = true;
          truck.userData.cargoMat.opacity = 0.32;
          realMoto.visible = true;
          ghostMoto.visible = false;
          shadowShape.visible = false;
        }

        const posArr = rayLines.geometry.attributes.position.array;
        for (let i = 0; i < NUM_RAYS; i++) {
          const ang = -0.7 + (i / (NUM_RAYS - 1)) * 1.4;
          const dx = Math.sin(ang);
          const dz = -Math.cos(ang);
          let maxDist = st.rainy ? 20 : 34;

          const hitZ = truck.position.z + 2.8;
          const distToTruck = (hitZ - tz) / dz;
          if (st.partialObs && distToTruck > 0 && distToTruck < maxDist) {
            const hitX = tx + dx * distToTruck;
            if (Math.abs(hitX - truck.position.x) < 1.28) {
              maxDist = distToTruck;
            }
          }

          const idx6 = i * 6;
          posArr[idx6] = tx;
          posArr[idx6 + 1] = 1.32;
          posArr[idx6 + 2] = tz;
          posArr[idx6 + 3] = tx + dx * maxDist;
          posArr[idx6 + 4] = 0.48;
          posArr[idx6 + 5] = tz + dz * maxDist;
        }
        rayLines.geometry.attributes.position.needsUpdate = true;
        rayLines.material.color.set(emergencyBrake ? '#f43f5e' : '#76b900');

        if (camMode === 'cockpit') {
          camera.position.set(taxi.position.x - 0.34, 1.12, taxi.position.z - 0.08);
          camera.lookAt(taxi.position.x * 0.72, 1.04 + (emergencyBrake ? -0.35 : 0), -22);
        }

        const labels = [
          {
            x: truck.position.x,
            y: 3.15,
            z: truck.position.z,
            text: st.partialObs ? 'HEAVY TRUCK [LIDAR OCCLUSION BLOCKER]' : 'HEAVY TRUCK [X-RAY GOD VIEW]',
            color: '#eab308',
          },
        ];
        if (!st.partialObs || !motoHidden) {
          labels.push({
            x: motoX,
            y: 1.95,
            z: motoZ,
            text: emergencyBrake
              ? 'MOTORBIKE [LATE DETECTION -> HARD BRAKE -8.6 m/s2]'
              : 'MOTORBIKE [DIRECT LIDAR LINE-OF-SIGHT]',
            color: emergencyBrake ? '#f43f5e' : '#76b900',
          });
        } else if (st.showBelief) {
          labels.push({
            x: ghostMoto.position.x,
            y: 2.0,
            z: motoZ,
            text: 'BELIEF STATE [MODEL TRACKING OCCLUDED OBJECT]',
            color: '#a78bfa',
          });
        }
        return labels;
      },
    };
  }, []);

  const PEAS_NOTES = {
    P: 'Performance Measure: An toàn, đúng luật giao thông, nhanh tới đích, tiết kiệm nhiên liệu, êm ái cho hành khách (phanh gấp -8.6 m/s² làm tụt điểm êm ái!).',
    E: 'Environment: Cao tốc 3 làn đô thị, xe tải trọng tải lớn chắn tia quét, xe máy lách điểm mù, sương mưa làm suy hao tầm cảm biến.',
    A: 'Actuators: Cơ cấu lái vô-lăng (góc đánh lái liên tục), bướm ga, phanh thủy lực ABS, đèn báo rẽ.',
    S: 'Sensors: Mảng 33 tia LiDAR quét nóc xe, Camera kính chắn gió, Radar bước sóng milimet, GPS/IMU.',
  };

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-3"
        setupScene={setupScene}
        simState={{ partialObs, showBelief, rainy, steerTarget, cutOutPhase, cutOutTime }}
        statusBadge="MOD 2.3 // 3D AUTONOMOUS TAXI: PEAS & PARTIAL OBSERVABILITY"
        telemetry={[
          {
            label: 'OBSERVABILITY',
            value: partialObs ? 'PARTIAL (OCCLUDED)' : 'FULL (GOD VIEW)',
            color: partialObs ? '#eab308' : '#38bdf8',
          },
          {
            label: 'INTERNAL BELIEF',
            value: showBelief ? 'MODEL-BASED ON' : 'STATELESS OFF',
            color: showBelief ? '#a78bfa' : '#f43f5e',
          },
          {
            label: 'ACTIVE LANE',
            value: steerTarget === -1 ? 'LEFT LANE' : steerTarget === 1 ? 'RIGHT LANE' : 'CENTER LANE',
          },
          {
            label: 'WEATHER RANGE',
            value: rainy ? '20M (RAIN FOG)' : '34M (CLEAR)',
            color: rainy ? '#eab308' : '#76b900',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.3 // AIMA SECTION 2.3</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.4–2.6 [PP. 67–72]</span>
          </div>
          <h2 className="slide-h1">Buồng lái Taxi 3D: Quan sát Bán phần, Điểm mù LiDAR & PEAS</h2>
          <p className="slide-lead">
            Chuyển đổi giữa 3 góc máy trên khung 3D (<strong>Cockpit ghế lái</strong>, <strong>Góc sau xe 360</strong>, <strong>Bản đồ tia LiDAR</strong>), đánh lái chuyển làn để mở tia quét và kích hoạt tình huống xe máy lách ra từ điểm mù.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // KỊCH BẢN XE MÁY VỌT RA KHỎI VÙNG KHUẤT XE TẢI</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              disabled={cutOutPhase === 'emerging'}
              onClick={triggerCutOut}
            >
              KÍCH HOẠT: XE MÁY LÁCH KHỎI ĐIỂM MÙ
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setCutOutPhase('cruising');
                setCutOutTime(0);
                setTrace('Đã đưa xe máy trở lại vùng khuất phía trước mũi xe tải.');
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // CẤU HÌNH CẢM BIẾN & TRẠNG THÁI NIỀM TIN (BELIEF STATE)</div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${partialObs ? 'active' : ''}`}
              onClick={() => setPartialObs(true)}
            >
              Partially Observable (LiDAR bị chắn)
            </button>
            <button
              type="button"
              className={`mode-btn ${!partialObs ? 'active' : ''}`}
              onClick={() => setPartialObs(false)}
            >
              Fully Observable (X-Ray xuyên thấu)
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${showBelief ? 'active' : ''}`}
              onClick={() => setShowBelief((b) => !b)}
            >
              {showBelief ? 'Belief State: BẬT (Dự đoán vật khuất)' : 'Belief State: TẮT (Simple Reflex)'}
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${rainy ? 'active' : ''}`}
              onClick={() => setRainy((r) => !r)}
            >
              {rainy ? 'Nhiễu cảm biến: Mưa mù (20m)' : 'Nhiễu cảm biến: Trời quang (34m)'}
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>03 // ĐÁNH LÁI VÔ-LĂNG MỞ GÓC QUÉT (INFORMATION GATHERING)</div>
          <div className="mode-grid">
            {[
              [-1, 'Làn Trái (-4.3m)'],
              [0, 'Làn Giữa (Sau xe tải)'],
              [1, 'Làn Phải (+4.3m)'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`mode-btn ${steerTarget === val ? 'active' : ''}`}
                onClick={() => {
                  setSteerTarget(val);
                  if (val !== 0) {
                    setTrace('ĐÃ ĐÁNH LÁI CHUYỂN LÀN: Góc chiếu LiDAR dịch sang sườn xe tải -> Mở đường ngắm thẳng trực tiếp thấy xe máy!');
                  }
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="info-card cyan">
          <strong className="mono">TRACE // </strong>
          {trace}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">04 // ĐẶC TẢ MÔI TRƯỜNG TÁC VỤ PEAS [FIG 2.4]</div>
          <div className="mode-grid">
            {['P', 'E', 'A', 'S'].map((k) => (
              <button
                key={k}
                type="button"
                className={`mode-btn cyan ${peasFocus === k ? 'active' : ''}`}
                onClick={() => setPeasFocus(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12.6, lineHeight: 1.55 }}>{PEAS_NOTES[peasFocus]}</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.4 — DETERMINISTIC vs STOCHASTIC & EPISODIC vs SEQUENTIAL
// ============================================================================
function Lesson2_4() {
  const [pair, setPair] = useState('det'); // 'det' | 'epi'
  const [stochastic, setStochastic] = useState(true);
  const [gridPos, setGridPos] = useState({ gx: -1, gz: 0 });
  const [intendedPos, setIntendedPos] = useState({ gx: -1, gz: 0 });
  const [moveCount, setMoveCount] = useState(0);

  const [sequential, setSequential] = useState(true);
  const [stageStates, setStageStates] = useState(['pending', 'pending', 'pending', 'pending', 'pending']);
  const [cascadeIdx, setCascadeIdx] = useState(-1);

  const [trace, setTrace] = useState(
    'Sàn băng Stochastic: Hãy điều khiển Rover về ô Đích (+2, 0) để thấy cùng lệnh MOVE_EAST nhưng phân phối xác suất P(s\'|s,a) gây trượt ngang hoặc quay bánh tại chỗ.'
  );

  // Sequential cascade timer when Stage 1 fails!
  useEffect(() => {
    if (cascadeIdx < 0 || cascadeIdx >= 5) return;
    const id = setTimeout(() => {
      setStageStates((prev) => {
        const next = [...prev];
        next[cascadeIdx] = 'failed';
        return next;
      });
      if (sequential && cascadeIdx < 4) {
        setCascadeIdx(cascadeIdx + 1);
      } else {
        setCascadeIdx(-1);
      }
    }, 170);
    return () => clearTimeout(id);
  }, [cascadeIdx, sequential]);

  const commandRover = (dx, dz, cmdName) => {
    const clampX = (v) => Math.max(-2, Math.min(2, v));
    const clampZ = (v) => Math.max(-1, Math.min(1, v));
    const want = { gx: clampX(gridPos.gx + dx), gz: clampZ(gridPos.gz + dz) };
    setIntendedPos(want);
    setMoveCount((c) => c + 1);

    if (!stochastic) {
      setGridPos(want);
      setTrace(
        `CMD ${cmdName} [DETERMINISTIC]: s' = T(s, a) -> Rover tiến chính xác 100% tới tọa độ (${want.gx}, ${want.gz}).`
      );
    } else {
      const r = Math.random();
      if (r < 0.58) {
        setGridPos(want);
        setTrace(
          `CMD ${cmdName} [STOCHASTIC P=0.58]: Thành công! Rover bám mặt băng tới đúng ô dự kiến (${want.gx}, ${want.gz}).`
        );
      } else if (r < 0.86) {
        // Lateral drift perpendicular to command!
        const latX = dz !== 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;
        const latZ = dx !== 0 ? (gridPos.gz === 0 ? (Math.random() < 0.5 ? -1 : 1) : -gridPos.gz) : 0;
        const actual = { gx: clampX(gridPos.gx + dx + latX), gz: clampZ(gridPos.gz + dz + latZ) };
        setGridPos(actual);
        setTrace(
          `CMD ${cmdName} [STOCHASTIC DRIFT P=0.28]: Trượt ngang trên băng! Dự kiến (${want.gx}, ${want.gz}) nhưng trạng thái thực s' rơi sang (${actual.gx}, ${actual.gz}).`
        );
      } else {
        setTrace(
          `CMD ${cmdName} [STOCHASTIC SLIP P=0.14]: Quay trơn bánh tại chỗ! Rover giữ nguyên tọa độ (${gridPos.gx}, ${gridPos.gz}).`
        );
      }
    }
  };

  const triggerStage1Decision = (makeError) => {
    if (!makeError) {
      setCascadeIdx(-1);
      setStageStates(['ok', 'ok', 'ok', 'ok', 'ok']);
      setTrace('QUYẾT ĐỊNH T1 CHUẨN XÁC: Toàn bộ các bước T1..T5 đều vận hành bình thường.');
      return;
    }

    if (!sequential) {
      setCascadeIdx(-1);
      setStageStates(['failed', 'ok', 'ok', 'ok', 'ok']);
      setTrace(
        'EPISODIC [TỪNG TẬP ĐỘC LẬP]: Phân loại sai mẫu #1 trên băng chuyền chỉ làm hỏng riêng tập T1; các tập T2, T3, T4, T5 hoàn toàn độc lập và vẫn đạt chuẩn!'
      );
    } else {
      setStageStates(['pending', 'pending', 'pending', 'pending', 'pending']);
      setCascadeIdx(0);
      setTrace(
        'SEQUENTIAL [TUẦN TỰ]: Nước đi sai ở T1 làm sụp đổ dây chuyền trạng thái T2 -> T3 -> T4 -> T5 trong tương lai (như cờ vua hoặc lái xe)!'
      );
    }
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    // Group A: 5x3 Coordinate Floor Tiles + Target Goal + Rover + Intended Ghost Marker
    const detGroup = new THREE.Group();
    const tiles = [];
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(2.05, 0.18, 2.05),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.45 })
        );
        tile.position.set(gx * 2.25, 0.09, gz * 2.25);
        detGroup.add(tile);
        tiles.push({ tile, gx, gz });
      }
    }

    const goalRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.09, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.9 })
    );
    goalRing.rotation.x = Math.PI / 2;
    goalRing.position.set(2 * 2.25, 0.24, 0);
    detGroup.add(goalRing);

    const intendedBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.08, 1.9),
      new THREE.MeshBasicMaterial({ color: '#eab308', wireframe: true })
    );
    intendedBox.position.set(-2.25, 0.24, 0);
    detGroup.add(intendedBox);

    const rover = build3DVacuumBot(THREE, '#38bdf8');
    rover.scale.setScalar(0.82);
    rover.position.set(-2.25, 0.18, 0);
    detGroup.add(rover);
    group.add(detGroup);

    // Group B: 5 Stages T1..T5 (Episodic Isolated Pods vs Sequential Linked Domino Monoliths)
    const epiGroup = new THREE.Group();
    const slabs = [];
    for (let i = 0; i < 5; i++) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.6, 0.55),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35 })
      );
      slab.geometry.translate(0, 1.3, 0);
      slab.position.set(-4.4 + i * 2.2, 0.08, 0);
      slab.castShadow = true;
      epiGroup.add(slab);
      slabs.push(slab);
    }
    group.add(epiGroup);

    return {
      cameras: [{ id: 'iso', label: '01 // SÀN THỬ NGHIỆM 3D', pos: [0, 7.8, 11.8], lookAt: [0, 0.9, 0] }],
      update: (dt, elapsed, st) => {
        detGroup.visible = st.pair === 'det';
        epiGroup.visible = st.pair === 'epi';

        if (st.pair === 'det') {
          tiles.forEach(({ tile, gx, gz }) => {
            const isGoal = gx === 2 && gz === 0;
            tile.material.color.set(isGoal ? '#17301c' : st.stochastic ? '#133b4d' : '#1e293b');
            tile.material.roughness = st.stochastic ? 0.06 : 0.72;
          });
          const tx = st.gridPos.gx * 2.25;
          const tz = st.gridPos.gz * 2.25;
          rover.position.x += (tx - rover.position.x) * 0.18;
          rover.position.z += (tz - rover.position.z) * 0.18;
          intendedBox.position.set(st.intendedPos.gx * 2.25, 0.23, st.intendedPos.gz * 2.25);
          intendedBox.visible =
            st.stochastic && (st.intendedPos.gx !== st.gridPos.gx || st.intendedPos.gz !== st.gridPos.gz);

          const labels = [
            {
              x: rover.position.x,
              y: 1.45,
              z: rover.position.z,
              text: `ROVER @ (${st.gridPos.gx}, ${st.gridPos.gz}) [${st.stochastic ? 'STOCHASTIC ICE' : 'DETERMINISTIC DRY'}]`,
              color: st.stochastic ? '#38bdf8' : '#76b900',
            },
            { x: 4.5, y: 0.9, z: 0, text: 'TARGET (2, 0)', color: '#76b900' },
          ];
          if (intendedBox.visible) {
            labels.push({
              x: intendedBox.position.x,
              y: 0.75,
              z: intendedBox.position.z,
              text: `INTENDED (${st.intendedPos.gx}, ${st.intendedPos.gz})`,
              color: '#eab308',
            });
          }
          return labels;
        }

        slabs.forEach((s, idx) => {
          const status = st.stageStates[idx];
          const targetRot = status === 'failed' ? -1.08 : 0;
          s.rotation.z += (targetRot - s.rotation.z) * 0.2;
          s.material.color.set(status === 'failed' ? '#f43f5e' : status === 'ok' ? '#76b900' : '#475569');
        });

        return slabs.map((s, idx) => ({
          x: -4.4 + idx * 2.2,
          y: 3.1,
          z: 0,
          text: `T${idx + 1} [${st.stageStates[idx].toUpperCase()}]`,
          color:
            st.stageStates[idx] === 'failed'
              ? '#f43f5e'
              : st.stageStates[idx] === 'ok'
              ? '#76b900'
              : '#94a3b8',
        }));
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-4"
        setupScene={setupScene}
        simState={{ pair, stochastic, gridPos, intendedPos, sequential, stageStates }}
        statusBadge="MOD 2.4 // STOCHASTIC TRANSITIONS & SEQUENTIAL DEPENDENCY"
        telemetry={[
          { label: 'DIMENSION PAIR', value: pair === 'det' ? 'DET vs STOCHASTIC' : 'EPISODIC vs SEQUENTIAL' },
          {
            label: 'ACTIVE PROPERTY',
            value: pair === 'det' ? (stochastic ? 'STOCHASTIC' : 'DETERMINISTIC') : sequential ? 'SEQUENTIAL' : 'EPISODIC',
            color: '#38bdf8',
          },
          { label: 'ROVER STEPS', value: `${moveCount}` },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.4 // AIMA SECTION 2.3.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.6 [PP. 70–71]</span>
          </div>
          <h2 className="slide-h1">Tất định vs Ngẫu nhiên & Từng tập vs Tuần tự</h2>
          <p className="slide-lead">
            Thực nghiệm trực tiếp ma trận chuyển trạng thái <code>P(s&apos; | s, a)</code> trên mặt băng trơn và sự lan truyền hậu quả quyết định từ <code>T1</code> tới <code>T5</code>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CHỌN CẶP TÍNH CHẤT MÔI TRƯỜNG</div>
          <div className="mode-grid">
            <button type="button" className={`mode-btn ${pair === 'det' ? 'active' : ''}`} onClick={() => setPair('det')}>
              Deterministic vs Stochastic
            </button>
            <button type="button" className={`mode-btn ${pair === 'epi' ? 'active' : ''}`} onClick={() => setPair('epi')}>
              Episodic vs Sequential
            </button>
          </div>

          {pair === 'det' ? (
            <>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${!stochastic ? 'active' : ''}`}
                  onClick={() => setStochastic(false)}
                >
                  Sàn khô: Deterministic s&apos; = T(s, a)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${stochastic ? 'active' : ''}`}
                  onClick={() => setStochastic(true)}
                >
                  Sàn băng: Stochastic P(s&apos; | s, a)
                </button>
              </div>

              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>02 // PHÁT LỆNH ĐIỀU KHIỂN ACTUATOR TỚI ĐÍCH (2, 0)</span>
                <span className="mono">POS ({gridPos.gx}, {gridPos.gz})</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <nve-button interaction="emphasis" size="sm" onClick={() => commandRover(1, 0, 'MOVE_EAST')}>
                  TIẾN ĐÔNG (+X)
                </nve-button>
                <nve-button size="sm" onClick={() => commandRover(0, -1, 'MOVE_NORTH')}>
                  LÊN BẮC (-Z)
                </nve-button>
                <nve-button size="sm" onClick={() => commandRover(0, 1, 'MOVE_SOUTH')}>
                  XUỐNG NAM (+Z)
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setGridPos({ gx: -2, gz: 0 });
                    setIntendedPos({ gx: -2, gz: 0 });
                    setMoveCount(0);
                  }}
                >
                  ĐẶT LẠI (-2, 0)
                </nve-button>
              </div>
            </>
          ) : (
            <>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-btn cyan ${!sequential ? 'active' : ''}`}
                  onClick={() => {
                    setSequential(false);
                    setCascadeIdx(-1);
                    setStageStates(['pending', 'pending', 'pending', 'pending', 'pending']);
                  }}
                >
                  Episodic (Soi lỗi sản phẩm độc lập)
                </button>
                <button
                  type="button"
                  className={`mode-btn cyan ${sequential ? 'active' : ''}`}
                  onClick={() => {
                    setSequential(true);
                    setCascadeIdx(-1);
                    setStageStates(['pending', 'pending', 'pending', 'pending', 'pending']);
                  }}
                >
                  Sequential (Cờ vua / Lái xe đường dài)
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                <nve-button interaction="destructive" size="sm" onClick={() => triggerStage1Decision(true)}>
                  SAI LẦM TẠI QUYẾT ĐỊNH T1
                </nve-button>
                <nve-button interaction="emphasis" size="sm" onClick={() => triggerStage1Decision(false)}>
                  QUYẾT ĐỊNH T1 CHUẨN XÁC
                </nve-button>
                <nve-button
                  size="sm"
                  container="flat"
                  onClick={() => {
                    setCascadeIdx(-1);
                    setStageStates(['pending', 'pending', 'pending', 'pending', 'pending']);
                  }}
                >
                  ĐẶT LẠI
                </nve-button>
              </div>
            </>
          )}
        </div>

        <div className="info-card cyan">
          <strong className="mono">TRACE // </strong>
          {trace}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // STRATEGIC & UNCERTAINTY [TR. 70–71]: </strong>
          1. Nếu môi trường hoàn toàn tất định ngoại trừ hành động của các tác tử khác (như <strong>Cờ vua</strong>), sách AIMA tách riêng gọi là <strong>Strategic</strong>.
          <br />2. Taxi lái xe là Stochastic thật sự vì không thể dự đoán chính xác thời điểm nổ lốp hay hành vi giao thông; hơn nữa <strong>Partial Observability</strong> cũng khiến môi trường tất định trông giống như ngẫu nhiên dưới góc nhìn của Agent.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.5 — STATIC vs SEMIDYNAMIC vs DYNAMIC (CAUSAL DELIBERATION & ACT NOW)
// ============================================================================
function Lesson2_5() {
  const [status, setStatus] = useState('idle'); // 'idle' | 'thinking' | 'acted' | 'crashed'
  const [sec, setSec] = useState(0);
  const [lockedSec, setLockedSec] = useState(null);

  useEffect(() => {
    if (status !== 'thinking') return;
    const id = setTimeout(() => {
      const next = Math.round((sec + 0.1) * 10) / 10;
      if (next >= 3.8) {
        setSec(3.8);
        setStatus('crashed');
      } else {
        setSec(next);
      }
    }, 95);
    return () => clearTimeout(id);
  }, [status, sec]);

  const chessScore = Math.max(0, 100 - Math.round((lockedSec ?? sec) * 22));

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 36, 36);

    // Arena 1 (Left x = -5.6): Static Crossword Slab
    const crossBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 2.7, 0.3),
      new THREE.MeshStandardMaterial({ color: '#76b900', roughness: 0.45 })
    );
    crossBoard.position.set(-5.6, 1.75, 0);
    group.add(crossBoard);

    // Arena 2 (Center x = 0): Semidynamic Chess Table + Ticking Clock
    const chessTable = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.36, 3.2),
      new THREE.MeshStandardMaterial({ color: '#263142' })
    );
    chessTable.position.set(0, 0.45, 0.6);
    group.add(chessTable);

    const king = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.36, 1.15, 16),
      new THREE.MeshStandardMaterial({ color: '#f8fafc' })
    );
    king.position.set(0, 1.2, 0.6);
    group.add(king);

    const clockBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.1, 0.25),
      new THREE.MeshStandardMaterial({ color: '#1e1b4b', emissive: '#4c1d95', emissiveIntensity: 0.4 })
    );
    clockBody.position.set(0, 2.65, -1.2);
    group.add(clockBody);

    const clockHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.85, 0.08),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 1 })
    );
    clockHand.geometry.translate(0, 0.36, 0);
    clockHand.position.set(0, 2.65, -1.04);
    group.add(clockHand);

    // Arena 3 (Right x = +5.6): Dynamic Oncoming Traffic Lane + Dodge Lane
    const dynRoad = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.08, 12.5),
      new THREE.MeshStandardMaterial({ color: '#18202c' })
    );
    dynRoad.position.set(5.8, 0.04, -1.0);
    group.add(dynRoad);

    const myCar = build3DCar(THREE, { bodyColor: '#38bdf8' });
    myCar.position.set(5.0, 0.06, 3.3);
    group.add(myCar);

    const incomingCar = build3DCar(THREE, { bodyColor: '#f43f5e' });
    incomingCar.rotation.y = Math.PI;
    incomingCar.position.set(5.0, 0.06, -5.4);
    group.add(incomingCar);

    return {
      cameras: [{ id: 'three', label: '01 // BA ĐẤU TRƯỜNG SONG SONG', pos: [0, 7.8, 14.2], lookAt: [0, 1.5, 0] }],
      update: (dt, elapsed, st) => {
        clockHand.rotation.z = -(st.sec / 3.8) * Math.PI * 1.8;

        // Incoming car advances relentlessly while time passes!
        incomingCar.position.z = -5.4 + (st.sec / 3.8) * 5.3;

        // If user clicked ACT NOW before crash, agent car physically swerves into right escape lane x = 6.9!
        const targetMyX = st.status === 'acted' ? 6.85 : 5.0;
        myCar.position.x += (targetMyX - myCar.position.x) * 0.2;
        if (st.status === 'acted') {
          king.position.x += (0.85 - king.position.x) * 0.2; // chess piece makes its move too!
        } else {
          king.position.x += (0 - king.position.x) * 0.2;
        }

        const cScore = Math.max(0, 100 - Math.round((st.lockedSec ?? st.sec) * 22));

        return [
          {
            x: -5.6,
            y: 3.55,
            z: 0,
            text: '01 // STATIC [CROSSWORD] // SCORE: 100',
            color: '#76b900',
          },
          {
            x: 0,
            y: 4.05,
            z: -1.1,
            text: `02 // SEMIDYNAMIC [CLOCK CHESS] // SCORE: ${cScore}`,
            color: '#a78bfa',
          },
          {
            x: myCar.position.x,
            y: 2.35,
            z: incomingCar.position.z + 1.5,
            text:
              st.status === 'crashed'
                ? '03 // DYNAMIC: COLLISION WHILE DELIBERATING [0 PTS]'
                : st.status === 'acted'
                ? `03 // DYNAMIC: SWERVED AT t=${st.lockedSec.toFixed(1)}s [SAFE]`
                : '03 // DYNAMIC: WORLD MOVES WHILE YOU THINK',
            color: st.status === 'crashed' ? '#f43f5e' : st.status === 'acted' ? '#76b900' : '#38bdf8',
          },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-5"
        setupScene={setupScene}
        simState={{ status, sec, lockedSec }}
        statusBadge="MOD 2.5 // STATIC vs SEMIDYNAMIC vs DYNAMIC"
        telemetry={[
          { label: 'DELIBERATION TIME', value: `${sec.toFixed(1)}s / 3.8s`, color: '#38bdf8' },
          { label: 'STATIC SCORE', value: '100 PTS (INVARIANT)', color: '#76b900' },
          { label: 'SEMIDYNAMIC SCORE', value: `${chessScore} PTS`, color: '#a78bfa' },
          {
            label: 'DYNAMIC VEHICLE',
            value: status === 'crashed' ? 'COLLISION' : status === 'acted' ? 'EVADED' : `${(5.3 - (sec / 3.8) * 5.3).toFixed(1)}M GAP`,
            color: status === 'crashed' ? '#f43f5e' : '#76b900',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.5 // AIMA SECTION 2.3.2</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.6 [PP. 71–72]</span>
          </div>
          <h2 className="slide-h1">Ba Chế độ Thời gian: Static · Semidynamic · Dynamic</h2>
          <p className="slide-lead">
            Bắt đầu cho cả 3 Agent suy nghĩ tính toán, sau đó bấm <strong>XUẤT QUYẾT ĐỊNH NGAY</strong> trước mốc <code>3.8s</code> (hoặc để trễ quá <code>3.8s</code>) để kiểm chứng hệ quả nhân quả ở từng loại môi trường.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // ĐIỀU KHIỂN THỜI GIAN SUY NGHĨ (DELIBERATION)</span>
            <span className="mono">t = {sec.toFixed(1)}s</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              disabled={status === 'thinking'}
              onClick={() => {
                setSec(0);
                setLockedSec(null);
                setStatus('thinking');
              }}
            >
              BẮT ĐẦU SUY NGHĨ (CHƯA HÀNH ĐỘNG)
            </nve-button>
            <nve-button
              size="sm"
              disabled={status !== 'thinking'}
              onClick={() => {
                setLockedSec(sec);
                setStatus('acted');
              }}
            >
              XUẤT QUYẾT ĐỊNH NGAY (ACT NOW)
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setStatus('idle');
                setSec(0);
                setLockedSec(null);
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${status === 'crashed' ? 'rose' : 'cyan'}`}>
          <strong className="mono">TRACE // </strong>
          {status === 'idle' && 'Sẵn sàng. Bấm "BẮT ĐẦU SUY NGHĨ" để cho đồng hồ thời gian thực chạy.'}
          {status === 'thinking' &&
            `Đang tính toán ở t = ${sec.toFixed(1)}s: Ô chữ đứng yên (100đ); Bàn cờ đứng yên nhưng đồng hồ trừ còn ${chessScore}đ; Xe ngược chiều ở môi trường Dynamic đang lao sát vào bạn!`}
          {status === 'acted' &&
            `Đã xuất hành động tại t = ${lockedSec.toFixed(1)}s: Xe Dynamic kịp đánh lái sang làn phải thoát va chạm; Cờ đồng hồ chốt ${chessScore}đ; Ô chữ giữ nguyên 100đ.`}
          {status === 'crashed' &&
            'QUÁ TRỄ (t = 3.8s): Trong môi trường Dynamic, chưa kịp chọn hành động tương đương với việc đang chọn thực thi "NoOp" (đứng im chịu va chạm)!'}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // PHÂN LOẠI CHUẨN SÁCH AIMA [TR. 71–72]: </strong>
          <br />- <strong>Static</strong> (Ô chữ, Poker theo lượt không bấm giờ): Môi trường và điểm đều không đổi khi nghĩ.
          <br />- <strong>Semidynamic</strong> (Cờ vua có đồng hồ, Phân loại ảnh y tế có hạn chót): Môi trường không đổi, nhưng <strong>điểm hiệu năng tụt theo thời gian</strong>.
          <br />- <strong>Dynamic</strong> (Lái Taxi, Điều khiển phác đồ cấp cứu): Bản thân trạng thái môi trường biến đổi liên tục khi Agent đang suy nghĩ.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // MULTIAGENT & RANDOMIZATION: </strong>
          Taxi tự lái vừa <strong>Cooperative</strong> (cùng tránh đâm nhau) vừa <strong>Competitive</strong> (tranh chỗ đỗ). Trong môi trường cạnh tranh quan sát bán phần (như Poker), chiến lược <strong>ngẫu nhiên hóa (Randomized behavior)</strong> là hợp lý để đối phương không bắt bài được.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.6 — ARCHITECTURE 0: TABLE-DRIVEN AGENT (FIG 2.7 — SUM |P|^t)
// ============================================================================
function Lesson2_6() {
  const [stepsT, setStepsT] = useState(3);
  const [perceptSize, setPerceptSize] = useState(4);
  const [querySeq, setQuerySeq] = useState(['[A,Dirty]']);

  let totalEntries = 0;
  for (let t = 1; t <= stepsT; t++) totalEntries += Math.pow(perceptSize, t);

  const VOCAB = ['[A,Dirty]', '[A,Clean]', '[B,Dirty]', '[B,Clean]'];
  const appendQuery = (tok) => {
    setQuerySeq((prev) => {
      const next = [...prev, tok].slice(-10);
      if (next.length > stepsT) setStepsT(Math.min(10, next.length));
      return next;
    });
  };

  // Compute exact lexicographical table row index for querySeq!
  let rowIndex = 0;
  for (let l = 1; l < querySeq.length; l++) rowIndex += Math.pow(perceptSize, l);
  querySeq.forEach((tok, i) => {
    const digit = Math.max(0, VOCAB.indexOf(tok)) % perceptSize;
    rowIndex += digit * Math.pow(perceptSize, querySeq.length - 1 - i);
  });
  rowIndex += 1;

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 36, 36);

    const bars = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#76b900',
        emissive: '#76b900',
        emissiveIntensity: 0.35,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1, 1.15), mat);
      bar.position.set(-7.2 + i * 1.6, 0.5, 0);
      bar.castShadow = true;
      group.add(bar);
      bars.push(bar);
    }

    const limitPlane = new THREE.Mesh(
      new THREE.BoxGeometry(17.4, 0.07, 2.2),
      new THREE.MeshStandardMaterial({
        color: '#f43f5e',
        emissive: '#f43f5e',
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
      })
    );
    limitPlane.position.set(0, 6.2, 0);
    group.add(limitPlane);

    return {
      cameras: [{ id: 'tower', label: '01 // ĐỒ THỊ THÁP HÀM MŨ 3D', pos: [0, 7.6, 15.6], lookAt: [0, 3.2, 0] }],
      update: (dt, elapsed, st) => {
        bars.forEach((b, idx) => {
          const stepNum = idx + 1;
          const active = stepNum <= st.stepsT;
          const isQueriedCol = stepNum === st.queryLen;
          const h = active ? Math.min(11.6, 0.35 + Math.pow(stepNum, 2.05) * (st.perceptSize / 12)) : 0.14;
          b.scale.y += (h - b.scale.y) * 0.18;
          b.position.y = b.scale.y / 2;
          const overflow = b.scale.y > 6.2;
          const col = !active ? '#1e293b' : isQueriedCol ? '#38bdf8' : overflow ? '#f43f5e' : '#76b900';
          b.material.color.set(col);
          b.material.emissive.set(!active ? '#000000' : col);
          b.material.emissiveIntensity = isQueriedCol ? 0.85 : 0.35;
        });

        return [
          { x: 0, y: 6.55, z: 0, text: 'PHYSICAL MEMORY CEILING [OVERFLOW THRESHOLD]', color: '#f43f5e' },
          {
            x: -7.2 + (st.stepsT - 1) * 1.6,
            y: bars[st.stepsT - 1].scale.y + 0.65,
            z: 0,
            text: `T=${st.stepsT} // |P|^T = ${Math.pow(st.perceptSize, st.stepsT).toLocaleString()} ROWS`,
            color: '#38bdf8',
          },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-6"
        setupScene={setupScene}
        simState={{ stepsT, perceptSize, queryLen: querySeq.length }}
        statusBadge="MOD 2.6 // TABLE-DRIVEN AGENT & EXPONENTIAL TABLE SIZE"
        telemetry={[
          { label: 'PERCEPT SET |P|', value: `${perceptSize}` },
          { label: 'LIFETIME T', value: `${stepsT} STEPS` },
          {
            label: 'TOTAL ROWS SUM |P|^t',
            value: totalEntries.toLocaleString(),
            color: stepsT >= 7 ? '#f43f5e' : '#76b900',
          },
          { label: 'ACTIVE LOOKUP ROW', value: `#${rowIndex.toLocaleString()}`, color: '#38bdf8' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.6 // AIMA SECTION 2.4.1</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.7 [P. 74]</span>
          </div>
          <h2 className="slide-h1">Table-Driven Agent: Bùng nổ Tổ hợp Bảng tra cứu P*</h2>
          <p className="slide-lead">
            Thử nối thêm Percept vào chuỗi truy vấn <code>percepts</code> bên dưới để xem hàm <code>LOOKUP(percepts, table)</code> phải nhảy tới dòng thứ bao nhiêu trong bảng <code>Σ |P|^t</code>.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // NỐI THÊM PERCEPT VÀO CHUỖI TRUY VẤN BẢNG TRA</span>
            <span className="mono">ROW #{rowIndex.toLocaleString()}</span>
          </div>
          <div className="mode-grid">
            {VOCAB.map((tok) => (
              <button key={tok} type="button" className="mode-btn cyan" onClick={() => appendQuery(tok)}>
                + {tok}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              SEQ ({querySeq.length}): {querySeq.join(' -> ')}
            </span>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setQuerySeq(['[A,Dirty]']);
                setStepsT(3);
              }}
            >
              XÓA CHUỖI
            </nve-button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // TUỔI THỌ TÁC TỬ T (1 → 10 BƯỚC)</span>
            <span className="mono">T = {stepsT}</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={stepsT}
            onChange={(e) => setStepsT(Number(e.target.value))}
            className="range-control"
          />

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>03 // SỐ LƯỢNG PERCEPT KHẢ DĨ MỖI BƯỚC |P|</span>
            <span className="mono">|P| = {perceptSize}</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            value={perceptSize}
            onChange={(e) => setPerceptSize(Number(e.target.value))}
            className="range-control"
          />
        </div>

        <div className="info-card rose">
          <strong className="mono">SPEC // SỐ LIỆU TRONG SÁCH AIMA [TR. 74]: </strong>
          Kích thước bảng bằng <code>Σ_(t=1..T) |P|^t</code>. Cờ vua cần ít nhất <code>10^150</code> dòng (vượt xa <code>10^80</code> nguyên tử trong vũ trụ quan sát được). Taxi tự lái chạy 1 giờ với luồng camera 27 MB/giây cần tới hơn <code>10^(250,000,000,000)</code> dòng!
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // BẪY TRẮC NGHIỆM KINH ĐIỂN: </strong>
          4 lý do Table-Driven thất bại: (a) Không vật thể nào chứa nổi bảng; (b) Không đủ thời gian viết bảng; (c) Không tác tử nào học nổi hết các dòng từ kinh nghiệm; (d) Chưa có chỉ dẫn cách điền bảng.
          <br />Lưu ý: Về nguyên lý toán học, <code>TABLE-DRIVEN-AGENT</code> <strong>vẫn cài đặt ĐÚNG hàm tác tử mong muốn</strong> — nó thất bại vì <strong>kích thước bộ nhớ/thời gian</strong>, KHÔNG phải vì "ra quyết định sai"!
        </div>
      </div>
    </div>
  );
}

export const CH2_PART_A = [
  { id: 'ch2-1', chapter: 2, code: '2.1', title: 'Giải phẫu Agent: Function vs Program', Component: Lesson2_1 },
  { id: 'ch2-2', chapter: 2, code: '2.2', title: 'Rationality, Performance Measure & Autonomy', Component: Lesson2_2 },
  { id: 'ch2-3', chapter: 2, code: '2.3', title: 'Buồng lái Taxi 3D: Quan sát Bán phần & PEAS', Component: Lesson2_3 },
  { id: 'ch2-4', chapter: 2, code: '2.4', title: 'Stochastic Transitions & Sequential Domino', Component: Lesson2_4 },
  { id: 'ch2-5', chapter: 2, code: '2.5', title: 'Static · Semidynamic · Dynamic', Component: Lesson2_5 },
  { id: 'ch2-6', chapter: 2, code: '2.6', title: 'Table-Driven Agent & Bùng nổ Σ|P|^t', Component: Lesson2_6 },
];
