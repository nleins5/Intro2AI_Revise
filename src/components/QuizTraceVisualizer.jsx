import React, { useState, useEffect, useMemo } from 'react';
import {
  ROMANIA_CITIES,
  ROMANIA_EDGES,
  cityLabel,
  runRomaniaSearch,
  getHeuristic,
} from '../data/romania.js';

// ============================================================================
// 1. ROMANIA INTERACTIVE SEARCH TRACE VISUALIZER (BFS, UCS, DFS, DLS, IDS, GREEDY, A*)
// ============================================================================
function RomaniaTraceView({ spec }) {
  const [algo, setAlgo] = useState(spec.algo || 'ASTAR');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedCity, setSelectedCity] = useState(null);

  const steps = useMemo(
    () =>
      runRomaniaSearch({
        algo,
        start: spec.start || 'Arad',
        goal: spec.goal || 'Bucharest',
        depthLimit: spec.depthLimit ?? 3,
        graphSearch: spec.graphSearch !== false,
        heuristicOverrides: spec.heuristicOverrides || {},
      }),
    [algo, spec.start, spec.goal, spec.depthLimit, spec.graphSearch, spec.heuristicOverrides]
  );

  useEffect(() => {
    setStepIdx(spec.initialStep === 'last' ? Math.max(0, steps.length - 1) : 0);
    setPlaying(false);
  }, [steps, spec.initialStep]);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setStepIdx((i) => Math.min(steps.length - 1, i + 1)), 650);
    return () => clearTimeout(id);
  }, [playing, stepIdx, steps.length]);

  const cur = steps[Math.min(stepIdx, steps.length - 1)] || steps[0];
  const exploredSet = new Set(cur?.explored || []);
  const frontierMap = new Map();
  (cur?.frontier || []).forEach((n) => {
    if (!frontierMap.has(n.city) || n.f < frontierMap.get(n.city).f) {
      frontierMap.set(n.city, n);
    }
  });
  const solutionEdges = new Set();
  if (cur?.solution) {
    for (let i = 0; i < cur.solution.length - 1; i++) {
      const a = cur.solution[i];
      const b = cur.solution[i + 1];
      solutionEdges.add(`${a}|${b}`);
      solutionEdges.add(`${b}|${a}`);
    }
  }
  const solutionNodes = new Set(cur?.solution || []);
  const compareAlgos = spec.compareAlgos || [spec.algo || 'ASTAR'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {compareAlgos.map((a) => (
            <button
              key={a}
              type="button"
              className={`mode-btn ${algo === a ? 'active' : ''}`}
              onClick={() => setAlgo(a)}
            >
              {a}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <nve-button
            size="sm"
            disabled={stepIdx === 0}
            onClick={() => {
              setPlaying(false);
              setStepIdx((i) => Math.max(0, i - 1));
            }}
          >
            BƯỚC TRƯỚC
          </nve-button>
          <nve-button
            interaction="emphasis"
            size="sm"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => {
              setPlaying(false);
              setStepIdx((i) => Math.min(steps.length - 1, i + 1));
            }}
          >
            BƯỚC TIẾP ({stepIdx + 1}/{steps.length})
          </nve-button>
          <nve-button
            size="sm"
            container="flat"
            onClick={() => {
              if (stepIdx >= steps.length - 1) setStepIdx(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? 'DỪNG' : 'CHẠY TỰ ĐỘNG'}
          </nve-button>
          <nve-button
            size="sm"
            container="flat"
            onClick={() => {
              setPlaying(false);
              setStepIdx(steps.length - 1);
            }}
          >
            TỚI KẾT QUẢ
          </nve-button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(240px, 0.95fr)',
          gap: 10,
        }}
      >
        <div style={{ background: '#080b10', border: '1px solid var(--border-subtle)', padding: 8 }}>
          <svg viewBox="45 20 720 475" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {ROMANIA_EDGES.map(([u, v, cost]) => {
              const cu = ROMANIA_CITIES[u];
              const cv = ROMANIA_CITIES[v];
              const isSol = solutionEdges.has(`${u}|${v}`);
              const mx = (cu.x + cv.x) / 2;
              const my = (cu.y + cv.y) / 2;
              return (
                <g key={`${u}-${v}`}>
                  <line
                    x1={cu.x}
                    y1={cu.y}
                    x2={cv.x}
                    y2={cv.y}
                    stroke={isSol ? '#76b900' : '#2a374b'}
                    strokeWidth={isSol ? 4 : 1.7}
                  />
                  <rect x={mx - 12} y={my - 8} width={24} height={14} fill="#0c111a" />
                  <text
                    x={mx}
                    y={my + 3}
                    textAnchor="middle"
                    fill={isSol ? '#8ee000' : '#7c8ca1'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={isSol ? '700' : '500'}
                  >
                    {cost}
                  </text>
                </g>
              );
            })}

            {Object.entries(ROMANIA_CITIES).map(([id, c]) => {
              const isCurrent = cur?.current === id;
              const isGoal = id === (spec.goal || 'Bucharest');
              const isStart = id === (spec.start || 'Arad');
              const isSol = solutionNodes.has(id);
              const isFrontier = frontierMap.has(id);
              const isExplored = exploredSet.has(id);
              const hVal = getHeuristic(id, spec.goal || 'Bucharest', spec.heuristicOverrides || {});

              let fill = '#151c27';
              let stroke = '#475569';
              if (isCurrent) {
                fill = '#76b900';
                stroke = '#ffffff';
              } else if (isSol) {
                fill = '#1e3a15';
                stroke = '#76b900';
              } else if (isFrontier) {
                fill = '#3b2b0c';
                stroke = '#eab308';
              } else if (isExplored) {
                fill = '#0f2b3a';
                stroke = '#38bdf8';
              }

              return (
                <g
                  key={id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedCity(id)}
                >
                  <rect
                    x={c.x - 9}
                    y={c.y - 9}
                    width={18}
                    height={18}
                    fill={fill}
                    stroke={selectedCity === id ? '#ffffff' : stroke}
                    strokeWidth={isCurrent || isStart || isGoal ? 2.6 : 1.6}
                  />
                  <text
                    x={c.x}
                    y={c.y - 13}
                    textAnchor="middle"
                    fill={isCurrent || isSol ? '#ffffff' : '#cbd5e1'}
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={isStart || isGoal || isCurrent ? '700' : '500'}
                  >
                    {cityLabel(id)}
                    {algo === 'ASTAR' || algo === 'GREEDY' ? ` (h=${hVal})` : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="info-card cyan" style={{ padding: '8px 10px', fontSize: 12 }}>
            <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#38bdf8', marginBottom: 4 }}>
              STEP {stepIdx + 1}/{steps.length} // {algo} ({spec.start || 'Arad'} → {spec.goal || 'Bucharest'})
              {cur?.iteration ? ` [${cur.iteration}]` : ''}
            </div>
            <div>{cur?.note}</div>
          </div>

          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              padding: '8px 10px',
              flex: 1,
              overflowY: 'auto',
              maxHeight: 205,
            }}
          >
            <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#eab308', marginBottom: 6 }}>
              FRONTIER ({cur?.frontier?.length || 0}) — CLICK ĐỈNH TRÊN BẢN ĐỒ ĐỂ SOI
            </div>
            {(cur?.frontier || []).length === 0 ? (
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                (Rỗng)
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {(cur?.frontier || []).map((n, idx) => (
                  <div
                    key={`${n.city}-${idx}`}
                    className="mono"
                    style={{
                      fontSize: 11,
                      padding: '4px 6px',
                      background: 'var(--bg-panel)',
                      borderLeft: '2px solid #eab308',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <span>{cityLabel(n.city)}</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {algo === 'ASTAR'
                        ? `g=${n.g} + h=${n.h} = f:${n.f}`
                        : algo === 'GREEDY'
                        ? `h=${n.h} (g=${n.g})`
                        : algo === 'UCS'
                        ? `g=${n.g}`
                        : `d=${n.depth} (g=${n.g})`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            EXPLORED ({cur?.explored?.length || 0}): {(cur?.explored || []).map(cityLabel).join(', ') || '(chưa có)'}
            {selectedCity && (
              <div style={{ color: '#8ee000', marginTop: 4 }}>
                INSPECT [{cityLabel(selectedCity)}]: h_SLD ={' '}
                {getHeuristic(selectedCity, spec.goal || 'Bucharest', spec.heuristicOverrides || {})}
                {frontierMap.has(selectedCity)
                  ? ` | g=${frontierMap.get(selectedCity).g}, f=${frontierMap.get(selectedCity).f}`
                  : ''}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. 8-PUZZLE INTERACTIVE h1 / h2 / INVERSIONS VISUALIZER (BTLT LAN 2 STYLE!)
// ============================================================================
function Puzzle8TraceView({ spec }) {
  const start = spec.start; // array of 9 ints (0 = blank)
  const goal = spec.goal;
  const moves = spec.moves || []; // optional optimal move sequence ['U','U','L',...]
  const [selectedTile, setSelectedTile] = useState(null);
  const [moveStep, setMoveStep] = useState(0);

  const boardsAlongPath = useMemo(() => {
    const seq = [start];
    let cur = [...start];
    for (const mv of moves) {
      const zi = cur.indexOf(0);
      const r = Math.floor(zi / 3);
      const c = zi % 3;
      let nr = r;
      let nc = c;
      if (mv === 'U') nr -= 1;
      if (mv === 'D') nr += 1;
      if (mv === 'L') nc -= 1;
      if (mv === 'R') nc += 1;
      if (nr >= 0 && nr < 3 && nc >= 0 && nc < 3) {
        const next = [...cur];
        const ni = nr * 3 + nc;
        [next[zi], next[ni]] = [next[ni], next[zi]];
        cur = next;
        seq.push(cur);
      }
    }
    return seq;
  }, [start, moves]);

  const activeBoard = boardsAlongPath[Math.min(moveStep, boardsAlongPath.length - 1)] || start;

  const tileRows = useMemo(() => {
    const goalPos = {};
    goal.forEach((v, i) => {
      goalPos[v] = [Math.floor(i / 3), i % 3];
    });
    const rows = [];
    for (let t = 1; t <= 8; t++) {
      const idx = activeBoard.indexOf(t);
      const r = Math.floor(idx / 3);
      const c = idx % 3;
      const [gr, gc] = goalPos[t];
      const dr = Math.abs(r - gr);
      const dc = Math.abs(c - gc);
      rows.push({
        tile: t,
        r,
        c,
        gr,
        gc,
        dr,
        dc,
        manhattan: dr + dc,
        misplaced: r !== gr || c !== gc ? 1 : 0,
      });
    }
    return rows;
  }, [activeBoard, goal]);

  const h1 = tileRows.reduce((s, r) => s + r.misplaced, 0);
  const h2 = tileRows.reduce((s, r) => s + r.manhattan, 0);

  const countInversions = (arr) => {
    const nums = arr.filter((v) => v !== 0);
    let inv = 0;
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        if (nums[i] > nums[j]) inv++;
      }
    }
    return inv;
  };
  const invStart = countInversions(activeBoard);
  const invGoal = countInversions(goal);
  const solvable = invStart % 2 === invGoal % 2;

  const renderGrid = (arr, title, isGoalGrid = false) => (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: 10 }}>
      <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
        {title}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 52px)', gap: 4 }}>
        {arr.map((val, idx) => {
          const isSel = selectedTile !== null && val === selectedTile;
          const isBlank = val === 0;
          const matchGoal = !isBlank && val === goal[idx];
          return (
            <button
              key={idx}
              type="button"
              disabled={isBlank}
              onClick={() => !isBlank && setSelectedTile(val === selectedTile ? null : val)}
              className="mono"
              style={{
                width: 52,
                height: 52,
                border: isSel
                  ? '2px solid #38bdf8'
                  : matchGoal && !isGoalGrid
                  ? '1px solid #76b900'
                  : '1px solid var(--border-strong)',
                background: isBlank
                  ? 'var(--bg-root)'
                  : isSel
                  ? 'rgba(56,189,248,0.22)'
                  : matchGoal && !isGoalGrid
                  ? 'rgba(118,185,0,0.16)'
                  : 'var(--bg-panel)',
                color: isBlank ? 'transparent' : 'var(--text-strong)',
                fontSize: 18,
                fontWeight: 700,
                cursor: isBlank ? 'default' : 'pointer',
              }}
            >
              {isBlank ? '_' : val}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-start' }}>
        {renderGrid(activeBoard, moveStep === 0 ? 'TRẠNG THÁI ĐẦU (CLICK Ô ĐỂ SOI)' : `TRẠNG THÁI SAU BƯỚC ${moveStep}/${moves.length}`)}
        {renderGrid(goal, 'TRẠNG THÁI ĐÍCH', true)}

        <div style={{ flex: 1, minWidth: 230, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '8px 10px' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>h1 (SAI VỊ TRÍ)</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: '#eab308' }}>{h1}</div>
            </div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '8px 10px' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>h2 (MANHATTAN)</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: '#76b900' }}>{h2}</div>
            </div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '8px 10px' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>NGHỊCH THẾ</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: solvable ? '#38bdf8' : '#f43f5e' }}>
                {invStart} vs {invGoal} ({solvable ? 'GIẢI ĐƯỢC' : 'VÔ NGHIỆM'})
              </div>
            </div>
          </div>

          {moves.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <nve-button size="sm" disabled={moveStep === 0} onClick={() => setMoveStep((s) => Math.max(0, s - 1))}>
                LÙI 1 NƯỚC
              </nve-button>
              <nve-button
                interaction="emphasis"
                size="sm"
                disabled={moveStep >= moves.length}
                onClick={() => setMoveStep((s) => Math.min(moves.length, s + 1))}
              >
                TRƯỢT TIẾP ({moveStep}/{moves.length})
              </nve-button>
              <nve-button size="sm" container="flat" onClick={() => setMoveStep(0)}>
                VỀ ĐẦU
              </nve-button>
            </div>
          )}

          <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)' }}>
            <table className="mono" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '4px 6px', textAlign: 'left' }}>Ô</th>
                  <th style={{ padding: '4px 6px' }}>Hiện tại</th>
                  <th style={{ padding: '4px 6px' }}>Đích</th>
                  <th style={{ padding: '4px 6px' }}>|Δr|+|Δc|</th>
                  <th style={{ padding: '4px 6px' }}>h1</th>
                </tr>
              </thead>
              <tbody>
                {tileRows.map((tr) => {
                  const sel = selectedTile === tr.tile;
                  return (
                    <tr
                      key={tr.tile}
                      onClick={() => setSelectedTile(sel ? null : tr.tile)}
                      style={{
                        cursor: 'pointer',
                        background: sel ? 'rgba(56,189,248,0.18)' : 'transparent',
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      <td style={{ padding: '4px 6px', fontWeight: 700, color: '#38bdf8' }}>{tr.tile}</td>
                      <td style={{ padding: '4px 6px', textAlign: 'center' }}>({tr.r},{tr.c})</td>
                      <td style={{ padding: '4px 6px', textAlign: 'center' }}>({tr.gr},{tr.gc})</td>
                      <td style={{ padding: '4px 6px', textAlign: 'center', color: tr.manhattan > 0 ? '#76b900' : 'var(--text-muted)' }}>
                        {tr.dr}+{tr.dc} = {tr.manhattan}
                      </td>
                      <td style={{ padding: '4px 6px', textAlign: 'center', color: tr.misplaced ? '#eab308' : 'var(--text-muted)' }}>
                        {tr.misplaced}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. INTERACTIVE MINIMAX / ALPHA-BETA GAME TREE VISUALIZER
// ============================================================================
function buildGameTreeSteps(leaves, useAlphaBeta) {
  const steps = [];
  const leafVals = {};
  const nodeVals = {};
  const pruned = new Set();
  const minNames = ['B', 'C', 'D'];
  let alpha = -Infinity;
  const betaRoot = Infinity;

  steps.push({
    active: 'A',
    note: `Bắt đầu tại gốc MAX (A)${useAlphaBeta ? ' với [α = -∞, β = +∞]' : ''}. Duyệt nhánh trái trước.`,
    nodeVals: { ...nodeVals },
    leafVals: { ...leafVals },
    pruned: new Set(pruned),
    bounds: { A: `[${alpha === -Infinity ? '-∞' : alpha}, +∞]` },
  });

  let rootBest = -Infinity;
  const bounds = { A: '[-∞, +∞]' };

  for (let i = 0; i < 3; i++) {
    const mName = minNames[i];
    let bAlpha = alpha;
    let bBeta = betaRoot;
    let mVal = Infinity;
    bounds[mName] = `[${bAlpha === -Infinity ? '-∞' : bAlpha}, +∞]`;

    steps.push({
      active: mName,
      note: `Vào nút MIN (${mName})${useAlphaBeta ? ` nhận [α=${bAlpha === -Infinity ? '-∞' : bAlpha}, β=+∞]` : ''}.`,
      nodeVals: { ...nodeVals },
      leafVals: { ...leafVals },
      pruned: new Set(pruned),
      bounds: { ...bounds },
    });

    for (let j = 0; j < 3; j++) {
      const lId = `${mName}${j + 1}`;
      const val = leaves[i][j];

      if (useAlphaBeta && bBeta <= bAlpha) {
        pruned.add(lId);
        steps.push({
          active: lId,
          note: `CẮT TỈA ${lId} (giá trị ${val}): Tại ${mName} đã có β = ${bBeta} ≤ α = ${bAlpha} → Bỏ qua không duyệt!`,
          nodeVals: { ...nodeVals },
          leafVals: { ...leafVals },
          pruned: new Set(pruned),
          bounds: { ...bounds },
        });
        continue;
      }

      leafVals[lId] = val;
      if (val < mVal) mVal = val;
      if (val < bBeta) bBeta = val;
      nodeVals[mName] = mVal;
      bounds[mName] = `[${bAlpha === -Infinity ? '-∞' : bAlpha}, ${bBeta}]`;

      steps.push({
        active: lId,
        note: `Đọc lá ${lId} = ${val} → Cập nhật MIN(${mName}) = ${mVal}${
          useAlphaBeta ? `, β(${mName}) = ${bBeta}${bBeta <= bAlpha ? ' ⇒ ĐẠT NGƯỠNG β ≤ α!' : ''}` : ''
        }`,
        nodeVals: { ...nodeVals },
        leafVals: { ...leafVals },
        pruned: new Set(pruned),
        bounds: { ...bounds },
      });
    }

    if (mVal > rootBest) rootBest = mVal;
    if (mVal > alpha) alpha = mVal;
    nodeVals.A = rootBest;
    bounds.A = `[${alpha}, +∞]`;

    steps.push({
      active: 'A',
      note: `Trả ${mName} = ${mVal} lên MAX(A) → Cập nhật MAX(A) = ${rootBest}${
        useAlphaBeta ? `, α(A) = ${alpha}` : ''
      }.`,
      nodeVals: { ...nodeVals },
      leafVals: { ...leafVals },
      pruned: new Set(pruned),
      bounds: { ...bounds },
    });
  }

  return steps;
}

function GameTreeTraceView({ spec }) {
  const [useAB, setUseAB] = useState(spec.useAlphaBeta !== false);
  const steps = useMemo(() => buildGameTreeSteps(spec.leaves, useAB), [spec.leaves, useAB]);
  const [stepIdx, setStepIdx] = useState(steps.length - 1);

  useEffect(() => {
    setStepIdx(steps.length - 1);
  }, [steps]);

  const cur = steps[Math.min(stepIdx, steps.length - 1)] || steps[0];
  const minPos = [
    { id: 'B', x: 120, y: 110 },
    { id: 'C', x: 310, y: 110 },
    { id: 'D', x: 500, y: 110 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className={`mode-btn ${!useAB ? 'active' : ''}`} onClick={() => setUseAB(false)}>
            MINIMAX THUẦN
          </button>
          <button type="button" className={`mode-btn ${useAB ? 'active' : ''}`} onClick={() => setUseAB(true)}>
            ALPHA-BETA PRUNING
          </button>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <nve-button size="sm" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
            BƯỚC TRƯỚC
          </nve-button>
          <nve-button
            interaction="emphasis"
            size="sm"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
          >
            BƯỚC TIẾP ({stepIdx + 1}/{steps.length})
          </nve-button>
          <nve-button size="sm" container="flat" onClick={() => setStepIdx(0)}>
            TỪ ĐẦU
          </nve-button>
        </div>
      </div>

      <div style={{ background: '#080b10', border: '1px solid var(--border-subtle)', padding: 10 }}>
        <svg viewBox="0 0 620 235" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {minPos.map((m, i) => {
            const mVal = cur.nodeVals[m.id];
            const isWinBranch = cur.nodeVals.A !== undefined && mVal === cur.nodeVals.A;
            return (
              <g key={m.id}>
                <line
                  x1={310}
                  y1={36}
                  x2={m.x}
                  y2={m.y - 16}
                  stroke={isWinBranch ? '#76b900' : '#334155'}
                  strokeWidth={isWinBranch ? 3 : 1.6}
                />
                {[0, 1, 2].map((j) => {
                  const lId = `${m.id}${j + 1}`;
                  const lx = m.x + (j - 1) * 56;
                  const ly = 195;
                  const isPruned = cur.pruned.has(lId);
                  const isEval = cur.leafVals[lId] !== undefined;
                  const isActive = cur.active === lId;
                  return (
                    <g key={lId}>
                      <line
                        x1={m.x}
                        y1={m.y + 16}
                        x2={lx}
                        y2={ly - 15}
                        stroke={isPruned ? '#f43f5e' : isEval ? '#38bdf8' : '#263142'}
                        strokeDasharray={isPruned ? '5 4' : undefined}
                        strokeWidth={isActive ? 2.6 : 1.5}
                      />
                      <rect
                        x={lx - 22}
                        y={ly - 15}
                        width={44}
                        height={28}
                        fill={isPruned ? 'rgba(244,63,94,0.18)' : isActive ? '#76b900' : isEval ? '#122638' : '#141922'}
                        stroke={isPruned ? '#f43f5e' : isActive ? '#ffffff' : isEval ? '#38bdf8' : '#334155'}
                        strokeWidth={isActive ? 2.2 : 1.3}
                      />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill={isPruned ? '#f43f5e' : isActive ? '#060903' : '#e2e8f0'}
                        fontSize="12"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {spec.leaves[i][j]}
                      </text>
                      <text
                        x={lx}
                        y={ly + 26}
                        textAnchor="middle"
                        fill={isPruned ? '#f43f5e' : '#7c8ca1'}
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {isPruned ? 'CUT' : lId}
                      </text>
                    </g>
                  );
                })}
                <rect
                  x={m.x - 42}
                  y={m.y - 16}
                  width={84}
                  height={32}
                  fill={cur.active === m.id ? '#38bdf8' : '#141922'}
                  stroke={isWinBranch ? '#76b900' : '#38bdf8'}
                  strokeWidth={cur.active === m.id ? 2.4 : 1.5}
                />
                <text
                  x={m.x}
                  y={m.y + 4}
                  textAnchor="middle"
                  fill={cur.active === m.id ? '#060903' : '#ffffff'}
                  fontSize="11.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  MIN {m.id}={mVal ?? '?'}
                </text>
                {useAB && cur.bounds[m.id] && (
                  <text
                    x={m.x}
                    y={m.y - 21}
                    textAnchor="middle"
                    fill="#eab308"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {cur.bounds[m.id]}
                  </text>
                )}
              </g>
            );
          })}

          <rect
            x={252}
            y={8}
            width={116}
            height={30}
            fill={cur.active === 'A' ? '#76b900' : '#162812'}
            stroke="#76b900"
            strokeWidth={2}
          />
          <text
            x={310}
            y={27}
            textAnchor="middle"
            fill={cur.active === 'A' ? '#060903' : '#ffffff'}
            fontSize="12"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            MAX A = {cur.nodeVals.A ?? '?'}
          </text>
        </svg>
      </div>

      <div className="info-card cyan" style={{ padding: '8px 12px', fontSize: 12.5 }}>
        <strong className="mono">TRACE // </strong>
        {cur.note} (Đã cắt tỉa: <strong>{cur.pruned.size}</strong> lá)
      </div>
    </div>
  );
}

// ============================================================================
// 4. INTERACTIVE LOGIC DERIVATION & TRUTH-TABLE / WUMPUS STEPPER
// ============================================================================
function LogicDerivationView({ spec }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedRow, setSelectedRow] = useState(null);
  const steps = spec.steps || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {steps.length > 0 && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {steps.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`mode-btn ${idx === stepIdx ? 'active' : ''}`}
                  onClick={() => setStepIdx(idx)}
                >
                  BƯỚC {idx + 1}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <nve-button size="sm" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
                TRƯỚC
              </nve-button>
              <nve-button
                interaction="emphasis"
                size="sm"
                disabled={stepIdx >= steps.length - 1}
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              >
                TIẾP ({stepIdx + 1}/{steps.length})
              </nve-button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {steps.map((s, idx) => {
              const active = idx === stepIdx;
              const passed = idx < stepIdx;
              return (
                <div
                  key={idx}
                  onClick={() => setStepIdx(idx)}
                  style={{
                    cursor: 'pointer',
                    padding: '9px 12px',
                    background: active ? 'var(--bg-card-active)' : 'var(--bg-card)',
                    border: active ? '1px solid rgba(118,185,0,0.6)' : '1px solid var(--border-subtle)',
                    borderLeft: `3px solid ${active ? '#76b900' : passed ? '#38bdf8' : 'var(--border-strong)'}`,
                    opacity: idx > stepIdx ? 0.52 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 3 }}>
                    <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: active ? '#76b900' : '#38bdf8' }}>
                      STEP {String(idx + 1).padStart(2, '0')} // {s.rule}
                    </span>
                    {s.tag && (
                      <span className="mono" style={{ fontSize: 10.5, color: '#eab308' }}>
                        {s.tag}
                      </span>
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-strong)' }}>
                    {s.expr}
                  </div>
                  {s.note && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{s.note}</div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {spec.truthTable && (
        <div style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', padding: 10 }}>
          <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#38bdf8', marginBottom: 6 }}>
            KIỂM CHỨNG BẢNG CHÂN TRỊ (CLICK DÒNG ĐỂ ĐỐI CHIẾU GIÁ TRỊ)
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="mono" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
              <thead>
                <tr style={{ background: 'var(--bg-panel)', color: 'var(--text-muted)' }}>
                  {spec.truthTable.headers.map((h, i) => (
                    <th key={i} style={{ padding: '5px 8px', textAlign: 'center' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {spec.truthTable.rows.map((row, rIdx) => {
                  const isFalseModel = row[row.length - 1] === 0 || row[row.length - 1] === 'F';
                  const isSel = selectedRow === rIdx;
                  return (
                    <tr
                      key={rIdx}
                      onClick={() => setSelectedRow(isSel ? null : rIdx)}
                      style={{
                        cursor: 'pointer',
                        borderTop: '1px solid var(--border-subtle)',
                        background: isSel
                          ? 'rgba(56,189,248,0.18)'
                          : isFalseModel
                          ? 'rgba(244,63,94,0.08)'
                          : 'transparent',
                      }}
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '4px 8px',
                            textAlign: 'center',
                            fontWeight: cIdx >= row.length - 2 ? 700 : 500,
                            color:
                              cIdx >= row.length - 2
                                ? cell === 1 || cell === 'T'
                                  ? '#76b900'
                                  : '#f43f5e'
                                : 'var(--text-main)',
                          }}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {spec.wumpusGrid && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: 10 }}>
          <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#76b900', marginBottom: 6 }}>
            BẢN ĐỒ SUY LUẬN WUMPUS 4x4 (HÀNG 4 Ở TRÊN → HÀNG 1 Ở DƯỚI)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(72px, 1fr))', gap: 4 }}>
            {spec.wumpusGrid.map((cell) => {
              const col =
                cell.status === 'SAFE'
                  ? '#76b900'
                  : cell.status === 'PIT'
                  ? '#f43f5e'
                  : cell.status === 'WUMPUS'
                  ? '#a78bfa'
                  : cell.status === 'MAYBE'
                  ? '#eab308'
                  : '#475569';
              return (
                <div
                  key={cell.coord}
                  className="mono"
                  style={{
                    padding: '6px 7px',
                    background: 'var(--bg-panel)',
                    border: `1px solid ${col}`,
                    borderLeft: `3px solid ${col}`,
                    fontSize: 11,
                  }}
                >
                  <div style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>{cell.coord}</div>
                  <div style={{ fontWeight: 700, color: col }}>{cell.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. INTERACTIVE CSP AUSTRALIA DOMAIN PROPAGATION STEPPER
// ============================================================================
const AUS_COORDS = {
  WA: [85, 115],
  NT: [185, 70],
  SA: [205, 150],
  Q: [305, 85],
  NSW: [330, 165],
  V: [305, 225],
  T: [320, 275],
};
const AUS_LINKS = [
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
const COLOR_HEX = { R: '#f43f5e', G: '#76b900', B: '#38bdf8' };

function CspTraceView({ spec }) {
  const steps = spec.steps || [];
  const [stepIdx, setStepIdx] = useState(steps.length - 1);
  const cur = steps[Math.min(stepIdx, steps.length - 1)] || steps[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {steps.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`mode-btn ${i === stepIdx ? 'active' : ''}`}
              onClick={() => setStepIdx(i)}
            >
              BƯỚC {i + 1}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <nve-button size="sm" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
            TRƯỚC
          </nve-button>
          <nve-button
            interaction="emphasis"
            size="sm"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
          >
            TIẾP ({stepIdx + 1}/{steps.length})
          </nve-button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(220px, 1fr)', gap: 10 }}>
        <div style={{ background: '#080b10', border: '1px solid var(--border-subtle)', padding: 8 }}>
          <svg viewBox="20 20 390 285" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {AUS_LINKS.map(([u, v]) => {
              const [x1, y1] = AUS_COORDS[u];
              const [x2, y2] = AUS_COORDS[v];
              const isArc =
                cur.activeArc &&
                ((cur.activeArc[0] === u && cur.activeArc[1] === v) ||
                  (cur.activeArc[0] === v && cur.activeArc[1] === u));
              return (
                <line
                  key={`${u}-${v}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isArc ? '#38bdf8' : '#2c3a50'}
                  strokeWidth={isArc ? 3.5 : 1.7}
                />
              );
            })}

            {Object.entries(AUS_COORDS).map(([id, [x, y]]) => {
              const assigned = cur.assigned?.[id];
              const dom = cur.domains?.[id] || [];
              const wipeout = !assigned && dom.length === 0;
              return (
                <g key={id}>
                  <rect
                    x={x - 28}
                    y={y - 16}
                    width={56}
                    height={32}
                    fill={assigned ? COLOR_HEX[assigned] : wipeout ? 'rgba(244,63,94,0.28)' : '#141922'}
                    stroke={wipeout ? '#f43f5e' : assigned ? '#ffffff' : '#475569'}
                    strokeWidth={wipeout || assigned ? 2.2 : 1.5}
                  />
                  <text
                    x={x}
                    y={y - 1}
                    textAnchor="middle"
                    fill={assigned ? '#060903' : '#ffffff'}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {id}
                  </text>
                  <text
                    x={x}
                    y={y + 12}
                    textAnchor="middle"
                    fill={assigned ? '#060903' : wipeout ? '#f43f5e' : '#94a3b8'}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {assigned ? `=${assigned}` : wipeout ? 'EMPTY ∅' : `{${dom.join(',')}}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="info-card cyan" style={{ padding: '8px 10px', fontSize: 12.2 }}>
            <strong className="mono">STEP {stepIdx + 1} // </strong>
            {cur.note}
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '8px 10px' }}>
            <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#eab308', marginBottom: 6 }}>
              MIỀN GIÁ TRỊ HIỆN TẠI (DOMAINS)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {Object.keys(AUS_COORDS).map((k) => {
                const dom = cur.domains?.[k] || [];
                const asgn = cur.assigned?.[k];
                return (
                  <div
                    key={k}
                    className="mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: dom.length === 0 && !asgn ? '#f43f5e' : 'var(--text-main)',
                    }}
                  >
                    <span>{k}</span>
                    <span>{asgn ? `FIXED: ${asgn}` : dom.length === 0 ? '∅ (WIPEOUT!)' : `{ ${dom.join(', ')} }`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. INTERACTIVE NUMERICAL / FORMULA STEPPER + OPTIONAL WHAT-IF SANDBOX
//    (Bayes, MYCIN CF, Fuzzy Centroid, Backprop, Perceptron, SA, Table-Driven, EU)
// ============================================================================
function MathPipelineView({ spec }) {
  const [stepIdx, setStepIdx] = useState((spec.steps?.length || 1) - 1);
  const [sandboxVal, setSandboxVal] = useState(spec.sandbox?.defaultVal ?? 0);

  const sandboxResult = useMemo(() => {
    if (!spec.sandbox) return null;
    const x = sandboxVal;
    if (spec.sandbox.kind === 'sa') {
      const p = Math.exp(spec.sandbox.dE / Math.max(0.01, x));
      return {
        formula: `P = exp(${spec.sandbox.dE} / ${x.toFixed(2)}) = ${p.toFixed(4)} (${(p * 100).toFixed(1)}%)`,
        ratio: Math.min(1, p),
      };
    }
    if (spec.sandbox.kind === 'mycin') {
      const cf1 = spec.sandbox.cf1;
      const cf2 = x;
      let res = 0;
      if (cf1 >= 0 && cf2 >= 0) res = cf1 + cf2 * (1 - cf1);
      else if (cf1 <= 0 && cf2 <= 0) res = cf1 + cf2 * (1 + cf1);
      else res = (cf1 + cf2) / (1 - Math.min(Math.abs(cf1), Math.abs(cf2)));
      return {
        formula: `CF(${cf1.toFixed(2)}, ${cf2.toFixed(2)}) = ${res.toFixed(4)}`,
        ratio: (res + 1) / 2,
      };
    }
    if (spec.sandbox.kind === 'table') {
      const pSize = spec.sandbox.pSize;
      let sum = 0;
      for (let t = 1; t <= x; t++) sum += Math.pow(pSize, t);
      return {
        formula: `Σ_{t=1..${x}} ${pSize}^t = ${sum.toLocaleString()} dòng`,
        ratio: Math.min(1, Math.log10(sum + 1) / 8),
      };
    }
    if (spec.sandbox.kind === 'bayes') {
      // P(D|+) = P(+|D)*P(D) / [P(+|D)*P(D) + P(+|~D)*(1-P(D))]
      const sens = spec.sandbox.sens;
      const fpr = spec.sandbox.fpr;
      const num = sens * x;
      const den = num + fpr * (1 - x);
      const post = num / den;
      return {
        formula: `P(D|+) = (${sens}·${x.toFixed(3)}) / (${den.toFixed(4)}) = ${(post * 100).toFixed(2)}%`,
        ratio: post,
      };
    }
    if (spec.sandbox.kind === 'backprop') {
      // w_new = w_old + eta * delta * x_in
      const { wOld, delta, xIn } = spec.sandbox;
      const wNew = wOld + x * delta * xIn;
      return {
        formula: `w_new = ${wOld} + (${x.toFixed(2)})·(${delta})·(${xIn}) = ${wNew.toFixed(4)}`,
        ratio: Math.min(1, Math.max(0, (wNew + 2) / 4)),
      };
    }
    return null;
  }, [spec.sandbox, sandboxVal]);

  const steps = spec.steps || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {steps.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`mode-btn ${idx === stepIdx ? 'active' : ''}`}
              onClick={() => setStepIdx(idx)}
            >
              BƯỚC {idx + 1}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <nve-button size="sm" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
            TRƯỚC
          </nve-button>
          <nve-button
            interaction="emphasis"
            size="sm"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
          >
            TIẾP ({stepIdx + 1}/{steps.length})
          </nve-button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {steps.map((s, idx) => {
          const active = idx === stepIdx;
          return (
            <div
              key={idx}
              onClick={() => setStepIdx(idx)}
              style={{
                cursor: 'pointer',
                padding: '9px 12px',
                background: active ? 'var(--bg-card-active)' : 'var(--bg-card)',
                border: active ? '1px solid rgba(118,185,0,0.6)' : '1px solid var(--border-subtle)',
                borderLeft: `3px solid ${active ? '#76b900' : idx < stepIdx ? '#38bdf8' : 'var(--border-strong)'}`,
                opacity: idx > stepIdx ? 0.5 : 1,
              }}
            >
              <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: active ? '#76b900' : '#38bdf8' }}>
                STEP {String(idx + 1).padStart(2, '0')} // {s.label}
              </div>
              <div className="mono" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 3, color: 'var(--text-strong)' }}>
                {s.calc}
              </div>
              {s.note && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{s.note}</div>}
            </div>
          );
        })}
      </div>

      {spec.bars && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: 10 }}>
          <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
            SO SÁNH TRỰC QUAN GIÁ TRỊ TÍNH ĐƯỢC
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {spec.bars.map((b, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="mono" style={{ width: 145, fontSize: 11.5, color: 'var(--text-main)' }}>
                  {b.label}
                </span>
                <div style={{ flex: 1, height: 14, background: 'var(--bg-root)', border: '1px solid var(--border-subtle)' }}>
                  <div
                    style={{
                      width: `${Math.max(2, Math.min(100, b.pct))}%`,
                      height: '100%',
                      background: b.highlight ? '#76b900' : '#38bdf8',
                    }}
                  />
                </div>
                <span className="mono" style={{ width: 78, textAlign: 'right', fontSize: 11.5, fontWeight: 700, color: b.highlight ? '#76b900' : 'var(--text-strong)' }}>
                  {b.valText}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {spec.sandbox && sandboxResult && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid rgba(56,189,248,0.4)', borderLeft: '3px solid #38bdf8', padding: '10px 12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: '#38bdf8' }}>
              THỬ ĐỔI THAM SỐ // {spec.sandbox.label}
            </span>
            <span className="mono" style={{ fontSize: 11.5, fontWeight: 700 }}>
              {spec.sandbox.paramName} = {sandboxVal}
            </span>
          </div>
          <input
            type="range"
            min={spec.sandbox.min}
            max={spec.sandbox.max}
            step={spec.sandbox.step}
            value={sandboxVal}
            onChange={(e) => setSandboxVal(Number(e.target.value))}
            className="range-control"
            style={{ width: '100%' }}
          />
          <div className="mono" style={{ fontSize: 12.5, fontWeight: 700, color: '#8ee000', marginTop: 6 }}>
            {sandboxResult.formula}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MAIN EXPORT: ROUTER FOR ALL INTERACTIVE CALCULATION EXPLAINERS
// ============================================================================
export default function QuizTraceVisualizer({ spec }) {
  if (!spec) return null;

  return (
    <div
      style={{
        marginTop: 14,
        background: 'var(--bg-root)',
        border: '1px solid var(--border-strong)',
        borderTop: '2px solid #76b900',
        padding: '14px 16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#76b900', letterSpacing: '0.06em' }}>
          INTERACTIVE SOLUTION TRACE // {spec.title || 'MÔ PHỎNG LỜI GIẢI TỪNG BƯỚC'}
        </span>
        <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
          {spec.type.toUpperCase()}
        </span>
      </div>

      {spec.type === 'romania-search' && <RomaniaTraceView spec={spec} />}
      {spec.type === 'puzzle8' && <Puzzle8TraceView spec={spec} />}
      {spec.type === 'tree-minimax' && <GameTreeTraceView spec={spec} />}
      {spec.type === 'logic-derivation' && <LogicDerivationView spec={spec} />}
      {spec.type === 'csp-map' && <CspTraceView spec={spec} />}
      {spec.type === 'math-pipeline' && <MathPipelineView spec={spec} />}
    </div>
  );
}
