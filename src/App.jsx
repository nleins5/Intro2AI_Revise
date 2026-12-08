import React, { useState, useEffect, Suspense } from 'react';
import FullQuizSlide from './components/FullQuizSlide.jsx';
import { QUIZZES } from './data/quizzes.js';

// Per-chapter dynamic module loaders (Vite code-splits each chapter cleanly!)
const MODULE_LOADERS = {
  ch1: () => import('./scenes/ch1Lessons.jsx').then((m) => m.CH1_LESSONS),
  ch2a: () => import('./scenes/ch2PartA.jsx').then((m) => m.CH2_PART_A),
  ch2b: () => import('./scenes/ch2PartB.jsx').then((m) => m.CH2_PART_B),
  ch3: () => import('./scenes/ch3Lessons.jsx').then((m) => m.CH3_LESSONS),
  ch4: () => import('./scenes/ch4Lessons.jsx').then((m) => m.CH4_LESSONS),
  ch5_6: () => import('./scenes/ch5_6Lessons.jsx').then((m) => m.CH5_6_LESSONS),
  ch7: () => import('./scenes/ch7_8_9Lessons.jsx').then((m) => m.CH7_LESSONS),
  ch8_9: () => import('./scenes/ch7_8_9Lessons.jsx').then((m) => m.CH8_9_LESSONS),
  ch10_20: () => import('./scenes/ch10_20Lessons.jsx').then((m) => m.CH10_20_LESSONS),
};

// Cache React.lazy wrappers per slideId so switching slides is instant & stable
const lazySlideCache = new Map();
function getLazySlideComponent(moduleKey, slideId) {
  const cacheKey = `${moduleKey}:${slideId}`;
  if (!lazySlideCache.has(cacheKey)) {
    lazySlideCache.set(
      cacheKey,
      React.lazy(async () => {
        const list = await MODULE_LOADERS[moduleKey]();
        const item = list.find((s) => s.id === slideId);
        if (!item || !item.Component) {
          throw new Error(`Slide component not found: ${cacheKey}`);
        }
        return { default: item.Component };
      })
    );
  }
  return lazySlideCache.get(cacheKey);
}

const CHAPTER_GROUPS = [
  { id: 1, shortTab: '01 // AI', drawerTitle: '01 // CHƯƠNG 1 — GIỚI THIỆU AI' },
  { id: 2, shortTab: '02 // AGENT', drawerTitle: '02 // CHƯƠNG 2 — TÁC TỬ THÔNG MINH' },
  { id: 3, shortTab: '03 // TÌM KIẾM MÙ', drawerTitle: '03 // CHƯƠNG 3 — TÌM KIẾM MÙ (UNINFORMED)' },
  { id: 4, shortTab: '04 // A* & CỤC BỘ', drawerTitle: '04 // CHƯƠNG 4 — HEURISTIC & TÌM KIẾM CỤC BỘ' },
  { id: 5, shortTab: '05–06 // CSP & MINIMAX', drawerTitle: '05–06 // CHƯƠNG 5–6 — CSP & ĐỐI KHÁNG' },
  { id: 7, shortTab: '07 // LOGIC MĐ', drawerTitle: '07 // CHƯƠNG 7 — LOGIC MỆNH ĐỀ & WUMPUS' },
  { id: 8, shortTab: '08–09 // FOL', drawerTitle: '08–09 // CHƯƠNG 8–9 — LOGIC VỊ TỪ & SUY DIỄN FOL' },
  { id: 10, shortTab: '10–20 // BAYES · MỜ · NN', drawerTitle: '10–20 // NGỮ NGHĨA, BAYES, LOGIC MỜ & MẠNG NƠ-RON' },
];

const ALL_SLIDES = [
  // CHAPTER 1 (6)
  { id: 'ch1-1', chapter: 1, code: '1.1', title: 'Ma trận 2×2 & Mô phỏng Nhiệt Bếp', moduleKey: 'ch1' },
  { id: 'ch1-2', chapter: 1, code: '1.2', title: 'Giao thức Turing Test vs Total', moduleKey: 'ch1' },
  { id: 'ch1-3', chapter: 1, code: '1.3', title: 'Lực nâng Khí động học & Limited Rationality', moduleKey: 'ch1' },
  { id: 'ch1-4', chapter: 1, code: '1.4', title: 'Không gian Tuyến tính XOR & Backprop', moduleKey: 'ch1' },
  { id: 'ch1-5', chapter: 1, code: '1.5', title: 'Cây Bùng nổ Tổ hợp & Lịch sử AI', moduleKey: 'ch1' },
  { id: 'ch1-quiz', chapter: 1, code: '1.Q', title: 'Trắc nghiệm Chương 1', isQuiz: true, quizKey: 'ch1', chapterLabel: 'Chương 1' },

  // CHAPTER 2 (13)
  { id: 'ch2-1', chapter: 2, code: '2.1', title: 'Giải phẫu Agent: Function vs Program', moduleKey: 'ch2a' },
  { id: 'ch2-2', chapter: 2, code: '2.2', title: 'Rationality, Performance Measure & Autonomy', moduleKey: 'ch2a' },
  { id: 'ch2-3', chapter: 2, code: '2.3', title: 'Buồng lái Taxi 3D: Quan sát Bán phần & PEAS', moduleKey: 'ch2a' },
  { id: 'ch2-4', chapter: 2, code: '2.4', title: 'Stochastic Transitions & Sequential Domino', moduleKey: 'ch2a' },
  { id: 'ch2-5', chapter: 2, code: '2.5', title: 'Static · Semidynamic · Dynamic', moduleKey: 'ch2a' },
  { id: 'ch2-6', chapter: 2, code: '2.6', title: 'Table-Driven Agent & Bùng nổ Σ|P|^t', moduleKey: 'ch2a' },
  { id: 'ch2-7', chapter: 2, code: '2.7', title: 'Kiến trúc 1: Simple Reflex & Vòng lặp vô hạn', moduleKey: 'ch2b' },
  { id: 'ch2-8', chapter: 2, code: '2.8', title: 'Kiến trúc 2: Model-Based Reflex & Internal State', moduleKey: 'ch2b' },
  { id: 'ch2-9', chapter: 2, code: '2.9', title: 'Kiến trúc 3: Goal-Based & Tái lập Kế hoạch', moduleKey: 'ch2b' },
  { id: 'ch2-10', chapter: 2, code: '2.10', title: 'Kiến trúc 4: Utility-Based & Expected Utility', moduleKey: 'ch2b' },
  { id: 'ch2-11', chapter: 2, code: '2.11', title: 'Kiến trúc 5: Learning Agent (Huấn luyện Phanh 3D)', moduleKey: 'ch2b' },
  { id: 'ch2-12', chapter: 2, code: '2.12', title: 'Đấu trường Đối chiếu Song song 5 Kiến trúc', moduleKey: 'ch2b' },
  { id: 'ch2-quiz', chapter: 2, code: '2.Q', title: 'Trắc nghiệm Chương 2', isQuiz: true, quizKey: 'ch2', chapterLabel: 'Chương 2' },

  // CHAPTER 3 (6)
  { id: 'ch3-1', chapter: 3, code: '3.1', title: 'Không gian Trạng thái & Tree vs Graph Search', moduleKey: 'ch3' },
  { id: 'ch3-2', chapter: 3, code: '3.2', title: 'BFS (FIFO) & UCS (Priority Queue g)', moduleKey: 'ch3' },
  { id: 'ch3-3', chapter: 3, code: '3.3', title: 'DFS (LIFO), DLS & Iterative Deepening (IDS)', moduleKey: 'ch3' },
  { id: 'ch3-4', chapter: 3, code: '3.4', title: 'Bidirectional Search (Hai mặt sóng 3D)', moduleKey: 'ch3' },
  { id: 'ch3-5', chapter: 3, code: '3.5', title: 'Đấu trường Độ phức tạp Hình 3.17 (Time & Space)', moduleKey: 'ch3' },
  { id: 'ch3-quiz', chapter: 3, code: '3.Q', title: 'Trắc nghiệm Chương 3', isQuiz: true, quizKey: 'ch3', chapterLabel: 'Chương 3' },

  // CHAPTER 4 (6)
  { id: 'ch4-1', chapter: 4, code: '4.1', title: 'Greedy Best-First vs A* & Bẫy Heuristic (Romania 3D)', moduleKey: 'ch4' },
  { id: 'ch4-2', chapter: 4, code: '4.2', title: '8-Puzzle 3D: Heuristic h1 vs h2 & Tính Thống trị', moduleKey: 'ch4' },
  { id: 'ch4-3', chapter: 4, code: '4.3', title: 'Địa hình Trạng thái 3D: Hill Climbing & Các Bẫy Cực trị', moduleKey: 'ch4' },
  { id: 'ch4-4', chapter: 4, code: '4.4', title: 'Simulated Annealing 3D (Nhiệt độ T & e^(ΔE/T))', moduleKey: 'ch4' },
  { id: 'ch4-5', chapter: 4, code: '4.5', title: 'Local Beam Search & Genetic Algorithm (N-Queens 3D)', moduleKey: 'ch4' },
  { id: 'ch4-quiz', chapter: 4, code: '4.Q', title: 'Trắc nghiệm Chương 4', isQuiz: true, quizKey: 'ch4', chapterLabel: 'Chương 4' },

  // CHAPTER 5-6 (5)
  { id: 'ch5-1', chapter: 5, code: '5.1', title: 'CSP 3D Tô màu Úc: Backtracking, MRV, Degree & LCV', moduleKey: 'ch5_6' },
  { id: 'ch5-2', chapter: 5, code: '5.2', title: 'Lan truyền Ràng buộc: Forward Checking & AC-3', moduleKey: 'ch5_6' },
  { id: 'ch6-1', chapter: 5, code: '6.1', title: 'Tìm kiếm Đối kháng 3D: Cây Trò chơi Minimax', moduleKey: 'ch5_6' },
  { id: 'ch6-2', chapter: 5, code: '6.2', title: 'Cắt tỉa Alpha-Beta 3D (α ≥ β) & Thứ tự Duyệt', moduleKey: 'ch5_6' },
  { id: 'ch5_6-quiz', chapter: 5, code: '5-6.Q', title: 'Trắc nghiệm Chương 5 & 6', isQuiz: true, quizKey: 'ch5_6', chapterLabel: 'Chương 5 & 6' },

  // CHAPTER 7 (4)
  { id: 'ch7-1', chapter: 7, code: '7.1', title: 'Thế giới Wumpus 4x4 3D & Suy luận Logic Mệnh đề', moduleKey: 'ch7' },
  { id: 'ch7-2', chapter: 7, code: '7.2', title: 'TT-Entails (8 Mô hình 3D), CNF 4 Bước & PL-Resolution', moduleKey: 'ch7' },
  { id: 'ch7-3', chapter: 7, code: '7.3', title: 'Mệnh đề Horn: Forward vs Backward Chaining 3D', moduleKey: 'ch7' },
  { id: 'ch7-quiz', chapter: 7, code: '7.Q', title: 'Trắc nghiệm Chương 7', isQuiz: true, quizKey: 'ch7', chapterLabel: 'Chương 7' },

  // CHAPTER 8-9 (4)
  { id: 'ch8-1', chapter: 8, code: '8.1', title: 'Ngữ nghĩa Logic Vị từ 3D (Domain, Relations & Bẫy ∀/∃)', moduleKey: 'ch8_9' },
  { id: 'ch9-1', chapter: 8, code: '9.1', title: 'Thuật toán Hợp nhất UNIFY, Occur-Check & GMP', moduleKey: 'ch8_9' },
  { id: 'ch9-2', chapter: 8, code: '9.2', title: 'Suy diễn FOL: Forward Chaining (Vụ West) & Skolem-Resolution', moduleKey: 'ch8_9' },
  { id: 'ch8_9-quiz', chapter: 8, code: '8-9.Q', title: 'Trắc nghiệm Chương 8 & 9', isQuiz: true, quizKey: 'ch8_9', chapterLabel: 'Chương 8 & 9' },

  // CHAPTER 10, 13, 14, 20 (6)
  { id: 'ch10-1', chapter: 10, code: '10.1', title: 'Mạng Ngữ nghĩa (Semantic Networks) & Kế thừa Ngoại lệ', moduleKey: 'ch10_20' },
  { id: 'ch13-1', chapter: 10, code: '13.1', title: 'Xác suất, Định lý Bayes & Mạng Bayes 3D (Alarm / Cavity)', moduleKey: 'ch10_20' },
  { id: 'ch14-1', chapter: 10, code: '14.1', title: 'Certainty Factor (MYCIN) & Hệ Suy diễn Mờ (Fuzzy Logic)', moduleKey: 'ch10_20' },
  { id: 'ch20-1', chapter: 10, code: '20.1', title: 'Mạng Nơ-ron Đa lớp (MLP) & Backpropagation 3D Thực tế', moduleKey: 'ch10_20' },
  { id: 'ch20-2', chapter: 10, code: '20.2', title: 'Bề mặt Hàm Mất mát 3D: Gradient Descent & Learning Rate', moduleKey: 'ch10_20' },
  { id: 'ch10_20-quiz', chapter: 10, code: '10-20.Q', title: 'Trắc nghiệm Chương 10–20', isQuiz: true, quizKey: 'ch10_20', chapterLabel: 'Chương 10, 13, 14 & 20' },
];

function SlideLoadingFallback({ code, title }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        background: 'var(--bg-root)',
        gap: 8,
      }}
    >
      <div className="mono" style={{ fontSize: 12, color: 'var(--nv-green)', fontWeight: 700, letterSpacing: '0.08em' }}>
        LOADING GPU MODULE [{code}]...
      </div>
      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        {title}
      </div>
    </div>
  );
}

export default function App() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [theme, setTheme] = useState('dark');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scores, setScores] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ai-gpu-deck-scores') || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('nve-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowRight') setSlideIdx((i) => Math.min(ALL_SLIDES.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setSlideIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleQuizComplete = (chKey, correct, total) => {
    const next = { ...scores, [chKey]: { correct, total } };
    setScores(next);
    try {
      localStorage.setItem('ai-gpu-deck-scores', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const cur = ALL_SLIDES[slideIdx];
  const prevSlide = slideIdx > 0 ? ALL_SLIDES[slideIdx - 1] : null;
  const nextSlide = slideIdx < ALL_SLIDES.length - 1 ? ALL_SLIDES[slideIdx + 1] : null;

  // Chapter-scoped step dots in bottom bar so the progress rail stays crisp across 50 slides
  const chapterSlideEntries = ALL_SLIDES.map((s, idx) => ({ ...s, globalIdx: idx })).filter(
    (s) => s.chapter === cur.chapter
  );

  const ActiveSceneComponent = cur.isQuiz ? null : getLazySlideComponent(cur.moduleKey, cur.id);

  return (
    <div className="deck-shell">
      <header className="deck-topbar">
        <div className="topbar-brand">
          <span className="brand-mark" />
          <div className="mono" style={{ fontWeight: 700, fontSize: 12, letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
            AIMA.SIM // FULL COURSE
          </div>
        </div>

        <div className="topbar-chapters">
          {CHAPTER_GROUPS.map((grp) => {
            const firstIdx = ALL_SLIDES.findIndex((s) => s.chapter === grp.id);
            return (
              <button
                key={grp.id}
                type="button"
                className={`ch-tab-btn ${cur.chapter === grp.id ? 'active' : ''}`}
                onClick={() => setSlideIdx(firstIdx)}
              >
                {grp.shortTab}
              </button>
            );
          })}
        </div>

        <div className="topbar-right">
          <button type="button" className="ch-tab-btn" onClick={() => setDrawerOpen(true)}>
            MỤC LỤC [{String(slideIdx + 1).padStart(2, '0')}/{ALL_SLIDES.length}]
          </button>
          <button
            type="button"
            className="ch-tab-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? 'LIGHT' : 'DARK'}
          </button>
        </div>
      </header>

      {cur.isQuiz ? (
        <FullQuizSlide
          key={cur.id}
          chapterId={cur.quizKey}
          chapterTitle={cur.chapterLabel}
          questions={QUIZZES[cur.quizKey] || []}
          savedScore={scores[cur.quizKey]}
          onComplete={handleQuizComplete}
        />
      ) : (
        <Suspense fallback={<SlideLoadingFallback code={cur.code} title={cur.title} />}>
          <ActiveSceneComponent key={cur.id} />
        </Suspense>
      )}

      <footer className="deck-bottombar">
        <button
          type="button"
          className="prev-cta-btn"
          disabled={!prevSlide}
          onClick={() => prevSlide && setSlideIdx(slideIdx - 1)}
        >
          {prevSlide ? `← TRƯỚC [${prevSlide.code}]` : '—'}
        </button>

        <div className="transport-center">
          <div className="step-dots">
            {chapterSlideEntries.map((s) => (
              <button
                key={s.id}
                type="button"
                title={`[${s.code}] ${s.title}`}
                className={`step-dot ${
                  s.globalIdx === slideIdx ? 'active' : s.globalIdx < slideIdx ? 'done' : ''
                }`}
                onClick={() => setSlideIdx(s.globalIdx)}
              />
            ))}
          </div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
            <strong style={{ color: 'var(--text-strong)' }}>
              [{cur.code}] {cur.title.toUpperCase()}
            </strong>{' '}
            — SLIDE {String(slideIdx + 1).padStart(2, '0')}/{ALL_SLIDES.length}
          </div>
        </div>

        <button
          type="button"
          className="next-cta-btn"
          disabled={!nextSlide}
          onClick={() => nextSlide && setSlideIdx(slideIdx + 1)}
        >
          {nextSlide ? `TIẾP THEO [${nextSlide.code}] →` : 'HOÀN TẤT TOÀN KHÓA HỌC'}
        </button>
      </footer>

      {drawerOpen && (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 10,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <span className="mono" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em' }}>
                INDEX // {ALL_SLIDES.length} MODULES (8 TRACKS)
              </span>
              <button type="button" className="mode-btn" onClick={() => setDrawerOpen(false)}>
                ĐÓNG
              </button>
            </div>

            {CHAPTER_GROUPS.map((grp) => (
              <div key={grp.id} style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
                <div className="kicker-tag" style={{ marginBottom: 4 }}>
                  {grp.drawerTitle}
                </div>
                {ALL_SLIDES.map((s, idx) => {
                  if (s.chapter !== grp.id) return null;
                  const qScore = s.isQuiz ? scores[s.quizKey] : null;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`drawer-item ${idx === slideIdx ? 'active' : ''}`}
                      onClick={() => {
                        setSlideIdx(idx);
                        setDrawerOpen(false);
                      }}
                    >
                      <span
                        className="mono"
                        style={{
                          minWidth: 44,
                          fontWeight: 700,
                          fontSize: 11.5,
                          color: idx === slideIdx ? '#76b900' : 'var(--text-muted)',
                        }}
                      >
                        {s.code}
                      </span>
                      <span style={{ flex: 1, fontSize: 12.6, fontWeight: idx === slideIdx ? 700 : 500 }}>
                        {s.title}
                      </span>
                      {qScore && (
                        <span className="mono" style={{ fontSize: 11, color: '#76b900', fontWeight: 700 }}>
                          {qScore.correct}/{qScore.total}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
