import React, { useState, useMemo } from 'react';
import QuizTraceVisualizer from './QuizTraceVisualizer.jsx';

export default function FullQuizSlide({ chapterId, chapterTitle, questions, savedScore, onComplete }) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'theory' | 'calc'
  const [posInView, setPosInView] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checkedMap, setCheckedMap] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const calcTotal = useMemo(() => questions.filter((q) => q.kind === 'calc').length, [questions]);
  const theoryTotal = questions.length - calcTotal;

  const visibleIndices = useMemo(() => {
    const arr = [];
    questions.forEach((q, idx) => {
      if (filterMode === 'all') arr.push(idx);
      else if (filterMode === 'calc' && q.kind === 'calc') arr.push(idx);
      else if (filterMode === 'theory' && q.kind !== 'calc') arr.push(idx);
    });
    return arr.length > 0 ? arr : questions.map((_, i) => i);
  }, [questions, filterMode]);

  const safePos = Math.min(posInView, visibleIndices.length - 1);
  const qIdx = visibleIndices[safePos] ?? 0;

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.answer ? 1 : 0),
    0
  );
  const pct = Math.round((correctCount / Math.max(1, questions.length)) * 100);

  const item = questions[qIdx];
  const picked = answers[qIdx];
  const isRevealed = submitted || Boolean(checkedMap[qIdx]);
  const isRight = picked === item.answer;

  const handleFilterChange = (mode) => {
    setFilterMode(mode);
    setPosInView(0);
  };

  const handleSelect = (optIdx) => {
    if (isRevealed) return;
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleCheckOne = () => {
    setCheckedMap((prev) => ({ ...prev, [qIdx]: true }));
  };

  const handleSubmit = () => {
    setSubmitted(true);
    onComplete?.(chapterId, correctCount, questions.length);
  };

  const handleReset = () => {
    setAnswers({});
    setCheckedMap({});
    setSubmitted(false);
    setPosInView(0);
  };

  return (
    <div className="slide-workspace quiz-full">
      <div className="quiz-stage">
        <div className="quiz-inner">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <div className="kicker-tag">ASSESSMENT // {chapterTitle.toUpperCase()}</div>
              <h2 style={{ margin: '4px 0 0', fontSize: 19, fontWeight: 700 }}>
                Kiểm tra Trắc nghiệm {chapterTitle} ({questions.length} câu: {theoryTotal} lý thuyết · {calcTotal} chạy tay)
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                Chọn đáp án rồi bấm <strong>Kiểm tra câu này</strong> để xem mô phỏng lời giải trực quan từng bước, hoặc bấm <strong>Nộp toàn bộ bài</strong>.
                {savedScore && !submitted && ` (Kết quả gần nhất: ${savedScore.correct}/${savedScore.total})`}
              </p>
            </div>

            <div
              className="mono"
              style={{
                padding: '6px 12px',
                border: '1px solid var(--border-strong)',
                borderLeft: `3px solid ${submitted ? (pct >= 80 ? '#76b900' : '#eab308') : '#38bdf8'}`,
                background: 'var(--bg-card)',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {submitted
                ? `SCORE: ${correctCount}/${questions.length} (${pct}%)`
                : `ANSWERED: ${answeredCount}/${questions.length}`}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`mode-btn ${filterMode === 'all' ? 'active' : ''}`}
                onClick={() => handleFilterChange('all')}
              >
                TẤT CẢ ({questions.length})
              </button>
              <button
                type="button"
                className={`mode-btn ${filterMode === 'theory' ? 'active' : ''}`}
                onClick={() => handleFilterChange('theory')}
              >
                LÝ THUYẾT ({theoryTotal})
              </button>
              <button
                type="button"
                className={`mode-btn cyan ${filterMode === 'calc' ? 'active' : ''}`}
                onClick={() => handleFilterChange('calc')}
              >
                TÍNH TOÁN CHẠY TAY ({calcTotal})
              </button>
            </div>

            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              CÁC Ô CÓ VIỀN TRÊN MÀU XANH LAM LÀ CÂU CHẠY TAY CÓ MÔ PHỎNG LỜI GIẢI
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 14 }}>
            {visibleIndices.map((origIdx, vPos) => {
              const q = questions[origIdx];
              const isCalc = q.kind === 'calc';
              const hasAns = answers[origIdx] !== undefined;
              const rev = submitted || Boolean(checkedMap[origIdx]);
              const ok = answers[origIdx] === q.answer;

              let border = '1px solid var(--border-subtle)';
              let bg = 'var(--bg-card)';
              if (vPos === safePos) {
                border = '1px solid #76b900';
                bg = 'var(--bg-card-active)';
              } else if (rev) {
                border = ok ? '1px solid rgba(118,185,0,0.6)' : '1px solid rgba(244,63,94,0.6)';
                bg = ok ? 'rgba(118,185,0,0.12)' : 'rgba(244,63,94,0.12)';
              } else if (hasAns) {
                border = '1px solid rgba(56,189,248,0.5)';
                bg = 'rgba(56,189,248,0.08)';
              }

              return (
                <button
                  key={origIdx}
                  type="button"
                  onClick={() => setPosInView(vPos)}
                  className="mono"
                  title={isCalc ? `Câu ${origIdx + 1} (Tính toán chạy tay)` : `Câu ${origIdx + 1} (Lý thuyết)`}
                  style={{
                    width: 36,
                    height: 30,
                    border,
                    borderTop: isCalc ? '2px solid #38bdf8' : border,
                    background: bg,
                    color: 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: 11.5,
                    cursor: 'pointer',
                  }}
                >
                  {String(origIdx + 1).padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div
            style={{
              background: 'var(--bg-panel)',
              border: '1px solid var(--border-strong)',
              padding: '20px 22px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#76b900' }}>
                QUESTION {String(qIdx + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 8px',
                  border: `1px solid ${item.kind === 'calc' ? 'rgba(56,189,248,0.5)' : 'var(--border-subtle)'}`,
                  color: item.kind === 'calc' ? '#38bdf8' : 'var(--text-muted)',
                  background: item.kind === 'calc' ? 'rgba(56,189,248,0.08)' : 'var(--bg-card)',
                }}
              >
                {item.kind === 'calc' ? 'CALC // TÍNH TOÁN CHẠY TAY + MÔ PHỎNG LỜI GIẢI' : 'THEORY // LÝ THUYẾT'}
              </span>
            </div>

            <div style={{ fontSize: 15.8, fontWeight: 700, lineHeight: 1.5, marginBottom: 16 }}>
              {item.q}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {item.options.map((opt, optIdx) => {
                let cls = 'quiz-option';
                if (isRevealed) {
                  if (optIdx === item.answer) cls += ' correct';
                  else if (picked === optIdx) cls += ' wrong';
                } else if (picked === optIdx) {
                  cls += ' selected';
                }
                return (
                  <button
                    key={optIdx}
                    type="button"
                    className={cls}
                    disabled={isRevealed}
                    onClick={() => handleSelect(optIdx)}
                  >
                    <span className="quiz-letter">{String.fromCharCode(65 + optIdx)}</span>
                    <span style={{ flex: 1 }}>{opt}</span>
                    {isRevealed && optIdx === item.answer && (
                      <span className="mono" style={{ fontSize: 11, color: '#76b900', fontWeight: 700 }}>
                        CORRECT
                      </span>
                    )}
                    {isRevealed && picked === optIdx && optIdx !== item.answer && (
                      <span className="mono" style={{ fontSize: 11, color: '#f43f5e', fontWeight: 700 }}>
                        WRONG
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {isRevealed && (
              <>
                <div className={`info-card ${isRight ? 'green' : 'rose'}`} style={{ marginTop: 14 }}>
                  <strong className="mono">
                    {isRight
                      ? 'RESULT // CHÍNH XÁC:'
                      : picked === undefined
                      ? `SOLUTION // ĐÁP ÁN ĐÚNG LÀ ${String.fromCharCode(65 + item.answer)}:`
                      : `RESULT // ĐÁP ÁN ĐÚNG LÀ ${String.fromCharCode(65 + item.answer)}:`}
                  </strong>{' '}
                  {item.explain}
                </div>

                {item.interactive && (
                  <QuizTraceVisualizer key={`${chapterId}-${qIdx}`} spec={item.interactive} />
                )}
              </>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 18,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <nve-button
                  size="sm"
                  disabled={safePos === 0}
                  onClick={() => setPosInView((i) => Math.max(0, i - 1))}
                >
                  CÂU TRƯỚC
                </nve-button>
                <nve-button
                  size="sm"
                  disabled={safePos >= visibleIndices.length - 1}
                  onClick={() => setPosInView((i) => Math.min(visibleIndices.length - 1, i + 1))}
                >
                  CÂU TIẾP
                </nve-button>
                {!isRevealed && (
                  <nve-button size="sm" container="flat" onClick={handleCheckOne}>
                    {picked !== undefined ? 'KIỂM TRA & MỞ LỜI GIẢI CÂU NÀY' : 'XEM LỜI GIẢI CÂU NÀY'}
                  </nve-button>
                )}
              </div>

              {!submitted ? (
                <nve-button interaction="emphasis" disabled={answeredCount === 0} onClick={handleSubmit}>
                  NỘP TOÀN BỘ BÀI ({answeredCount}/{questions.length})
                </nve-button>
              ) : (
                <nve-button interaction="emphasis" onClick={handleReset}>
                  LÀM LẠI ĐỀ NÀY
                </nve-button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
