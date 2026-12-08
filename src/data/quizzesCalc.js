// Hand-trace calculation MCQs across all 8 chapter groups (inspired by LT/BT Lan 1, Lan 2, Lan 3 & AIMA 2nd)
// Every question has `kind: 'calc'` and an `interactive` visual trace spec rendered by QuizTraceVisualizer.jsx

export const QUIZZES_CALC = {
  // ==========================================================================
  // CHAPTER 1 — 3 CALCULATION QUESTIONS
  // ==========================================================================
  ch1: [
    {
      kind: 'calc',
      q: '[CHẠY TAY] Cho Perceptron 1 lớp với trọng số w1 = 1, w2 = 1, bias b = -1.5 và hàm ngưỡng Step (z ≥ 0 → 1, z < 0 → 0). Khi kiểm thử 4 điểm của phép XOR (0,0)→0, (0,1)→1, (1,0)→1, (1,1)→0, Perceptron này phân loại ĐÚNG được bao nhiêu điểm và SAI ở điểm nào?',
      options: [
        'Đúng 4/4 điểm (học hoàn hảo XOR)',
        'Đúng 3/4 điểm; chỉ sai ở điểm (1,1) (xuất 1 thay vì 0)',
        'Đúng 1/4 điểm; chỉ đúng ở (0,0) và sai cả 3 điểm (0,1), (1,0), (1,1)',
        'Đúng 2/4 điểm; đúng (0,0), (1,1) và sai (0,1), (1,0)',
      ],
      answer: 2,
      explain:
        'Tính z = x1 + x2 - 1.5: tại (0,0) z=-1.5 → 0 (ĐÚNG); tại (0,1) z=-0.5 → 0 (SAI, nhãn XOR là 1); tại (1,0) z=-0.5 → 0 (SAI, nhãn XOR là 1); tại (1,1) z=+0.5 → 1 (SAI, nhãn XOR là 0). Đường thẳng này thực chất là cổng AND nên chỉ khớp 1/4 điểm XOR!',
      interactive: {
        type: 'math-pipeline',
        title: 'KIỂM TRA PHÂN LOẠI PERCEPTRON z = x1 + x2 - 1.5 TRÊN BẢNG XOR',
        steps: [
          { label: 'ĐIỂM (0, 0) | NHÃN XOR = 0', calc: 'z = 1(0) + 1(0) - 1.5 = -1.5 < 0 → y_hat = 0 [KHỚP]', note: 'Điểm duy nhất phân loại đúng.' },
          { label: 'ĐIỂM (0, 1) | NHÃN XOR = 1', calc: 'z = 1(0) + 1(1) - 1.5 = -0.5 < 0 → y_hat = 0 [SAI]', note: 'Nhãn thật là 1 nhưng nằm phía âm siêu phẳng.' },
          { label: 'ĐIỂM (1, 0) | NHÃN XOR = 1', calc: 'z = 1(1) + 1(0) - 1.5 = -0.5 < 0 → y_hat = 0 [SAI]', note: 'Nhãn thật là 1 nhưng dự đoán 0.' },
          { label: 'ĐIỂM (1, 1) | NHÃN XOR = 0', calc: 'z = 1(1) + 1(1) - 1.5 = +0.5 ≥ 0 → y_hat = 1 [SAI]', note: 'Cổng AND cho ra 1, trái ngược nhãn XOR = 0 → chỉ đúng 1/4 điểm.' },
        ],
        bars: [
          { label: '(0,0) z = -1.5', pct: 15, valText: 'y_hat=0 (OK)', highlight: true },
          { label: '(0,1) z = -0.5', pct: 35, valText: 'y_hat=0 (ERR)' },
          { label: '(1,0) z = -0.5', pct: 35, valText: 'y_hat=0 (ERR)' },
          { label: '(1,1) z = +0.5', pct: 75, valText: 'y_hat=1 (ERR)' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY] Một bài toán tìm kiếm có hệ số phân nhánh b = 4. Số nút lá ở độ sâu d = 5 là bao nhiêu, và nếu tăng thêm 2 bước lên d = 7 thì số nút lá tăng gấp bao nhiêu lần?',
      options: [
        '1.024 nút lá ở d=5; tăng gấp 8 lần khi lên d=7',
        '1.024 nút lá ở d=5; tăng gấp 16 lần khi lên d=7 (16.384 nút)',
        '625 nút lá ở d=5; tăng gấp 25 lần khi lên d=7',
        '20 nút lá ở d=5; tăng gấp 1.4 lần khi lên d=7',
      ],
      answer: 1,
      explain:
        'Ở độ sâu d = 5 có b^d = 4^5 = 1.024 nút lá. Lên d = 7 có 4^7 = 16.384 nút lá, tăng gấp 4^(7-5) = 4^2 = 16 lần — minh họa trực tiếp hiện tượng Bùng nổ Tổ hợp (Combinatorial Explosion).',
      interactive: {
        type: 'math-pipeline',
        title: 'BÙNG NỔ TỔ HỢP CÂY TÌM KIẾM b^d (b = 4)',
        steps: [
          { label: 'CÔNG THỨC SỐ NÚT LÁ Ở ĐỘ SÂU d', calc: 'N_leaves(d) = b^d = 4^d' },
          { label: 'TÍNH TẠI d = 5', calc: '4^5 = 4 × 4 × 4 × 4 × 4 = 1,024 nút lá' },
          { label: 'TÍNH TẠI d = 7', calc: '4^7 = 1,024 × 4^2 = 16,384 nút lá' },
          { label: 'TỶ LỆ TĂNG TRƯỞNG', calc: '4^7 / 4^5 = 4^2 = 16 lần' },
        ],
        bars: [
          { label: 'd = 3 (4^3)', pct: 4, valText: '64' },
          { label: 'd = 5 (4^5)', pct: 18, valText: '1,024' },
          { label: 'd = 7 (4^7)', pct: 100, valText: '16,384 (x16)', highlight: true },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY] Một tay máy chạm bếp nóng ở 220°C (tốc độ hư hại nhiệt 40%/giây). Nếu Rational Reflex phản ứng sau 0.10s còn Logicist (Thinking Rationally) cần 2.20s chứng minh định lý trước khi rút tay, mức hư hại nhiệt tích lũy tương ứng là bao nhiêu?',
      options: [
        'Reflex: 4% | Logicist: 88%',
        'Reflex: 40% | Logicist: 22%',
        'Reflex: 0% | Logicist: 10%',
        'Reflex: 88% | Logicist: 4%',
      ],
      answer: 0,
      explain:
        'Hư hại = tốc độ × độ trễ. Reflex: 40% × 0.10s = 4%. Logicist: 40% × 2.20s = 88% (quá trễ → hư hại nặng dù chứng minh đúng về nguyên lý!).',
      interactive: {
        type: 'math-pipeline',
        title: 'ĐỘ TRỄ SUY LUẬN & TÍCH LŨY HƯ HẠI NHIỆT (LIMITED RATIONALITY)',
        steps: [
          { label: 'TỐC ĐỘ HƯ HẠI TẠI 220°C', calc: 'rate = 40% / giây' },
          { label: 'ACTING RATIONALLY (REFLEX)', calc: 'Damage = 40% × 0.10s = 4.0% (An toàn)' },
          { label: 'THINKING RATIONALLY (LOGICIST)', calc: 'Damage = 40% × 2.20s = 88.0% (Hư hại nặng!)' },
        ],
        bars: [
          { label: 'Rational Reflex (0.10s)', pct: 4, valText: '4%', highlight: true },
          { label: 'Logicist Prover (2.20s)', pct: 88, valText: '88%' },
        ],
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 2 — 4 CALCULATION QUESTIONS (INSPIRED BY BTLT LAN 1 & AIMA CH.2)
  // ==========================================================================
  ch2: [
    {
      kind: 'calc',
      q: '[CHẠY TAY] Một Table-Driven Agent nhận tập Percept có kích thước |P| = 4 mỗi bước (ví dụ [A,Dirty], [A,Clean], [B,Dirty], [B,Clean]). Nếu tuổi thọ tác tử là T = 3 bước, bảng tra cứu phải chứa chính xác bao nhiêu dòng (Σ_{t=1..T} |P|^t)?',
      options: ['12 dòng', '64 dòng', '84 dòng', '256 dòng'],
      answer: 2,
      explain:
        'Tổng số dòng bảng tra = |P|^1 + |P|^2 + |P|^3 = 4 + 16 + 64 = 84 dòng. Lưu ý bẫy đề: 64 chỉ là số dòng riêng tầng t=3, không phải tổng bảng!',
      interactive: {
        type: 'math-pipeline',
        title: 'TÍNH KÍCH THƯỚC BẢNG TRA TABLE-DRIVEN AGENT Σ |P|^t',
        steps: [
          { label: 'TẦNG t = 1 (CHUỖI DÀI 1)', calc: '|P|^1 = 4^1 = 4 dòng' },
          { label: 'TẦNG t = 2 (CHUỖI DÀI 2)', calc: '|P|^2 = 4^2 = 16 dòng' },
          { label: 'TẦNG t = 3 (CHUỖI DÀI 3)', calc: '|P|^3 = 4^3 = 64 dòng' },
          { label: 'TỔNG SỐ DÒNG BẢNG TRA', calc: '4 + 16 + 64 = 84 dòng' },
        ],
        bars: [
          { label: 't=1 (4^1)', pct: 6, valText: '4' },
          { label: 't=2 (4^2)', pct: 25, valText: '16' },
          { label: 't=3 (4^3)', pct: 76, valText: '64' },
          { label: 'Tổng T=3', pct: 100, valText: '84 dòng', highlight: true },
        ],
        sandbox: {
          kind: 'table',
          label: 'Thử kéo tuổi thọ T (với |P| = 4) xem bảng phình to',
          paramName: 'T',
          pSize: 4,
          min: 1,
          max: 8,
          step: 1,
          defaultVal: 3,
        },
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY] Trong thế giới hút bụi 2 ô (A bẩn, B bẩn, robot bắt đầu ở A), hàm hiệu năng cộng +1 điểm cho mỗi ô sạch ở cuối mỗi bước và PHẠT -1 điểm cho mỗi bước di chuyển Left/Right (Suck và NoOp phạt 0). Sau đúng 6 bước chạy, điểm của Model-Based Agent (biết dừng NoOp khi cả 2 ô sạch) hơn Simple Reflex Agent (đi qua lại A↔B mãi) bao nhiêu điểm?',
      options: ['Bằng nhau (chênh 0 điểm)', 'Model-Based hơn đúng 3 điểm (9đ vs 6đ)', 'Model-Based hơn đúng 5 điểm (11đ vs 6đ)', 'Simple Reflex cao hơn 2 điểm'],
      answer: 1,
      explain:
        '3 bước đầu cả hai giống nhau: B1 Suck A (+1), B2 Right (+1-1=0), B3 Suck B (+2) → tích lũy 3đ. Trong 3 bước cuối (B4–B6): Model-Based dùng NoOp nhận +2×3 = +6đ (tổng 9đ); Simple Reflex đi qua lại bị phạt -1 mỗi bước nên chỉ nhận (+2-1)×3 = +3đ (tổng 6đ). Model-Based hơn đúng 3 điểm (9đ vs 6đ)!',
      interactive: {
        type: 'math-pipeline',
        title: 'CHẠY TAY 6 BƯỚC: MODEL-BASED vs SIMPLE REFLEX (PHẠT -1/DI CHUYỂN)',
        steps: [
          { label: 'BƯỚC 1: TẠI A (BẨN) → SUCK', calc: 'A sạch, B bẩn → +1đ (di chuyển: 0) | Tích lũy: MB=1, SR=1' },
          { label: 'BƯỚC 2: TẠI A (SẠCH) → RIGHT', calc: 'A sạch, B bẩn → +1đ - 1đ = 0đ | Tích lũy: MB=1, SR=1' },
          { label: 'BƯỚC 3: TẠI B (BẨN) → SUCK', calc: 'A sạch, B sạch → +2đ (di chuyển: 0) | Tích lũy: MB=3, SR=3' },
          { label: 'BƯỚC 4–6 (3 BƯỚC CUỐI)', calc: 'Model-Based: 3×(NoOp: +2đ) = +6đ (Tổng 9đ) | Simple Reflex: 3×(Left/Right: +2-1=+1đ) = +3đ (Tổng 6đ) → CHÊNH ĐÚNG 3 ĐIỂM!' },
        ],
        bars: [
          { label: 'Model-Based (6 bước)', pct: 100, valText: '9 điểm', highlight: true },
          { label: 'Simple Reflex (6 bước)', pct: 67, valText: '6 điểm (-3)' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY] Một Utility-Based Agent cân nhắc 2 tuyến đường khi xác suất mưa bão P(storm) = 0.40 (trời quang P(clear) = 0.60). Tuyến A cho Utility U_clear = 100, U_storm = 10; Tuyến B cho U_clear = 70, U_storm = 60. Tiện ích kỳ vọng EU(A) và EU(B) lần lượt là bao nhiêu, và Agent hợp lý chọn tuyến nào?',
      options: [
        'EU(A) = 64, EU(B) = 66 → Chọn Tuyến B',
        'EU(A) = 66, EU(B) = 64 → Chọn Tuyến A',
        'EU(A) = 55, EU(B) = 65 → Chọn Tuyến B',
        'EU(A) = 100, EU(B) = 70 → Chọn Tuyến A',
      ],
      answer: 0,
      explain:
        'EU(A) = 0.60×100 + 0.40×10 = 60 + 4 = 64. EU(B) = 0.60×70 + 0.40×60 = 42 + 24 = 66. Vì 66 > 64, Utility-Based Agent chọn Tuyến B để tối đa hóa Expected Utility.',
      interactive: {
        type: 'math-pipeline',
        title: 'TÍNH EXPECTED UTILITY EU(a) = Σ P(s\'|s,a) · U(s\')',
        steps: [
          { label: 'PHÂN PHỐI THỜI TIẾT', calc: 'P(clear) = 0.60  |  P(storm) = 0.40' },
          { label: 'TÍNH EU(TUYẾN A)', calc: 'EU(A) = 0.60 × 100 + 0.40 × 10 = 60 + 4 = 64' },
          { label: 'TÍNH EU(TUYẾN B)', calc: 'EU(B) = 0.60 × 70 + 0.40 × 60 = 42 + 24 = 66' },
          { label: 'QUYẾT ĐỊNH argmax EU', calc: 'max(64, 66) = 66 → CHỌN TUYẾN B' },
        ],
        bars: [
          { label: 'Tuyến A (EU)', pct: 64, valText: '64.0' },
          { label: 'Tuyến B (EU)', pct: 66, valText: '66.0 [BEST]', highlight: true },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — BTLT LẦN 1, CÂU 3.3] Trên bản đồ Romania, tại trạng thái s = Arad, biết Successor-Fn(Arad) = { <Go(Sibiu), Sibiu>, <Go(Timisoara), Timisoara>, <Go(Zerind), Zerind> }. Giá trị của |Legal-Actions(Arad)| (hệ số phân nhánh tại gốc) và Result(Go(Sibiu), Arad) lần lượt là:',
      options: [
        '|Legal-Actions(Arad)| = 2 và Result = Arad',
        '|Legal-Actions(Arad)| = 3 và Result = Sibiu',
        '|Legal-Actions(Arad)| = 4 và Result = Bucharest',
        '|Legal-Actions(Arad)| = 3 và Result = 140',
      ],
      answer: 1,
      explain:
        'Theo quan hệ định nghĩa ở BTLT Lần 1 (Câu 3.3): Legal-Actions(s) là tập thành phần hành động trong Successor-Fn(s) gồm 3 hành động {Go(Sibiu), Go(Timisoara), Go(Zerind)} nên b = 3; còn Result(Go(Sibiu), Arad) trả về trạng thái kế tiếp là Sibiu (140 là Step-Cost, không phải Result!).',
      interactive: {
        type: 'math-pipeline',
        title: 'QUAN HỆ SUCCESSOR-FN ↔ LEGAL-ACTIONS & RESULT (BTLT LẦN 1)',
        steps: [
          { label: 'ĐẦU VÀO SUCCESSOR-FN(Arad)', calc: '{ <Go(Sibiu), Sibiu>, <Go(Timisoara), Timisoara>, <Go(Zerind), Zerind> }' },
          { label: 'TRÍCH XUẤT LEGAL-ACTIONS(Arad)', calc: '{ Go(Sibiu), Go(Timisoara), Go(Zerind) } → số phần tử b = 3' },
          { label: 'TRÍCH XUẤT RESULT(Go(Sibiu), Arad)', calc: 'Trạng thái đi cặp với Go(Sibiu) = Sibiu (không phải chi phí 140!)' },
        ],
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 3 — 6 HAND-TRACE ROMANIA & COMPLEXITY CALCULATION QUESTIONS
  // ==========================================================================
  ch3: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] Chạy BFS (Graph Search, thứ tự chữ cái) tìm đường từ Arad đến Bucharest trên bản đồ Romania. BFS trả về lộ trình nào và tổng chi phí đường đi g bằng bao nhiêu km?',
      options: [
        'Arad → Sibiu → Rimnicu Vilcea → Pitesti → Bucharest (418 km)',
        'Arad → Sibiu → Fagaras → Bucharest (450 km)',
        'Arad → Zerind → Oradea → Sibiu → Fagaras → Bucharest (607 km)',
        'Arad → Timisoara → Lugoj → Mehadia → Drobeta → Craiova → Pitesti → Bucharest (733 km)',
      ],
      answer: 1,
      explain:
        'BFS tìm đường ÍT BƯỚC NHẤT (độ sâu d = 3): Arad → Sibiu (140) → Fagaras (+99 = 239) → Bucharest (+211 = 450 km). Dù đắt hơn 418 km (4 bước), BFS vẫn dừng ở 450 km vì mỗi bước trên bản đồ có trọng số không đều!',
      interactive: {
        type: 'romania-search',
        title: 'MÔ PHỎNG TỪNG BƯỚC BFS (ARAD → BUCHAREST) vs UCS',
        algo: 'BFS',
        start: 'Arad',
        goal: 'Bucharest',
        compareAlgos: ['BFS', 'UCS'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] Chạy UCS (Uniform-Cost Search) từ Arad đến Bucharest. Ngay sau khi mở rộng Arad (sinh Zerind=75, Timisoara=118, Sibiu=140), thứ tự 3 thành phố ĐẦU TIÊN được lấy (pop) khỏi Priority Queue tiếp theo là:',
      options: [
        'Sibiu (140) → Timisoara (118) → Zerind (75)',
        'Zerind (75) → Timisoara (118) → Sibiu (140)',
        'Zerind (75) → Oradea (146) → Sibiu (140)',
        'Fagaras (239) → Sibiu (140) → Pitesti (317)',
      ],
      answer: 1,
      explain:
        'UCS luôn lấy nút có g(n) NHỎ NHẤT ra khỏi Priority Queue: (1) Zerind g=75 (sinh Oradea g=75+71=146), (2) Timisoara g=118 < 140 < 146 (sinh Lugoj g=229), (3) Sibiu g=140 < 146!',
      interactive: {
        type: 'romania-search',
        title: 'CHẠY TAY HÀNG ĐỢI ƯU TIÊN UCS (ARAD → BUCHAREST)',
        algo: 'UCS',
        start: 'Arad',
        goal: 'Bucharest',
        compareAlgos: ['UCS', 'BFS'],
        initialStep: 0,
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] Dùng UCS tìm đường ngắn nhất từ Oradea đến Bucharest. Chi phí tối ưu g* và tuyến đường chính xác là:',
      options: [
        '429 km: Oradea → Sibiu → Rimnicu Vilcea → Pitesti → Bucharest',
        '461 km: Oradea → Sibiu → Fagaras → Bucharest',
        '564 km: Oradea → Zerind → Arad → Sibiu → Rimnicu Vilcea → Pitesti → Bucharest',
        '418 km: Oradea → Rimnicu Vilcea → Pitesti → Bucharest',
      ],
      answer: 0,
      explain:
        'Cộng từng cạnh: Oradea → Sibiu (151) + Sibiu → Rimnicu Vilcea (80 → 231) + Rimnicu Vilcea → Pitesti (97 → 328) + Pitesti → Bucharest (101 → 429 km). Rẻ hơn tuyến qua Fagaras (151+99+211 = 461 km) đúng 32 km!',
      interactive: {
        type: 'romania-search',
        title: 'CHẠY TAY UCS: ORADEA → BUCHAREST (g* = 429 KM)',
        algo: 'UCS',
        start: 'Oradea',
        goal: 'Bucharest',
        compareAlgos: ['UCS', 'BFS'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] Dùng UCS tìm đường ngắn nhất từ Timisoara đến Pitesti. So sánh 2 nhánh Bắc (qua Arad) và Nam (qua Lugoj–Craiova), lộ trình tối ưu và chi phí g* là:',
      options: [
        'Nhánh Nam 514 km: Timisoara → Lugoj → Mehadia → Drobeta → Craiova → Pitesti',
        'Nhánh Bắc 435 km: Timisoara → Arad → Sibiu → Rimnicu Vilcea → Pitesti',
        'Nhánh Bắc 555 km: Timisoara → Arad → Sibiu → Fagaras → Bucharest → Pitesti',
        'Nhánh Nam 376 km: Timisoara → Lugoj → Mehadia → Drobeta → Pitesti',
      ],
      answer: 1,
      explain:
        'Nhánh Bắc: Timisoara→Arad (118) + Sibiu (+140=258) + Rimnicu Vilcea (+80=338) + Pitesti (+97=435 km). Nhánh Nam: Lugoj (111) + Mehadia (70) + Drobeta (75) + Craiova (120) + Pitesti (138) = 514 km. Vậy nhánh Bắc rẻ hơn tới 79 km!',
      interactive: {
        type: 'romania-search',
        title: 'CHẠY TAY UCS: TIMISOARA → PITESTI (435 KM vs 514 KM)',
        algo: 'UCS',
        start: 'Timisoara',
        goal: 'Pitesti',
        compareAlgos: ['UCS', 'BFS'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] Chạy Depth-Limited Search (DLS) từ Arad đến Bucharest với giới hạn độ sâu L = 2. Kết quả DLS trả về là gì, và giới hạn nhỏ nhất L_min để tìm thấy Bucharest là bao nhiêu?',
      options: [
        'Tìm thấy đường 418 km ngay tại L = 2; L_min = 2',
        'Trả về CUTOFF tại L = 2; cần ít nhất L_min = 3 (Arad → Sibiu → Fagaras → Bucharest)',
        'Trả về FAILURE (vô nghiệm) tại L = 2; cần ít nhất L_min = 4',
        'Tìm thấy đường 450 km tại L = 2; L_min = 1',
      ],
      answer: 1,
      explain:
        'Từ Arad (d=0), độ sâu d=2 chỉ chạm tối đa Fagaras, Oradea, Rimnicu Vilcea, Lugoj — chưa tới được Bucharest (nông nhất nằm ở d=3 qua Sibiu → Fagaras). Do còn nhánh bị cắt nên DLS trả về CUTOFF (không phải FAILURE) và cần L_min = 3.',
      interactive: {
        type: 'romania-search',
        title: 'SO SÁNH DLS (L = 2 → CUTOFF) vs IDS (TÌM THẤY TẠI L = 3)',
        algo: 'DLS',
        start: 'Arad',
        goal: 'Bucharest',
        depthLimit: 2,
        compareAlgos: ['DLS', 'IDS'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ĐỘ PHỨC TẠP IDS] Cho cây có hệ số phân nhánh b = 10 và đích nằm ở độ sâu d = 3. Tổng số nút sinh ra bởi IDS theo công thức N(IDS) = d·b + (d-1)·b^2 + ... + 1·b^d là bao nhiêu (so với N(BFS) = b + b^2 + b^3 = 1.110)?',
      options: [
        '1.230 nút (chỉ nhiều hơn BFS khoảng 10.8%!)',
        '3.330 nút (gấp 3 lần BFS)',
        '10.000 nút (gấp 9 lần BFS)',
        '300 nút (ít hơn BFS)',
      ],
      answer: 0,
      explain:
        'N(IDS) = 3×10^1 + 2×10^2 + 1×10^3 = 30 + 200 + 1.000 = 1.230 nút (tầng 1 lặp 3 lần, tầng 2 lặp 2 lần, tầng 3 chạy 1 lần). Chỉ nhiều hơn BFS (1.110) đúng 120 nút (~10.8%) nhưng bộ nhớ giảm mạnh xuống O(b·d)!',
      interactive: {
        type: 'math-pipeline',
        title: 'SO SÁNH TỔNG SỐ NÚT SINH RA: N(IDS) vs N(BFS) TẠI b = 10, d = 3',
        steps: [
          { label: 'TẦNG 1 (LẶP 3 LẦN: L=1, 2, 3)', calc: '3 × 10^1 = 30 nút' },
          { label: 'TẦNG 2 (LẶP 2 LẦN: L=2, 3)', calc: '2 × 10^2 = 200 nút' },
          { label: 'TẦNG 3 (CHẠY ĐÚNG 1 LẦN: L=3)', calc: '1 × 10^3 = 1,000 nút' },
          { label: 'TỔNG KẾT SO SÁNH', calc: 'N(IDS) = 1,230 vs N(BFS) = 1,110 → Chỉ tăng thêm +10.8%!' },
        ],
        bars: [
          { label: 'N(BFS) = 10+100+1000', pct: 90, valText: '1,110 nút' },
          { label: 'N(IDS) = 30+200+1000', pct: 100, valText: '1,230 nút (+10.8%)', highlight: true },
        ],
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 4 — 6 HAND-TRACE A*, BTLT LAN 2 8-PUZZLE, SA & QUEENS QUESTIONS
  // ==========================================================================
  ch4: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA A*] Chạy A* từ Arad đến Bucharest (h_SLD chuẩn). Sau khi mở rộng Arad → Sibiu (g=140), Frontier có Rimnicu Vilcea (g=220, h=193) và Fagaras (g=239, h=176). Giá trị f(Rimnicu Vilcea) và f(Fagaras) lần lượt là bao nhiêu, và A* mở rộng đỉnh nào trước?',
      options: [
        'f(RV) = 413, f(Fagaras) = 415 → Mở rộng Rimnicu Vilcea trước!',
        'f(RV) = 193, f(Fagaras) = 176 → Mở rộng Fagaras trước!',
        'f(RV) = 415, f(Fagaras) = 413 → Mở rộng Fagaras trước!',
        'f(RV) = 220, f(Fagaras) = 239 → Mở rộng Sibiu lại!',
      ],
      answer: 0,
      explain:
        'A* dùng f(n) = g(n) + h(n): f(Rimnicu Vilcea) = (140+80) + 193 = 220 + 193 = 413; f(Fagaras) = (140+99) + 176 = 239 + 176 = 415. Do 413 < 415 nên A* chọn mở rộng Rimnicu Vilcea trước (khác với Greedy chọn Fagaras vì h=176 < 193)!',
      interactive: {
        type: 'romania-search',
        title: 'ĐỐI CHIẾU TỪNG BƯỚC A* (f=g+h) vs GREEDY (f=h) TỪ ARAD',
        algo: 'ASTAR',
        start: 'Arad',
        goal: 'Bucharest',
        compareAlgos: ['ASTAR', 'GREEDY'],
        initialStep: 1,
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ROMANIA] So sánh Greedy Best-First và A* khi tìm đường từ Timisoara đến Bucharest (h_SLD chuẩn: Arad=366, Lugoj=244). Lộ trình & chi phí mỗi thuật toán tìm được là:',
      options: [
        'Cả hai đều tìm ra 536 km qua Arad → Sibiu',
        'Greedy bị kéo xuống nhánh Nam (615 km qua Lugoj–Craiova); A* tìm ra tối ưu 536 km qua Arad → Sibiu → Rimnicu Vilcea → Pitesti!',
        'Greedy tìm ra 536 km; A* tìm ra 615 km',
        'Cả hai đều ra 450 km qua Fagaras',
      ],
      answer: 1,
      explain:
        'Greedy thấy h(Lugoj)=244 < h(Arad)=366 nên lao thẳng xuống Nam (111+70+75+120+138+101 = 615 km). A* giữ f(Arad) = 118 + 366 = 484 nhỏ hơn f(Drobeta) = 256 + 242 = 498 nên quay lên nhánh Bắc tìm đúng tuyến tối ưu 536 km!',
      interactive: {
        type: 'romania-search',
        title: 'CHẠY TAY TIMISOARA → BUCHAREST: A* (536 KM) vs GREEDY (615 KM)',
        algo: 'ASTAR',
        start: 'Timisoara',
        goal: 'Bucharest',
        compareAlgos: ['ASTAR', 'GREEDY'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — BẪY ADMISSIBILITY] Trên bản đồ Romania (Arad → Bucharest), chi phí thật từ Pitesti tới Bucharest là h*(Pitesti) = 101 km. Nếu ta sửa sai heuristic thành h(Pitesti) = 240 km (vi phạm Admissible!), khi chạy A* sẽ xảy ra hậu quả gì?',
      options: [
        'A* vẫn tìm ra đường tối ưu 418 km bình thường',
        'f(Pitesti) bị đội lên 317 + 240 = 557 > 450, nên A* pop nhầm Bucharest qua Fagaras và trả về lời giải KHÔNG TỐI ƯU 450 km!',
        'A* chạy lặp vô hạn không dừng',
        'A* không mở rộng Sibiu',
      ],
      answer: 1,
      explain:
        'Khi h(Pitesti) = 240 > h*(Pitesti) = 101, f(Pitesti) = 317 + 240 = 557 lớn hơn f(Bucharest qua Fagaras) = 450 + 0 = 450. Vì thế Priority Queue lấy nút đích 450 ra trước và A* mất tính tối ưu!',
      interactive: {
        type: 'romania-search',
        title: 'PHÁ VỠ ADMISSIBILITY: h(Pitesti) = 240 → A* CHỌN NHẦM 450 KM',
        algo: 'ASTAR',
        start: 'Arad',
        goal: 'Bucharest',
        heuristicOverrides: { Pitesti: 240 },
        compareAlgos: ['ASTAR'],
        initialStep: 'last',
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ĐỀ BTLT LẦN 2] Cho bài toán 8-Puzzle: Trạng thái đầu [2 8 3 / 1 6 4 / 7 _ 5] và Trạng thái đích [1 2 3 / 4 5 6 / _ 8 7]. Giá trị h1 (số ô sai vị trí) và h2 (tổng khoảng cách Manhattan) tại trạng thái đầu lần lượt là:',
      options: ['h1 = 6, h2 = 10', 'h1 = 7, h2 = 11', 'h1 = 8, h2 = 12', 'h1 = 5, h2 = 9'],
      answer: 1,
      explain:
        'Chỉ duy nhất ô số 3 ở (0,2) đang đúng vị trí đích → h1 = 7. Tổng Manhattan từng ô: ô1(1) + ô2(1) + ô3(0) + ô4(2) + ô5(2) + ô6(1) + ô7(2) + ô8(2) = 11 → h1 = 7 ≤ h2 = 11 ≤ h* = 15!',
      interactive: {
        type: 'puzzle8',
        title: 'BẢNG TÍNH h1 = 7, h2 = 11 & LỜI GIẢI 15 BƯỚC (BTLT LẦN 2)',
        start: [2, 8, 3, 1, 6, 4, 7, 0, 5],
        goal: [1, 2, 3, 4, 5, 6, 0, 8, 7],
        moves: ['U', 'U', 'L', 'D', 'R', 'R', 'D', 'L', 'L', 'U', 'R', 'R', 'D', 'L', 'L'],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — BẪY NGHỊCH THẾ BTLT LẦN 2] Với cùng trạng thái đầu [2 8 3 / 1 6 4 / 7 _ 5] (có 11 cặp nghịch thế — số LẺ), nếu đặt trạng thái đích chuẩn [1 2 3 / 4 5 6 / 7 8 _] (có 0 nghịch thế — số CHẴN) thì chuyện gì xảy ra?',
      options: [
        'Giải được trong 11 bước ngắn hơn',
        'VÔ NGHIỆM (Không tồn tại đường trượt hợp lệ nào vì khác tính chẵn-lẻ số nghịch thế: 11 lẻ ≠ 0 chẵn!)',
        'A* dùng h1 giải được còn h2 không giải được',
        'Giải được trong đúng 15 bước',
      ],
      answer: 1,
      explain:
        'Trong 8-Puzzle (lưới 3×3 lẻ), mọi nước trượt hợp lệ giữ nguyên tính chẵn-lẻ của số nghịch thế. Trạng thái đầu có 11 nghịch thế (lẻ), còn đích [1 2 3 / 4 5 6 / 7 8 _] có 0 nghịch thế (chẵn) nên hoàn toàn nằm ở 2 thành phần liên thông rời nhau → VÔ NGHIỆM!',
      interactive: {
        type: 'puzzle8',
        title: 'KIỂM TRA TÍNH CHẴN LẺ NGHỊCH THẾ (11 LẺ vs 0 CHẴN → VÔ NGHIỆM)',
        start: [2, 8, 3, 1, 6, 4, 7, 0, 5],
        goal: [1, 2, 3, 4, 5, 6, 7, 8, 0],
        moves: [],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — SIMULATED ANNEALING] Trong thuật toán Simulated Annealing đang tối đa hóa hàm giá trị E, tại nhiệt độ T = 2.0 thuật toán xét một láng giềng kém hơn với ΔE = -2.0. Xác suất chấp nhận bước đi xuống này là bao nhiêu?',
      options: ['0% (từ chối tuyệt đối)', 'exp(-1) ≈ 36.8%', 'exp(-2) ≈ 13.5%', '100% (chấp nhận chắc chắn)'],
      answer: 1,
      explain:
        'Với ΔE < 0, xác suất chấp nhận P = exp(ΔE / T) = exp(-2.0 / 2.0) = e^(-1) ≈ 0.3679 (36.8%). Thử kéo thanh nhiệt độ T bên dưới để thấy khi T → 0 thì P → 0!',
      interactive: {
        type: 'math-pipeline',
        title: 'CÔNG THỨC METROPOLIS P = exp(ΔE / T)',
        steps: [
          { label: 'THÔNG SỐ TẠI BƯỚC XÉT', calc: 'ΔE = E(next) - E(current) = -2.0 < 0  |  T = 2.0' },
          { label: 'THAY VÀO CÔNG THỨC', calc: 'P = e^(ΔE / T) = e^(-2.0 / 2.0) = e^(-1)' },
          { label: 'KẾT QUẢ XÁC SUẤT', calc: 'e^(-1) ≈ 0.3679 = 36.8%' },
        ],
        sandbox: {
          kind: 'sa',
          label: 'Thử kéo nhiệt độ T (giữ ΔE = -2.0) xem xác suất thoát bẫy đổi ra sao',
          paramName: 'T',
          dE: -2.0,
          min: 0.1,
          max: 8.0,
          step: 0.1,
          defaultVal: 2.0,
        },
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 5 & 6 — 4 HAND-TRACE CSP, AC-3, MINIMAX & ALPHA-BETA QUESTIONS
  // ==========================================================================
  ch5_6: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — CSP FORWARD CHECKING vs AC-3] Trên bản đồ Úc (miền 3 màu {R, G, B}), ta đã gán WA = R và Q = G. Sau khi chạy Forward Checking xong (xóa màu xung đột ở láng giềng trực tiếp), miền còn lại của NT và SA là gì và chuyện gì xảy ra tiếp theo?',
      options: [
        'NT = {G, B}, SA = {R, B} → vẫn còn nhiều màu',
        'NT = {B}, SA = {B}; Forward Checking CHƯA thấy lỗi, nhưng AC-3 xét cung (SA, NT) lập tức xóa B khiến SA = ∅ (phát hiện xung đột sớm!)',
        'WA và Q không có láng giềng chung nên không miền nào bị rút gọn',
        'Tất cả 7 bang đều rỗng miền',
      ],
      answer: 1,
      explain:
        'Cả NT và SA đều kề WA(=R) và Q(=G) nên Forward Checking rút cả hai về {B} mà không thấy miền rỗng. Nhưng vì NT và SA kề nhau, AC-3 kiểm tra cung (SA, NT) thấy nếu SA=B thì NT không còn giá trị hợp lệ → xóa B khỏi SA → SA = ∅!',
      interactive: {
        type: 'csp-map',
        title: 'MÔ PHỎNG TỪNG BƯỚC FORWARD CHECKING vs AC-3 (WA=R, Q=G)',
        steps: [
          {
            assigned: { WA: 'R' },
            domains: { WA: ['R'], NT: ['G', 'B'], SA: ['G', 'B'], Q: ['R', 'G', 'B'], NSW: ['R', 'G', 'B'], V: ['R', 'G', 'B'], T: ['R', 'G', 'B'] },
            activeArc: ['WA', 'NT'],
            note: 'Gán WA = R → Forward Checking xóa R khỏi láng giềng NT và SA.',
          },
          {
            assigned: { WA: 'R', Q: 'G' },
            domains: { WA: ['R'], NT: ['B'], SA: ['B'], Q: ['G'], NSW: ['R', 'B'], V: ['R', 'G', 'B'], T: ['R', 'G', 'B'] },
            activeArc: ['Q', 'SA'],
            note: 'Gán Q = G → Forward Checking xóa G khỏi NT, SA, NSW. Lúc này NT={B}, SA={B} — Forward Checking DỪNG vì chưa có miền nào rỗng!',
          },
          {
            assigned: { WA: 'R', Q: 'G' },
            domains: { WA: ['R'], NT: ['B'], SA: [], Q: ['G'], NSW: ['R', 'B'], V: ['R', 'G', 'B'], T: ['R', 'G', 'B'] },
            activeArc: ['SA', 'NT'],
            note: 'AC-3 xét tiếp cung (SA, NT): khi SA = B, không còn giá trị nào trong NT={B} khác B → xóa B khỏi SA → PHÁT HIỆN SA = ∅ NGAY LẬP TỨC!',
          },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — CSP MRV & DEGREE] Trên bản đồ Úc chưa tô màu nào (7 biến WA, NT, SA, Q, NSW, V, T đều có miền {R, G, B} cỡ 3), nếu áp dụng kết hợp MRV + Degree Heuristic để chọn biến ĐẦU TIÊN, biến nào được chọn và bậc (số ràng buộc với biến chưa gán) của nó bằng bao nhiêu?',
      options: [
        'WA (bậc = 2)',
        'SA — South Australia (bậc = 5, kề WA, NT, Q, NSW, V)',
        'T — Tasmania (bậc = 0)',
        'NSW (bậc = 3)',
      ],
      answer: 1,
      explain:
        'Ban đầu cả 7 biến hòa nhau theo MRV (đều còn 3 màu), nên dùng Degree Heuristic để phá vỡ hòa: SA có tới 5 láng giềng chưa gán (WA, NT, Q, NSW, V) cao nhất → chọn SA trước giúp thu hẹp không gian tìm kiếm nhanh nhất!',
      interactive: {
        type: 'math-pipeline',
        title: 'SO SÁNH BẬC RÀNG BUỘC (DEGREE HEURISTIC) TRÊN BẢN ĐỒ ÚC',
        steps: [
          { label: 'BƯỚC 1: KIỂM TRA MRV', calc: 'Cả 7 vùng đều có |Domain| = 3 ({R, G, B}) → Hòa MRV!' },
          { label: 'BƯỚC 2: PHÁ HÒA BẰNG DEGREE HEURISTIC', calc: 'deg(SA)=5 > deg(NT)=deg(Q)=deg(NSW)=3 > deg(WA)=deg(V)=2 > deg(T)=0' },
          { label: 'KẾT LUẬN', calc: 'CHỌN BIẾN SA ĐẦU TIÊN (bậc 5)!' },
        ],
        bars: [
          { label: 'SA (WA,NT,Q,NSW,V)', pct: 100, valText: 'deg = 5 [PICK]', highlight: true },
          { label: 'NT / Q / NSW', pct: 60, valText: 'deg = 3' },
          { label: 'WA / V', pct: 40, valText: 'deg = 2' },
          { label: 'T (Tasmania)', pct: 5, valText: 'deg = 0' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — MINIMAX HÌNH 6.3] Cho cây trò chơi 2 tầng: Gốc MAX (A) có 3 con MIN là B, C, D. Các lá lần lượt là B: [3, 12, 8], C: [2, 4, 6], D: [14, 5, 2]. Giá trị Minimax tại B, C, D và giá trị cuối cùng tại gốc A lần lượt là:',
      options: [
        'B=3, C=2, D=2 → A = 3 (chọn nhánh B)',
        'B=12, C=6, D=14 → A = 14 (chọn nhánh D)',
        'B=3, C=2, D=2 → A = 2 (chọn nhánh C)',
        'B=8, C=4, D=5 → A = 8 (chọn nhánh B)',
      ],
      answer: 0,
      explain:
        'Các nút tầng giữa là MIN nên chọn giá trị nhỏ nhất: MIN(B)=min(3,12,8)=3; MIN(C)=min(2,4,6)=2; MIN(D)=min(14,5,2)=2. Gốc A là MAX nên chọn max(3,2,2) = 3 (nhánh B)!',
      interactive: {
        type: 'tree-minimax',
        title: 'MÔ PHỎNG TỪNG BƯỚC MINIMAX (AIMA FIGURE 6.3)',
        leaves: [
          [3, 12, 8],
          [2, 4, 6],
          [14, 5, 2],
        ],
        useAlphaBeta: false,
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ALPHA-BETA PRUNING] Trên đúng cây trò chơi B:[3, 12, 8], C:[2, 4, 6], D:[14, 5, 2], khi chạy Alpha-Beta từ trái sang phải, những lá nào bị CẮT TỈA (không cần duyệt) và vì sao?',
      options: [
        'Không lá nào bị cắt tỉa (phải duyệt đủ 9 lá)',
        'Cắt 2 lá C2(4) và C3(6) vì sau khi đọc C1=2 đã có β(C)=2 ≤ α(A)=3!',
        'Cắt 2 lá D2(5) và D3(2) vì D1=14 > 3',
        'Cắt cả 4 lá C2, C3, D2, D3',
      ],
      answer: 1,
      explain:
        'Sau nhánh B, MAX(A) có α = 3. Vào MIN(C), ngay lá đầu C1 = 2 làm β(C) = 2 ≤ α = 3 → CẮT TỈA NGAY C2(4) và C3(6)! Còn ở nhánh D, D1=14 (>3) và D2=5 (>3) đều chưa ≤ 3 nên phải duyệt tới tận D3=2 mới xong (không cắt được nhánh D).',
      interactive: {
        type: 'tree-minimax',
        title: 'MÔ PHỎNG TỪNG BƯỚC CẮT TỈA ALPHA-BETA [α ≥ β] (AIMA FIGURE 6.5)',
        leaves: [
          [3, 12, 8],
          [2, 4, 6],
          [14, 5, 2],
        ],
        useAlphaBeta: true,
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 7 — 4 HAND-TRACE CNF (BTLT LAN 3), RESOLUTION & WUMPUS QUESTIONS
  // ==========================================================================
  ch7: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — ĐỀ BTLT LẦN 3] Biến đổi công thức logic mệnh đề (P ⇒ Q) ⇒ R sang dạng chuẩn tắc hội (CNF) tương đương bằng 4 bước chuẩn AIMA. Kết quả chính xác là:',
      options: [
        '(¬P ∨ Q) ∧ R',
        '(P ∨ R) ∧ (¬Q ∨ R)',
        '(¬P ∨ R) ∧ (Q ∨ R)',
        '(P ∧ ¬Q) ∧ R',
      ],
      answer: 1,
      explain:
        'B1 bỏ ⇒ ngoài: ¬(P ⇒ Q) ∨ R; B2 bỏ ⇒ trong: ¬(¬P ∨ Q) ∨ R; B3 De Morgan & phủ định kép: (P ∧ ¬Q) ∨ R; B4 phân phối ∨ vào ∧: (P ∨ R) ∧ (¬Q ∨ R). Kiểm chứng bảng chân trị bên dưới: cả hai cùng sai đúng tại 3 dòng (0,0,0), (0,1,0), (1,1,0)!',
      interactive: {
        type: 'logic-derivation',
        title: 'BIẾN ĐỔI CNF 4 BƯỚC & BẢNG CHÂN TRỊ (BTLT LẦN 3: (P ⇒ Q) ⇒ R)',
        steps: [
          { rule: 'CÔNG THỨC GỐC', expr: '(P ⇒ Q) ⇒ R', note: 'Cần loại bỏ hai dấu kéo theo ⇒ trước khi đẩy ¬ vào trong.' },
          { rule: 'LOẠI BỎ ⇒ NGOÀI (α ⇒ β ≡ ¬α ∨ β)', expr: '¬(P ⇒ Q) ∨ R', tag: 'STEP 1' },
          { rule: 'LOẠI BỎ ⇒ TRONG', expr: '¬(¬P ∨ Q) ∨ R', tag: 'STEP 2' },
          { rule: 'DE MORGAN & PHỦ ĐỊNH KÉP (NNF)', expr: '(P ∧ ¬Q) ∨ R', tag: 'STEP 3', note: '¬(¬P ∨ Q) ≡ ¬¬P ∧ ¬Q ≡ P ∧ ¬Q.' },
          { rule: 'PHÂN PHỐI ∨ ĐỐI VỚI ∧ (CNF HOÀN CHỈNH)', expr: '(P ∨ R) ∧ (¬Q ∨ R)', tag: 'CNF OK', note: 'Gồm 2 clause hội lại với nhau.' },
        ],
        truthTable: {
          headers: ['P', 'Q', 'R', 'P⇒Q', '(P⇒Q)⇒R', '(P∨R)∧(¬Q∨R)'],
          rows: [
            [0, 0, 0, 1, 0, 0],
            [0, 0, 1, 1, 1, 1],
            [0, 1, 0, 1, 0, 0],
            [0, 1, 1, 1, 1, 1],
            [1, 0, 0, 0, 1, 1],
            [1, 0, 1, 0, 1, 1],
            [1, 1, 0, 1, 0, 0],
            [1, 1, 1, 1, 1, 1],
          ],
        },
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — ĐỀ BTLT LẦN 3] Chuyển công thức ¬(P ∧ (Q ⇒ R)) về dạng chuẩn tắc hội (CNF). Đáp án đúng là:',
      options: [
        '(¬P ∨ Q) ∧ (¬P ∨ ¬R)',
        '(¬P ∨ ¬Q) ∧ (¬P ∨ R)',
        '¬P ∧ Q ∧ ¬R',
        '(P ∨ ¬Q) ∧ (P ∨ R)',
      ],
      answer: 0,
      explain:
        'B1 bỏ ⇒: ¬(P ∧ (¬Q ∨ R)); B2 De Morgan lần 1: ¬P ∨ ¬(¬Q ∨ R); B3 De Morgan lần 2 + phủ định kép: ¬P ∨ (Q ∧ ¬R); B4 phân phối ∨ vào ∧: (¬P ∨ Q) ∧ (¬P ∨ ¬R).',
      interactive: {
        type: 'logic-derivation',
        title: 'BIẾN ĐỔI CNF 4 BƯỚC (BTLT LẦN 3: ¬(P ∧ (Q ⇒ R)))',
        steps: [
          { rule: 'CÔNG THỨC GỐC', expr: '¬(P ∧ (Q ⇒ R))' },
          { rule: 'LOẠI BỎ ⇒', expr: '¬(P ∧ (¬Q ∨ R))', tag: 'α⇒β ≡ ¬α∨β' },
          { rule: 'DE MORGAN LẦN 1', expr: '¬P ∨ ¬(¬Q ∨ R)', tag: '¬(A∧B) ≡ ¬A∨¬B' },
          { rule: 'DE MORGAN LẦN 2 + PHỦ ĐỊNH KÉP', expr: '¬P ∨ (Q ∧ ¬R)', tag: 'NNF' },
          { rule: 'PHÂN PHỐI ∨ VÀO ∧', expr: '(¬P ∨ Q) ∧ (¬P ∨ ¬R)', tag: 'CNF OK' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — PL-RESOLUTION] Cho KB đã ở dạng CNF gồm 3 mệnh đề: C1 = (¬P ∨ Q), C2 = (¬Q ∨ R), C3 = P. Để chứng minh KB |= R bằng phản chứng (PL-Resolution), ta thêm ¬R vào KB rồi hợp giải từng cặp. Chuỗi hợp giải nào dẫn trực tiếp tới mệnh đề rỗng [] (mâu thuẫn)?',
      options: [
        'C1 + C3 → Q;  Q + C2 → R;  R + ¬R → []',
        'C1 + C2 → (P ∨ R);  (P ∨ R) + ¬R → P',
        'C2 + C3 → R;  R + ¬R → []',
        'Không thể sinh ra [] vì KB không kéo theo R',
      ],
      answer: 0,
      explain:
        'Thêm phủ định kết luận C4 = ¬R. Bước 1: Res(¬P ∨ Q, P) triệt tiêu ¬P/P ra Q. Bước 2: Res(Q, ¬Q ∨ R) triệt tiêu Q/¬Q ra R. Bước 3: Res(R, ¬R) ra [] → mâu thuẫn → chứng tỏ KB |= R!',
      interactive: {
        type: 'logic-derivation',
        title: 'CHỨNG MINH PHẢN CHỨNG PL-RESOLUTION (KB ∧ ¬R ⊢ [])',
        steps: [
          { rule: 'KHỞI TẠO TẬP CLAUSE KB ∧ ¬α', expr: '{ (¬P ∨ Q),  (¬Q ∨ R),  (P),  (¬R) }', tag: 'REFUTATION' },
          { rule: 'HỢP GIẢI (¬P ∨ Q) với (P)', expr: 'Triệt tiêu ¬P và P  ⇒  sinh clause mới: (Q)', tag: 'STEP 1' },
          { rule: 'HỢP GIẢI (Q) với (¬Q ∨ R)', expr: 'Triệt tiêu Q và ¬Q  ⇒  sinh clause mới: (R)', tag: 'STEP 2' },
          { rule: 'HỢP GIẢI (R) với (¬R)', expr: 'Triệt tiêu R và ¬R  ⇒  sinh [] (MỆNH ĐỀ RỖNG → ĐPCM!)', tag: 'Q.E.D.' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — WUMPUS 4x4] Trong thế giới Wumpus, tác tử đi qua [1,1] (không gió, không mùi), sang [2,1] (thấy BREEZE — gió), rồi quay về [1,1] đi lên [1,2] (KHÔNG có gió, có STENCH — mùi hôi). Từ tri thức logic mệnh đề này, tác tử KẾT LUẬN CHẮC CHẮN được điều gì về hai ô [2,2] và [3,1]?',
      options: [
        'Cả [2,2] và [3,1] đều chắc chắn có Hố (Pit)',
        '[2,2] CHẮC CHẮN KHÔNG CÓ HỐ (từ ¬B1,2) ⇒ suy ra [3,1] CHẮC CHẮN CÓ HỐ (từ B2,1)!',
        '[3,1] chắc chắn an toàn, còn [2,2] chắc chắn có Hố',
        'Chưa thể kết luận chắc chắn ô nào cả',
      ],
      answer: 1,
      explain:
        'Từ ¬B1,2 suy ra cả 3 ô kề [1,2] gồm [1,1], [2,2], [1,3] đều ¬Pit → chắc chắn ¬P2,2! Kết hợp với B2,1 ⇔ (P1,1 ∨ P2,2 ∨ P3,1) và đã biết ¬P1,1, ¬P2,2 → Unit Resolution suy ngay P3,1 = TRUE (chắc chắn có Hố ở [3,1])!',
      interactive: {
        type: 'logic-derivation',
        title: 'SUY LUẬN HỐ (PIT) & WUMPUS TRÊN LƯỚI 4x4 (AIMA FIG 7.3–7.4)',
        steps: [
          { rule: 'CẢM BIẾN TẠI [1,1]: ¬B1,1 ∧ ¬S1,1', expr: 'Suy ra ¬P1,2, ¬P2,1 và ¬W1,2, ¬W2,1 (hai ô [1,2], [2,1] an toàn)' },
          { rule: 'CẢM BIẾN TẠI [2,1]: B2,1 ∧ ¬S2,1', expr: 'P1,1 ∨ P2,2 ∨ P3,1 (do ¬P1,1 ⇒ P2,2 ∨ P3,1) và ¬W2,2, ¬W3,1' },
          { rule: 'CẢM BIẾN TẠI [1,2]: ¬B1,2 ∧ S1,2', expr: '¬B1,2 ⇒ ¬P2,2 và ¬P1,3  |  S1,2 ∧ ¬W2,2 ∧ ¬W1,1 ⇒ W1,3 = TRUE!' },
          { rule: 'UNIT RESOLUTION KẾT HỢP', expr: '(P2,2 ∨ P3,1) ∧ ¬P2,2 ⇒ P3,1 = TRUE (HỐ Ở [3,1]) và [2,2] AN TOÀN 100%!' },
        ],
        wumpusGrid: [
          { coord: '[1,4]', label: '?', status: 'UNK' },
          { coord: '[2,4]', label: '?', status: 'UNK' },
          { coord: '[3,4]', label: '?', status: 'UNK' },
          { coord: '[4,4]', label: '?', status: 'UNK' },
          { coord: '[1,3]', label: 'WUMPUS!', status: 'WUMPUS' },
          { coord: '[2,3]', label: '?', status: 'UNK' },
          { coord: '[3,3]', label: '?', status: 'UNK' },
          { coord: '[4,3]', label: '?', status: 'UNK' },
          { coord: '[1,2]', label: 'OK (S, ¬B)', status: 'SAFE' },
          { coord: '[2,2]', label: 'OK (¬P, ¬W)', status: 'SAFE' },
          { coord: '[3,2]', label: '?', status: 'UNK' },
          { coord: '[4,2]', label: '?', status: 'UNK' },
          { coord: '[1,1]', label: 'START OK', status: 'SAFE' },
          { coord: '[2,1]', label: 'OK (B, ¬S)', status: 'SAFE' },
          { coord: '[3,1]', label: 'PIT!', status: 'PIT' },
          { coord: '[4,1]', label: '?', status: 'UNK' },
        ],
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 8 & 9 — 3 HAND-TRACE UNIFY, SKOLEMIZATION & FOL QUESTIONS
  // ==========================================================================
  ch8_9: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — UNIFY (BẢNG 9.1)] Tìm phép thế tổng quát nhất MGU θ = UNIFY(Knows(John, x), Knows(y, Mother(y))) (trong đó x, y là biến; John là hằng; Mother là hàm):',
      options: [
        'θ = { y / John,  x / Mother(John) }',
        'θ = { y / John,  x / Mother(y) } (chưa thay thế đầy đủ)',
        'FAIL (vì có hàm Mother)',
        'θ = { x / John,  y / Mother(x) }',
      ],
      answer: 0,
      explain:
        'Khớp đối số 1: John với y → gán {y / John}. Khớp đối số 2: x với Mother(y), áp dụng phép thế y/John trước ta được Mother(John) → gán {x / Mother(John)}. Tổng hợp θ = {y / John, x / Mother(John)}!',
      interactive: {
        type: 'logic-derivation',
        title: 'CHẠY TAY THUẬT TOÁN UNIFY(Knows(John, x), Knows(y, Mother(y)))',
        steps: [
          { rule: 'BƯỚC 1: KHỚP TÊN VỊ TỪ', expr: 'Knows == Knows → Khớp tiếp danh sách đối số [John, x] và [y, Mother(y)]', tag: 'θ = {}' },
          { rule: 'BƯỚC 2: UNIFY(John, y)', expr: 'y là biến, John không chứa y → thêm phép thế y / John', tag: 'θ = {y/John}' },
          { rule: 'BƯỚC 3: UNIFY(x, Mother(y), {y/John})', expr: 'Áp dụng θ vào Mother(y) → Mother(John); gán x / Mother(John)', tag: 'θ = {y/John, x/Mother(John)}' },
          { rule: 'KIỂM TRA KẾT QUẢ SUBST(θ, ...)', expr: 'Cả hai vế cùng thành: Knows(John, Mother(John)) [THÀNH CÔNG!]', tag: 'MGU OK' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — OCCUR-CHECK TRONG UNIFY] Khi chạy UNIFY(P(x, x), P(y, f(y))) với thuật toán chuẩn có Occur-Check, kết quả trả về là gì?',
      options: [
        'θ = { x / y,  y / f(y) }',
        'FAIL — bị Occur-Check chặn vì biến y xuất hiện bên trong biểu thức f(y) (tạo cấu trúc vô hạn f(f(f(...))))!',
        'θ = { x / f(x) }',
        'Đổi tên y thành z là hợp nhất được',
      ],
      answer: 1,
      explain:
        'Khớp đối số 1 cho {x / y}. Sang đối số 2 cần hợp nhất x (đã là y) với f(y): vì y nằm trong f(y), Occur-Check phát hiện vòng lặp vô hạn nên trả về FAIL (Standardizing Apart không sửa được vì cùng 1 biến y ở cả 2 vị trí của vế phải!).',
      interactive: {
        type: 'logic-derivation',
        title: 'BẪY OCCUR-CHECK TRONG UNIFY(P(x, x), P(y, f(y)))',
        steps: [
          { rule: 'BƯỚC 1: KHỚP ĐỐI SỐ 1', expr: 'UNIFY(x, y, {})  ⇒  θ = { x / y }', tag: 'OK' },
          { rule: 'BƯỚC 2: KHỚP ĐỐI SỐ 2', expr: 'UNIFY(x, f(y), {x/y})  ⇒  thay x→y thành UNIFY(y, f(y))', tag: 'CHECK' },
          { rule: 'BƯỚC 3: OCCUR-CHECK(y, f(y))', expr: 'Biến y xuất hiện bên trong f(y) → y = f(f(f(...))) vô hạn ⇒ FAIL!', tag: 'OCCUR-CHECK FAIL' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — SKOLEMIZATION TRONG FOL-CNF] Hai câu FOL khác thứ tự lượng từ: (1) ∀x ∃y Loves(x, y) và (2) ∃y ∀x Loves(x, y). Sau bước Skolemization (loại ∃), dạng đúng tương ứng của (1) và (2) là:',
      options: [
        '(1) Loves(x, C)  và  (2) Loves(x, F(x))',
        '(1) Loves(x, F(x))  và  (2) Loves(x, C)  (hàm Skolem phụ thuộc mọi ∀ bao ngoài nó!)',
        'Cả hai đều là Loves(x, C)',
        'Cả hai đều là Loves(x, F(x))',
      ],
      answer: 1,
      explain:
        'Quy tắc Skolemization: biến ∃ nằm trong tầm vực của những ∀ nào thì phải thay bằng HÀM Skolem nhận các biến ∀ đó làm đối số! Ở (1), ∃y nằm trong ∀x → thay y = F(x) (mỗi người x có thể yêu 1 người riêng F(x)). Ở (2), ∃y đứng ngoài cùng (không có ∀ bao ngoài) → thay bằng HẰNG Skolem C (cùng 1 người C được mọi người yêu).',
      interactive: {
        type: 'logic-derivation',
        title: 'QUY TẮC SKOLEMIZATION: HÀM F(x) vs HẰNG C',
        steps: [
          { rule: 'CÂU (1): ∀x ∃y Loves(x, y)', expr: '∃y nằm TRONG phạm vi ∀x ⇒ thay y bằng HÀM Skolem F(x)', tag: 'Loves(x, F(x))', note: 'Mỗi x khác nhau có thể ứng với F(x) khác nhau.' },
          { rule: 'CÂU (2): ∃y ∀x Loves(x, y)', expr: '∃y nằm NGOÀI ∀x (0 biến ∀ bao ngoài) ⇒ thay y bằng HẰNG Skolem C', tag: 'Loves(x, C)', note: 'Tồn tại một đối tượng cố định C chung cho mọi x.' },
        ],
      },
    },
  ],

  // ==========================================================================
  // CHAPTER 10, 13, 14, 20 — 4 HAND-TRACE BAYES, MYCIN, FUZZY & BACKPROP QUESTIONS
  // ==========================================================================
  ch10_20: [
    {
      kind: 'calc',
      q: '[CHẠY TAY — ĐỊNH LÝ BAYES] Một căn bệnh hiếm gặp có tỷ lệ trong dân số P(D) = 0.01 (1%). Xét nghiệm có độ nhạy P(+ | D) = 0.90 và tỷ lệ dương tính giả P(+ | ¬D) = 0.09. Nếu một người xét nghiệm ra DƯƠNG TÍNH (+), xác suất thực sự mắc bệnh P(D | +) xấp xỉ bao nhiêu?',
      options: [
        '90.00% (bằng độ nhạy xét nghiệm)',
        '9.17% (chỉ gần 1/10 vì bệnh rất hiếm và số dương tính giả lớn!)',
        '50.00%',
        '0.90%',
      ],
      answer: 1,
      explain:
        'Áp dụng định lý Bayes: P(D|+) = [0.90 × 0.01] / [0.90 × 0.01 + 0.09 × 0.99] = 0.009 / (0.009 + 0.0891) = 0.009 / 0.0981 ≈ 0.0917 (9.17%)! Dùng thanh trượt bên dưới để xem khi P(D) tăng lên thì hậu nghiệm tăng mạnh ra sao.',
      interactive: {
        type: 'math-pipeline',
        title: 'TÍNH XÁC SUẤT HẬU NGHIỆM BAYES P(D | +)',
        steps: [
          { label: 'TỬ SỐ: P(+ | D) · P(D)', calc: '0.90 × 0.01 = 0.0090 (Dương tính thật)' },
          { label: 'DƯƠNG TÍNH GIẢ: P(+ | ¬D) · P(¬D)', calc: '0.09 × (1 - 0.01) = 0.09 × 0.99 = 0.0891' },
          { label: 'MẪU SỐ CHUẨN HÓA P(+)', calc: '0.0090 + 0.0891 = 0.0981' },
          { label: 'KẾT QUẢ HẬU NGHIỆM P(D | +)', calc: '0.0090 / 0.0981 ≈ 0.09174 = 9.17%' },
        ],
        bars: [
          { label: 'P(D) Tiên nghiệm', pct: 1, valText: '1.00%' },
          { label: 'P(D | +) Hậu nghiệm', pct: 9.2, valText: '9.17%', highlight: true },
          { label: 'P(¬D | +) Dương giả', pct: 90.8, valText: '90.83%' },
        ],
        sandbox: {
          kind: 'bayes',
          label: 'Thử thay đổi tỷ lệ mắc bệnh tiên nghiệm P(D) (giữ sens=0.90, fpr=0.09)',
          paramName: 'P(D)',
          sens: 0.9,
          fpr: 0.09,
          min: 0.005,
          max: 0.5,
          step: 0.005,
          defaultVal: 0.01,
        },
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — CERTAINTY FACTOR (MYCIN)] Hai luật độc lập cùng hỗ trợ giả thuyết H với hệ số chắc chắn CF1 = +0.6 và CF2 = +0.5. Theo công thức kết hợp MYCIN, hệ số CF kết hợp bằng bao nhiêu? (Và nếu CF1 = +0.7, CF2 = -0.5 trái dấu thì bằng bao nhiêu?)',
      options: [
        'Cùng dương: +1.10 | Trái dấu: +0.20',
        'Cùng dương: +0.80 | Trái dấu: +0.40',
        'Cùng dương: +0.55 | Trái dấu: +0.10',
        'Cùng dương: +0.30 | Trái dấu: -0.35',
      ],
      answer: 1,
      explain:
        'Khi cả hai dương: CF = CF1 + CF2·(1 - CF1) = 0.6 + 0.5×(1 - 0.6) = 0.6 + 0.2 = +0.80 (không bao giờ vượt 1.0!). Khi trái dấu: CF = (CF1 + CF2) / (1 - min(|CF1|, |CF2|)) = (0.7 - 0.5) / (1 - 0.5) = 0.2 / 0.5 = +0.40!',
      interactive: {
        type: 'math-pipeline',
        title: 'KẾT HỢP HỆ SỐ CHẮC CHẮN MYCIN (CÙNG DẤU & TRÁI DẤU)',
        steps: [
          { label: 'TRƯỜNG HỢP 1: CÙNG DƯƠNG (CF1=0.6, CF2=0.5)', calc: 'CF = 0.6 + 0.5 × (1 - 0.6) = 0.6 + 0.2 = +0.80' },
          { label: 'TRƯỜNG HỢP 2: TRÁI DẤU (CF1=0.7, CF2=-0.5)', calc: 'CF = (0.7 + (-0.5)) / (1 - min(0.7, 0.5)) = 0.2 / 0.5 = +0.40' },
        ],
        bars: [
          { label: 'CF1 = +0.60', pct: 60, valText: '+0.60' },
          { label: 'CF2 = +0.50', pct: 50, valText: '+0.50' },
          { label: 'Kết hợp cùng dấu', pct: 80, valText: '+0.80', highlight: true },
          { label: 'Kết hợp (+0.7, -0.5)', pct: 40, valText: '+0.40', highlight: true },
        ],
        sandbox: {
          kind: 'mycin',
          label: 'Thử kéo CF2 từ -0.9 đến +0.9 (giữ CF1 = +0.60)',
          paramName: 'CF2',
          cf1: 0.6,
          min: -0.9,
          max: 0.9,
          step: 0.05,
          defaultVal: 0.5,
        },
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — HỆ LOGIC MỜ (FUZZY CENTROID)] Hệ điều khiển quạt mờ kích hoạt 2 luật: Luật 1 (Low, tâm đầu ra z1 = 20%) có độ kích hoạt μ1 = 0.25; Luật 2 (High, tâm đầu ra z2 = 80%) có độ kích hoạt μ2 = 0.75. Giải mờ bằng phương pháp trọng tâm rời rạc z* = (Σ μ_i · z_i) / (Σ μ_i) cho tốc độ quạt bao nhiêu?',
      options: ['50%', '65%', '75%', '80%'],
      answer: 1,
      explain:
        'z* = (0.25 × 20 + 0.75 × 80) / (0.25 + 0.75) = (5 + 60) / 1.00 = 65%. Quạt quay mượt ở mức 65% thay vì nhảy giật cục 20% hoặc 80%!',
      interactive: {
        type: 'math-pipeline',
        title: 'GIẢI MỜ TRỌNG TÂM (CENTROID DEFUZZIFICATION)',
        steps: [
          { label: 'TỬ SỐ Σ (μ_i · z_i)', calc: '0.25 × 20% + 0.75 × 80% = 5 + 60 = 65' },
          { label: 'MẪU SỐ Σ μ_i', calc: '0.25 + 0.75 = 1.00' },
          { label: 'ĐẦU RA RÕ (CRISP OUTPUT) z*', calc: 'z* = 65 / 1.00 = 65%' },
        ],
        bars: [
          { label: 'Luật 1: Low (20%)', pct: 20, valText: 'μ = 0.25' },
          { label: 'Trọng tâm z*', pct: 65, valText: '65% [OUT]', highlight: true },
          { label: 'Luật 2: High (80%)', pct: 80, valText: 'μ = 0.75' },
        ],
      },
    },
    {
      kind: 'calc',
      q: '[CHẠY TAY — BACKPROPAGATION 1 NƠ-RON SIGMOID] Cho nơ-ron Sigmoid nhận x1 = 1, x2 = 1 với trọng số w1 = 0.4, w2 = -0.4, bias b = 0, nhãn đích y = 1 và tốc độ học η = 0.8. Tính lần lượt đầu ra a = σ(z), sai số lan truyền ngược δ = (y - a)·a·(1 - a) và trọng số mới w1_new = w1 + η·δ·x1:',
      options: [
        'a = 0.50,  δ = 0.125,  w1_new = 0.50',
        'a = 0.50,  δ = 0.500,  w1_new = 0.80',
        'a = 0.00,  δ = 0.000,  w1_new = 0.40',
        'a = 0.50,  δ = -0.125,  w1_new = 0.30',
      ],
      answer: 0,
      explain:
        'B1: z = 0.4(1) + (-0.4)(1) + 0 = 0 ⇒ a = σ(0) = 1/(1+e^0) = 0.5. B2: đạo hàm σ\'(0) = a(1-a) = 0.25 ⇒ δ = (1 - 0.5)×0.25 = 0.125. B3: w1_new = 0.4 + 0.8×0.125×1 = 0.4 + 0.1 = 0.50!',
      interactive: {
        type: 'math-pipeline',
        title: 'LAN TRUYỀN XUÔI & CẬP NHẬT TRỌNG SỐ BACKPROP (AIMA EQ. 20.14–20.16)',
        steps: [
          { label: 'FORWARD: TỔNG CÓ TRỌNG SỐ z', calc: 'z = w1·x1 + w2·x2 + b = 0.4(1) + (-0.4)(1) + 0 = 0.0' },
          { label: 'FORWARD: HÀM KÍCH HOẠT SIGMOID', calc: 'a = σ(0) = 1 / (1 + e^0) = 0.500' },
          { label: 'BACKWARD: DELTA δ = (y - a)·σ\'(z)', calc: 'δ = (1 - 0.5) × 0.5 × (1 - 0.5) = 0.5 × 0.25 = 0.125' },
          { label: 'WEIGHT UPDATE: w1 ← w1 + η·δ·x1', calc: 'w1_new = 0.4 + 0.8 × 0.125 × 1 = 0.4 + 0.1 = 0.50' },
        ],
        bars: [
          { label: 'w1 cũ', pct: 40, valText: '0.40' },
          { label: 'w1 mới (sau 1 bước)', pct: 50, valText: '0.50 (+0.10)', highlight: true },
        ],
        sandbox: {
          kind: 'backprop',
          label: 'Thử kéo tốc độ học η xem bước cập nhật w1_new thay đổi ra sao',
          paramName: 'η',
          wOld: 0.4,
          delta: 0.125,
          xIn: 1,
          min: 0.1,
          max: 2.0,
          step: 0.1,
          defaultVal: 0.8,
        },
      },
    },
  ],
};
