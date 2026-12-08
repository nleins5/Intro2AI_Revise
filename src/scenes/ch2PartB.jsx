import React, { useState, useEffect, useCallback } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid, build3DCar, build3DVacuumBot } from './sceneHelpers.js';

// ============================================================================
// LESSON 2.7 — ARCHITECTURE 1: SIMPLE REFLEX AGENT 3D (FIGURES 2.8–2.10)
// ============================================================================
function Lesson2_7() {
  const [variant, setVariant] = useState('full'); // 'full' | 'noloc' | 'random'
  const [playing, setPlaying] = useState(false);
  const [st, setSt] = useState({
    loc: 'A',
    dirtA: true,
    dirtB: true,
    step: 0,
    action: 'STANDBY',
    percept: '[A, Dirty]',
    matchedRule: 'WAITING FOR STEP',
    stuckCount: 0,
  });

  const reset = (v = variant) => {
    setPlaying(false);
    setVariant(v);
    setSt({
      loc: 'A',
      dirtA: true,
      dirtB: true,
      step: 0,
      action: 'STANDBY',
      percept: v === 'full' ? '[A, Dirty]' : '[Dirty]',
      matchedRule: 'READY // CLICK STEP +1 OR AUTO RUN',
      stuckCount: 0,
    });
  };

  const stepOnce = useCallback(() => {
    setSt((prev) => {
      const dirty = prev.loc === 'A' ? prev.dirtA : prev.dirtB;
      const percept =
        variant === 'full' ? `[${prev.loc}, ${dirty ? 'Dirty' : 'Clean'}]` : `[${dirty ? 'Dirty' : 'Clean'}]`;

      let action = 'NoOp';
      let matchedRule = '';
      if (dirty) {
        action = 'Suck';
        matchedRule = 'RULE 1: IF Status == Dirty THEN Suck';
      } else if (variant === 'full') {
        if (prev.loc === 'A') {
          action = 'Right';
          matchedRule = 'RULE 2: IF [A, Clean] THEN Right';
        } else {
          action = 'Left';
          matchedRule = 'RULE 3: IF [B, Clean] THEN Left';
        }
      } else if (variant === 'noloc') {
        action = 'Left';
        matchedRule = 'RULE 2_BROKEN: IF [Clean] THEN Left (No Location Sensor!)';
      } else {
        const coin = Math.random() < 0.5 ? 'Left' : 'Right';
        action = coin;
        matchedRule = `RULE 2_RAND: IF [Clean] THEN FlipCoin() -> ${coin}`;
      }

      let nextLoc = prev.loc;
      let nextDirtA = prev.dirtA;
      let nextDirtB = prev.dirtB;
      let nextStuck = prev.stuckCount;

      if (action === 'Suck') {
        if (prev.loc === 'A') nextDirtA = false;
        else nextDirtB = false;
        nextStuck = 0;
      } else if (action === 'Right') {
        nextLoc = 'B';
        nextStuck = 0;
      } else if (action === 'Left') {
        if (prev.loc === 'A') {
          nextStuck = prev.stuckCount + 1;
        } else {
          nextStuck = 0;
        }
        nextLoc = 'A';
      }

      return {
        loc: nextLoc,
        dirtA: nextDirtA,
        dirtB: nextDirtB,
        step: prev.step + 1,
        action,
        percept,
        matchedRule,
        stuckCount: nextStuck,
      };
    });
  }, [variant]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(stepOnce, 720);
    return () => clearInterval(id);
  }, [playing, stepOnce]);

  const toggleRoomDirt = (room) => {
    setSt((prev) => ({
      ...prev,
      dirtA: room === 'A' ? !prev.dirtA : prev.dirtA,
      dirtB: room === 'B' ? !prev.dirtB : prev.dirtB,
    }));
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 32, 32);

    const makeRoom = (x) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.18, 4.6),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
      );
      pad.position.set(x, 0.09, 0);
      pad.receiveShadow = true;
      group.add(pad);
      return pad;
    };
    const padA = makeRoom(-2.6);
    const padB = makeRoom(2.6);

    // Outer left boundary wall so wall collisions at Room A are physically visible!
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.1, 4.6),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 })
    );
    leftWall.position.set(-5.0, 0.55, 0);
    group.add(leftWall);

    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.25, 1.5),
      new THREE.MeshStandardMaterial({ color: '#64748b', transparent: true, opacity: 0.55 })
    );
    divider.position.set(0, 0.65, -1.55);
    group.add(divider);

    const makeDustGroup = (cx) => {
      const g = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const d = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.22),
          new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#a16207', emissiveIntensity: 0.35 })
        );
        const a = (i / 8) * Math.PI * 2;
        d.position.set(cx + Math.cos(a) * 1.15, 0.28, Math.sin(a) * 1.15);
        g.add(d);
      }
      group.add(g);
      return g;
    };
    const dustA = makeDustGroup(-2.6);
    const dustB = makeDustGroup(2.6);

    const bot = build3DVacuumBot(THREE, '#76b900');
    bot.position.set(-2.6, 0.18, 0);
    group.add(bot);

    // 3 Condition-Action Rule Modules above scene (Figure 2.9 schematic)
    const ruleBlocks = [-2.5, 0, 2.5].map((rx) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.65, 0.65),
        new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', emissiveIntensity: 0 })
      );
      m.position.set(rx, 3.85, -1.8);
      group.add(m);
      return m;
    });

    return {
      cameras: [{ id: 'iso', label: '01 // MÔI TRƯỜNG 2 PHÒNG 3D', pos: [0, 7.6, 11.4], lookAt: [0, 1.2, 0] }],
      update: (dt, elapsed, sim) => {
        dustA.visible = sim.st.dirtA;
        dustB.visible = sim.st.dirtB;
        padA.material.color.set(sim.st.dirtA ? '#2f2416' : '#13261b');
        padB.material.color.set(sim.st.dirtB ? '#2f2416' : '#13261b');

        const isWallCollision = sim.st.stuckCount > 0 && sim.st.loc === 'A' && sim.st.action === 'Left';
        const targetX = sim.st.loc === 'A' ? (isWallCollision ? -3.45 : -2.6) : 2.6;
        bot.position.x += (targetX - bot.position.x) * 0.2;

        leftWall.material.color.set(isWallCollision ? '#f43f5e' : '#475569');

        const activeRuleIdx =
          sim.st.action === 'Suck' ? 0 : sim.st.action === 'Right' ? 1 : sim.st.action === 'Left' ? 2 : -1;
        ruleBlocks.forEach((rb, idx) => {
          const lit = idx === activeRuleIdx;
          const col = isWallCollision && lit ? '#f43f5e' : '#76b900';
          rb.material.color.set(lit ? col : '#1e293b');
          rb.material.emissive.set(lit ? col : '#000000');
          rb.material.emissiveIntensity = lit ? 0.85 : 0;
        });

        bot.userData.ringMat.color.set(isWallCollision ? '#f43f5e' : '#76b900');
        bot.userData.ringMat.emissive.set(isWallCollision ? '#ef4444' : '#76b900');

        return [
          {
            x: 0,
            y: 4.55,
            z: -1.8,
            text: `CONDITION-ACTION RULES // ${sim.st.matchedRule}`,
            color: isWallCollision ? '#f43f5e' : '#76b900',
          },
          {
            x: -2.6,
            y: 0.75,
            z: 2.1,
            text: `ROOM A [${sim.st.dirtA ? 'DIRTY' : 'CLEAN'}]`,
            color: sim.st.dirtA ? '#eab308' : '#76b900',
          },
          {
            x: 2.6,
            y: 0.75,
            z: 2.1,
            text: `ROOM B [${sim.st.dirtB ? 'DIRTY' : 'CLEAN'}]`,
            color: sim.st.dirtB ? '#eab308' : '#76b900',
          },
          {
            x: bot.position.x,
            y: 1.55,
            z: 0,
            text: isWallCollision
              ? `INFINITE LOOP // WALL COLLISION x${sim.st.stuckCount}`
              : `PERCEPT ${sim.st.percept} -> CMD ${sim.st.action}`,
            color: isWallCollision ? '#f43f5e' : '#38bdf8',
          },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-7"
        setupScene={setupScene}
        simState={{ variant, st }}
        statusBadge="MOD 2.7 // ARCHITECTURE 1: SIMPLE REFLEX AGENT"
        telemetry={[
          { label: 'TIME STEP', value: `${st.step}` },
          { label: 'CURRENT PERCEPT', value: st.percept, color: '#38bdf8' },
          { label: 'MATCHED ACTION', value: st.action, color: '#76b900' },
          {
            label: 'LOOP COLLISIONS',
            value: `${st.stuckCount}`,
            color: st.stuckCount > 0 ? '#f43f5e' : '#94a3b8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.7 // ARCHITECTURE 1 OF 5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.8–2.10 [PP. 75–77]</span>
          </div>
          <h2 className="slide-h1">Simple Reflex Agent & Hiện tượng Kẹt Vòng lặp Vô hạn</h2>
          <p className="slide-lead">
            Thực thi hàm <code>SIMPLE-REFLEX-AGENT(percept)</code>: ánh xạ trực tiếp từ <strong>Percept hiện tại → Luật IF–THEN → Action</strong> mà không lưu bất kỳ biến lịch sử nào.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CẤU HÌNH ĐẦU ĐỌC CẢM BIẾN (OBSERVABILITY)</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <button type="button" className={`mode-btn ${variant === 'full' ? 'active' : ''}`} onClick={() => reset('full')}>
              01 // Đủ cảm biến [Location, Status] (Fully Observable)
            </button>
            <button type="button" className={`mode-btn ${variant === 'noloc' ? 'active' : ''}`} onClick={() => reset('noloc')}>
              02 // Mất cảm biến vị trí [Status] — Tất định (Kẹt vòng lặp vô hạn)
            </button>
            <button type="button" className={`mode-btn ${variant === 'random' ? 'active' : ''}`} onClick={() => reset('random')}>
              03 // Mất cảm biến vị trí + Ngẫu nhiên hóa (Randomized Simple Reflex)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // ĐIỀU KHIỂN CHU KỲ & BƠM BỤI TRỰC TIẾP</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button interaction="emphasis" size="sm" onClick={stepOnce}>
              CHẠY 1 BƯỚC (+1 STEP)
            </nve-button>
            <nve-button size="sm" onClick={() => setPlaying((p) => !p)}>
              {playing ? 'TẠM DỪNG AUTO' : 'CHẠY TỰ ĐỘNG'}
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => reset(variant)}>
              ĐẶT LẠI
            </nve-button>
          </div>

          <div className="mode-grid">
            <button type="button" className="mode-btn cyan" onClick={() => toggleRoomDirt('A')}>
              {st.dirtA ? 'Phòng A: Đang BẨN (Bấm làm sạch)' : 'Phòng A: Đang SẠCH (Bấm đổ bụi)'}
            </button>
            <button type="button" className="mode-btn cyan" onClick={() => toggleRoomDirt('B')}>
              {st.dirtB ? 'Phòng B: Đang BẨN (Bấm làm sạch)' : 'Phòng B: Đang SẠCH (Bấm đổ bụi)'}
            </button>
          </div>
        </div>

        <div className={`info-card ${st.stuckCount > 0 ? 'rose' : 'cyan'}`}>
          <strong className="mono">TRACE // </strong>
          {st.matchedRule}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // ĐIỀU KIỆN HOẠT ĐỘNG [TR. 76]: </strong>
          Simple Reflex nén bảng tra <code>4^T</code> khổng lồ xuống chỉ còn vài luật <em>Condition–Action</em> (vd: xe trước đỏ đèn phanh → đạp phanh), nhưng <strong>chỉ hoạt động đúng khi môi trường là Fully Observable</strong>.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // VÒNG LẶP VÔ HẠN & RANDOMIZATION [TR. 76–77]: </strong>
          Trong môi trường quan sát bán phần, Simple Reflex tất định không thể tránh vòng lặp vô hạn. Tung đồng xu ngẫu nhiên (<strong>Randomized Simple Reflex</strong>) giúp thoát khỏi vòng lặp, nhưng trong môi trường đơn tác tử thì ngẫu nhiên vẫn kém hiệu quả hơn thiết kế <strong>Model-Based</strong> có trí nhớ.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.8 — ARCHITECTURE 2: MODEL-BASED REFLEX AGENT 3D (FIGURES 2.11–2.12)
// ============================================================================
function Lesson2_8() {
  const [useModel, setUseModel] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [sim, setSim] = useState({
    loc: 'A',
    dirtA: true,
    dirtB: true,
    memA: '?',
    memB: '?',
    step: 0,
    score: 0,
    action: 'STANDBY',
    updateTick: 0,
  });

  const reset = (m = useModel) => {
    setPlaying(false);
    setUseModel(m);
    setSim({
      loc: 'A',
      dirtA: true,
      dirtB: true,
      memA: '?',
      memB: '?',
      step: 0,
      score: 0,
      action: 'STANDBY',
      updateTick: 0,
    });
  };

  const step = useCallback(() => {
    setSim((prev) => {
      const dirty = prev.loc === 'A' ? prev.dirtA : prev.dirtB;
      // UPDATE-STATE(state, action, percept) using World Evolution + Action Model
      let memA = prev.memA;
      let memB = prev.memB;
      if (prev.loc === 'A') memA = dirty ? 'Dirty' : 'Clean';
      else memB = dirty ? 'Dirty' : 'Clean';

      let action = 'NoOp';
      if (dirty) {
        action = 'Suck';
        if (prev.loc === 'A') memA = 'Clean';
        else memB = 'Clean';
      } else if (useModel && memA === 'Clean' && memB === 'Clean') {
        action = 'NoOp';
      } else {
        action = prev.loc === 'A' ? 'Right' : 'Left';
      }

      let nextLoc = prev.loc;
      let nextDirtA = prev.dirtA;
      let nextDirtB = prev.dirtB;
      if (action === 'Suck') {
        if (prev.loc === 'A') nextDirtA = false;
        else nextDirtB = false;
      } else if (action === 'Right') nextLoc = 'B';
      else if (action === 'Left') nextLoc = 'A';

      // AIMA p. 65 / Ex 2.4b performance measure: +1 per clean square, -1 per Left/Right move
      const cleanPts = (nextDirtA ? 0 : 1) + (nextDirtB ? 0 : 1);
      const movePen = action === 'Left' || action === 'Right' ? -1 : 0;

      return {
        loc: nextLoc,
        dirtA: nextDirtA,
        dirtB: nextDirtB,
        memA,
        memB,
        step: prev.step + 1,
        score: prev.score + cleanPts + movePen,
        action,
        updateTick: prev.updateTick + 1,
      };
    });
  }, [useModel]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(step, 680);
    return () => clearInterval(id);
  }, [playing, step]);

  const injectDirt = (room) => {
    setSim((prev) => ({
      ...prev,
      dirtA: room === 'A' ? true : prev.dirtA,
      dirtB: room === 'B' ? true : prev.dirtB,
    }));
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 32, 32);

    const padA = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.18, 4.5),
      new THREE.MeshStandardMaterial({ color: '#1e293b' })
    );
    padA.position.set(-2.6, 0.09, 0.5);
    const padB = padA.clone();
    padB.material = padA.material.clone();
    padB.position.set(2.6, 0.09, 0.5);
    group.add(padA, padB);

    const makeDust = (cx) => {
      const g = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const d = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.21),
          new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#a16207', emissiveIntensity: 0.35 })
        );
        d.position.set(cx + Math.cos(a) * 1.1, 0.28, 0.5 + Math.sin(a) * 1.1);
        g.add(d);
      }
      group.add(g);
      return g;
    };
    const dustA = makeDust(-2.6);
    const dustB = makeDust(2.6);

    const bot = build3DVacuumBot(THREE, '#38bdf8');
    bot.position.set(-2.6, 0.18, 0.5);
    group.add(bot);

    // Figure 2.11 Schematic 3D Modules: World Evolution Ring + Internal State Register + Action Model Ring
    const gear1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#6d28d9', emissiveIntensity: 0.65 })
    );
    gear1.position.set(-2.4, 3.85, -2.0);

    const gear2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.65 })
    );
    gear2.position.set(2.4, 3.85, -2.0);

    const stateCube = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.05, 0.7),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.55 })
    );
    stateCube.position.set(0, 3.85, -2.0);
    group.add(gear1, gear2, stateCube);

    return {
      cameras: [{ id: 'iso', label: '01 // SƠ ĐỒ MODEL-BASED 3D', pos: [0, 7.6, 11.8], lookAt: [0, 1.8, 0] }],
      update: (dt, elapsed, stProps) => {
        const s = stProps.sim;
        dustA.visible = s.dirtA;
        dustB.visible = s.dirtB;
        padA.material.color.set(s.dirtA ? '#332616' : '#13281c');
        padB.material.color.set(s.dirtB ? '#332616' : '#13281c');

        const tx = s.loc === 'A' ? -2.6 : 2.6;
        bot.position.x += (tx - bot.position.x) * 0.2;

        gear1.visible = stProps.useModel;
        gear2.visible = stProps.useModel;
        stateCube.visible = stProps.useModel;

        // Causal discrete rotation driven by actual UPDATE-STATE ticks (not idle spinning!)
        const targetAngle = s.updateTick * (Math.PI / 4);
        gear1.rotation.z += (targetAngle - gear1.rotation.z) * 0.2;
        gear2.rotation.z += (-targetAngle - gear2.rotation.z) * 0.2;

        const labels = [
          {
            x: bot.position.x,
            y: 1.55,
            z: 0.5,
            text: `STEP #${s.step} // CMD: ${s.action} // SCORE: ${s.score}`,
            color: s.action === 'NoOp' ? '#76b900' : '#eab308',
          },
          { x: -2.6, y: 0.75, z: 2.6, text: `ROOM A [${s.dirtA ? 'DIRTY' : 'CLEAN'}]`, color: s.dirtA ? '#eab308' : '#76b900' },
          { x: 2.6, y: 0.75, z: 2.6, text: `ROOM B [${s.dirtB ? 'DIRTY' : 'CLEAN'}]`, color: s.dirtB ? '#eab308' : '#76b900' },
        ];
        if (stProps.useModel) {
          labels.push(
            { x: -2.4, y: 4.85, z: -2.0, text: '01 // HOW WORLD EVOLVES', color: '#a78bfa' },
            { x: 0, y: 4.75, z: -2.0, text: `INTERNAL STATE [A=${s.memA}, B=${s.memB}]`, color: '#76b900' },
            { x: 2.4, y: 4.85, z: -2.0, text: '02 // WHAT MY ACTIONS DO', color: '#38bdf8' }
          );
        }
        return labels;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-8"
        setupScene={setupScene}
        simState={{ useModel, sim }}
        statusBadge="MOD 2.8 // ARCHITECTURE 2: MODEL-BASED REFLEX AGENT"
        telemetry={[
          {
            label: 'INTERNAL STATE',
            value: useModel ? `A=${sim.memA}, B=${sim.memB}` : 'DISABLED (STATELESS)',
            color: useModel ? '#76b900' : '#f43f5e',
          },
          { label: 'CURRENT ACTION', value: sim.action, color: '#38bdf8' },
          { label: 'NET SCORE (-1/MOVE)', value: `${sim.score} PTS`, color: '#76b900' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.8 // ARCHITECTURE 2 OF 5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.11–2.12 [PP. 77–78]</span>
          </div>
          <h2 className="slide-h1">Model-Based Reflex Agent: Trạng thái Nội tại & Mô hình Thế giới</h2>
          <p className="slide-lead">
            Với hàm chấm điểm phạt <code>-1 điểm</code> mỗi lần di chuyển (Bài tập 2.4b / tr. 65): chạy thử 8 bước ở cả 2 chế độ để thấy Model-Based biết phát lệnh <code>NoOp</code> ngay khi thanh ghi nhớ xác nhận cả 2 phòng đã sạch.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // SO SÁNH KIẾN TRÚC CÓ MÔ HÌNH vs KHÔNG MÔ HÌNH</div>
          <div className="mode-grid">
            <button type="button" className={`mode-btn ${useModel ? 'active' : ''}`} onClick={() => reset(true)}>
              Model-Based Reflex (Có Internal State + Model)
            </button>
            <button type="button" className={`mode-btn ${!useModel ? 'active' : ''}`} onClick={() => reset(false)}>
              Simple Reflex (Di chuyển qua lại bị trừ điểm mãi)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // ĐIỀU KHIỂN CHU KỲ UPDATE-STATE & ĐỔ BỤI</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <nve-button interaction="emphasis" size="sm" onClick={step}>
              CHẠY 1 BƯỚC (+1 STEP)
            </nve-button>
            <nve-button size="sm" onClick={() => setPlaying((p) => !p)}>
              {playing ? 'TẠM DỪNG AUTO' : 'CHẠY SO ĐIỂM TỰ ĐỘNG'}
            </nve-button>
            <nve-button size="sm" container="flat" onClick={() => reset(useModel)}>
              ĐẶT LẠI
            </nve-button>
          </div>

          <div className="mode-grid">
            <button type="button" className="mode-btn cyan" onClick={() => injectDirt('A')}>
              Đổ bụi phát sinh tại Phòng A
            </button>
            <button type="button" className="mode-btn cyan" onClick={() => injectDirt('B')}>
              Đổ bụi phát sinh tại Phòng B
            </button>
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // HAI LOẠI TRI THỨC TRONG UPDATE-STATE [TR. 77]: </strong>
          Để cập nhật trạng thái nội tại <code>state &lt;- UPDATE-STATE(state, action, percept)</code>, Agent bắt buộc phải có Mô hình (Model) gồm 2 phần:
          <br />1. <strong>How the world evolves:</strong> Thế giới tự biến đổi ra sao độc lập với tác tử (phòng sạch có tự bẩn lại không, xe bên cạnh đang trôi đi đâu).
          <br />2. <strong>What my actions do:</strong> Hành động của tác tử làm thay đổi trạng thái thế giới thế nào.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // GIỚI HẠN CỦA MODEL-BASED REFLEX: </strong>
          Trong môi trường quan sát bán phần, trạng thái nội tại thường là một <strong>"best guess" (ước lượng tốt nhất / Belief State)</strong> chứ hiếm khi biết chắc chắn 100%. Tuy nhiên, Model-Based Reflex vẫn chỉ khớp luật phản xạ chứ chưa biết lập kế hoạch hướng tới một <strong>Đích đến (Goal)</strong>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.9 — ARCHITECTURE 3: GOAL-BASED AGENT 3D (FIGURE 2.13)
// CAUSAL GRAPH WAYPOINT PLANNER & DYNAMIC REPLANNING
// ============================================================================
const GOALS_3D = [
  { id: 'north', name: 'NORTH // SÂN BAY', pos: [0, -7.2], color: '#76b900', routeDesc: 'Trục thẳng Bắc (0 -> -7.2)' },
  { id: 'east', name: 'EAST // BỆNH VIỆN', pos: [7.2, 0], color: '#38bdf8', routeDesc: 'Rẽ phải trục Đông (0 -> +7.2)' },
  { id: 'west', name: 'WEST // KHU ĐẠI HỌC', pos: [-7.2, 0], color: '#eab308', routeDesc: 'Rẽ trái trục Tây (0 -> -7.2)' },
];

function computePlannedWaypoints(goalId, roadblockNorth) {
  if (goalId === 'north' && !roadblockNorth) {
    return [
      [0, 7.2],
      [0, 0],
      [0, -7.2],
    ];
  }
  if (goalId === 'north' && roadblockNorth) {
    return [
      [0, 7.2],
      [0, 0],
      [5.4, 0],
      [5.4, -7.2],
      [0, -7.2],
    ];
  }
  if (goalId === 'east') {
    return [
      [0, 7.2],
      [0, 0],
      [7.2, 0],
    ];
  }
  return [
    [0, 7.2],
    [0, 0],
    [-7.2, 0],
  ];
}

function Lesson2_9() {
  const [goalId, setGoalId] = useState('north');
  const [roadblockNorth, setRoadblockNorth] = useState(false);
  const [driveProgress, setDriveProgress] = useState(0);
  const [driving, setDriving] = useState(false);

  const curGoal = GOALS_3D.find((g) => g.id === goalId);

  useEffect(() => {
    if (!driving) return;
    const id = setTimeout(() => {
      const next = Math.round((driveProgress + 0.025) * 1000) / 1000;
      if (next >= 1) {
        setDriveProgress(1);
        setDriving(false);
      } else {
        setDriveProgress(next);
      }
    }, 40);
    return () => clearTimeout(id);
  }, [driving, driveProgress]);

  const changeGoal = (nextGoal) => {
    setGoalId(nextGoal);
    setDriveProgress(0);
    setDriving(true);
  };

  const toggleBarrier = () => {
    setGoalId('north');
    setRoadblockNorth((b) => !b);
    setDriveProgress(0);
    setDriving(true);
  };

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const roadMat = new THREE.MeshStandardMaterial({ color: '#171f2c', roughness: 0.85 });
    const nsRoad = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 19), roadMat);
    nsRoad.position.y = 0.04;
    const ewRoad = new THREE.Mesh(new THREE.BoxGeometry(19, 0.08, 3.8), roadMat);
    ewRoad.position.y = 0.04;
    const detourRoad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 8.4), roadMat);
    detourRoad.position.set(5.4, 0.035, -3.6);
    const detourTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.07, 2.3), roadMat);
    detourTop.position.set(2.8, 0.035, -7.2);
    group.add(nsRoad, ewRoad, detourRoad, detourTop);

    const beacons = {};
    GOALS_3D.forEach((g) => {
      const pin = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.8, 0.95),
        new THREE.MeshStandardMaterial({ color: g.color, emissive: g.color, emissiveIntensity: 0.65 })
      );
      pin.position.set(g.pos[0], 1.1, g.pos[1]);
      group.add(pin);
      beacons[g.id] = pin;
    });

    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 1.15, 0.65),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.7 })
    );
    barrier.position.set(0, 0.6, -3.5);
    group.add(barrier);

    const car = build3DCar(THREE, { bodyColor: '#76b900', isTaxi: true });
    car.position.set(0, 0, 7.2);
    group.add(car);

    const pathNodes = [];
    for (let i = 0; i < 16; i++) {
      const dot = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.12, 0.26),
        new THREE.MeshStandardMaterial({ color: '#8ee000', emissive: '#76b900', emissiveIntensity: 1.0 })
      );
      group.add(dot);
      pathNodes.push(dot);
    }

    return {
      cameras: [{ id: 'city', label: '01 // MẠNG LƯỚI GIAO LỘ 3D', pos: [0, 12.6, 14.6], lookAt: [0, 0.5, -1] }],
      update: (dt, elapsed, st) => {
        barrier.visible = st.roadblockNorth;

        Object.entries(beacons).forEach(([id, pin]) => {
          const active = id === st.goalId;
          pin.scale.setScalar(active ? 1.15 : 0.72);
          pin.material.emissiveIntensity = active ? 0.9 : 0.18;
        });

        const waypoints = computePlannedWaypoints(st.goalId, st.roadblockNorth);
        const sampleCurve = (u) => {
          const clamped = Math.max(0, Math.min(0.9999, u));
          const segs = waypoints.length - 1;
          const f = clamped * segs;
          const idx = Math.floor(f);
          const local = f - idx;
          const a = waypoints[idx];
          const b = waypoints[idx + 1];
          return [a[0] + (b[0] - a[0]) * local, a[1] + (b[1] - a[1]) * local];
        };

        pathNodes.forEach((node, i) => {
          const u = (i + 1) / (pathNodes.length + 1);
          const [px, pz] = sampleCurve(u);
          node.position.set(px, 0.22, pz);
          node.material.color.set(u <= st.driveProgress ? '#38bdf8' : '#8ee000');
        });

        const [cx, cz] = sampleCurve(st.driveProgress);
        const [nx, nz] = sampleCurve(Math.min(0.9999, st.driveProgress + 0.03));
        car.position.set(cx, 0, cz);
        if (st.driveProgress < 0.98) {
          car.rotation.y = Math.atan2(cx - nx, cz - nz);
        }

        return [
          ...GOALS_3D.map((g) => ({
            x: g.pos[0],
            y: 2.5,
            z: g.pos[1],
            text: g.id === st.goalId ? `ACTIVE GOAL // ${g.name}` : g.name,
            color: g.id === st.goalId ? g.color : '#64748b',
          })),
          ...(st.roadblockNorth
            ? [{ x: 0, y: 1.85, z: -3.5, text: 'ROADBLOCK [SEARCH RE-ROUTED EAST]', color: '#f43f5e' }]
            : []),
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-9"
        setupScene={setupScene}
        simState={{ goalId, roadblockNorth, driveProgress }}
        statusBadge="MOD 2.9 // ARCHITECTURE 3: GOAL-BASED AGENT"
        telemetry={[
          { label: 'ACTIVE GOAL', value: curGoal.name, color: curGoal.color },
          { label: 'DECISION ENGINE', value: 'SEARCH & PLANNING' },
          {
            label: 'PLANNED TRAJECTORY',
            value: goalId === 'north' && roadblockNorth ? 'DETOUR VIA EAST BYPASS' : curGoal.routeDesc,
            color: '#38bdf8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.9 // ARCHITECTURE 3 OF 5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.13 [PP. 78–79]</span>
          </div>
          <h2 className="slide-h1">Goal-Based Agent: Dự phóng Tương lai & Tái lập Kế hoạch</h2>
          <p className="slide-lead">
            Tại ngã tư, biết trạng thái hiện tại là chưa đủ — hướng rẽ phụ thuộc vào <strong>Goal</strong>. Chọn đích đến hoặc dựng rào chắn để kích hoạt bộ lập kế hoạch tìm đường và điều khiển xe chạy theo quỹ đạo mới.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CHỌN ĐÍCH ĐẾN (GOAL) & CHẠY XE THEO KẾ HOẠCH</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {GOALS_3D.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`mode-btn ${goalId === g.id ? 'active' : ''}`}
                onClick={() => changeGoal(g.id)}
              >
                <span>{g.name}</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>CHỌN & CHẠY</span>
              </button>
            ))}
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // THAY ĐỔI CẤU TRÚC ĐƯỜNG (DYNAMIC RE-PLANNING)</div>
          <button
            type="button"
            className={`mode-btn cyan ${roadblockNorth ? 'active' : ''}`}
            onClick={toggleBarrier}
          >
            {roadblockNorth
              ? 'Rào chắn trục Bắc: ĐANG BẬT (Đã tự tìm đường vòng qua nhánh Đông)'
              : 'Rào chắn trục Bắc: ĐANG TẮT (Bấm để chặn đường thẳng đi Sân bay)'}
          </button>

          <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              onClick={() => {
                setDriveProgress(0);
                setDriving(true);
              }}
            >
              CHẠY LẠI QUỸ ĐẠO ĐÃ LẬP
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setDriving(false);
                setDriveProgress(0);
              }}
            >
              VỀ VẠCH XUẤT PHÁT
            </nve-button>
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // LINH HOẠT HƠN REFLEX AGENT [TR. 79]: </strong>
          Muốn đổi điểm đến của Reflex Agent, kỹ sư phải viết lại toàn bộ tập luật <code>IF–THEN</code>. Với <strong>Goal-Based Agent</strong>, chỉ cần truyền Goal mới vào, bộ <strong>Search & Planning</strong> sẽ tự suy tính câu hỏi <em>"What will it be like if I do action A?"</em> để sinh chuỗi hành động mới.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // GIỚI HẠN NHỊ PHÂN CỦA GOAL: </strong>
          Goal chỉ phân biệt thô <strong>trạng thái Đạt (Goal) vs Không đạt (Non-goal)</strong>. Khi có nhiều lộ trình cùng tới đích nhưng khác nhau về tốc độ, chi phí và rủi ro bất định, Goal-Based không xếp hạng được lộ trình nào tối ưu hơn → Cần <strong>Utility-Based Agent</strong>.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.10 — ARCHITECTURE 4: UTILITY-BASED AGENT 3D (FIGURE 2.14)
// LIVE EXPECTED UTILITY + STOCHASTIC TRIP EXECUTION SAMPLER
// ============================================================================
function Lesson2_10() {
  const [safetyWeight, setSafetyWeight] = useState(50);
  const [stormProb, setStormProb] = useState(25);
  const [tripRun, setTripRun] = useState({
    phase: 'idle', // 'idle' | 'driving' | 'finished'
    progress: 0,
    weatherSampled: 'CLEAR',
    realizedU: null,
    chosenName: '',
    chosenEU: null,
  });

  const pStorm = stormProb / 100;
  const speedW = (100 - safetyWeight) / 100;
  const safeW = safetyWeight / 100;

  const routes = [
    {
      id: 'shortcut',
      code: 'ROUTE A // ĐÈO CAO TỐC',
      x: -4.4,
      uClear: Math.round(96 * speedW + 55 * safeW),
      uStorm: Math.round(30 * speedW - 45 * safeW),
      desc: 'Tốc độ cao nhất khi trời quang, nhưng nguy cơ sạt lở âm điểm nặng nếu gặp bão.',
    },
    {
      id: 'middle',
      code: 'ROUTE B // QUỐC LỘ CHUẨN',
      x: 0,
      uClear: Math.round(76 * speedW + 78 * safeW),
      uStorm: Math.round(58 * speedW + 52 * safeW),
      desc: 'Cân bằng dung hòa giữa thời gian di chuyển và mức độ an toàn.',
    },
    {
      id: 'valley',
      code: 'ROUTE C // THUNG LŨNG KÍN',
      x: 4.4,
      uClear: Math.round(48 * speedW + 98 * safeW),
      uStorm: Math.round(45 * speedW + 94 * safeW),
      desc: 'Quãng đường xa hơn nhưng an toàn ổn định gần như tuyệt đối bất chấp mưa bão.',
    },
  ].map((r) => ({
    ...r,
    eu: Math.round((1 - pStorm) * r.uClear + pStorm * r.uStorm),
  }));

  const bestRoute = [...routes].sort((a, b) => b.eu - a.eu)[0];

  const executeStochasticTrip = () => {
    if (tripRun.phase === 'driving') return;
    const isStorm = Math.random() < pStorm;
    const realized = isStorm ? bestRoute.uStorm : bestRoute.uClear;
    setTripRun({
      phase: 'driving',
      progress: 0,
      weatherSampled: isStorm ? 'STORM' : 'CLEAR',
      realizedU: realized,
      chosenName: bestRoute.code,
      chosenEU: bestRoute.eu,
      chosenX: bestRoute.x,
    });
  };

  useEffect(() => {
    if (tripRun.phase !== 'driving') return;
    const id = setTimeout(() => {
      const next = Math.round((tripRun.progress + 0.04) * 100) / 100;
      if (next >= 1) {
        setTripRun((t) => ({ ...t, phase: 'finished', progress: 1 }));
      } else {
        setTripRun((t) => ({ ...t, progress: next }));
      }
    }, 40);
    return () => clearTimeout(id);
  }, [tripRun]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const goalGate = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.35, 0.45),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.75 })
    );
    goalGate.position.set(0, 2.4, -7.0);
    group.add(goalGate);

    const xs = [-4.4, 0, 4.4];
    const lanes = xs.map((x) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: '#1b2230' })
      );
      strip.position.set(x, 0.07, 0);
      group.add(strip);

      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 1, 1.25),
        new THREE.MeshStandardMaterial({ color: '#475569', emissive: '#000000', emissiveIntensity: 0.4 })
      );
      pillar.position.set(x, 0.5, -5.0);
      group.add(pillar);

      return { x, strip, pillar };
    });

    // Storm hazard block appearing on Route A when weatherSampled === 'STORM'
    const stormRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#9f1239', emissiveIntensity: 0.6 })
    );
    stormRock.position.set(-4.4, 0.85, -1.2);
    stormRock.visible = false;
    group.add(stormRock);

    const car = build3DCar(THREE, { bodyColor: '#76b900', isTaxi: true });
    car.position.set(0, 0.14, 5.6);
    group.add(car);

    return {
      cameras: [{ id: 'eu', label: '01 // BA TUYẾN ĐƯỜNG & CỘT EU 3D', pos: [0, 8.2, 14.5], lookAt: [0, 1.5, -1] }],
      update: (dt, elapsed, st) => {
        lanes.forEach((ln, idx) => {
          const r = st.routes[idx];
          const isBest = r.id === st.bestId;
          const h = Math.max(0.35, r.eu / 15);
          ln.pillar.scale.y += (h - ln.pillar.scale.y) * 0.16;
          ln.pillar.position.y = ln.pillar.scale.y / 2;
          ln.pillar.material.color.set(isBest ? '#76b900' : '#334155');
          ln.pillar.material.emissive.set(isBest ? '#76b900' : '#000000');
          ln.strip.material.color.set(isBest ? '#182b18' : '#18202c');
        });

        const activeLaneX = st.tripRun.phase === 'idle' ? st.bestX : st.tripRun.chosenX;
        car.position.x += (activeLaneX - car.position.x) * 0.16;
        const zPos = st.tripRun.phase === 'idle' ? 5.6 : 5.6 - st.tripRun.progress * 9.2;
        car.position.z = zPos;

        stormRock.visible =
          (st.tripRun.phase === 'driving' || st.tripRun.phase === 'finished') &&
          st.tripRun.weatherSampled === 'STORM';

        return st.routes.map((r, idx) => ({
          x: lanes[idx].x,
          y: lanes[idx].pillar.scale.y + 0.75,
          z: -5.0,
          text: `${r.id === st.bestId ? 'ARGMAX // ' : ''}${r.code} [EU = ${r.eu}]`,
          color: r.id === st.bestId ? '#8ee000' : '#94a3b8',
        }));
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-10"
        setupScene={setupScene}
        simState={{ routes, bestId: bestRoute.id, bestX: bestRoute.x, tripRun }}
        statusBadge="MOD 2.10 // ARCHITECTURE 4: UTILITY-BASED AGENT"
        telemetry={[
          { label: 'OPTIMAL POLICY a*', value: bestRoute.code, color: '#76b900' },
          { label: 'MAX EXPECTED UTILITY', value: `EU = ${bestRoute.eu}`, color: '#8ee000' },
          { label: 'P(STORM)', value: `${stormProb}%`, color: '#eab308' },
          {
            label: 'LAST TRIP OUTCOME',
            value: tripRun.realizedU !== null ? `${tripRun.weatherSampled} (U=${tripRun.realizedU})` : 'NOT RUN',
            color: '#38bdf8',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.10 // ARCHITECTURE 4 OF 5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.14 [P. 80]</span>
          </div>
          <h2 className="slide-h1">Utility-Based Agent: Tối đa hóa Tiện ích Kỳ vọng (Expected Utility)</h2>
          <p className="slide-lead">
            Cả 3 tuyến đường đều dẫn tới cùng cổng đích! Điều chỉnh trọng số ưu tiên <strong>Tốc độ vs An toàn</strong> và xác suất mưa bão <code>P(storm)</code> để xem cột <code>EU = Σ P(s&apos;|s,a)·U(s&apos;)</code> tự động chọn tuyến tối ưu.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // ĐÁNH ĐỔI MỤC TIÊU: TỐC ĐỘ (0%) &lt;-&gt; AN TOÀN (100%)</span>
            <span className="mono">AN TOÀN {safetyWeight}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={safetyWeight}
            onChange={(e) => {
              setSafetyWeight(Number(e.target.value));
              setTripRun((t) => ({ ...t, phase: 'idle' }));
            }}
            className="range-control"
          />

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // ĐỘ BẤT ĐỊNH THỜI TIẾT: XÁC SUẤT BÃO P(STORM)</span>
            <span className="mono">{stormProb}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={85}
            value={stormProb}
            onChange={(e) => {
              setStormProb(Number(e.target.value));
              setTripRun((t) => ({ ...t, phase: 'idle' }));
            }}
            className="range-control"
          />

          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              disabled={tripRun.phase === 'driving'}
              onClick={executeStochasticTrip}
            >
              CHẠY THỬ CHUYẾN ĐI (LẤY MẪU BÃO NGẪU NHIÊN)
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() =>
                setTripRun({
                  phase: 'idle',
                  progress: 0,
                  weatherSampled: 'CLEAR',
                  realizedU: null,
                  chosenName: '',
                  chosenEU: null,
                })
              }
            >
              ĐẶT LẠI XE
            </nve-button>
          </div>
        </div>

        {tripRun.phase === 'finished' && (
          <div className="info-card cyan">
            <strong className="mono">TRACE // KẾT QUẢ CHUYẾN ĐI: </strong>
            Đã chọn <strong>{tripRun.chosenName}</strong> (Kỳ vọng <code>EU = {tripRun.chosenEU}</code>). Thời tiết thực tế xảy ra: <strong>{tripRun.weatherSampled}</strong> → Tiện ích thực nhận <code>U(s&apos;) = {tripRun.realizedU}</code>. (Agent hợp lý luôn chọn <code>argmax EU</code> trước khi biết kết quả ngẫu nhiên!).
          </div>
        )}

        <div className="info-card green">
          <strong className="mono">SPEC // {bestRoute.code} (EU = {bestRoute.eu}): </strong>
          {bestRoute.desc} (Trời quang: <code>U={bestRoute.uClear}</code> | Gặp bão: <code>U={bestRoute.uStorm}</code>).
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // 2 TRƯỜNG HỢP BẮT BUỘC DÙNG UTILITY [TR. 80]: </strong>
          1. Khi có nhiều <strong>mục tiêu xung đột nhau</strong> không thể đạt đồng thời (vd: tốc độ vs an toàn), hàm Utility định lượng tỷ lệ đánh đổi.
          <br />2. Khi có nhiều mục tiêu hoặc kết quả <strong>không chắc chắn đạt được 100%</strong>, Utility cho phép cân trọng số giá trị theo xác suất thành công (<code>Expected Utility</code>).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.11 — ARCHITECTURE 5: LEARNING AGENT 3D (FIGURE 2.15 — 4 MODULES)
// TRUE CAUSAL KINEMATIC BRAKING & PARAMETER UPDATE LOOP
// ============================================================================
function Lesson2_11() {
  const [surface, setSurface] = useState('dry'); // 'dry' (optimal brakeDist = 16.0m) | 'wet' (optimal = 22.8m)
  const [brakeDist, setBrakeDist] = useState(6.0); // Learned policy parameter inside Performance Element!
  const [episodeCount, setEpisodeCount] = useState(0);
  const [runPhase, setRunPhase] = useState('idle'); // 'idle' | 'driving' | 'critic' | 'updating' | 'done'
  const [animProgress, setAnimProgress] = useState(0);
  const [lastError, setLastError] = useState(null);
  const [activeComp, setActiveComp] = useState('critic');
  const [trace, setTrace] = useState(
    'Thông số phanh ban đầu của Performance Element đang chưa huấn luyện (brakeDist = 6.0m, trong khi đường khô cần 16.0m). Hãy bấm "CHẠY 1 EPISODE & HỌC" để thấy Critic đo sai số và Learning Element tự sửa tham số!'
  );

  const requiredPhysicsDist = surface === 'dry' ? 16.0 : 22.8;

  const runTrainingEpisode = (explore = false) => {
    if (runPhase === 'driving' || runPhase === 'critic' || runPhase === 'updating') return;
    let trialDist = brakeDist;
    if (explore) {
      // Problem Generator injects exploratory perturbation!
      const delta = (Math.random() < 0.5 ? 1 : -1) * 3.2;
      trialDist = Math.round(Math.max(3, Math.min(28, brakeDist + delta)) * 10) / 10;
      setBrakeDist(trialDist);
      setActiveComp('generator');
      setTrace(
        `PROBLEM GENERATOR KÍCH HOẠT: Chủ động thử nghiệm ngưỡng phanh thăm dò mới brakeDist = ${trialDist.toFixed(1)}m để thu thập dữ liệu ma sát!`
      );
    } else {
      setActiveComp('performance');
      setTrace(
        `EPISODE #${episodeCount + 1} [PERFORMANCE ELEMENT]: Xe xuất phát và đạp phanh cách vạch chuẩn ${trialDist.toFixed(1)}m...`
      );
    }
    setAnimProgress(0);
    setRunPhase('driving');
  };

  useEffect(() => {
    if (runPhase !== 'driving' && runPhase !== 'critic' && runPhase !== 'updating') return;

    const id = setTimeout(() => {
      if (runPhase === 'driving') {
        const next = Math.round((animProgress + 0.05) * 100) / 100;
        if (next >= 1) {
          const errMeters = Math.round((requiredPhysicsDist - brakeDist) * 10) / 10;
          setLastError(errMeters);
          setAnimProgress(0);
          setRunPhase('critic');
          setActiveComp('critic');
          setTrace(
            `CRITIC ĐỐI CHIẾU EXTERNAL PERFORMANCE STANDARD: Sai số đỗ xe = ${errMeters > 0 ? '+' : ''}${errMeters.toFixed(1)}m (${
              Math.abs(errMeters) <= 0.3
                ? 'ĐỖ CHUẨN VẠCH!'
                : errMeters > 0
                ? 'Trượt lố qua vạch chuẩn'
                : 'Dừng non trước vạch chuẩn'
            }). Đang gửi tín hiệu phản hồi sang Learning Element...`
          );
        } else {
          setAnimProgress(next);
        }
        return;
      }

      if (runPhase === 'critic') {
        const next = animProgress + 0.12;
        if (next >= 1) {
          setAnimProgress(0);
          setRunPhase('updating');
          setActiveComp('learning');
        } else {
          setAnimProgress(next);
        }
        return;
      }

      if (runPhase === 'updating') {
        const next = animProgress + 0.12;
        if (next >= 1) {
          const lr = 0.68;
          const updated = Math.round(Math.max(3, Math.min(28, brakeDist + lr * lastError)) * 10) / 10;
          setBrakeDist(updated);
          setEpisodeCount((c) => c + 1);
          setRunPhase('done');
          setAnimProgress(1);
          setTrace(
            `LEARNING ELEMENT CẬP NHẬT POLICY: Điều chỉnh tham số phanh trong Performance Element từ ${brakeDist.toFixed(1)}m -> ${updated.toFixed(1)}m. Bấm chạy Episode tiếp theo để kiểm chứng xe đỗ sát vạch hơn!`
          );
        } else {
          setAnimProgress(next);
        }
      }
    }, 38);

    return () => clearTimeout(id);
  }, [runPhase, animProgress, brakeDist, requiredPhysicsDist, lastError]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const trackMat = new THREE.MeshStandardMaterial({ color: '#1b2330', roughness: 0.75 });
    const track = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.1, 3.6), trackMat);
    track.position.set(0, 0.05, 1.8);
    group.add(track);

    const stopLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 3.6),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 1.0 })
    );
    stopLine.position.set(2.2, 0.08, 1.8);
    group.add(stopLine);

    // Brake trigger marker showing where Performance Element currently applies brakes!
    const brakeMarker = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.13, 3.4),
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#eab308', emissiveIntensity: 0.7 })
    );
    brakeMarker.position.set(-2.0, 0.08, 1.8);
    group.add(brakeMarker);

    const car = build3DCar(THREE, { bodyColor: '#38bdf8', isTaxi: true });
    car.rotation.y = -Math.PI / 2;
    car.position.set(-6.5, 0.1, 1.8);
    group.add(car);

    // 4 Floating 3D Modules of Learning Agent (Figure 2.15)
    const modDefs = [
      { id: 'critic', pos: [-4.3, 4.35, -2.2], col: '#f43f5e' },
      { id: 'learning', pos: [0, 4.75, -2.2], col: '#38bdf8' },
      { id: 'generator', pos: [4.3, 4.35, -2.2], col: '#eab308' },
      { id: 'performance', pos: [0, 2.65, -1.2], col: '#76b900' },
    ];
    const mods = {};
    modDefs.forEach((m) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.85, 0.85),
        new THREE.MeshStandardMaterial({ color: m.col, emissive: m.col, emissiveIntensity: 0.35 })
      );
      mesh.position.set(...m.pos);
      group.add(mesh);
      mods[m.id] = mesh;
    });

    // Causal Feedback Packet traveling Critic -> Learning -> Performance
    const signalCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 1.5 })
    );
    signalCube.visible = false;
    group.add(signalCube);

    return {
      cameras: [{ id: 'learn', label: '01 // SƠ ĐỒ 4 BỘ PHẬN LEARNING AGENT', pos: [0, 7.3, 13.4], lookAt: [0, 2.3, 0] }],
      update: (dt, elapsed, st) => {
        trackMat.color.set(st.surface === 'wet' ? '#10273b' : '#1b2330');
        trackMat.roughness = st.surface === 'wet' ? 0.12 : 0.78;

        // Map brakeDist (3..28m) onto 3D track coordinate left of stopLine (x = 2.2)
        const markerX = Math.max(-6.2, 2.2 - st.brakeDist * 0.34);
        brakeMarker.position.x += (markerX - brakeMarker.position.x) * 0.2;

        // Compute physical stop position from current brakeDist vs requiredPhysicsDist!
        const errM = st.requiredPhysicsDist - st.brakeDist;
        const stopWorldX = Math.max(-3.5, Math.min(7.6, 2.2 + errM * 0.48));

        if (st.runPhase === 'idle') {
          car.position.x += (-6.5 - car.position.x) * 0.2;
        } else if (st.runPhase === 'driving') {
          const ease = 1 - Math.pow(1 - st.animProgress, 2.3);
          car.position.x = -6.5 + ease * (stopWorldX + 6.5);
        } else {
          car.position.x = stopWorldX;
        }

        // Causal signal packet animation across Critic -> Learning Element -> Performance Element!
        if (st.runPhase === 'critic') {
          signalCube.visible = true;
          signalCube.material.color.set('#f43f5e');
          signalCube.material.emissive.set('#f43f5e');
          signalCube.position.set(
            -4.3 + st.animProgress * 4.3,
            4.35 + st.animProgress * 0.4,
            -2.2
          );
        } else if (st.runPhase === 'updating') {
          signalCube.visible = true;
          signalCube.material.color.set('#38bdf8');
          signalCube.material.emissive.set('#38bdf8');
          signalCube.position.set(
            0,
            4.75 - st.animProgress * 2.1,
            -2.2 + st.animProgress * 1.0
          );
        } else {
          signalCube.visible = false;
        }

        Object.entries(mods).forEach(([id, mesh]) => {
          const sel = id === st.activeComp;
          mesh.scale.setScalar(sel ? 1.12 : 0.96);
          mesh.material.emissiveIntensity = sel ? 1.1 : 0.3;
        });

        return [
          { x: -4.3, y: 5.15, z: -2.2, text: '01 // CRITIC [EXTERNAL STANDARD]', color: '#f43f5e' },
          { x: 0, y: 5.55, z: -2.2, text: '02 // LEARNING ELEMENT', color: '#38bdf8' },
          { x: 4.3, y: 5.15, z: -2.2, text: '03 // PROBLEM GENERATOR', color: '#eab308' },
          {
            x: 0,
            y: 3.35,
            z: -1.2,
            text: `04 // PERFORMANCE ELEMENT [BRAKE = ${st.brakeDist.toFixed(1)}M]`,
            color: '#76b900',
          },
          { x: 2.2, y: 1.15, z: 1.8, text: 'TARGET STOP LINE [0.0M]', color: '#76b900' },
          {
            x: car.position.x,
            y: 1.85,
            z: 1.8,
            text:
              st.lastError === null
                ? 'VEHICLE READY'
                : `STOP ERROR: ${st.lastError > 0 ? '+' : ''}${st.lastError.toFixed(1)}M`,
            color: st.lastError !== null && Math.abs(st.lastError) <= 0.4 ? '#76b900' : '#38bdf8',
          },
        ];
      },
    };
  }, []);

  const COMP_DETAILS = {
    critic:
      'CRITIC (Bộ phê bình): So sánh kết quả cảm biến với một PERFORMANCE STANDARD cố định nằm BÊN NGOÀI tác tử. Tác tử tuyệt đối không được phép tự sửa chuẩn này (nếu không nó chỉ việc hạ chuẩn để tự khen mình!).',
    learning:
      'LEARNING ELEMENT (Bộ học): Nhận tín hiệu đánh giá từ Critic để cập nhật tham số/quy tắc bên trong Performance Element (như tăng ngưỡng phanh brakeDist khi thấy xe trượt quá vạch).',
    generator:
      'PROBLEM GENERATOR (Bộ tạo bài toán): Chủ động đề xuất các hành động KHÁM PHÁ (exploratory actions) chưa tối ưu ngắn hạn để thu thập thông tin giúp phát hiện chính sách tốt hơn về dài hạn.',
    performance:
      'PERFORMANCE ELEMENT (Bộ thực thi): Chính là toàn bộ kiến trúc tác tử (Reflex / Model / Goal / Utility) trực tiếp nhận Percept và phát lệnh ra Actuator.',
  };

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-11"
        setupScene={setupScene}
        simState={{ surface, brakeDist, requiredPhysicsDist, runPhase, animProgress, lastError, activeComp }}
        statusBadge="MOD 2.11 // ARCHITECTURE 5: LEARNING AGENT"
        telemetry={[
          { label: 'EPISODES COMPLETED', value: `${episodeCount}`, color: '#38bdf8' },
          { label: 'LEARNED BRAKE DIST', value: `${brakeDist.toFixed(1)}M`, color: '#76b900' },
          { label: 'PHYSICS OPTIMAL', value: `${requiredPhysicsDist.toFixed(1)}M (${surface.toUpperCase()})` },
          {
            label: 'LAST STOP ERROR',
            value: lastError === null ? 'N/A' : `${lastError > 0 ? '+' : ''}${lastError.toFixed(1)}M`,
            color: lastError !== null && Math.abs(lastError) <= 0.4 ? '#76b900' : '#f43f5e',
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.11 // ARCHITECTURE 5 OF 5</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 2.15 [PP. 80–83]</span>
          </div>
          <h2 className="slide-h1">Learning Agent: Vòng lặp Huấn luyện 4 Thành phần Thực tế</h2>
          <p className="slide-lead">
            Bấm <strong>CHẠY 1 EPISODE & HỌC</strong> liên tiếp 3–4 lần để xem sai số đỗ vạch hội tụ về <code>0.0m</code>, sau đó chuyển sang <strong>Mặt đường ướt</strong> để buộc Agent tự thích nghi lại từ đầu!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // MÔI TRƯỜNG VẬT LÝ & VÒNG LẶP HUẤN LUYỆN</div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${surface === 'dry' ? 'active' : ''}`}
              onClick={() => {
                setSurface('dry');
                setRunPhase('idle');
                setTrace('Đã chuyển sang Mặt đường khô (cần phanh từ 16.0m). Bấm chạy Episode để kiểm tra Policy hiện tại.');
              }}
            >
              Mặt đường Khô (Ma sát cao · Chuẩn 16.0m)
            </button>
            <button
              type="button"
              className={`mode-btn ${surface === 'wet' ? 'active' : ''}`}
              onClick={() => {
                setSurface('wet');
                setRunPhase('idle');
                setTrace('MÔI TRƯỜNG ĐỔI SANG ĐƯỜNG ƯỚT (cần phanh sớm từ 22.8m)! Hãy bấm chạy Episode để thấy Agent tự học lại.');
              }}
            >
              Mặt đường Ướt (Trơn trượt · Chuẩn 22.8m)
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <nve-button
              interaction="emphasis"
              size="sm"
              disabled={runPhase === 'driving' || runPhase === 'critic' || runPhase === 'updating'}
              onClick={() => runTrainingEpisode(false)}
            >
              CHẠY 1 EPISODE & HỌC
            </nve-button>
            <nve-button
              size="sm"
              disabled={runPhase === 'driving' || runPhase === 'critic' || runPhase === 'updating'}
              onClick={() => runTrainingEpisode(true)}
            >
              PROBLEM GENERATOR (THĂM DÒ)
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setBrakeDist(6.0);
                setEpisodeCount(0);
                setLastError(null);
                setRunPhase('idle');
                setTrace('Đã reset tham số phanh về trạng thái chưa học (6.0m).');
              }}
            >
              RESET (6.0M)
            </nve-button>
          </div>
        </div>

        <div className="info-card cyan">
          <strong className="mono">TRACE // </strong>
          {trace}
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">02 // TRA CỨU CHỨC NĂNG 4 THÀNH PHẦN [FIG 2.15]</div>
          <div className="mode-grid">
            {[
              ['critic', '01 // Critic'],
              ['learning', '02 // Learning Element'],
              ['generator', '03 // Problem Generator'],
              ['performance', '04 // Performance Element'],
            ].map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                className={`mode-btn cyan ${activeComp === id ? 'active' : ''}`}
                onClick={() => setActiveComp(id)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12.6, lineHeight: 1.58 }}>{COMP_DETAILS[activeComp]}</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 2.12 — PARALLEL ARENA: COMPARING ALL 5 AGENT ARCHITECTURES
// ============================================================================
const BASE_LANES = [
  {
    id: 'simple',
    name: '01 // Simple Reflex',
    col: '#eab308',
    x: -6.4,
    spec: 'Chỉ phản xạ khi cảm biến sát mặt vật cản -> phanh khẩn cấp trước chướng ngại, không có kế hoạch lách qua để về đích.',
  },
  {
    id: 'model',
    name: '02 // Model-Based Reflex',
    col: '#38bdf8',
    x: -3.2,
    spec: 'Duy trì Internal State nhớ vị trí vật cản khuất để giảm tốc êm từ xa, nhưng không có Goal nên dừng chờ thay vì lập lộ trình vượt.',
  },
  {
    id: 'goal',
    name: '03 // Goal-Based',
    col: '#60a5fa',
    x: 0,
    spec: 'Lập kế hoạch đánh lái vượt chướng ngại để cán đích thành công, nhưng không phân biệt tiện ích nên lao thẳng qua vũng dầu trơn!',
  },
  {
    id: 'utility',
    name: '04 // Utility-Based',
    col: '#a78bfa',
    x: 3.2,
    spec: 'Tối đa hóa Expected Utility: vừa vượt chướng ngại đạt Goal vừa lượn chữ S tránh vũng dầu trơn để bảo toàn độ ổn định.',
  },
  {
    id: 'learning',
    name: '05 // Learning Agent',
    col: '#76b900',
    x: 6.4,
    spec: 'Cải thiện liên tục mô hình ma sát và quỹ đạo đánh lái qua phản hồi của Critic để đạt điểm thực thi cao nhất.',
  },
];

function computeArenaScore(id, hasObstacle, hasOilPatch) {
  if (!hasObstacle && !hasOilPatch) {
    return id === 'learning' ? 99 : 95;
  }
  if (hasObstacle && !hasOilPatch) {
    if (id === 'simple') return 44;
    if (id === 'model') return 68;
    if (id === 'goal') return 94;
    if (id === 'utility') return 94;
    return 98;
  }
  if (!hasObstacle && hasOilPatch) {
    if (id === 'simple' || id === 'model' || id === 'goal') return 74;
    if (id === 'utility') return 95;
    return 98;
  }
  // Both obstacle and oil patch active
  if (id === 'simple') return 42;
  if (id === 'model') return 66;
  if (id === 'goal') return 78;
  if (id === 'utility') return 93;
  return 98;
}

function Lesson2_12() {
  const [focusIdx, setFocusIdx] = useState(4);
  const [hasObstacle, setHasObstacle] = useState(true);
  const [hasOilPatch, setHasOilPatch] = useState(true);
  const [raceProgress, setRaceProgress] = useState(0);
  const [racing, setRacing] = useState(true);

  useEffect(() => {
    if (!racing) return;
    const id = setTimeout(() => {
      setRaceProgress((p) => (p >= 1 ? 0 : Math.round((p + 0.012) * 1000) / 1000));
    }, 36);
    return () => clearTimeout(id);
  }, [racing, raceProgress]);

  const cur = BASE_LANES[focusIdx];
  const curScore = computeArenaScore(cur.id, hasObstacle, hasOilPatch);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    const finishBar = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 0.25, 0.4),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.8 })
    );
    finishBar.position.set(0, 0.14, -9.2);
    group.add(finishBar);

    const units = BASE_LANES.map((ln) => {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.1, 23),
        new THREE.MeshStandardMaterial({ color: '#161d28' })
      );
      road.position.set(ln.x, 0.05, 0);
      group.add(road);

      const obs = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.9, 1.05),
        new THREE.MeshStandardMaterial({ color: '#f43f5e' })
      );
      obs.position.set(ln.x - 0.42, 0.5, -1.0);
      group.add(obs);

      const oil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.75, 0.05, 20),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.05 })
      );
      oil.position.set(ln.x + 0.45, 0.11, -5.5);
      group.add(oil);

      const car = build3DCar(THREE, { bodyColor: ln.col, isTaxi: ln.id === 'learning' });
      car.position.set(ln.x, 0.1, 9);
      group.add(car);
      return { ...ln, car, obs, oil };
    });

    return {
      cameras: [{ id: 'arena', label: '01 // TOÀN CẢNH 5 LÀN KIẾN TRÚC AI', pos: [0, 11.8, 17.6], lookAt: [0, 0.8, -1] }],
      update: (dt, elapsed, st) => {
        const u = st.raceProgress;
        units.forEach((c, idx) => {
          c.obs.visible = st.hasObstacle;
          c.oil.visible = st.hasOilPatch;

          let z = 9 - u * 18.4;
          let xOff = 0;

          if (st.hasObstacle && c.id === 'simple') {
            z = Math.max(0.95, 9 - u * 16.5);
          } else if (st.hasObstacle && c.id === 'model') {
            z = Math.max(2.1, 9 - u * 13.5);
          } else if (c.id === 'goal') {
            if (st.hasObstacle && z < 3.0 && z > -8.5) xOff = 0.52;
          } else if (c.id === 'utility' || c.id === 'learning') {
            if (st.hasObstacle && z < 3.2 && z > -3.1) xOff = 0.58;
            else if (st.hasOilPatch && z <= -3.1 && z > -8.2) xOff = -0.55;
          }

          c.car.position.set(c.x + xOff, 0.1, z);
          c.car.scale.setScalar(idx === st.focusIdx ? 1.12 : 0.92);
        });

        return units.map((c, idx) => {
          const sc = computeArenaScore(c.id, st.hasObstacle, st.hasOilPatch);
          return {
            x: c.car.position.x,
            y: 2.15,
            z: c.car.position.z,
            text: `${c.name} [${sc} PTS]`,
            color: idx === st.focusIdx ? c.col : '#64748b',
          };
        });
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch2-12"
        setupScene={setupScene}
        simState={{ focusIdx, hasObstacle, hasOilPatch, raceProgress }}
        statusBadge="MOD 2.12 // PARALLEL BENCHMARK: 5 AGENT ARCHITECTURES"
        telemetry={[
          { label: 'INSPECTED AGENT', value: cur.name, color: cur.col },
          { label: 'BENCHMARK SCORE', value: `${curScore} / 100`, color: '#76b900' },
          {
            label: 'ACTIVE HAZARDS',
            value: `${hasObstacle ? 'OBSTACLE ' : ''}${hasOilPatch ? '+ OIL PATCH' : !hasObstacle ? 'CLEAR TRACK' : ''}`,
          },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 2.12 // CHAPTER 2 SYNTHESIS</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>ALL 5 ARCHITECTURES</span>
          </div>
          <h2 className="slide-h1">Đấu trường Đối chiếu Song song 5 Kiến trúc Tác tử</h2>
          <p className="slide-lead">
            Thử bật/tắt <strong>Khối vật cản</strong> và <strong>Vũng dầu trơn</strong> trên cả 5 làn đua để thấy chính xác khi nào Goal-Based ngang điểm Utility-Based và khi nào Utility-Based vượt lên!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CẤU HÌNH BÀI TOÁN MÔI TRƯỜNG TRÊN 5 LÀN</div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn cyan ${hasObstacle ? 'active' : ''}`}
              onClick={() => {
                setHasObstacle((v) => !v);
                setRaceProgress(0);
              }}
            >
              {hasObstacle ? 'Vật cản đỏ: ĐANG BẬT' : 'Vật cản đỏ: ĐANG TẮT'}
            </button>
            <button
              type="button"
              className={`mode-btn cyan ${hasOilPatch ? 'active' : ''}`}
              onClick={() => {
                setHasOilPatch((v) => !v);
                setRaceProgress(0);
              }}
            >
              {hasOilPatch ? 'Vũng dầu trơn: ĐANG BẬT' : 'Vũng dầu trơn: ĐANG TẮT'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <nve-button interaction="emphasis" size="sm" onClick={() => setRacing((r) => !r)}>
              {racing ? 'TẠM DỪNG ĐƯỜNG ĐUA' : 'TIẾP TỤC CHẠY'}
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setRaceProgress(0);
                setRacing(true);
              }}
            >
              CHẠY LẠI TỪ ĐẦU
            </nve-button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // CHỌN TỪNG KIẾN TRÚC ĐỂ SOI CHI TIẾT</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {BASE_LANES.map((ln, i) => (
              <button
                key={ln.id}
                type="button"
                className={`mode-btn ${focusIdx === i ? 'active' : ''}`}
                onClick={() => setFocusIdx(i)}
              >
                <span>{ln.name}</span>
                <span className="mono">{computeArenaScore(ln.id, hasObstacle, hasOilPatch)} PTS</span>
              </button>
            ))}
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // {cur.name}: </strong>
          {cur.spec}
        </div>

        <div className="info-card cyan">
          <strong className="mono">SUMMARY // BẢNG TỔNG KẾT ÔN THI 5 KIẾN TRÚC: </strong>
          <br />- <strong>Simple Reflex:</strong> <code>Current Percept -&gt; Condition-Action Rules</code> (cần Fully Observable).
          <br />- <strong>Model-Based:</strong> + <code>Internal State</code> + <code>Model (World Evolution &amp; Action Effects)</code>.
          <br />- <strong>Goal-Based:</strong> + <code>Goal</code> + xét trạng thái tương lai (<code>Search &amp; Planning</code>).
          <br />- <strong>Utility-Based:</strong> + <code>Utility Function U(s)</code> → tối đa hóa <code>Expected Utility</code>.
          <br />- <strong>Learning Agent:</strong> <code>Critic</code> (chuẩn ngoài) + <code>Learning Element</code> + <code>Problem Generator</code> + <code>Performance Element</code>.
        </div>
      </div>
    </div>
  );
}

export const CH2_PART_B = [
  { id: 'ch2-7', chapter: 2, code: '2.7', title: 'Kiến trúc 1: Simple Reflex & Vòng lặp vô hạn', Component: Lesson2_7 },
  { id: 'ch2-8', chapter: 2, code: '2.8', title: 'Kiến trúc 2: Model-Based Reflex & Internal State', Component: Lesson2_8 },
  { id: 'ch2-9', chapter: 2, code: '2.9', title: 'Kiến trúc 3: Goal-Based & Tái lập Kế hoạch', Component: Lesson2_9 },
  { id: 'ch2-10', chapter: 2, code: '2.10', title: 'Kiến trúc 4: Utility-Based & Expected Utility', Component: Lesson2_10 },
  { id: 'ch2-11', chapter: 2, code: '2.11', title: 'Kiến trúc 5: Learning Agent (Huấn luyện Phanh 3D)', Component: Lesson2_11 },
  { id: 'ch2-12', chapter: 2, code: '2.12', title: 'Đấu trường Đối chiếu Song song 5 Kiến trúc', Component: Lesson2_12 },
];
