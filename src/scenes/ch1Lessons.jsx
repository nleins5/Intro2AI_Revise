import React, { useState, useEffect, useCallback } from 'react';
import GpuStage from '../components/GpuStage.jsx';
import { addCyberGrid } from './sceneHelpers.js';

// ============================================================================
// LESSON 1.1 — 4 TRƯỜNG PHÁI AI & MÔ PHỎNG BẾP NHIỆT NHÂN QUẢ (FIGURE 1.1)
// ============================================================================
const CH1_APPROACHES = [
  {
    id: 'act-rational',
    name: '04 // Acting Rationally (AIMA chọn)',
    tag: 'RATIONAL AGENT',
    color: '#76b900',
    latency: 0.08,
    desc: 'Chọn hành động tối đa hóa kết quả kỳ vọng dựa trên Percept hiện có. Nếu cảm biến đọc T >= 60°C -> kích hoạt rút tay phản xạ ngay lập tức (0.08s). Nếu T < 60°C (an toàn) -> giữ nguyên tay để thao tác.',
    trap: 'Suy luận logic chỉ là một cơ chế để đạt tính hợp lý, không phải duy nhất. Trong tình huống khẩn cấp, phản xạ không qua suy luận lại hợp lý hơn.',
  },
  {
    id: 'think-rational',
    name: '02 // Thinking Rationally (Laws of Thought)',
    tag: 'LOGICIST / ARISTOTLE',
    color: '#a78bfa',
    latency: 2.4,
    desc: 'Biểu diễn cảm biến thành mệnh đề logic rồi chạy thủ tục chứng minh qua từng tiên đề (Tam đoạn luận). Khi nhiệt độ cao, thời gian chứng minh 2.40s khiến cơ cấu chấp hành chịu hư hại nhiệt nghiêm trọng trước khi xuất được lệnh rút lui.',
    trap: 'Hai rào cản trong sách [tr. 33]: (1) Khó chuyển tri thức bất định sang ký hiệu logic; (2) Giải được "về nguyên tắc" khác xa giải kịp "trên thực tế".',
  },
  {
    id: 'think-human',
    name: '01 // Thinking Humanly (Cognitive Modeling)',
    tag: 'GPS / NEWELL & SIMON',
    color: '#38bdf8',
    latency: 0.45,
    desc: 'Mô phỏng chính xác chuỗi xử lý nhận thức của não người (tiếp nhận cảm giác -> đối chiếu trí nhớ kinh nghiệm -> phát lệnh vận động sau ~0.45s). Mục tiêu là khớp vết suy luận (trace) với con người.',
    trap: 'Chương trình GPS (General Problem Solver, 1961) của Newell & Simon thuộc nhánh Thinking Humanly vì so sánh trình tự bước giải với người thật.',
  },
  {
    id: 'act-human',
    name: '03 // Acting Humanly (Turing Test)',
    tag: 'TURING TEST 1950',
    color: '#eab308',
    latency: 0.5,
    desc: 'Tái tạo hành vi bên ngoài sao cho người quan sát không phân biệt được với phản ứng tự nhiên của con người, bất kể cơ chế tính toán bên trong là gì.',
    trap: 'Định nghĩa của Turing (1950) là định nghĩa thao tác (operational) qua hành vi bên ngoài, không kiểm tra cấu trúc tư duy bên trong.',
  },
];

function Lesson1_1() {
  const [mode, setMode] = useState('act-rational');
  const [stoveTemp, setStoveTemp] = useState(220);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'approaching' | 'sensing' | 'retracted' | 'holding'
  const [simTime, setSimTime] = useState(0);
  const [damage, setDamage] = useState(0);
  const [logLine, setLogLine] = useState('Sẵn sàng. Điều chỉnh nhiệt độ bề mặt bếp rồi bấm Khởi chạy thử nghiệm.');

  const info = CH1_APPROACHES.find((a) => a.id === mode);

  const runExperiment = (targetMode = mode, temp = stoveTemp) => {
    setMode(targetMode);
    setPhase('approaching');
    setSimTime(0);
    setDamage(0);
    setLogLine('Cánh tay đang tiến vào vùng cảm biến nhiệt...');
  };

  useEffect(() => {
    if (phase === 'idle' || phase === 'retracted' || phase === 'holding') return;

    const id = setTimeout(() => {
      const dt = 0.06;
      const nextT = Math.round((simTime + dt) * 100) / 100;
      setSimTime(nextT);

      if (phase === 'approaching' && nextT >= 0.42) {
        setPhase('sensing');
        setLogLine(`Cảm biến tiếp xúc đọc Percept: Temp = ${stoveTemp}°C. Đang xử lý theo mô hình [${info.tag}]...`);
        return;
      }

      if (phase === 'sensing') {
        const decisionTime = nextT - 0.42;
        const isHazardous = stoveTemp >= 60;

        // Accumulate real thermal damage proportional to (stoveTemp - 60) while hand remains on hot surface!
        let nextDmg = damage;
        if (isHazardous) {
          const rate = ((stoveTemp - 55) / 165) * 62;
          nextDmg = Math.min(100, Math.round((damage + rate * dt) * 10) / 10);
          setDamage(nextDmg);
        }

        if (mode === 'think-rational' && isHazardous) {
          if (decisionTime < 0.7) setLogLine('Bước chứng minh 1/4: Tiền đề Hot(x) <= Temp(x) >= 60°C...');
          else if (decisionTime < 1.4) setLogLine('Bước chứng minh 2/4: Hợp nhất biến Touch(Actuator, Surface)...');
          else if (decisionTime < 2.1) setLogLine('Bước chứng minh 3/4: Áp dụng Modus Ponens suy ra Hazard(Actuator)...');
        }

        if (decisionTime >= info.latency) {
          if (isHazardous) {
            setPhase('retracted');
            setLogLine(
              nextDmg >= 50
                ? `Lệnh Withdraw() phát ra quá trễ (sau ${info.latency}s) -> Cơ cấu đã chịu hư hại nhiệt ${nextDmg.toFixed(0)}%!`
                : `Phát lệnh Withdraw() sau ${info.latency}s -> Rút cánh tay thành công (Hư hại nhiệt: ${nextDmg.toFixed(0)}%).`
            );
          } else {
            setPhase('holding');
            setLogLine(
              `Percept Temp = ${stoveTemp}°C < ngưỡng nguy hiểm 60°C -> Quyết định hợp lý: GIỮ VỊ TRÍ THAO TÁC (không rút tay sai!).`
            );
          }
        }
      }
    }, 60);

    return () => clearTimeout(id);
  }, [phase, simTime, stoveTemp, mode, damage, info]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.2, 4.4),
      new THREE.MeshStandardMaterial({ color: '#161d27', roughness: 0.7 })
    );
    table.position.set(2.2, 0.6, 0);
    table.castShadow = true;
    table.receiveShadow = true;
    group.add(table);

    const burnerMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ff3b30',
      emissiveIntensity: 1.4,
    });
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.28, 0.16, 32), burnerMat);
    burner.position.set(2.4, 1.29, 0);
    group.add(burner);

    const stoveLight = new THREE.PointLight('#ff453a', 2.5, 9);
    stoveLight.position.set(2.4, 2.1, 0);
    group.add(stoveLight);

    // Robotic Arm
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.05, 1.5, 24),
      new THREE.MeshStandardMaterial({ color: '#283242', metalness: 0.6, roughness: 0.35 })
    );
    base.position.set(-3.6, 0.75, 0);
    base.castShadow = true;
    group.add(base);

    const sliderArm = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.34, 0.4),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7, roughness: 0.25 })
    );
    beam.position.set(-1.6, 2.05, 0);
    beam.castShadow = true;
    sliderArm.add(beam);

    const handMat = new THREE.MeshStandardMaterial({
      color: '#76b900',
      emissive: '#76b900',
      emissiveIntensity: 0.35,
    });
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.78), handMat);
    hand.position.set(0.6, 1.82, 0);
    hand.castShadow = true;
    sliderArm.add(hand);
    group.add(sliderArm);

    // 4 Logic / Decision Step Blocks above base (only light up during actual computation!)
    const stepCubes = [];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.55),
        new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000' })
      );
      c.position.set(-4.6 + i * 0.72, 3.3, 0);
      group.add(c);
      stepCubes.push(c);
    }

    return {
      cameras: [
        { id: 'iso', label: 'CAM 01 // OVERVIEW', pos: [0, 6.0, 11.2], lookAt: [0, 1.7, 0] },
        { id: 'thermal', label: 'CAM 02 // CONTACT ZONE', pos: [1.1, 3.3, 5.2], lookAt: [2.0, 1.5, 0] },
      ],
      update: (dt, elapsed, st) => {
        const cur = CH1_APPROACHES.find((a) => a.id === st.mode);
        const heatRatio = Math.max(0, (st.stoveTemp - 35) / 205);

        burnerMat.color.setRGB(0.22 + heatRatio * 0.75, 0.25 * (1 - heatRatio), 0.28 * (1 - heatRatio));
        burnerMat.emissive.setRGB(heatRatio, heatRatio * 0.18, 0);
        burnerMat.emissiveIntensity = heatRatio * 1.8;
        stoveLight.intensity = heatRatio * 3.2;

        // Causal arm kinematics driven strictly by simulation phase!
        let targetX = 0;
        let targetY = 0;
        if (st.phase === 'approaching') {
          const p = Math.min(1, st.simTime / 0.42);
          targetX = p * 1.78;
          targetY = -p * 0.34;
        } else if (st.phase === 'sensing' || st.phase === 'holding') {
          targetX = 1.78;
          targetY = -0.34;
        } else if (st.phase === 'retracted') {
          targetX = -0.85;
          targetY = 0.32;
        }
        sliderArm.position.x += (targetX - sliderArm.position.x) * 0.22;
        sliderArm.position.y += (targetY - sliderArm.position.y) * 0.22;

        // Step cubes light up causally according to active computation progress
        const decisionProgress =
          st.phase === 'sensing'
            ? Math.min(1, (st.simTime - 0.42) / Math.max(0.05, cur.latency))
            : st.phase === 'retracted' || st.phase === 'holding'
            ? 1
            : 0;

        stepCubes.forEach((c, idx) => {
          const lit = decisionProgress > idx / 4;
          c.material.color.set(lit ? cur.color : '#1e293b');
          c.material.emissive.set(lit ? cur.color : '#000000');
          c.material.emissiveIntensity = lit ? 0.9 : 0;
        });

        const overheated = st.damage >= 45;
        handMat.color.set(overheated ? '#f43f5e' : cur.color);
        handMat.emissive.set(overheated ? '#e11d48' : cur.color);
        handMat.emissiveIntensity = overheated ? 1.3 : 0.35;

        return [
          { x: -3.5, y: 4.1, z: 0, text: `CONTROLLER // ${cur.tag}`, color: cur.color },
          {
            x: 2.4,
            y: 2.05,
            z: 0,
            text: `SURFACE // ${st.stoveTemp}°C ${st.stoveTemp >= 60 ? '[HAZARD]' : '[SAFE]'}`,
            color: st.stoveTemp >= 60 ? '#f43f5e' : '#38bdf8',
          },
          {
            x: 0.6 + sliderArm.position.x,
            y: 2.45 + sliderArm.position.y,
            z: 0,
            text:
              st.phase === 'retracted'
                ? `ACTION: WITHDRAW [DAMAGE ${st.damage.toFixed(0)}%]`
                : st.phase === 'holding'
                ? 'ACTION: HOLD POSITION [SAFE TEMP]'
                : st.phase === 'sensing'
                ? `COMPUTING... [DAMAGE ${st.damage.toFixed(0)}%]`
                : 'ACTUATOR: STANDBY',
            color: overheated ? '#f43f5e' : '#76b900',
          },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch1-1"
        setupScene={setupScene}
        simState={{ mode, stoveTemp, phase, simTime, damage }}
        statusBadge="MOD 1.1 // FOUR AI PARADIGMS (FIG 1.1)"
        telemetry={[
          { label: 'PARADIGM', value: info.tag, color: info.color },
          { label: 'SURFACE TEMP', value: `${stoveTemp}°C`, color: stoveTemp >= 60 ? '#f43f5e' : '#38bdf8' },
          { label: 'DECISION LATENCY', value: `${info.latency.toFixed(2)}s` },
          { label: 'THERMAL DAMAGE', value: `${damage.toFixed(0)}%`, color: damage >= 45 ? '#f43f5e' : '#76b900' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 1.1 // AIMA SECTION 1.1</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>FIG 1.1 [PP. 30–34]</span>
          </div>
          <h2 className="slide-h1">Bốn Trường phái Định nghĩa AI (Ma trận 2×2)</h2>
          <p className="slide-lead">
            Thử thay đổi <strong>nhiệt độ bề mặt bếp</strong> (dưới 60°C là an toàn, trên 60°C gây hư hại nhiệt) rồi chạy thử từng trường phái để quan sát mối liên hệ nhân quả giữa Percept, độ trễ suy luận và kết quả thực tế.
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // NHIỆT ĐỘ MÔI TRƯỜNG (PERCEPT ĐẦU VÀO)</span>
            <span className="mono">{stoveTemp}°C {stoveTemp >= 60 ? '[NGUY HIỂM]' : '[AN TOÀN]'}</span>
          </div>
          <input
            type="range"
            min={35}
            max={240}
            step={5}
            value={stoveTemp}
            onChange={(e) => {
              setStoveTemp(Number(e.target.value));
              setPhase('idle');
              setDamage(0);
            }}
            className="range-control"
          />

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // CHỌN MÔ HÌNH AI & KHỞI CHẠY TIẾP XÚC</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {CH1_APPROACHES.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`mode-btn ${mode === a.id ? 'active' : ''}`}
                onClick={() => runExperiment(a.id, stoveTemp)}
              >
                <span>{a.name}</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.latency}s</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <nve-button interaction="emphasis" size="sm" onClick={() => runExperiment(mode, stoveTemp)}>
              CHẠY THỬ TIẾP XÚC
            </nve-button>
            <nve-button
              size="sm"
              container="flat"
              onClick={() => {
                setPhase('idle');
                setSimTime(0);
                setDamage(0);
                setLogLine('Đã đưa cánh tay về vị trí chờ.');
              }}
            >
              ĐẶT LẠI
            </nve-button>
          </div>
        </div>

        <div className={`info-card ${damage >= 45 ? 'rose' : 'cyan'}`}>
          <strong className="mono">TRACE // </strong>
          {logLine}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // {info.tag}: </strong>
          {info.desc}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // </strong>
          {info.trap}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 1.2 — PHÒNG TURING TEST vs TOTAL TURING TEST (MÔ PHỎNG GÓI TIN THẬT)
// ============================================================================
const TURING_PACKETS = [
  {
    id: 'logic-q',
    label: '01 // Gửi câu hỏi suy luận văn bản',
    medium: 'TEXT',
    requiresTotal: false,
    skills: ['NLP', 'Knowledge Rep', 'Automated Reasoning'],
    query: 'QUERY: "Nếu A lớn hơn B và B lớn hơn C thì ai nhỏ nhất?"',
    response: 'REPLY: "C nhỏ nhất." (Qua NLP -> KR -> Automated Reasoning)',
  },
  {
    id: 'learn-q',
    label: '02 // Dạy luật chơi mới chưa có trong dữ liệu',
    medium: 'TEXT',
    requiresTotal: false,
    skills: ['NLP', 'Knowledge Rep', 'Machine Learning'],
    query: 'QUERY: "Từ giờ hễ tôi gõ KIBO nghĩa là cộng thêm 3. Tính 7 KIBO?"',
    response: 'REPLY: "Kết quả là 10." (Học quy luật mới qua Machine Learning)',
  },
  {
    id: 'video-q',
    label: '03 // Chiếu hình vật thể qua Camera',
    medium: 'VIDEO',
    requiresTotal: true,
    skills: ['NLP', 'Computer Vision', 'Automated Reasoning'],
    query: 'VIDEO STREAM: Truyền hình ảnh khối đa diện qua ống kính trên tường.',
    response: 'REPLY: "Đó là khối lập phương màu đỏ." (Kích hoạt Computer Vision)',
  },
  {
    id: 'physical-q',
    label: '04 // Đẩy khối vật lý qua Cửa sập',
    medium: 'PHYSICAL',
    requiresTotal: true,
    skills: ['NLP', 'Computer Vision', 'Robotics', 'Knowledge Rep'],
    query: 'PHYSICAL OBJECT: Đưa khối vật thể thật qua cửa sập để yêu cầu lắp ráp.',
    response: 'ACTION: Cánh tay máy nhận diện & lắp khối hoàn chỉnh (Vision + Robotics).',
  },
];

const SIX_CORES = [
  ['NLP', false],
  ['Knowledge Rep', false],
  ['Automated Reasoning', false],
  ['Machine Learning', false],
  ['Computer Vision', true],
  ['Robotics', true],
];

function Lesson1_2() {
  const [isTotal, setIsTotal] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  // Causal transmission state: 'idle' | 'outbound' | 'blocked' | 'processing' | 'inbound' | 'done'
  const [txPhase, setTxPhase] = useState('idle');
  const [txProgress, setTxProgress] = useState(0);

  const cur = TURING_PACKETS[selectedIdx];

  const transmit = (idx = selectedIdx, totalMode = isTotal) => {
    setSelectedIdx(idx);
    setTxPhase('outbound');
    setTxProgress(0);
  };

  useEffect(() => {
    if (txPhase === 'idle' || txPhase === 'blocked' || txPhase === 'done') return;

    const id = setTimeout(() => {
      const next = txProgress + 0.08;
      if (txPhase === 'outbound') {
        if (next >= 0.5 && cur.requiresTotal && !isTotal) {
          // Physically blocked by solid dividing wall when Total Turing Test is OFF!
          setTxPhase('blocked');
          setTxProgress(0.5);
          return;
        }
        if (next >= 1) {
          setTxPhase('processing');
          setTxProgress(0);
          return;
        }
      } else if (txPhase === 'processing') {
        if (next >= 1) {
          setTxPhase('inbound');
          setTxProgress(0);
          return;
        }
      } else if (txPhase === 'inbound') {
        if (next >= 1) {
          setTxPhase('done');
          setTxProgress(1);
          return;
        }
      }
      setTxProgress(next);
    }, 45);
    return () => clearTimeout(id);
  }, [txPhase, txProgress, cur, isTotal]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 34, 34);

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 4.2, 11),
      new THREE.MeshStandardMaterial({ color: '#2b3648', roughness: 0.75 })
    );
    wall.position.set(0, 2.1, 0);
    wall.castShadow = true;
    group.add(wall);

    const camSensor = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.45, 0.55),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.9 })
    );
    camSensor.position.set(0, 3.35, 2.2);
    group.add(camSensor);

    const hatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.3, 1.4),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#4d7c0f', emissiveIntensity: 0.5 })
    );
    hatch.position.set(0, 0.95, 2.2);
    group.add(hatch);

    // Interrogator terminal (Left)
    const termLeft = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.4, 2.4),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5 })
    );
    termLeft.position.set(-5.0, 0.7, 0);
    termLeft.castShadow = true;
    group.add(termLeft);

    // Human Room A (back right)
    const roomABox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.0, 1.5),
      new THREE.MeshStandardMaterial({ color: '#334155' })
    );
    roomABox.position.set(4.6, 1.0, -2.6);
    group.add(roomABox);

    // AI System Rack Room B (front right) + 6 Distinct Capability Modules
    const aiRack = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.4, 1.8),
      new THREE.MeshStandardMaterial({ color: '#141b24', metalness: 0.7, roughness: 0.25 })
    );
    aiRack.position.set(4.6, 1.2, 2.2);
    aiRack.castShadow = true;
    group.add(aiRack);

    const coreMeshes = SIX_CORES.map(([name], i) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.46, 0.46),
        new THREE.MeshStandardMaterial({ color: '#263040', emissive: '#000000' })
      );
      const ang = (i / 6) * Math.PI * 2;
      m.position.set(4.6 + Math.cos(ang) * 1.45, 2.65, 2.2 + Math.sin(ang) * 1.45);
      group.add(m);
      return { name, mesh: m };
    });

    // Causal Signal Carrier (only moves when user transmits!)
    const carrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 1.2 })
    );
    carrier.visible = false;
    group.add(carrier);

    return {
      cameras: [
        { id: 'rooms', label: 'CAM 01 // 3-ROOM CUTAWAY', pos: [0, 9.2, 13.5], lookAt: [0, 1.6, 0] },
        { id: 'cores', label: 'CAM 02 // AI MODULE RACK', pos: [6.8, 4.8, 7.4], lookAt: [4.4, 2.0, 2.2] },
      ],
      update: (dt, elapsed, st) => {
        camSensor.visible = st.isTotal;
        hatch.visible = st.isTotal;

        const pkt = TURING_PACKETS[st.selectedIdx];
        const yChannel = pkt.medium === 'VIDEO' ? 3.35 : pkt.medium === 'PHYSICAL' ? 0.95 : 2.1;

        if (st.txPhase === 'idle') {
          carrier.visible = false;
        } else if (st.txPhase === 'outbound') {
          carrier.visible = true;
          carrier.position.set(-4.6 + st.txProgress * 9.0, yChannel, st.txProgress * 2.2);
          carrier.material.color.set('#38bdf8');
          carrier.material.emissive.set('#0284c7');
        } else if (st.txPhase === 'blocked') {
          carrier.visible = true;
          carrier.position.set(-0.45, yChannel, 1.1);
          carrier.material.color.set('#f43f5e');
          carrier.material.emissive.set('#e11d48');
        } else if (st.txPhase === 'processing') {
          carrier.visible = false;
        } else if (st.txPhase === 'inbound' || st.txPhase === 'done') {
          carrier.visible = st.txPhase === 'inbound';
          carrier.position.set(4.4 - st.txProgress * 9.0, 2.1, 2.2 * (1 - st.txProgress));
          carrier.material.color.set('#76b900');
          carrier.material.emissive.set('#76b900');
        }

        // Only light up the exact AI modules when processing/answering!
        const coresActive = st.txPhase === 'processing' || st.txPhase === 'inbound' || st.txPhase === 'done';
        coreMeshes.forEach(({ name, mesh }) => {
          const used = coresActive && pkt.skills.includes(name);
          mesh.material.color.set(used ? '#76b900' : '#263040');
          mesh.material.emissive.set(used ? '#76b900' : '#000000');
          mesh.material.emissiveIntensity = used ? 1.1 : 0;
        });

        const labels = [
          { x: -5.0, y: 2.0, z: 0, text: 'INTERROGATOR TERMINAL', color: '#38bdf8' },
          { x: 0, y: 4.5, z: 0, text: st.isTotal ? 'WALL [VIDEO + HATCH OPEN]' : 'WALL [TEXT TELETYPE ONLY]', color: st.isTotal ? '#76b900' : '#94a3b8' },
          { x: 4.6, y: 2.3, z: -2.6, text: 'ROOM A // HUMAN', color: '#eab308' },
          { x: 4.6, y: 3.4, z: 2.2, text: 'ROOM B // AI SYSTEM', color: '#76b900' },
        ];
        if (st.txPhase === 'blocked') {
          labels.push({
            x: -0.45,
            y: yChannel + 0.75,
            z: 1.1,
            text: 'BLOCKED // CẦN BẬT TOTAL TURING TEST',
            color: '#f43f5e',
          });
        }
        return labels;
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch1-2"
        setupScene={setupScene}
        simState={{ isTotal, selectedIdx, txPhase, txProgress }}
        statusBadge="MOD 1.2 // TURING TEST PROTOCOL (1950)"
        telemetry={[
          { label: 'PROTOCOL', value: isTotal ? 'TOTAL TURING TEST' : 'STANDARD TEXT TEST', color: isTotal ? '#38bdf8' : '#76b900' },
          { label: 'CHANNEL STATUS', value: txPhase.toUpperCase(), color: txPhase === 'blocked' ? '#f43f5e' : '#76b900' },
          { label: 'ACTIVE MODULES', value: `${txPhase === 'idle' || txPhase === 'blocked' ? 0 : cur.skills.length} / 6` },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 1.2 // ACTING HUMANLY</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>TURING 1950 [PP. 31–32]</span>
          </div>
          <h2 className="slide-h1">Phép thử Turing & Total Turing Test</h2>
          <p className="slide-lead">
            Thử gửi <strong>Gói thử thách 03 hoặc 04</strong> khi đang ở chế độ <em>Standard Text</em>: gói vật lý sẽ va vào bức tường và bị chặn lại. Chuyển sang <em>Total Turing Test</em> để mở cổng Camera & Cửa sập!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // CẤU HÌNH BỨC TƯỜNG NGĂN CÁCH</div>
          <div className="mode-grid">
            <button
              type="button"
              className={`mode-btn ${!isTotal ? 'active' : ''}`}
              onClick={() => {
                setIsTotal(false);
                setTxPhase('idle');
              }}
            >
              Standard Turing Test (Chỉ Teletype Văn bản)
            </button>
            <button
              type="button"
              className={`mode-btn ${isTotal ? 'active' : ''}`}
              onClick={() => {
                setIsTotal(true);
                setTxPhase('idle');
              }}
            >
              Total Turing Test (Mở Camera + Cửa sập)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>02 // BẤM ĐỂ TRUYỀN GÓI THỬ THÁCH XUYÊN TƯỜNG</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {TURING_PACKETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className={`mode-btn cyan ${selectedIdx === i ? 'active' : ''}`}
                onClick={() => transmit(i, isTotal)}
              >
                <span>{p.label}</span>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{p.medium}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">TRẠNG THÁI 6 MÔ-ĐUN AI TRONG PHÒNG B</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            {SIX_CORES.map(([sk, totalOnly]) => {
              const lit =
                (txPhase === 'processing' || txPhase === 'inbound' || txPhase === 'done') &&
                cur.skills.includes(sk);
              return (
                <div
                  key={sk}
                  className="mono"
                  style={{
                    padding: '6px 9px',
                    fontSize: 11,
                    border: '1px solid var(--border-subtle)',
                    borderLeft: `3px solid ${lit ? '#76b900' : 'transparent'}`,
                    background: lit ? 'var(--bg-card-active)' : 'var(--bg-panel)',
                    opacity: totalOnly && !isTotal ? 0.4 : 1,
                  }}
                >
                  {sk}
                </div>
              );
            })}
          </div>
        </div>

        <div className={`info-card ${txPhase === 'blocked' ? 'rose' : 'green'}`}>
          <strong className="mono">BUS LOG // </strong>
          {txPhase === 'idle' && 'Chưa truyền gói tin. Hãy bấm 1 trong 4 gói thử thách ở trên.'}
          {txPhase === 'outbound' && cur.query}
          {txPhase === 'blocked' &&
            `REJECTED: Kênh [${cur.medium}] bị chặn bởi bức tường! Turing Test gốc cố ý loại bỏ tương tác vật lý. Hãy bật Total Turing Test.`}
          {(txPhase === 'processing' || txPhase === 'inbound' || txPhase === 'done') && cur.response}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 1.3 — KHÍ ĐỘNG HỌC VẬT LÝ THẬT (WRIGHT vs FLAPPING) & LIMITED RATIONALITY
// ============================================================================
function Lesson1_3() {
  const [craft, setCraft] = useState('plane'); // 'bird' | 'plane'
  const [windSpeed, setWindSpeed] = useState(75); // km/h
  const [aoa, setAoa] = useState(8); // Angle of attack -4..24 deg

  // Real aerodynamic lift approximation: stalls sharply above 15 deg!
  const cl = aoa <= 15 ? 0.11 * (aoa + 2) : Math.max(0.2, 1.87 - (aoa - 15) * 0.22);
  const dynamicPressure = Math.pow(windSpeed / 70, 2);
  const liftKN = craft === 'plane' ? Math.round(dynamicPressure * cl * 10 * 10) / 10 : Math.round(dynamicPressure * 4.2 * 10) / 10;
  const weightKN = 9.8;
  const stalled = craft === 'plane' && aoa > 15;

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 36, 36);

    const streaks = [];
    const streakMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 });
    for (let i = 0; i < 20; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.03), streakMat);
      s.position.set(-10 + (i % 5) * 4.5, 1.2 + Math.floor(i / 5) * 1.3, -2 + ((i * 1.3) % 4));
      group.add(s);
      streaks.push(s);
    }

    const birdGroup = new THREE.Group();
    const birdBody = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 })
    );
    birdBody.rotation.z = Math.PI / 2;
    birdGroup.add(birdBody);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.4), new THREE.MeshStandardMaterial({ color: '#f43f5e' }));
    lw.position.z = 1.3;
    const rw = lw.clone();
    rw.position.z = -1.3;
    birdGroup.add(lw, rw);
    group.add(birdGroup);

    const planeGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.42, 4.4, 20),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.25 })
    );
    fuselage.rotation.z = Math.PI / 2;
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.09, 6.2),
      new THREE.MeshStandardMaterial({ color: '#76b900' })
    );
    planeGroup.add(fuselage, wing);
    group.add(planeGroup);

    // 3D Force Vectors: Lift (Green Up) & Weight (Red Down)
    const liftBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1, 0.16),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.9 })
    );
    const weightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.6, 0.16),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.8 })
    );
    group.add(liftBar, weightBar);

    return {
      cameras: [{ id: 'wind', label: 'CAM 01 // WIND TUNNEL', pos: [0, 5.0, 11.2], lookAt: [0, 2.6, 0] }],
      update: (dt, elapsed, st) => {
        const vNorm = st.windSpeed / 70;
        streaks.forEach((s) => {
          s.position.x += dt * (2 + vNorm * 14);
          if (s.position.x > 11) s.position.x = -11;
        });

        birdGroup.visible = st.craft === 'bird';
        planeGroup.visible = st.craft === 'plane';

        // Altitude causally determined by Lift minus Weight!
        const netLift = st.liftKN - st.weightKN;
        const targetAltitude = Math.max(0.7, Math.min(5.2, 2.6 + netLift * 0.28));

        if (st.craft === 'bird') {
          const flap = Math.sin(elapsed * (4 + vNorm * 8)) * 0.65;
          lw.rotation.x = flap;
          rw.rotation.x = -flap;
          birdGroup.position.y += (targetAltitude + Math.sin(elapsed * 6) * 0.35 - birdGroup.position.y) * 0.12;
          birdGroup.rotation.z = Math.sin(elapsed * 4.5) * 0.24;
        } else {
          planeGroup.position.y += (targetAltitude - planeGroup.position.y) * 0.1;
          planeGroup.rotation.z = (-st.aoa * Math.PI) / 180;
        }

        const activeY = st.craft === 'plane' ? planeGroup.position.y : birdGroup.position.y;
        const lScale = Math.max(0.2, st.liftKN * 0.18);
        liftBar.scale.y = lScale;
        liftBar.position.set(0, activeY + lScale / 2 + 0.35, 0);
        weightBar.position.set(0, Math.max(0.8, activeY - 1.0), 0);

        return [
          { x: 0, y: activeY + lScale + 0.7, z: 0, text: `LIFT = ${st.liftKN.toFixed(1)} kN ${st.stalled ? '[STALL!]' : ''}`, color: st.liftKN >= st.weightKN ? '#76b900' : '#eab308' },
          { x: 0, y: Math.max(0.3, activeY - 1.9), z: 0, text: `WEIGHT = ${st.weightKN} kN`, color: '#f43f5e' },
        ];
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch1-3"
        setupScene={setupScene}
        simState={{ craft, windSpeed, aoa, liftKN, weightKN, stalled }}
        statusBadge="MOD 1.3 // AERODYNAMICS vs IMITATION"
        telemetry={[
          { label: 'AIRSPEED', value: `${windSpeed} km/h` },
          { label: 'ANGLE OF ATTACK', value: `${aoa}°`, color: stalled ? '#f43f5e' : '#38bdf8' },
          { label: 'LIFT vs WEIGHT', value: `${liftKN.toFixed(1)} / ${weightKN} kN`, color: liftKN >= weightKN ? '#76b900' : '#f43f5e' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 1.3 // ENGINEERING PHILOSOPHY</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>AIMA [PP. 32, 34]</span>
          </div>
          <h2 className="slide-h1">Ẩn dụ Hàng không Nhân tạo (Artificial Flight)</h2>
          <p className="slide-lead">
            Kéo <strong>Vận tốc gió</strong> và <strong>Góc tấn cánh (Angle of Attack)</strong> để điều khiển lực nâng thật <code>L</code> cân bằng với trọng lực <code>W = 9.8 kN</code>. Nếu tăng góc tấn quá 15° cánh sẽ bị thất tốc (Stall) và rơi!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // MÔ HÌNH THIẾT KẾ</div>
          <div className="mode-grid">
            <button type="button" className={`mode-btn ${craft === 'bird' ? 'active' : ''}`} onClick={() => setCraft('bird')}>
              Ornithopter (Bắt chước chim vỗ cánh)
            </button>
            <button type="button" className={`mode-btn ${craft === 'plane' ? 'active' : ''}`} onClick={() => setCraft('plane')}>
              Fixed-Wing (Khí động lực học Wright)
            </button>
          </div>

          <div className="ctrl-title" style={{ marginTop: 4 }}>
            <span>02 // VẬN TỐC DÒNG KHÍ (V)</span>
            <span className="mono">{windSpeed} km/h</span>
          </div>
          <input
            type="range"
            min={20}
            max={120}
            value={windSpeed}
            onChange={(e) => setWindSpeed(Number(e.target.value))}
            className="range-control"
          />

          {craft === 'plane' && (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>03 // GÓC TẤN CÁNH (ALPHA)</span>
                <span className="mono">{aoa}° {stalled ? '[THẤT TỐC > 15°]' : ''}</span>
              </div>
              <input
                type="range"
                min={-2}
                max={24}
                value={aoa}
                onChange={(e) => setAoa(Number(e.target.value))}
                className="range-control"
              />
            </>
          )}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // </strong>
          Kỹ thuật Hàng không thành công khi anh em nhà Wright ngừng chế tạo chim máy vỗ cánh để nghiên cứu phương trình lực nâng khí động học. Tương tự, AI hiện đại tối ưu hóa <strong>Rational Agent</strong> thay vì bắt chước hành vi người để qua Turing Test.
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM NOTE // LIMITED RATIONALITY [TR. 34]: </strong>
          Perfect Rationality (luôn tính ra hành động tối ưu tuyệt đối) bất khả thi khi môi trường phức tạp vì chi phí tính toán quá lớn. Thực tế cần <strong>Limited Rationality</strong> (hành động hợp lý trong giới hạn tài nguyên & thời gian).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 1.4 — TOÁN HỌC THẬT: PERCEPTRON (1969) vs MLP BACKPROP (1986) TRÊN XOR
// ============================================================================
const XOR_DATA = [
  { x1: 0, x2: 0, target: 0 },
  { x1: 0, x2: 1, target: 1 },
  { x1: 1, x2: 0, target: 1 },
  { x1: 1, x2: 1, target: 0 },
];

function Lesson1_4() {
  const [arch, setArch] = useState('perceptron'); // 'perceptron' | 'mlp'
  const [w1, setW1] = useState(1.0);
  const [w2, setW2] = useState(1.0);
  const [bias, setBias] = useState(-0.5);
  const [mlpEpoch, setMlpEpoch] = useState(0);

  // Real evaluation of 1-layer Perceptron y = (w1*x1 + w2*x2 + bias >= 0 ? 1 : 0)
  const evals = XOR_DATA.map((pt) => {
    if (arch === 'perceptron') {
      const z = w1 * pt.x1 + w2 * pt.x2 + bias;
      const pred = z >= 0 ? 1 : 0;
      return { ...pt, pred, ok: pred === pt.target, z };
    } else {
      // Trained 2-layer MLP progress interpolation from Epoch 0 -> 200
      const progress = Math.min(1, mlpEpoch / 160);
      const solved = progress >= 0.72;
      const pred = solved ? pt.target : pt.x1 || pt.x2;
      return { ...pt, pred, ok: pred === pt.target, progress };
    }
  });

  const correctCount = evals.filter((e) => e.ok).length;
  const mseLoss =
    arch === 'perceptron'
      ? ((4 - correctCount) / 4).toFixed(3)
      : (0.25 * Math.exp(-mlpEpoch / 45)).toFixed(4);

  const trainMlp = () => {
    setArch('mlp');
    setMlpEpoch(0);
  };

  useEffect(() => {
    if (arch !== 'mlp' || mlpEpoch >= 200) return;
    const id = setTimeout(() => setMlpEpoch((e) => Math.min(200, e + 8)), 45);
    return () => clearTimeout(id);
  }, [arch, mlpEpoch]);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 30, 30);

    // Coordinate axes for x1, x2 in [-2.5, +2.5]
    const spheres = XOR_DATA.map((pt) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 24, 24),
        new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.6 })
      );
      mesh.position.set(pt.x1 === 0 ? -2.4 : 2.4, 1.4, pt.x2 === 0 ? -2.4 : 2.4);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    });

    // Exact 3D Linear Decision Boundary Plane: w1*X + w2*Z + bias = 0
    const boundaryBar = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 2.6, 0.12),
      new THREE.MeshStandardMaterial({
        color: '#eab308',
        transparent: true,
        opacity: 0.55,
      })
    );
    boundaryBar.position.y = 1.4;
    group.add(boundaryBar);

    // MLP Hidden-space separating horizontal plane
    const mlpSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 8.5),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
      })
    );
    mlpSheet.rotation.x = -Math.PI / 2;
    mlpSheet.position.y = 2.35;
    group.add(mlpSheet);

    return {
      cameras: [{ id: 'xor', label: 'CAM 01 // FEATURE SPACE 3D', pos: [7.2, 6.6, 8.6], lookAt: [0, 1.8, 0] }],
      update: (dt, elapsed, st) => {
        const isMlp = st.arch === 'mlp';
        boundaryBar.visible = !isMlp;
        mlpSheet.visible = isMlp;

        if (!isMlp) {
          // Position & rotate boundaryBar to match real line w1*x1 + w2*x2 + b = 0 in world coords!
          // x1 in [0,1] maps to wx = -2.4 + 4.8*x1 => x1 = (wx + 2.4)/4.8
          const norm = Math.hypot(st.w1, st.w2) || 0.001;
          const angle = Math.atan2(st.w1, st.w2);
          // Midpoint offset along normal from center (x1=0.5, x2=0.5)
          const valAtCenter = st.w1 * 0.5 + st.w2 * 0.5 + st.bias;
          const worldOffset = (-valAtCenter / norm) * 4.8;
          const nx = st.w1 / norm;
          const nz = st.w2 / norm;
          boundaryBar.position.set(
            Math.max(-4.2, Math.min(4.2, nx * worldOffset)),
            1.4,
            Math.max(-4.2, Math.min(4.2, nz * worldOffset))
          );
          boundaryBar.rotation.y = angle;
        }

        const pLift = isMlp ? Math.min(1, st.mlpEpoch / 160) : 0;
        spheres.forEach((m, idx) => {
          const ev = st.evals[idx];
          const targetY = isMlp ? (ev.target === 1 ? 1.4 + pLift * 2.1 : 1.4 - pLift * 0.35) : 1.4;
          m.position.y += (targetY - m.position.y) * 0.16;
          const col = ev.ok ? '#76b900' : '#f43f5e';
          m.material.color.set(col);
          m.material.emissive.set(col);
        });

        return spheres.map((m, idx) => {
          const ev = st.evals[idx];
          return {
            x: m.position.x,
            y: m.position.y + 0.72,
            z: m.position.z,
            text: `(${ev.x1},${ev.x2}) T=${ev.target} | PRED=${ev.pred} [${ev.ok ? 'OK' : 'ERR'}]`,
            color: ev.ok ? '#76b900' : '#f43f5e',
          };
        });
      },
    };
  }, []);

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch1-4"
        setupScene={setupScene}
        simState={{ arch, w1, w2, bias, mlpEpoch, evals }}
        statusBadge="MOD 1.4 // LINEAR SEPARABILITY & XOR (1969 -> 1986)"
        telemetry={[
          { label: 'MODEL', value: arch === 'perceptron' ? '1-LAYER PERCEPTRON' : `2-LAYER MLP (EPOCH ${mlpEpoch})` },
          { label: 'ACCURACY', value: `${correctCount} / 4 (${correctCount * 25}%)`, color: correctCount === 4 ? '#76b900' : '#eab308' },
          { label: 'MSE LOSS', value: mseLoss, color: correctCount === 4 ? '#76b900' : '#f43f5e' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 1.4 // NEURAL FOUNDATIONS</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>AIMA [PP. 45, 51, 54]</span>
          </div>
          <h2 className="slide-h1">Giới hạn Tuyến tính XOR (1969) & Back-propagation (1986)</h2>
          <p className="slide-lead">
            Mặt phẳng màu vàng trên sân khấu 3D vẽ chính xác phương trình thực <code>w₁x₁ + w₂x₂ + b = 0</code>. Hãy tự chỉnh <code>w₁, w₂, b</code> để kiểm chứng định lý Minsky & Papert (1969): độ chính xác tối đa chỉ đạt <strong>3/4 (75%)</strong>, không bao giờ đạt 4/4!
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">01 // KIẾN TRÚC MẠNG NƠ-RON</div>
          <div className="mode-grid">
            <button type="button" className={`mode-btn ${arch === 'perceptron' ? 'active' : ''}`} onClick={() => setArch('perceptron')}>
              Perceptron 1 Lớp (1969)
            </button>
            <button type="button" className={`mode-btn ${arch === 'mlp' ? 'active' : ''}`} onClick={trainMlp}>
              Huấn luyện MLP 2 Lớp + Backprop (1986)
            </button>
          </div>

          {arch === 'perceptron' ? (
            <>
              <div className="ctrl-title" style={{ marginTop: 4 }}>
                <span>TRỌNG SỐ W1</span>
                <span className="mono">{w1.toFixed(2)}</span>
              </div>
              <input type="range" min={-2} max={2} step={0.1} value={w1} onChange={(e) => setW1(Number(e.target.value))} className="range-control" />

              <div className="ctrl-title">
                <span>TRỌNG SỐ W2</span>
                <span className="mono">{w2.toFixed(2)}</span>
              </div>
              <input type="range" min={-2} max={2} step={0.1} value={w2} onChange={(e) => setW2(Number(e.target.value))} className="range-control" />

              <div className="ctrl-title">
                <span>NGƯỠNG BIAS (B)</span>
                <span className="mono">{bias.toFixed(2)}</span>
              </div>
              <input type="range" min={-2} max={2} step={0.1} value={bias} onChange={(e) => setBias(Number(e.target.value))} className="range-control" />
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <span className="mono" style={{ fontSize: 12 }}>
                Tiến trình hội tụ: Epoch {mlpEpoch}/200 · Accuracy {correctCount}/4
              </span>
              <nve-button size="sm" onClick={trainMlp}>HUẤN LUYỆN LẠI</nve-button>
            </div>
          )}
        </div>

        <div className="info-card green">
          <strong className="mono">SPEC // </strong>
          McCulloch & Pitts (1943) đề xuất mô hình neuron đầu tiên. Năm 1969, Minsky & Papert chứng minh Perceptron đơn không tách được hàm phi tuyến XOR. Năm 1986, Back-propagation (vốn được Bryson & Ho tìm ra từ 1969) được tái phát minh, cho phép lớp ẩn ánh xạ dữ liệu lên không gian tách tuyến tính được.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LESSON 1.5 — CÂY BÙNG NỔ TỔ HỢP 3D (LIGHTHILL 1973) & CỘT MỐC LỊCH SỬ
// ============================================================================
const MILESTONES = [
  { year: '1943–50', title: 'McCulloch-Pitts & Turing', b: 2, d: 2, note: 'Mô hình neuron on/off (1943), Hebbian learning (1949), mạng SNARC và bài báo Turing Test (1950).' },
  { year: '1956–58', title: 'Dartmouth, LT, Lisp', b: 2, d: 3, note: 'McCarthy đặt tên Artificial Intelligence tại Dartmouth (1956); Newell & Simon trình diễn Logic Theorist; McCarthy tạo Lisp & Advice Taker (1958).' },
  { year: '1966–73', title: 'Bùng nổ tổ hợp & Lighthill', b: 4, d: 4, note: 'Các thuật toán tìm kiếm tổng quát ("weak methods") thất bại khi cây trạng thái phình hàm mũ b^d -> Báo cáo Lighthill (1973) cắt tài trợ AI tại Anh.' },
  { year: '1969–82', title: 'DENDRAL, MYCIN & R1', b: 2, d: 2, note: 'Dùng tri thức chuyên ngành cắt tỉa nhánh thừa: DENDRAL (phổ khối), MYCIN (450 luật y khoa + Certainty Factors), R1 (DEC, thương mại đầu tiên).' },
  { year: '1988–97', title: 'Mạng Bayes & State-of-Art', b: 2, d: 3, note: 'Judea Pearl (1988) chuẩn hóa xác suất bằng Bayesian Networks; 1997 Deep Blue thắng Kasparov 3.5–2.5; NASA Remote Agent; xe tự lái ALVINN; hậu cần DART.' },
];

function Lesson1_5() {
  const [mIdx, setMIdx] = useState(2);
  const [branchB, setBranchB] = useState(3);
  const [depthD, setDepthD] = useState(3);

  let totalNodes = 0;
  for (let l = 0; l <= depthD; l++) totalNodes += Math.pow(branchB, l);

  const setupScene = useCallback(({ THREE, group }) => {
    addCyberGrid(THREE, group, 38, 38);

    const treeContainer = new THREE.Group();
    group.add(treeContainer);

    let lastKey = '';
    const rebuildTree = (b, d) => {
      while (treeContainer.children.length > 0) {
        const c = treeContainer.children[0];
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
        treeContainer.remove(c);
      }

      const nodeGeo = new THREE.SphereGeometry(0.18, 10, 10);
      const safeMat = new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.6 });
      const overloadMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.7 });
      const linePositions = [];

      const spawn = (level, x, z, y, spread) => {
        const m = new THREE.Mesh(nodeGeo, level >= 3 && b >= 3 ? overloadMat : safeMat);
        m.position.set(x, y, z);
        treeContainer.add(m);

        if (level < d) {
          for (let i = 0; i < b; i++) {
            const ang = (i / b) * Math.PI * 2 + level * 0.5;
            const nx = x + Math.cos(ang) * spread;
            const nz = z + Math.sin(ang) * spread;
            const ny = y - 1.35;
            linePositions.push(x, y, z, nx, ny, nz);
            spawn(level + 1, nx, nz, ny, spread * 0.46);
          }
        }
      };

      spawn(0, 0, 0, 6.2, 4.2);

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
      const lines = new THREE.LineSegments(
        lineGeo,
        new THREE.LineBasicMaterial({ color: b >= 3 && d >= 3 ? '#f43f5e' : '#38bdf8', transparent: true, opacity: 0.55 })
      );
      treeContainer.add(lines);
    };

    return {
      cameras: [{ id: 'tree', label: 'CAM 01 // COMBINATORIAL TREE 3D', pos: [0, 6.8, 15.5], lookAt: [0, 3.0, 0] }],
      update: (dt, elapsed, st) => {
        const key = `${st.branchB}-${st.depthD}`;
        if (key !== lastKey) {
          lastKey = key;
          rebuildTree(st.branchB, st.depthD);
        }
        treeContainer.rotation.y += dt * 0.18;
        return [
          {
            x: 0,
            y: 6.8,
            z: 0,
            text: `SEARCH TREE // b=${st.branchB}, d=${st.depthD} -> ${st.totalNodes} NODES`,
            color: st.totalNodes > 80 ? '#f43f5e' : '#76b900',
          },
        ];
      },
    };
  }, []);

  const cur = MILESTONES[mIdx];

  return (
    <div className="slide-workspace">
      <GpuStage
        sceneKey="ch1-5"
        setupScene={setupScene}
        simState={{ branchB, depthD, totalNodes }}
        statusBadge="MOD 1.5 // COMBINATORIAL EXPLOSION & HISTORY"
        telemetry={[
          { label: 'BRANCHING (b)', value: `${branchB}` },
          { label: 'DEPTH (d)', value: `${depthD}` },
          { label: 'GENERATED NODES', value: `${totalNodes}`, color: totalNodes > 80 ? '#f43f5e' : '#76b900' },
        ]}
      />

      <div className="inspector-col">
        <div>
          <div className="slide-kicker">
            <span className="kicker-tag">MODULE 1.5 // AIMA SECTIONS 1.3 & 1.4</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>HISTORY [PP. 45–57]</span>
          </div>
          <h2 className="slide-h1">Sự Bùng nổ Tổ hợp & Các Giai đoạn Lịch sử AI</h2>
          <p className="slide-lead">
            Kéo thanh hệ số nhánh <code>b</code> và độ sâu <code>d</code> bên dưới để thấy cây trạng thái 3D bùng nổ hàm mũ — nguyên nhân cốt lõi dẫn tới Báo cáo Lighthill (1973) và sự ra đời của các Hệ chuyên gia (DENDRAL, MYCIN).
          </p>
        </div>

        <div className="ctrl-box">
          <div className="ctrl-title">
            <span>01 // HỆ SỐ PHÂN NHÁNH (b = 1..4)</span>
            <span className="mono">b = {branchB}</span>
          </div>
          <input type="range" min={1} max={4} value={branchB} onChange={(e) => setBranchB(Number(e.target.value))} className="range-control" />

          <div className="ctrl-title">
            <span>02 // ĐỘ SÂU TÌM KIẾM (d = 1..4)</span>
            <span className="mono">d = {depthD} ({totalNodes} nút)</span>
          </div>
          <input type="range" min={1} max={4} value={depthD} onChange={(e) => setDepthD(Number(e.target.value))} className="range-control" />

          <div className="ctrl-title" style={{ marginTop: 4 }}>03 // 5 GIAI ĐOẠN LỊCH SỬ TRỌNG TÂM</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {MILESTONES.map((m, i) => (
              <button
                key={m.year}
                type="button"
                className={`mode-btn ${mIdx === i ? 'active' : ''}`}
                onClick={() => {
                  setMIdx(i);
                  setBranchB(m.b);
                  setDepthD(m.d);
                }}
              >
                <span className="mono">{m.year}</span>
                <span>{m.title}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="info-card green">
          <strong className="mono">{cur.year} // {cur.title.toUpperCase()}: </strong>
          {cur.note}
        </div>

        <div className="info-card amber">
          <strong className="mono">EXAM TRAP // STATE OF THE ART (AIMA 2ND, 2003): </strong>
          Gồm Deep Blue (thắng Kasparov 3.5–2.5), NASA Remote Agent, xe tự lái ALVINN (98% xuyên Mỹ), hậu cần DART và giải ô chữ PROVERB. Không có AlphaGo hay GPT.
        </div>
      </div>
    </div>
  );
}

export const CH1_LESSONS = [
  { id: 'ch1-1', chapter: 1, code: '1.1', title: 'Ma trận 2×2 & Mô phỏng Nhiệt Bếp', Component: Lesson1_1 },
  { id: 'ch1-2', chapter: 1, code: '1.2', title: 'Giao thức Turing Test vs Total', Component: Lesson1_2 },
  { id: 'ch1-3', chapter: 1, code: '1.3', title: 'Lực nâng Khí động học & Limited Rationality', Component: Lesson1_3 },
  { id: 'ch1-4', chapter: 1, code: '1.4', title: 'Không gian Tuyến tính XOR & Backprop', Component: Lesson1_4 },
  { id: 'ch1-5', chapter: 1, code: '1.5', title: 'Cây Bùng nổ Tổ hợp & Lịch sử AI', Component: Lesson1_5 },
];
