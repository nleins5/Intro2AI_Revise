// Real AIMA 2nd ed. Figure 3.2 (Romania map) & Figure 4.1 (h_SLD to Bucharest)
export const ROMANIA_CITIES = {
  Oradea: { x: 148, y: 46, h: 380 },
  Zerind: { x: 118, y: 98, h: 374 },
  Arad: { x: 92, y: 158, h: 366 },
  Timisoara: { x: 96, y: 266, h: 329 },
  Lugoj: { x: 184, y: 306, h: 244 },
  Mehadia: { x: 192, y: 368, h: 241 },
  Drobeta: { x: 184, y: 430, h: 242 },
  Craiova: { x: 314, y: 444, h: 160 },
  Sibiu: { x: 256, y: 204, h: 253 },
  RimnicuVilcea: { x: 294, y: 284, h: 193, label: 'Rimnicu Vilcea' },
  Fagaras: { x: 392, y: 214, h: 176 },
  Pitesti: { x: 408, y: 342, h: 100 },
  Bucharest: { x: 522, y: 392, h: 0 },
  Giurgiu: { x: 486, y: 464, h: 77 },
  Urziceni: { x: 604, y: 362, h: 80 },
  Hirsova: { x: 696, y: 362, h: 151 },
  Eforie: { x: 726, y: 432, h: 161 },
  Vaslui: { x: 662, y: 236, h: 199 },
  Iasi: { x: 616, y: 150, h: 226 },
  Neamt: { x: 530, y: 108, h: 234 },
};

export const ROMANIA_EDGES = [
  ['Oradea', 'Zerind', 71],
  ['Oradea', 'Sibiu', 151],
  ['Zerind', 'Arad', 75],
  ['Arad', 'Sibiu', 140],
  ['Arad', 'Timisoara', 118],
  ['Timisoara', 'Lugoj', 111],
  ['Lugoj', 'Mehadia', 70],
  ['Mehadia', 'Drobeta', 75],
  ['Drobeta', 'Craiova', 120],
  ['Craiova', 'RimnicuVilcea', 146],
  ['Craiova', 'Pitesti', 138],
  ['Sibiu', 'Fagaras', 99],
  ['Sibiu', 'RimnicuVilcea', 80],
  ['RimnicuVilcea', 'Pitesti', 97],
  ['Fagaras', 'Bucharest', 211],
  ['Pitesti', 'Bucharest', 101],
  ['Bucharest', 'Giurgiu', 90],
  ['Bucharest', 'Urziceni', 85],
  ['Urziceni', 'Hirsova', 98],
  ['Urziceni', 'Vaslui', 142],
  ['Hirsova', 'Eforie', 86],
  ['Vaslui', 'Iasi', 92],
  ['Iasi', 'Neamt', 87],
];

export const ROMANIA_ADJ = (() => {
  const adj = {};
  for (const c of Object.keys(ROMANIA_CITIES)) adj[c] = [];
  for (const [u, v, cost] of ROMANIA_EDGES) {
    adj[u].push({ to: v, cost });
    adj[v].push({ to: u, cost });
  }
  for (const c of Object.keys(adj)) {
    adj[c].sort((a, b) => a.to.localeCompare(b.to));
  }
  return adj;
})();

export function cityLabel(id) {
  return ROMANIA_CITIES[id]?.label || id;
}

// Compute heuristic h(city -> goal): exact AIMA Table 4.1 when goal is Bucharest,
// otherwise scaled Euclidean distance on the map (guaranteed admissible).
export function getHeuristic(city, goal, customOverrides = {}) {
  if (city === goal) return 0;
  if (customOverrides[city] !== undefined) return customOverrides[city];
  if (goal === 'Bucharest') return ROMANIA_CITIES[city].h;
  const a = ROMANIA_CITIES[city];
  const b = ROMANIA_CITIES[goal];
  const dist = Math.hypot(a.x - b.x, a.y - b.y);
  return Math.round(dist * 0.72);
}

/**
 * Generate full step-by-step trace for Uninformed & Informed search on Romania.
 * algo: 'BFS' | 'DFS' | 'UCS' | 'DLS' | 'IDS' | 'GREEDY' | 'ASTAR'
 */
export function runRomaniaSearch({
  algo,
  start = 'Arad',
  goal = 'Bucharest',
  depthLimit = 3,
  graphSearch = true,
  heuristicOverrides = {},
}) {
  const steps = [];
  let maxFrontier = 1;
  let totalExpanded = 0;

  const snapFrontier = (arr) =>
    arr.map((n) => ({
      city: n.city,
      g: n.g,
      h: n.h,
      f: n.f,
      depth: n.depth,
      path: n.path,
    }));

  const runSinglePass = (limit, iterLabel = null) => {
    const h0 = getHeuristic(start, goal, heuristicOverrides);
    const root = {
      city: start,
      g: 0,
      h: h0,
      f: algo === 'GREEDY' ? h0 : algo === 'ASTAR' ? h0 : 0,
      depth: 0,
      path: [start],
    };

    const frontier = [root];
    const explored = new Set();
    let cutoffOccurred = false;

    steps.push({
      iteration: iterLabel,
      current: null,
      frontier: snapFrontier(frontier),
      explored: Array.from(explored),
      solution: null,
      expandedCount: totalExpanded,
      maxFrontier,
      note: iterLabel
        ? `Bắt đầu vòng lặp ${iterLabel}: đưa điểm xuất phát ${cityLabel(start)} vào Frontier.`
        : `Khởi tạo: đưa ${cityLabel(start)} (g=0, h=${h0}) vào Frontier.`,
    });

    let guard = 0;
    while (frontier.length > 0 && guard < 180) {
      guard++;
      maxFrontier = Math.max(maxFrontier, frontier.length);

      let node;
      if (algo === 'BFS') {
        node = frontier.shift(); // FIFO Queue
      } else if (algo === 'DFS' || algo === 'DLS' || algo === 'IDS') {
        node = frontier.pop(); // LIFO Stack
      } else if (algo === 'UCS') {
        frontier.sort((a, b) => a.g - b.g || a.city.localeCompare(b.city));
        node = frontier.shift();
      } else if (algo === 'GREEDY') {
        frontier.sort((a, b) => a.h - b.h || a.city.localeCompare(b.city));
        node = frontier.shift();
      } else if (algo === 'ASTAR') {
        frontier.sort((a, b) => a.f - b.f || a.h - b.h || a.city.localeCompare(b.city));
        node = frontier.shift();
      }

      if (graphSearch && explored.has(node.city)) {
        continue;
      }

      // Goal test at expansion (crucial for UCS & A* optimality!)
      if (node.city === goal) {
        steps.push({
          iteration: iterLabel,
          current: node.city,
          frontier: snapFrontier(frontier),
          explored: Array.from(explored),
          solution: node.path,
          solutionCost: node.g,
          expandedCount: totalExpanded,
          maxFrontier,
          note: `ĐẠT ĐÍCH ${cityLabel(goal)}! Chi phí đường đi g = ${node.g} km (${node.path.map(cityLabel).join(' → ')}).`,
        });
        return { found: true, cutoff: false };
      }

      explored.add(node.city);
      totalExpanded++;

      // Depth limit check
      if ((algo === 'DLS' || algo === 'IDS') && node.depth >= limit) {
        cutoffOccurred = true;
        steps.push({
          iteration: iterLabel,
          current: node.city,
          frontier: snapFrontier(frontier),
          explored: Array.from(explored),
          solution: null,
          expandedCount: totalExpanded,
          maxFrontier,
          note: `Mở rộng ${cityLabel(node.city)} ở độ sâu d=${node.depth} = giới hạn L=${limit} → Dừng nhánh này (Cutoff).`,
        });
        continue;
      }

      const neighbors = ROMANIA_ADJ[node.city] || [];
      const addedNames = [];
      // For DFS/DLS/IDS push in reverse alphabetical order so stack pops alphabetically
      const ordered = algo === 'DFS' || algo === 'DLS' || algo === 'IDS' ? [...neighbors].reverse() : neighbors;

      for (const { to, cost } of ordered) {
        if (graphSearch && explored.has(to)) continue;
        // Avoid trivial immediate parent cycle even in tree search
        if (!graphSearch && node.path.length >= 2 && node.path[node.path.length - 2] === to) continue;

        const g = node.g + cost;
        const h = getHeuristic(to, goal, heuristicOverrides);
        const f = algo === 'GREEDY' ? h : algo === 'ASTAR' ? g + h : g;
        const child = {
          city: to,
          g,
          h,
          f,
          depth: node.depth + 1,
          path: [...node.path, to],
        };

        if (algo === 'BFS' && graphSearch) {
          if (frontier.some((x) => x.city === to)) continue;
        }
        if ((algo === 'UCS' || algo === 'ASTAR') && graphSearch) {
          const existingIdx = frontier.findIndex((x) => x.city === to);
          if (existingIdx !== -1) {
            const old = frontier[existingIdx];
            const better = algo === 'UCS' ? g < old.g : f < old.f;
            if (better) {
              frontier[existingIdx] = child;
              addedNames.push(`${cityLabel(to)} (cập nhật ${algo === 'UCS' ? `g=${g}` : `f=${f}`})`);
            }
            continue;
          }
        }
        if (algo === 'GREEDY' && graphSearch) {
          if (frontier.some((x) => x.city === to)) continue;
        }

        frontier.push(child);
        addedNames.push(
          algo === 'ASTAR'
            ? `${cityLabel(to)} (g=${g}+h=${h}=f:${f})`
            : algo === 'GREEDY'
            ? `${cityLabel(to)} (h=${h})`
            : algo === 'UCS'
            ? `${cityLabel(to)} (g=${g})`
            : `${cityLabel(to)} (d=${child.depth})`
        );
      }

      maxFrontier = Math.max(maxFrontier, frontier.length);

      const scoreTag =
        algo === 'ASTAR'
          ? `f=${node.f} (g=${node.g} + h=${node.h})`
          : algo === 'GREEDY'
          ? `h=${node.h}`
          : algo === 'UCS'
          ? `g=${node.g}`
          : `độ sâu d=${node.depth}`;

      steps.push({
        iteration: iterLabel,
        current: node.city,
        frontier: snapFrontier(frontier),
        explored: Array.from(explored),
        solution: null,
        expandedCount: totalExpanded,
        maxFrontier,
        note: `Chọn mở rộng ${cityLabel(node.city)} [${scoreTag}]. ${
          addedNames.length > 0
            ? `Thêm vào Frontier: ${addedNames.join(', ')}.`
            : 'Không sinh thêm đỉnh mới hợp lệ.'
        }`,
      });
    }

    return { found: false, cutoff: cutoffOccurred };
  };

  if (algo === 'IDS') {
    for (let L = 0; L <= 8; L++) {
      const res = runSinglePass(L, `Giới hạn L = ${L}`);
      if (res.found) break;
      if (!res.cutoff) break;
    }
  } else {
    const res = runSinglePass(algo === 'DLS' ? depthLimit : Infinity);
    if (!res.found) {
      steps.push({
        iteration: null,
        current: null,
        frontier: [],
        explored: steps[steps.length - 1]?.explored || [],
        solution: null,
        expandedCount: totalExpanded,
        maxFrontier,
        note:
          algo === 'DLS'
            ? `CUTOFF: Không tìm thấy đường tới ${cityLabel(goal)} trong giới hạn độ sâu L = ${depthLimit}. Hãy tăng L để thử lại.`
            : `Không tìm thấy đường đi.`,
      });
    }
  }

  return steps;
}
