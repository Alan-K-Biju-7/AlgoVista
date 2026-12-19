// Test generators for Backtracking and Graphs.

const INF = 2147483647;

// Random connected or disconnected undirected edge list on nodes [base, base+n).
function randomEdges(R, n, count, base = 0) {
  const seen = new Set();
  const edges = [];
  let guard = 0;
  while (edges.length < count && guard < count * 20) {
    guard += 1;
    const a = R.int(0, n - 1); const b = R.int(0, n - 1);
    if (a === b) continue;
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([a + base, b + base]);
  }
  return edges;
}

function randomTreeEdges(R, n, base = 0) {
  const order = R.shuffle(R.array(n, (i) => i));
  return R.array(Math.max(0, n - 1), (i) => [order[i + 1] + base, order[R.int(0, i)] + base]);
}

const boardOf = (R, rows, cols, letters) => R.grid(rows, cols, () => R.pick(letters));

export default {
  // --- Backtracking ----------------------------------------------------------
  subsets: {
    compare: 'unorderedNested',
    gen(R, n) { return [R.distinctInts(Math.min(8, n), -10, 10)]; },
    edges: [[[]], [[5]]],
    perf: false,
  },
  'combination-sum': {
    compare: 'unorderedNested',
    gen(R) { return [R.distinctInts(R.int(1, 5), 2, 12), R.int(1, 24)]; },
    edges: [[[2], 1], [[1], 2]],
    perf: false,
  },
  permutations: {
    compare: 'unordered',
    gen(R, n) { return [R.distinctInts(R.int(1, Math.min(6, Math.max(1, n))), -10, 10)]; },
    edges: [[[1]]],
    perf: false,
  },
  'subsets-ii': {
    compare: 'unorderedNested',
    gen(R, n) { return [R.ints(Math.min(8, n), 0, 3)]; },
    edges: [[[]], [[0]], [[2, 2, 2]]],
    perf: false,
  },
  'combination-sum-ii': {
    compare: 'unorderedNested',
    gen(R, n) { return [R.ints(R.int(1, Math.min(10, Math.max(1, n))), 1, 6), R.int(1, 15)]; },
    edges: [[[1], 2], [[2, 5, 2, 1, 2], 5]],
    perf: false,
  },
  'word-search': {
    gen(R) {
      const board = boardOf(R, R.int(1, 4), R.int(1, 4), ['A', 'B', 'C']);
      return [board, R.string(R.int(1, 5), 'ABC')];
    },
    edges: [[[['a']], 'a'], [[['a', 'b']], 'ba'], [[['a', 'a']], 'aaa']],
    perf: false,
  },
  'palindrome-partitioning': {
    compare: 'unordered',
    gen(R, n) { return [R.string(R.int(1, Math.min(10, Math.max(1, n))), 'ab')]; },
    edges: [['a'], ['aab'], ['aaaa']],
    perf: false,
  },
  'letter-combinations-of-a-phone-number': {
    compare: 'unordered',
    gen(R) { return [R.string(R.int(0, 4), '23456789')]; },
    edges: [[''], ['7'], ['79']],
    perf: false,
  },
  'n-queens': {
    compare: 'unordered',
    gen(R) { return [R.int(1, 7)]; },
    edges: [[1], [2], [3], [4]],
    perf: false,
  },

  // --- Graphs ----------------------------------------------------------------
  'number-of-islands': {
    gen(R, n) { const s = Math.max(1, Math.min(12, n)); return [boardOf(R, R.int(1, s), R.int(1, s), ['0', '1'])]; },
    edges: [[[['0']]], [[['1']]], [[['1', '0', '1']]]],
    perf: { n: 300 },
  },
  'clone-graph': {
    harness: 'graph',
    gen(R, n) {
      // Connected undirected graph on nodes 1..size (a random tree plus extra edges).
      const size = R.int(1, Math.max(1, Math.min(n, 10)));
      const adj = R.array(size, () => new Set());
      const link = ([a, b]) => { adj[a].add(b + 1); adj[b].add(a + 1); };
      randomTreeEdges(R, size).forEach(link);
      randomEdges(R, size, R.int(0, size)).forEach(link);
      return [adj.map((set) => [...set].sort((a, b) => a - b))];
    },
    perf: false,
  },
  'max-area-of-island': {
    gen(R, n) { const s = Math.max(1, Math.min(12, n)); return [R.grid(R.int(1, s), R.int(1, s), () => R.int(0, 1))]; },
    edges: [[[[0]]], [[[1]]]],
    perf: { n: 300 },
  },
  'pacific-atlantic-water-flow': {
    compare: 'unordered',
    gen(R, n) { const s = Math.max(1, Math.min(10, n)); return [R.grid(R.int(1, s), R.int(1, s), () => R.int(0, 5))]; },
    edges: [[[[1]]], [[[2, 1], [1, 2]]]],
    perf: { n: 200 },
  },
  'surrounded-regions': {
    inPlaceArg: 0,
    gen(R, n) { const s = Math.max(1, Math.min(10, n)); return [boardOf(R, R.int(1, s), R.int(1, s), ['X', 'O'])]; },
    edges: [[[['X']]], [[['O']]], [[['O', 'O'], ['O', 'O']]]],
    perf: { n: 200 },
  },
  'rotting-oranges': {
    gen(R, n) { const s = Math.max(1, Math.min(10, n)); return [R.grid(R.int(1, s), R.int(1, s), () => R.pick([0, 1, 1, 2]))]; },
    edges: [[[[0]]], [[[1]]], [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]]],
    perf: { n: 200 },
  },
  'walls-and-gates': {
    inPlaceArg: 0,
    gen(R, n) { const s = Math.max(1, Math.min(10, n)); return [R.grid(R.int(1, s), R.int(1, s), () => R.pick([INF, INF, INF, -1, 0]))]; },
    edges: [[[[-1]]], [[[INF]]], [[[0, INF]]]],
    perf: { n: 200 },
  },
  'course-schedule': {
    gen(R, n) {
      const courses = R.int(1, Math.max(1, Math.min(n, 12)));
      const prereqs = randomEdges(R, courses, R.int(0, courses * 2)).map(([a, b]) => (R.bool(0.85) ? [Math.max(a, b), Math.min(a, b)] : [a, b]));
      return [courses, prereqs];
    },
    edges: [[1, []], [2, [[1, 0], [0, 1]]], [3, [[0, 0]]]],
    perf: { n: 20000 },
  },
  'course-schedule-ii': {
    compare: { validator: 'topologicalOrder' },
    gen(R, n) {
      const courses = R.int(1, Math.max(1, Math.min(n, 12)));
      const prereqs = randomEdges(R, courses, R.int(0, courses * 2)).map(([a, b]) => (R.bool(0.85) ? [Math.max(a, b), Math.min(a, b)] : [a, b]));
      return [courses, prereqs];
    },
    edges: [[1, []], [2, [[0, 1], [1, 0]]], [4, [[1, 0], [2, 0], [3, 1], [3, 2]]]],
    perf: { n: 20000 },
  },
  'redundant-connection': {
    gen(R, n) {
      const size = Math.max(3, Math.min(n, 30));
      const tree = randomTreeEdges(R, size, 1);
      const extra = randomEdges(R, size, 30, 1).find(([a, b]) => !tree.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
      const edges = R.shuffle(tree);
      edges.splice(R.int(0, edges.length), 0, extra || [1, size]);
      return [edges];
    },
    edges: [[[[1, 2], [1, 3], [2, 3]]]],
    perf: false,
  },
  'number-of-connected-components-in-an-undirected-graph': {
    gen(R, n) { const size = Math.max(1, Math.min(n, 30)); return [size, randomEdges(R, size, R.int(0, size))]; },
    edges: [[1, []], [3, []], [2, [[0, 1]]]],
    perf: { n: 50000 },
  },
  'graph-valid-tree': {
    gen(R, n) {
      const size = Math.max(1, Math.min(n, 20));
      if (R.bool()) return [size, R.shuffle(randomTreeEdges(R, size))];
      return [size, randomEdges(R, size, R.int(0, size + 1))];
    },
    edges: [[1, []], [2, []], [2, [[0, 1]]], [4, [[0, 1], [2, 3]]]],
    perf: { n: 50000 },
  },
  'word-ladder': {
    gen(R, n) {
      const len = R.int(2, 3);
      const words = [...new Set(R.array(Math.max(2, Math.min(n * 2, 40)), () => R.string(len, 'abcd')))];
      const begin = R.string(len, 'abcd');
      const end = R.pick(words);
      return [begin, end, R.shuffle(words)];
    },
    edges: [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], ['a', 'c', ['a', 'b', 'c']]],
    perf: false,
  },
  'reconstruct-itinerary': {
    gen(R, n) {
      // Walk a random path from JFK so a valid itinerary always exists.
      const airports = ['JFK', 'ATL', 'SFO', 'LAX', 'MUC', 'SJC'];
      const tickets = [];
      let at = 'JFK';
      for (let i = 0; i < Math.max(1, Math.min(n, 12)); i += 1) {
        const next = R.pick(airports.filter((a) => a !== at));
        tickets.push([at, next]);
        at = next;
      }
      return [R.shuffle(tickets)];
    },
    perf: false,
  },
  'min-cost-to-connect-all-points': {
    gen(R, n) {
      const seen = new Set();
      const points = [];
      while (points.length < Math.max(1, Math.min(n, 40))) {
        const p = [R.int(-100, 100), R.int(-100, 100)];
        if (!seen.has(p.join())) { seen.add(p.join()); points.push(p); }
      }
      return [points];
    },
    edges: [[[[0, 0]]], [[[0, 0], [1, 1]]]],
    perf: { n: 1000 },
  },
  'network-delay-time': {
    gen(R, n) {
      const size = Math.max(1, Math.min(n, 20));
      const times = randomEdges(R, size, R.int(0, size * 3), 1).flatMap(([a, b]) => (R.bool() ? [[a, b, R.int(0, 20)]] : [[b, a, R.int(0, 20)]]));
      return [times, size, R.int(1, size)];
    },
    edges: [[[[1, 2, 1]], 2, 2], [[], 1, 1]],
    perf: false,
  },
  'swim-in-rising-water': {
    gen(R, n) {
      const s = Math.max(1, Math.min(n, 8));
      const values = R.shuffle(R.array(s * s, (i) => i));
      return [R.array(s, (r) => values.slice(r * s, (r + 1) * s))];
    },
    edges: [[[[0]]], [[[0, 2], [1, 3]]]],
    perf: { n: 120 },
  },
  'alien-dictionary': {
    compare: { validator: 'alienOrder' },
    gen(R, n) {
      // Sort random words by a hidden alphabet; sometimes break the order.
      const alphabet = R.shuffle([...'abcde']);
      const rank = Object.fromEntries(alphabet.map((c, i) => [c, i]));
      const words = [...new Set(R.array(Math.max(1, Math.min(n, 10)), () => R.string(R.int(1, 4), 'abcde')))];
      words.sort((a, b) => {
        for (let i = 0; i < Math.min(a.length, b.length); i += 1) if (a[i] !== b[i]) return rank[a[i]] - rank[b[i]];
        return a.length - b.length;
      });
      if (R.bool(0.2) && words.length > 1) words.reverse();
      return [words];
    },
    edges: [[['z', 'x']], [['z', 'x', 'z']], [['abc', 'ab']], [['wrt', 'wrf', 'er', 'ett', 'rftt']]],
    perf: false,
  },
  'cheapest-flights-within-k-stops': {
    gen(R, n) {
      const size = Math.max(2, Math.min(n, 15));
      const flights = randomEdges(R, size, R.int(1, size * 3)).map(([a, b]) => [a, b, R.int(1, 50)]);
      const src = R.int(0, size - 1);
      let dst = R.int(0, size - 1);
      if (dst === src) dst = (src + 1) % size;
      return [size, flights, src, dst, R.int(0, size - 1)];
    },
    edges: [[2, [], 0, 1, 0], [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0]],
    perf: false,
  },
};
