import React, { useState } from 'react';

export default function FullQuizSlide({ chapterId, chapterTitle, questions, savedScore, onComplete }) {
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.answer ? 1 : 0),
    0
  );
  const pct = Math.round((correctCount / questions.length) * 100);
  const item = questions[qIdx];
  const picked = answers[qIdx];
  const isRight = picked === item.answer;

  const handleSelect = (optIdx) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleSubmit = () => {
    setSubmitted(true);
    onComplete?.(chapterId, correctCount, questions.length);
  };

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
    setQIdx(0);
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
              marginBottom: 16,
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <div className="kicker-tag">ASSESSMENT // {chapterTitle.toUpperCase()}</div>
              <h2 style={{ margin: '4px 0 0', fontSize: 19, fontWeight: 700 }}>
                Kiểm tra Trắc nghiệm {chapterTitle} ({questions.length} câu)
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                Chọn đáp án cho các câu hỏi bên dưới rồi bấm Nộp bài để đối chiếu lời giải.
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 16 }}>
            {questions.map((q, idx) => {
              const hasAns = answers[idx] !== undefined;
              const ok = answers[idx] === q.answer;
              let border = '1px solid var(--border-subtle)';
              let bg = 'var(--bg-card)';
              if (idx === qIdx) {
                border = '1px solid #76b900';
                bg = 'var(--bg-card-active)';
              } else if (submitted) {
                border = ok ? '1px solid rgba(118,185,0,0.6)' : '1px solid rgba(244,63,94,0.6)';
                bg = ok ? 'rgba(118,185,0,0.12)' : 'rgba(244,63,94,0.12)';
              } else if (hasAns) {
                border = '1px solid rgba(56,189,248,0.5)';
                bg = 'rgba(56,189,248,0.08)';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setQIdx(idx)}
                  className="mono"
                  style={{
                    width: 34,
                    height: 30,
                    border,
                    background: bg,
                    color: 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: 11.5,
                    cursor: 'pointer',
                  }}
                >
                  {String(idx + 1).padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div
            style={{
              background: 'var(--bg-panel)',
              border: '1px solid var(--border-strong)',
              padding: '22px 24px',
            }}
          >
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#76b900', marginBottom: 8 }}>
              QUESTION {String(qIdx + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.48, marginBottom: 16 }}>
              {item.q}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {item.options.map((opt, optIdx) => {
                let cls = 'quiz-option';
                if (submitted) {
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
                    disabled={submitted}
                    onClick={() => handleSelect(optIdx)}
                  >
                    <span className="quiz-letter">{String.fromCharCode(65 + optIdx)}</span>
                    <span style={{ flex: 1 }}>{opt}</span>
                    {submitted && optIdx === item.answer && (
                      <span className="mono" style={{ fontSize: 11, color: '#76b900', fontWeight: 700 }}>
                        CORRECT
                      </span>
                    )}
                    {submitted && picked === optIdx && optIdx !== item.answer && (
                      <span className="mono" style={{ fontSize: 11, color: '#f43f5e', fontWeight: 700 }}>
                        WRONG
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {submitted && (
              <div className={`info-card ${isRight ? 'green' : 'rose'}`} style={{ marginTop: 14 }}>
                <strong className="mono">
                  {isRight ? 'RESULT // CHÍNH XÁC:' : `RESULT // ĐÁP ÁN ĐÚNG LÀ ${String.fromCharCode(65 + item.answer)}:`}
                </strong>{' '}
                {item.explain}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 20,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                <nve-button
                  size="sm"
                  disabled={qIdx === 0}
                  onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                >
                  CÂU TRƯỚC
                </nve-button>
                <nve-button
                  size="sm"
                  disabled={qIdx === questions.length - 1}
                  onClick={() => setQIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  CÂU TIẾP
                </nve-button>
              </div>

              {!submitted ? (
                <nve-button interaction="emphasis" disabled={answeredCount === 0} onClick={handleSubmit}>
                  NỘP BÀI & CHẤM ĐIỂM ({answeredCount}/{questions.length})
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
