# Visual — Ôn thi Nhập môn Trí tuệ Nhân tạo (AIMA 2nd Edition)

Ứng dụng web mô phỏng trực quan 3D chạy trên GPU (WebGL2 + Three.js + NVIDIA Elements) bao phủ trọn bộ lý thuyết, thuật toán và bài tập trắc nghiệm của môn **Nhập môn Trí tuệ Nhân tạo** theo giáo trình *Artificial Intelligence: A Modern Approach (2nd Edition)* — Stuart Russell & Peter Norvig.

- **50 trang tương tác toàn màn hình**: `42` mô phỏng nhân quả 3D thời gian thực + `8` bài trắc nghiệm cuối chương (`125` câu hỏi: `91` câu lý thuyết + `34` câu tính toán chạy tay kèm **bộ mô phỏng lời giải trực quan tương tác từng bước**).
- **Tải động theo chương (`React.lazy`)**: mỗi chương được tách thành chunk độc lập, phản hồi tức thì.
- **Điều khiển trực tiếp**: hỗ trợ nút `←` / `→` trên bàn phím, thanh chuyển nhanh 8 cụm chương, mục lục lưu điểm trắc nghiệm và chuyển đổi giao diện `DARK / LIGHT`.

---

## Cài đặt & Chạy Local (Giống hệt bản đang host)

### Yêu cầu môi trường
- **Node.js** `>= 18` (khuyến nghị Node 20 LTS trở lên)
- **npm** `>= 9`
- Trình duyệt hỗ trợ WebGL2 (Chrome, Safari, Edge, Firefox)

### Chạy trong 3 bước

```bash
git clone https://github.com/nleins5/Intro2AI_Revise.git
cd Intro2AI_Revise
npm install
npm run dev
```

Mở trình duyệt tại: **http://localhost:5173**

### Lệnh build & xem trước bản production (tuỳ chọn)

```bash
npm run build
npm run preview
```

---

## Nội dung 8 cụm chương (50 trang)

| Cụm chương | Mô phỏng 3D tương tác | Trắc nghiệm |
|---|---|---|
| **01 // Giới thiệu AI** | Ma trận 2×2 & bếp nhiệt phản xạ, Turing Test vs Total Turing Test, Khí động học & Limited Rationality, mặt phẳng Perceptron XOR & MLP, cây bùng nổ tổ hợp | 15 câu (12 LT + 3 chạy tay) |
| **02 // Tác tử Thông minh** | Giải phẫu 3 pha `Sensor → Program → Actuator`, 3 thí nghiệm Rationality/Metric/Sphex, Buồng lái Taxi 3D (LiDAR + điểm mù + Belief State), Stochastic/Sequential, Static/Semidynamic/Dynamic, Table-Driven `Σ\|P\|^t`, đủ 5 kiến trúc Agent & đấu trường 5 làn | 19 câu (15 LT + 4 chạy tay) |
| **03 // Tìm kiếm mù** | 5 thành phần bài toán & Tree vs Graph Search, BFS & UCS (bẫy Goal-Test-on-POP), DFS/DLS/IDS, Bidirectional Search 2 mặt sóng, Đấu trường độ phức tạp Hình 3.17 | 18 câu (12 LT + 6 chạy tay) |
| **04 // Heuristic & Cục bộ** | Greedy vs A\* trên Romania 3D (thanh phá vỡ Admissibility), 8-Puzzle 3D (`h1` vs `h2`), Địa hình 3D Hill Climbing, Simulated Annealing (`T` & `e^(ΔE/T)`), Local Beam & Genetic Algorithm 6-Queens | 18 câu (12 LT + 6 chạy tay) |
| **05–06 // CSP & Đối kháng** | CSP Tô màu Úc 3D (MRV, Degree, LCV), Forward Checking vs AC-3, Cây trò chơi Minimax 3D, Cắt tỉa Alpha-Beta (`α ≥ β`) theo thứ tự duyệt lá | 14 câu (10 LT + 4 chạy tay) |
| **07 // Logic Mệnh đề** | Thế giới Wumpus 4×4 3D suy luận KB thật, `TT-Entails` 8 mô hình 3D, CNF 4 bước & `PL-Resolution`, Mệnh đề Horn Forward vs Backward Chaining | 14 câu (10 LT + 4 chạy tay) |
| **08–09 // Logic Vị từ & FOL** | Mô hình miền Domain 3D (bẫy `∀` vs `∃`), `UNIFY` đệ quy (Standardizing Apart & Occur-Check), Suy diễn FOL vụ Colonel West (Forward Chaining GMP & Skolem-Resolution) | 13 câu (10 LT + 3 chạy tay) |
| **10–20 // Ngữ nghĩa, Bayes, Mờ & NN** | Mạng Ngữ nghĩa kế thừa có ngoại lệ, Phân phối đồng thời & Mạng Bayes `Alarm` 3D (Explaining Away), Certainty Factor & Hệ Logic Mờ 3 pha (Centroid), MLP 2-3-1 Backpropagation thật, Bề mặt Loss 3D & Learning Rate | 14 câu (10 LT + 4 chạy tay) |

## Công nghệ sử dụng
- **React 19** + **Vite 6**
- **Three.js (WebGL2)** — tăng tốc đồ họa trực tiếp trên GPU máy người dùng
- **NVIDIA Elements** (`@nvidia-elements/core`, `@nvidia-elements/themes`, `@nvidia-elements/styles`)
