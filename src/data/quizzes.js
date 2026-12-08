import { QUIZZES_EXTRA } from './quizzesExtra.js';
import { QUIZZES_CALC } from './quizzesCalc.js';

const BASE_QUIZZES = {
  ...QUIZZES_EXTRA,
  ch1: [
    {
      q: 'Trong bảng 2×2 (Figure 1.1), trục ngang phân biệt giữa hai tiêu chuẩn đánh giá nào?',
      options: [
        'Suy nghĩ (Thinking) và Hành động (Acting)',
        'Giống con người (Humanly) và Tính hợp lý (Rationally)',
        'Tốc độ CPU và Dung lượng bộ nhớ',
        'Học có giám sát và Học không giám sát',
      ],
      answer: 1,
      explain: 'Trục dọc (trên–dưới) là Suy nghĩ vs Hành động; trục ngang (trái–phải) là Con người vs Tính hợp lý.',
    },
    {
      q: 'Phép thử Turing (Turing Test, 1950) thuộc cách tiếp cận AI nào?',
      options: ['Thinking humanly', 'Thinking rationally', 'Acting humanly', 'Acting rationally'],
      answer: 2,
      explain: 'Turing Test đánh giá hành vi giao tiếp bên ngoài xem máy có thể hiện giống con người hay không.',
    },
    {
      q: 'Năng lực nào KHÔNG bắt buộc để vượt qua Turing Test bản gốc (chỉ chat văn bản)?',
      options: [
        'Xử lý ngôn ngữ tự nhiên (NLP)',
        'Biểu diễn tri thức (Knowledge Representation)',
        'Học máy (Machine Learning)',
        'Thị giác máy tính (Computer Vision) và Robotics',
      ],
      answer: 3,
      explain: 'Computer Vision và Robotics chỉ bắt buộc ở Total Turing Test (có camera và khe đưa đồ vật).',
    },
    {
      q: 'Chương trình GPS (General Problem Solver) của Newell & Simon gắn liền với hướng tiếp cận nào?',
      options: [
        'Thinking humanly (Cognitive modeling)',
        'Thinking rationally (Laws of thought)',
        'Acting humanly (Turing Test)',
        'Acting rationally (Rational Agent)',
      ],
      answer: 0,
      explain: 'GPS so sánh trực tiếp vết suy luận (trace) của chương trình với các bước tư duy của người thật.',
    },
    {
      q: 'Hai trở ngại lớn của hướng "Thinking rationally" (dùng logic thuần túy) là gì?',
      options: [
        'Không có máy tính và không có ngôn ngữ lập trình',
        'Khó chuyển tri thức không chắc chắn sang logic hình thức & bùng nổ tính toán ngoài thực tế',
        'Không thể dùng cho bài toán toán học & chỉ chạy trên robot',
        'Thiếu dữ liệu hình ảnh & thiếu cảm biến',
      ],
      answer: 1,
      explain: 'Đời thực có nhiều tri thức mơ hồ/bất định và "giải được về nguyên tắc" khác xa "giải được trên thực tế".',
    },
    {
      q: 'Sách AIMA chọn hướng tiếp cận nào làm trung tâm của môn học?',
      options: ['Acting humanly', 'Thinking humanly', 'Thinking rationally', 'Acting rationally (Rational Agent)'],
      answer: 3,
      explain: 'Hướng Rational Agent vừa tổng quát hơn logic thuần túy, vừa định nghĩa khoa học rõ ràng hơn bắt chước con người.',
    },
    {
      q: 'Phản xạ rụt tay ngay khi chạm bếp nóng minh họa điều gì?',
      options: [
        'Hành động hợp lý luôn phải qua suy luận logic chậm rãi',
        'Có những hành động rất hợp lý nhưng không cần suy luận logic',
        'Con người hoàn toàn phi lý',
        'Turing Test luôn đúng',
      ],
      answer: 1,
      explain: 'Suy luận đúng chỉ là một cơ chế; phản xạ nhanh trong tình huống khẩn cấp vẫn là hành động hợp lý.',
    },
    {
      q: 'Sự kiện nào khai sinh tên gọi chính thức "Artificial Intelligence"?',
      options: [
        'Bài báo của Alan Turing (1950)',
        'Hội thảo Dartmouth (1956) do John McCarthy tổ chức',
        'Cuốn Perceptrons (1969)',
        'Deep Blue thắng Kasparov (1997)',
      ],
      answer: 1,
      explain: 'Hội thảo Dartmouth hè 1956 là cột mốc khai sinh ngành AI với cái tên do John McCarthy đề xuất.',
    },
    {
      q: 'Điều gì khiến nghiên cứu mạng nơ-ron bị chững lại mạnh vào cuối thập niên 1960?',
      options: [
        'Sách Perceptrons (Minsky & Papert, 1969) chỉ ra perceptron 1 lớp không học được phép XOR',
        'Máy tính chưa có màn hình màu',
        'Sự ra đời của Deep Blue',
        'Chi phí điện năng quá cao',
      ],
      answer: 0,
      explain: 'Minsky & Papert chỉ ra giới hạn biểu diễn của perceptron đơn giản (không tách tuyến tính được XOR).',
    },
    {
      q: 'Hệ chuyên gia y khoa MYCIN xử lý sự không chắc chắn bằng cơ chế nào?',
      options: [
        'Tìm kiếm theo chiều rộng BFS',
        'Hệ số chắc chắn (Certainty factors)',
        'Bảng tra cứu khổng lồ',
        'Hàm Manhattan',
      ],
      answer: 1,
      explain: 'MYCIN (~450 luật chẩn đoán nhiễm trùng máu) dùng Certainty factors để gắn độ tin cậy cho luật.',
    },
    {
      q: 'Ẩn dụ "Artificial Flight" (anh em nhà Wright chế tạo máy bay) trong AIMA dùng để nhấn mạnh điều gì?',
      options: [
        'AI phải cố gắng bắt chước giống hệt con người để vượt qua Turing Test',
        'Kỹ thuật thành công nhờ nắm nguyên lý khoa học nền tảng (Rational Agent) thay vì bắt chước sinh học mù quáng',
        'Máy tính cần có cánh vật lý',
        'Không thể xây dựng máy thông minh',
      ],
      answer: 1,
      explain: 'Hàng không thành công khi ngừng làm chim máy vỗ cánh mà học khí động lực học; AI cũng vậy [tr. 32].',
    },
    {
      q: 'Thuật toán Back-propagation thực chất được phát hiện lần đầu tiên vào năm nào?',
      options: [
        '1969 (Bryson & Ho), sau đó được tái phát minh giữa thập niên 1980',
        '2012 (AlexNet)',
        '1943 (McCulloch & Pitts)',
        '1997 (Deep Blue)',
      ],
      answer: 0,
      explain: 'Bẫy lịch sử trong sách AIMA [tr. 50, 54]: Bryson & Ho đã tìm ra từ năm 1969, cùng năm sách Perceptrons xuất bản!',
    },
  ],

  ch2: [
    {
      q: 'Công thức chuẩn mô tả cấu tạo của một Tác tử (Agent) là gì?',
      options: [
        'Agent = Sensors + Actuators',
        'Agent = Architecture + Program',
        'Agent = Goal + Utility',
        'Agent = State + Heuristic',
      ],
      answer: 1,
      explain: 'Agent = Architecture (phần cứng/nền tảng chạy) + Program (chương trình cài đặt hàm tác tử).',
    },
    {
      q: 'Sự khác nhau cốt lõi giữa Agent function và Agent program là gì?',
      options: [
        'Agent function nhận cả chuỗi lịch sử (percept sequence); Agent program mỗi bước chỉ nhận percept hiện tại',
        'Agent program nhận toàn bộ lịch sử; Agent function chỉ nhận 1 percept',
        'Hai khái niệm hoàn toàn giống nhau',
        'Agent function là code Python còn Agent program là bảng toán học',
      ],
      answer: 0,
      explain: 'Agent function f: P* → A là mô tả toán học trừu tượng; muốn dùng lịch sử, Agent program phải tự lưu trạng thái.',
    },
    {
      q: 'Yếu tố nào KHÔNG nằm trong 4 yếu tố quyết định tính hợp lý (Rationality)?',
      options: [
        'Thước đo hiệu năng (Performance measure)',
        'Tri thức sẵn có về môi trường (Prior knowledge)',
        'Biết trước chắc chắn tương lai (Omniscience)',
        'Chuỗi tri giác đến thời điểm hiện tại (Percept sequence)',
      ],
      answer: 2,
      explain: 'Hợp lý (Rationality) ≠ Toàn tri (Omniscience). Agent chỉ tối đa hóa hiệu năng kỳ vọng dựa trên thông tin nó có.',
    },
    {
      q: 'Điền vào chỗ trống: "Tính hợp lý tối đa hóa ___, còn sự hoàn hảo (Perfection) tối đa hóa ___."',
      options: [
        'hiệu năng thực tế ; hiệu năng kỳ vọng',
        'hiệu năng kỳ vọng ; hiệu năng thực tế',
        'bộ nhớ ; thời gian',
        'số luật ; số trạng thái',
      ],
      answer: 1,
      explain: 'Rationality tối đa hóa expected performance (kỳ vọng), còn perfection tối đa hóa actual performance (thực tế).',
    },
    {
      q: 'Tại sao chấm điểm robot hút bụi bằng "lượng bụi hút được" lại là một thước đo hiệu năng (Performance measure) tồi?',
      options: [
        'Vì cảm biến không cân được bụi',
        'Vì robot hợp lý sẽ hút bụi xong rồi đổ ngược ra sàn để hút lại kiếm điểm',
        'Vì robot sẽ không bao giờ di chuyển',
        'Vì bụi không thuộc môi trường',
      ],
      answer: 1,
      explain: 'Nguyên tắc thiết kế: chấm điểm theo trạng thái mong muốn của môi trường (số ô sạch), không theo hành vi trung gian.',
    },
    {
      q: 'Trong PEAS của Taxi tự lái, "chân phanh, vô-lăng, xi-nhan" thuộc thành phần nào?',
      options: ['Performance (P)', 'Environment (E)', 'Actuators (A)', 'Sensors (S)'],
      answer: 2,
      explain: 'Vô-lăng, ga, phanh là bộ phận tác động lên xe/môi trường → Actuators. Camera, GPS là Sensors.',
    },
    {
      q: 'Cờ vua có đồng hồ bấm giờ (Chess with a clock) thuộc loại môi trường nào về mặt thời gian?',
      options: ['Static (Tĩnh)', 'Dynamic (Động)', 'Semidynamic (Bán động)', 'Continuous (Liên tục)'],
      answer: 2,
      explain: 'Bàn cờ không tự đổi trong lúc suy nghĩ, nhưng đồng hồ chạy làm thay đổi điểm hiệu năng → Semidynamic.',
    },
    {
      q: 'Phân loại sản phẩm lỗi trên dây chuyền (mỗi ảnh chấm độc lập) là môi trường:',
      options: ['Sequential', 'Episodic', 'Multiagent', 'Strategic'],
      answer: 1,
      explain: 'Mỗi lượt phân loại độc lập, không ảnh hưởng tới các sản phẩm sau → Episodic.',
    },
    {
      q: 'Môi trường nào trong Figure 2.6 hội tụ cả 6 tính chất "khó nhất"?',
      options: ['Crossword puzzle', 'Poker', 'Taxi driving', 'Backgammon'],
      answer: 2,
      explain: 'Taxi driving: Partially observable, Stochastic, Sequential, Dynamic, Continuous, Multiagent.',
    },
    {
      q: 'Simple reflex agent (phản xạ đơn giản) gặp sự cố gì nếu máy hút bụi bị hỏng cảm biến vị trí?',
      options: [
        'Bị kẹt trong vòng lặp vô hạn (vì không có trí nhớ)',
        'Tự động học ra bản đồ',
        'Luôn dọn sạch tối ưu trong 2 bước',
        'Tự chuyển sang Goal-based agent',
      ],
      answer: 0,
      explain: 'Simple reflex không có bộ nhớ nên sẽ lặp mãi 1 hành động; phải dùng randomization hoặc thêm internal state.',
    },
    {
      q: 'Model-based reflex agent cần 2 loại kiến thức nào để cập nhật trạng thái nội tại?',
      options: [
        'Mục tiêu và hàm tiện ích',
        'Thế giới tự tiến triển thế nào & Hành động của agent tác động lên thế giới thế nào',
        'Chỉ cần luật IF–THEN và bảng tra',
        'Chỉ cần cảm biến hiện tại',
      ],
      answer: 1,
      explain: 'Mô hình thế giới (Model) = How the world evolves + What my actions do.',
    },
    {
      q: 'Trong Learning Agent, bộ phận nào gợi ý các hành động mới lạ để khám phá kinh nghiệm mới?',
      options: ['Performance element', 'Critic', 'Learning element', 'Problem generator'],
      answer: 3,
      explain: 'Problem generator đề xuất hành động thăm dò (exploration); còn Critic đánh giá hiệu năng so với chuẩn cố định.',
    },
    {
      q: 'Tại sao Table-Driven Agent (dùng bảng tra cứu Σ |P|^t) thất bại trong thực tế?',
      options: [
        'Vì bảng tra chọn sai hành động so với Agent Function',
        'Vì kích thước bảng bùng nổ hàm mũ (vượt quá khả năng lưu trữ, thời gian thiết kế và khả năng học)',
        'Vì nó không nhận được Percept',
        'Vì nó chỉ chạy được trên môi trường ngẫu nhiên',
      ],
      answer: 1,
      explain: 'Về mặt lý thuyết bảng vẫn thực hiện đúng Agent Function, nhưng kích thước quá khổng lồ (cờ vua ≥ 10^150 dòng) [tr. 74].',
    },
    {
      q: 'Khi nào ta BẮT BUỘC cần Utility-Based Agent thay vì chỉ dùng Goal-Based Agent?',
      options: [
        'Khi chỉ có duy nhất 1 đường đi chắc chắn tới đích',
        'Khi có các mục tiêu xung đột nhau (nhanh vs an toàn) hoặc môi trường bất định cần cân xác suất (Expected Utility)',
        'Khi môi trường tĩnh và quan sát đầy đủ',
        'Khi không có cảm biến',
      ],
      answer: 1,
      explain: 'Goal chỉ phân biệt nhị phân (đạt/không đạt); Utility cho số thực để cân bằng đánh đổi và tối đa hóa Expected Utility [tr. 80].',
    },
    {
      q: 'Trong Learning Agent, tiêu chuẩn đánh giá (Performance standard) của bộ phận Critic phải đặt ở đâu?',
      options: [
        'Cho phép Agent tự chỉnh sửa tiêu chuẩn để luôn đạt điểm tối đa',
        'Cố định và nằm BÊN NGOÀI Agent để Agent không tự sửa chuẩn khớp với hành vi của mình',
        'Nằm bên trong Actuator',
        'Không cần tiêu chuẩn nào cả',
      ],
      answer: 1,
      explain: 'AIMA [tr. 81]: Performance standard phải cố định bên ngoài, nếu không agent sẽ sửa chuẩn để tự khen mình!',
    },
  ],

  ch3: [
    {
      q: 'Một bài toán tìm kiếm chuẩn trong Chương 3 được định nghĩa bởi bao nhiêu thành phần cốt lõi?',
      options: [
        '2 thành phần: Trạng thái đầu và Đích',
        '4 thành phần: Initial state, Successor function (Actions/Result), Goal test, Path cost',
        '6 thành phần của PEAS',
        'Chỉ cần hàm heuristic h(n)',
      ],
      answer: 1,
      explain: 'AIMA 2nd mục 3.1 định nghĩa bài toán gồm: Initial state, Successor function, Goal test, và Path cost.',
    },
    {
      q: 'Sự khác nhau giữa State (trạng thái) và Search Node (nút tìm kiếm) là gì?',
      options: [
        'Giống hệt nhau, chỉ khác tên gọi',
        'State là cấu hình của thế giới; Node là cấu trúc dữ liệu (state, parent, action, g, depth) — nhiều node có thể cùng 1 state',
        'Node thuộc định nghĩa bài toán; State thuộc thuật toán',
        'Mỗi state chỉ xuất hiện tối đa 1 lần trên cây tìm kiếm',
      ],
      answer: 1,
      explain: 'Hai đường đi khác nhau tới cùng một thành phố tạo ra 2 Node khác nhau nhưng có chung 1 State.',
    },
    {
      q: 'Cấu trúc dữ liệu của Frontier (Fringe) trong BFS và DFS lần lượt là:',
      options: [
        'BFS: LIFO Stack · DFS: FIFO Queue',
        'BFS: FIFO Queue · DFS: LIFO Stack',
        'Cả hai đều dùng Priority Queue',
        'BFS: Heap · DFS: Hash Table',
      ],
      answer: 1,
      explain: 'BFS mở rộng theo từng tầng (nông nhất trước → FIFO Queue); DFS đi sâu nhất trước (LIFO Stack).',
    },
    {
      q: 'BFS đảm bảo tối ưu (Optimal) trong điều kiện nào?',
      options: [
        'Luôn tối ưu với mọi trọng số cạnh',
        'Khi mọi bước đi có chi phí bằng nhau (hoặc hàm không giảm theo độ sâu)',
        'Khi đồ thị không có đích',
        'Không bao giờ tối ưu',
      ],
      answer: 1,
      explain: 'BFS tìm đường ít bước nhất (nông nhất), chỉ bằng chi phí rẻ nhất khi mỗi bước tốn chi phí như nhau.',
    },
    {
      q: 'Nhược điểm chí mạng nhất của BFS trên bài toán lớn là gì?',
      options: [
        'Không đầy đủ (Not complete)',
        'Độ phức tạp bộ nhớ tăng theo hàm mũ O(b^d)',
        'Không chạy được trên đồ thị vô hướng',
        'Luôn đi vào vòng lặp vô hạn',
      ],
      answer: 1,
      explain: 'Với b=10, d=12, BFS tốn hàng terabyte RAM vì phải giữ toàn bộ các nút ở tầng sâu nhất trong bộ nhớ.',
    },
    {
      q: 'UCS (Uniform-Cost Search) phải kiểm tra điều kiện đích (Goal test) vào lúc nào để đảm bảo tối ưu?',
      options: [
        'Ngay khi sinh ra nút con',
        'Khi lấy (pop) nút ra khỏi Priority Queue để mở rộng',
        'Trước khi đưa vào Frontier',
        'Kiểm tra lúc nào cũng như nhau',
      ],
      answer: 1,
      explain: 'Nếu kiểm tra lúc sinh nút, ta có thể dừng sớm ở một đường đi tới đích đắt hơn đường sẽ được mở rộng sau.',
    },
    {
      q: 'Nếu mọi cạnh đều có chi phí bằng 1, UCS sẽ hành xử tương đương với thuật toán nào?',
      options: ['DFS', 'BFS', 'DLS', 'Hill Climbing'],
      answer: 1,
      explain: 'Khi mọi step cost = 1 thì g(n) = depth(n), nên chọn g nhỏ nhất cũng chính là chọn nông nhất (BFS).',
    },
    {
      q: 'Độ phức tạp bộ nhớ (Space complexity) của DFS và IDS lần lượt là:',
      options: [
        'DFS: O(b^m) · IDS: O(b^d)',
        'DFS: O(bm) · IDS: O(bd)',
        'DFS: O(b^d) · IDS: O(b^{d/2})',
        'Cả hai đều O(1)',
      ],
      answer: 1,
      explain: 'Cả DFS và IDS chỉ cần giữ một nhánh từ gốc đến nút hiện tại và các nút anh em chưa xét → bộ nhớ tuyến tính!',
    },
    {
      q: 'Tại sao IDS (Iterative Deepening Search) là lựa chọn ưu tiên cho tìm kiếm mù khi không gian lớn và chưa biết độ sâu đích?',
      options: [
        'Vì nó không bao giờ sinh lại nút cũ',
        'Vì nó kết hợp tính Đầy đủ & Tối ưu (chi phí đều) của BFS với bộ nhớ cực thấp O(bd) của DFS',
        'Vì độ phức tạp thời gian của nó là O(d)',
        'Vì nó dùng hàm heuristic',
      ],
      answer: 1,
      explain: 'Phần lớn nút nằm ở tầng sâu nhất nên việc lặp lại các tầng trên chỉ tăng tổng số nút khoảng ~11% (khi b=10).',
    },
    {
      q: 'Bidirectional Search (tìm kiếm 2 chiều) giảm độ phức tạp từ O(b^d) xuống bao nhiêu?',
      options: ['O(b·d)', 'O(b^{d/2})', 'O(d^2)', 'O(log b)'],
      answer: 1,
      explain: 'Hai nửa cây độ sâu d/2 gặp nhau ở giữa: b^{d/2} + b^{d/2} nhỏ hơn b^d rất nhiều.',
    },
    {
      q: 'Điểm khác nhau giữa Tree Search và Graph Search là gì?',
      options: [
        'Graph Search duy trì tập Closed/Explored để tránh mở rộng lặp lại cùng một trạng thái',
        'Tree Search luôn nhanh hơn Graph Search',
        'Graph Search không dùng Frontier',
        'Tree Search chỉ dùng cho BFS',
      ],
      answer: 0,
      explain: 'Không gian trạng thái có chu trình (như bản đồ Romania Arad ↔ Sibiu) sẽ làm Tree Search lặp vô hạn nếu không kiểm tra trạng thái lặp.',
    },
    {
      q: 'Trong bài toán 8-puzzle, tổng số hoán vị là 9! = 362.880, nhưng có bao nhiêu trạng thái thực sự đạt tới được từ 1 trạng thái đầu?',
      options: ['Tất cả 362.880', 'Một nửa: 9!/2 = 181.440', '8! = 40.320', '9² = 81'],
      answer: 1,
      explain: 'Tính chẵn lẻ số nghịch thế (parity of inversions) chia không gian 8-puzzle thành 2 tập rời nhau bằng nhau.',
    },
  ],

  ch4: [
    {
      q: 'Hàm đánh giá f(n) của Greedy Best-First Search và A* lần lượt là:',
      options: [
        'Greedy: f(n) = g(n) · A*: f(n) = h(n)',
        'Greedy: f(n) = h(n) · A*: f(n) = g(n) + h(n)',
        'Greedy: f(n) = g(n) + h(n) · A*: f(n) = h(n)',
        'Cả hai đều dùng f(n) = g(n) + h(n)',
      ],
      answer: 1,
      explain: 'Greedy chỉ nhìn ước lượng tương lai h(n); A* cân bằng cả chi phí đã trả g(n) lẫn ước lượng còn lại h(n).',
    },
    {
      q: 'Trên bản đồ Romania (Arad → Bucharest), Greedy Best-First tìm ra đường có chi phí 450 km (qua Fagaras), trong khi A* tìm ra đường tối ưu bao nhiêu km?',
      options: ['366 km', '418 km (Arad → Sibiu → Rimnicu Vilcea → Pitesti → Bucharest)', '450 km', '500 km'],
      answer: 1,
      explain: 'Greedy bị "lóa mắt" vì h(Fagaras)=176 < h(Rimnicu Vilcea)=193 mà quên tính cạnh Fagaras–Bucharest dài 211 km!',
    },
    {
      q: 'Heuristic h(n) được gọi là Admissible (chấp nhận được) khi nào?',
      options: [
        'h(n) ≥ h*(n) với mọi n',
        'h(n) ≤ h*(n) với mọi n (không bao giờ ước lượng quá chi phí thật tới đích)',
        'h(n) luôn lớn hơn g(n)',
        'h(n) = 1 với mọi nút đích',
      ],
      answer: 1,
      explain: 'Admissible = "lạc quan": h(n) không bao giờ vượt quá chi phí đường ngắn nhất thực tế h*(n), và h(goal)=0.',
    },
    {
      q: 'Điều kiện Consistency (nhất quán / đơn điệu) của heuristic là gì?',
      options: [
        'h(n) ≤ c(n, a, n\') + h(n\') (bất đẳng thức tam giác)',
        'h(n) ≥ c(n, a, n\') + h(n\')',
        'h(n) = g(n)',
        'h(n) luôn giảm dần về 0',
      ],
      answer: 0,
      explain: 'Consistency đảm bảo f(n) không bao giờ giảm dọc theo bất kỳ đường đi nào, và giúp Graph-Search A* đạt tối ưu.',
    },
    {
      q: 'Quan hệ đúng giữa Consistent và Admissible là:',
      options: [
        'Mọi heuristic Admissible đều Consistent',
        'Mọi heuristic Consistent đều Admissible (chiều ngược lại không chắc đúng)',
        'Hai khái niệm không liên quan nhau',
        'Admissible mạnh hơn Consistent',
      ],
      answer: 1,
      explain: 'Consistent ⇒ Admissible (quy nạp từ đích về). Có những heuristic admissible nhưng không consistent.',
    },
    {
      q: 'Nếu hàm heuristic bị "overestimate" (h(n) > h*(n) ở một số nút), hậu quả gì có thể xảy ra với A*?',
      options: [
        'A* vẫn luôn đảm bảo tối ưu',
        'A* có thể bỏ qua đường đi tối ưu và trả về lời giải đắt hơn',
        'A* biến thành BFS',
        'A* không chạy được',
      ],
      answer: 1,
      explain: 'Nếu h đánh giá quá cao các nút trên đường tối ưu, f của chúng bị đội lên cao hơn đường tệ hơn nên A* chọn nhầm.',
    },
    {
      q: 'Trong 8-puzzle, giữa h₁ (số ô sai vị trí) và h₂ (tổng khoảng cách Manhattan), nhận định nào đúng?',
      options: [
        'h₁ trội hơn h₂ (h₁ ≥ h₂)',
        'h₂ trội hơn h₁ (h₂ ≥ h₁ với mọi trạng thái), nên A* dùng h₂ mở rộng ít nút hơn hoặc bằng h₁',
        'h₂ không admissible',
        'Cả hai mở rộng số nút hệt nhau',
      ],
      answer: 1,
      explain: 'Mỗi ô sai vị trí cần ít nhất 1 bước để về đích, còn Manhattan đếm đúng tổng số bước ngang + dọc nên h₂ ≥ h₁.',
    },
    {
      q: 'Cách phổ biến nhất để tạo ra một heuristic admissible tốt (như h₁, h₂) là gì?',
      options: [
        'Thêm nhiều ràng buộc hơn vào bài toán',
        'Nới lỏng bài toán (Relaxed problem) — bỏ bớt ràng buộc rồi lấy chi phí tối ưu của bài toán dễ hơn',
        'Chọn số ngẫu nhiên',
        'Nhân h với 2',
      ],
      answer: 1,
      explain: 'Chi phí tối ưu của bài toán nới lỏng luôn ≤ chi phí tối ưu bài toán gốc, nên tự động admissible!',
    },
    {
      q: 'Khi đặt h(n) = 0 với mọi n, thuật toán A* trở thành thuật toán nào?',
      options: ['Greedy Best-First', 'UCS (Uniform-Cost Search)', 'DFS', 'Hill Climbing'],
      answer: 1,
      explain: 'Khi h(n) = 0 thì f(n) = g(n) + 0 = g(n), chính là UCS.',
    },
    {
      q: 'Local Search (Tìm kiếm cục bộ) khác với Path Search (BFS/A*) ở điểm nào?',
      options: [
        'Local Search quan tâm chất lượng trạng thái cuối cùng, không cần lưu đường đi, tốn cực ít bộ nhớ O(1)',
        'Local Search luôn tìm được đường đi ngắn nhất từ gốc',
        'Local Search tốn bộ nhớ O(b^d)',
        'Local Search chỉ dùng cho đồ thị nhỏ',
      ],
      answer: 0,
      explain: 'Local Search phù hợp bài toán tối ưu hóa (như 8-queens, xếp lịch) khi chỉ cần cấu hình đích tốt.',
    },
    {
      q: 'Hill Climbing (Leo đồi) thường bị kẹt ở những địa hình nào?',
      options: [
        'Chỉ ở Global Maximum',
        'Local maximum (đỉnh cục bộ), Plateau (cao nguyên phẳng), và Ridge (sườn dốc hẹp)',
        'Chỉ ở trạng thái ban đầu',
        'Không bao giờ bị kẹt',
      ],
      answer: 1,
      explain: 'Hill Climbing chỉ đi lên nên gặp đỉnh cục bộ hoặc vùng phẳng không có hàng xóm tốt hơn là dừng ngay.',
    },
    {
      q: 'Trong Simulated Annealing (Tôi luyện mô phỏng), khi nhiệt độ T đang CAO thì điều gì xảy ra?',
      options: [
        'Xác suất chấp nhận bước xấu e^{Δ/T} cao → thuật toán khám phá rộng để thoát khỏi cực trị cục bộ',
        'Thuật toán chỉ chấp nhận bước tốt hơn',
        'Thuật toán dừng ngay lập tức',
        'Nhiệt độ T không ảnh hưởng tới xác suất',
      ],
      answer: 0,
      explain: 'Khi T cao, e^{Δ/T} gần 1 (dễ nhảy khỏi bẫy local max); khi T giảm dần về 0, thuật toán hội tụ như Hill Climbing.',
    },
  ],
};

export const QUIZZES = Object.fromEntries(
  Object.keys(BASE_QUIZZES).map((k) => [k, [...BASE_QUIZZES[k], ...(QUIZZES_CALC[k] || [])]])
);
