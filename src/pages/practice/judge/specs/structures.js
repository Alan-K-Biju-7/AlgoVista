// Test generators for Binary Search, Linked List, Trees, Tries and Heaps.
// Linked lists are given as arrays of values; trees as level-order arrays
// with nulls (LeetCode style).

const sorted = (list) => [...list].sort((a, b) => a - b);

export default {
  // --- Binary search -------------------------------------------------------
  'binary-search': {
    gen(R, n) {
      const nums = sorted(R.distinctInts(Math.max(1, n), -10000, 10000));
      return [nums, R.bool() ? R.pick(nums) : R.int(-10001, 10001)];
    },
    edges: [[[5], -5], [[2, 5], 5], [[2, 5], 2], [[-1, 0, 3, 5, 9, 12], 13]],
  },
  'search-a-2d-matrix': {
    gen(R, n) {
      const rows = R.int(1, Math.max(1, Math.min(10, n)));
      const cols = R.int(1, Math.max(1, Math.min(10, n)));
      const values = sorted(R.distinctInts(rows * cols, -1000, 1000));
      const matrix = R.array(rows, (r) => values.slice(r * cols, (r + 1) * cols));
      return [matrix, R.bool() ? R.pick(values) : R.int(-1001, 1001)];
    },
    edges: [[[[1]], 2], [[[1, 3]], 3], [[[1], [3]], 3]],
    perf: { n: 300 },
  },
  'koko-eating-bananas': {
    gen(R, n) {
      const piles = R.ints(Math.max(1, Math.min(n, 30)), 1, 1000);
      return [piles, R.int(piles.length, piles.length * 4)];
    },
    edges: [[[1], 1], [[1000000000], 2], [[30, 11, 23, 4, 20], 5]],
    perf: false,
  },
  'find-minimum-in-rotated-sorted-array': {
    gen(R, n) {
      const nums = sorted(R.distinctInts(Math.max(1, n), -5000, 5000));
      const k = R.int(0, nums.length - 1);
      return [[...nums.slice(k), ...nums.slice(0, k)]];
    },
    edges: [[[1]], [[2, 1]], [[1, 2]], [[11, 13, 15, 17]]],
  },
  'search-in-rotated-sorted-array': {
    gen(R, n) {
      const nums = sorted(R.distinctInts(Math.max(1, n), -5000, 5000));
      const k = R.int(0, nums.length - 1);
      const rotated = [...nums.slice(k), ...nums.slice(0, k)];
      return [rotated, R.bool() ? R.pick(rotated) : R.int(-5001, 5001)];
    },
    edges: [[[1], 0], [[1, 3], 3], [[3, 1], 1], [[5, 1, 3], 5]],
  },
  'time-based-key-value-store': {
    gen(R, n) {
      const keys = ['a', 'b', 'foo'];
      const ops = [];
      let time = 0;
      for (let i = 0; i < Math.max(2, n); i += 1) {
        if (R.bool(0.5)) { time += R.int(1, 3); ops.push(['set', R.pick(keys), `v${i}`, time]); }
        else ops.push(['get', R.pick(keys), R.int(0, time + 2)]);
      }
      return [ops];
    },
    perf: { n: 50000 },
  },
  'median-of-two-sorted-arrays': {
    compare: 'float',
    gen(R, n) {
      const a = sorted(R.ints(R.int(0, n), -100, 100));
      const b = sorted(R.ints(a.length === 0 ? R.int(1, n + 1) : R.int(0, n), -100, 100));
      return [a, b];
    },
    edges: [[[], [1]], [[2], []], [[1, 3], [2]], [[1, 2], [3, 4]], [[0, 0], [0, 0]]],
  },

  // --- Linked list ---------------------------------------------------------
  'reverse-linked-list': {
    gen(R, n) { return [R.ints(n, -100, 100)]; },
    edges: [[[]], [[1]], [[1, 2]]],
  },
  'merge-two-sorted-lists': {
    gen(R, n) { return [sorted(R.ints(R.int(0, n), -50, 50)), sorted(R.ints(R.int(0, n), -50, 50))]; },
    edges: [[[], []], [[], [0]], [[5], [1, 2, 4]]],
  },
  'reorder-list': {
    gen(R, n) { return [R.ints(Math.max(1, n), 1, 100)]; },
    edges: [[[1]], [[1, 2]], [[1, 2, 3]]],
  },
  'remove-nth-node-from-end-of-list': {
    gen(R, n) {
      const values = R.ints(Math.max(1, n), 0, 100);
      return [values, R.int(1, values.length)];
    },
    edges: [[[1], 1], [[1, 2], 1], [[1, 2], 2]],
  },
  'copy-list-with-random-pointer': {
    harness: 'randomList',
    gen(R, n) {
      const size = R.int(0, n);
      return [R.array(size, () => [R.int(-100, 100), R.bool(0.3) ? null : R.int(0, size - 1)])];
    },
    edges: [[[]], [[[1, null]]], [[[3, null], [3, 0], [3, null]]]],
  },
  'add-two-numbers': {
    gen(R, n) {
      const digits = (len) => {
        const list = R.ints(Math.max(1, len), 0, 9);
        if (list.length > 1 && list[list.length - 1] === 0) list[list.length - 1] = R.int(1, 9);
        return list;
      };
      return [digits(R.int(1, n)), digits(R.int(1, n))];
    },
    edges: [[[0], [0]], [[9, 9, 9, 9, 9, 9, 9], [9, 9, 9, 9]], [[5], [5]]],
  },
  'linked-list-cycle': {
    gen(R, n) {
      const values = R.ints(R.int(0, n), -100, 100);
      return [values, values.length && R.bool() ? R.int(0, values.length - 1) : -1];
    },
    edges: [[[], -1], [[1], 0], [[1, 2], 0]],
  },
  'find-the-duplicate-number': {
    gen(R, n) {
      // n + 1 values in [1, n]; one value repeats (possibly several times).
      const size = Math.max(1, n);
      const nums = R.shuffle(R.array(size, (i) => i + 1));
      const dup = R.int(1, size);
      const extraCopies = R.int(0, Math.min(3, size - 1));
      for (let i = 0; i < extraCopies; i += 1) {
        const index = nums.findIndex((v) => v !== dup);
        if (index >= 0) nums[index] = dup;
      }
      nums.push(dup);
      return [R.shuffle(nums)];
    },
    edges: [[[1, 1]], [[1, 1, 2]], [[3, 1, 3, 4, 2]], [[3, 3, 3, 3, 3]]],
  },
  'lru-cache': {
    gen(R, n) {
      const capacity = R.int(1, 4);
      const ops = R.array(Math.max(2, n), (i) => (R.bool() ? ['put', R.int(1, 6), i] : ['get', R.int(1, 6)]));
      return [capacity, ...ops];
    },
    perf: { n: 50000 },
  },
  'merge-k-sorted-lists': {
    gen(R, n) { return [R.array(R.int(0, Math.max(1, Math.floor(n / 2))), () => sorted(R.ints(R.int(0, 6), -50, 50)))]; },
    edges: [[[]], [[[]]], [[[], [1]]]],
    perf: { n: 4000 },
  },
  'reverse-nodes-in-k-group': {
    gen(R, n) {
      const values = R.ints(Math.max(1, n), 0, 100);
      return [values, R.int(1, values.length)];
    },
    edges: [[[1], 1], [[1, 2, 3, 4, 5], 1], [[1, 2, 3, 4, 5], 5]],
  },

  // --- Trees ---------------------------------------------------------------
  'invert-binary-tree': { gen(R, n) { return [R.binaryTree(R.int(0, n))]; }, edges: [[[]], [[1]]] },
  'maximum-depth-of-binary-tree': { gen(R, n) { return [R.binaryTree(R.int(0, n))]; }, edges: [[[1, null, 2, null, 3]]] },
  'diameter-of-binary-tree': { gen(R, n) { return [R.binaryTree(R.int(1, n))]; }, edges: [[[1]], [[1, 2]]] },
  'balanced-binary-tree': { gen(R, n) { return [R.binaryTree(R.int(0, n))]; }, edges: [[[]], [[1, 2, 2, 3, null, null, 3, 4, null, null, 4]]] },
  'same-tree': {
    gen(R, n) {
      const p = R.binaryTree(R.int(0, n));
      if (R.bool()) return [p, [...p]];
      const q = [...p];
      if (q.length) q[R.int(0, q.length - 1)] = q.length && R.bool() ? null : R.int(-50, 50);
      while (q.length && q[q.length - 1] === null) q.pop();
      return [p, q];
    },
    edges: [[[], []], [[1], []], [[1, 2], [1, null, 2]]],
  },
  'subtree-of-another-tree': {
    gen(R, n) { return [R.binaryTree(R.int(1, n), () => R.int(1, 3)), R.binaryTree(R.int(1, 3), () => R.int(1, 3))]; },
    edges: [[[1, 1], [1]], [[3, 4, 5, 1, 2, null, null, null, null, 0], [4, 1, 2]]],
  },
  'lowest-common-ancestor-of-a-binary-search-tree': {
    gen(R, n) {
      const { levelOrder, values } = R.bst(Math.max(2, n));
      const [p, q] = R.shuffle(values).slice(0, 2);
      return [levelOrder, p, q];
    },
  },
  'binary-tree-level-order-traversal': { gen(R, n) { return [R.binaryTree(R.int(0, n))]; }, edges: [[[]], [[1]]] },
  'binary-tree-right-side-view': { gen(R, n) { return [R.binaryTree(R.int(0, n))]; }, edges: [[[]], [[1, 2, 3, 4]]] },
  'count-good-nodes-in-binary-tree': { gen(R, n) { return [R.binaryTree(R.int(1, n), () => R.int(-5, 5))]; }, edges: [[[1]]] },
  'validate-binary-search-tree': {
    gen(R, n) {
      if (R.bool()) return [R.bst(R.int(1, n)).levelOrder];
      return [R.binaryTree(R.int(1, n), () => R.int(-20, 20))];
    },
    edges: [[[2, 2, 2]], [[5, 4, 6, null, null, 3, 7]], [[2147483647]]],
  },
  'kth-smallest-integer-in-bst': {
    gen(R, n) {
      const { levelOrder, values } = R.bst(Math.max(1, n));
      return [levelOrder, R.int(1, values.length)];
    },
  },
  'construct-binary-tree-from-preorder-and-inorder-traversal': {
    gen(R, n) {
      // Build a random tree with distinct values, then read its traversals.
      const values = R.distinctInts(Math.max(1, n), -100, 100);
      const build = (list) => {
        if (!list.length) return null;
        const rootIndex = R.int(0, list.length - 1);
        return { v: list[rootIndex], l: build(list.slice(0, rootIndex)), r: build(list.slice(rootIndex + 1)) };
      };
      const root = build(values);
      const pre = []; const ino = [];
      const walk = (node) => { if (!node) return; pre.push(node.v); walk(node.l); ino.push(node.v); walk(node.r); };
      walk(root);
      return [pre, ino];
    },
    perf: false,
  },
  'binary-tree-maximum-path-sum': { gen(R, n) { return [R.binaryTree(R.int(1, n), () => R.int(-20, 20))]; }, edges: [[[-3]], [[-1, -2, -3]]] },
  'serialize-and-deserialize-binary-tree': {
    harness: 'treeCodec',
    gen(R, n) { return [R.binaryTree(R.int(0, n))]; },
    edges: [[[1]], [[1, null, 2]], [[-1, null, -2, null, 1000]]],
    perf: { n: 20000 },
  },

  // --- Tries -----------------------------------------------------------------
  'implement-trie-prefix-tree': {
    gen(R, n) {
      const words = R.array(4, () => R.string(R.int(1, 4), 'abc'));
      return [R.array(Math.max(2, n), () => {
        const op = R.pick(['insert', 'search', 'startsWith']);
        const word = R.bool() ? R.pick(words) : R.string(R.int(1, 4), 'abc');
        return [op, op === 'startsWith' ? word.slice(0, R.int(1, word.length)) : word];
      })];
    },
    perf: { n: 30000 },
  },
  'design-add-and-search-words-data-structure': {
    gen(R, n) {
      const words = R.array(4, () => R.string(R.int(1, 4), 'abc'));
      return [R.array(Math.max(2, n), () => {
        if (R.bool()) return ['addWord', R.pick(words)];
        const base = R.bool() ? R.pick(words) : R.string(R.int(1, 4), 'abc');
        return ['search', [...base].map((ch) => (R.bool(0.3) ? '.' : ch)).join('')];
      })];
    },
    perf: { n: 20000 },
  },
  'word-search-ii': {
    compare: 'unordered',
    gen(R, n) {
      const rows = R.int(1, 4); const cols = R.int(1, 4);
      const board = R.grid(rows, cols, () => R.pick(['a', 'b', 'c', 'd']));
      const words = [...new Set(R.array(Math.max(1, Math.min(n, 8)), () => R.string(R.int(1, 5), 'abcd')))];
      return [board, words];
    },
    perf: false,
  },

  // --- Heaps -----------------------------------------------------------------
  'kth-largest-element-in-a-stream': {
    gen(R, n) {
      const nums = R.ints(R.int(0, n), -100, 100);
      const k = R.int(1, nums.length + 1);
      return [k, nums, R.ints(Math.max(1, n), -100, 100)];
    },
    perf: { n: 20000 },
  },
  'last-stone-weight': { gen(R, n) { return [R.ints(Math.max(1, n), 1, 30)]; }, edges: [[[1]], [[2, 2]], [[2, 7, 4, 1, 8, 1]]], perf: { n: 20000 } },
  'k-closest-points-to-origin': {
    compare: 'unordered',
    gen(R, n) {
      // Distinct distances so the k closest are unique.
      const size = Math.max(1, n);
      const seen = new Set();
      const points = [];
      while (points.length < size) {
        const p = [R.int(-100, 100), R.int(-100, 100)];
        const d = p[0] * p[0] + p[1] * p[1];
        if (!seen.has(d)) { seen.add(d); points.push(p); }
      }
      return [points, R.int(1, size)];
    },
    perf: { n: 3000 },
  },
  'kth-largest-element-in-an-array': {
    gen(R, n) {
      const nums = R.ints(Math.max(1, n), -1000, 1000);
      return [nums, R.int(1, nums.length)];
    },
    edges: [[[1], 1], [[2, 1], 2], [[3, 3, 3], 2]],
  },
  'task-scheduler': {
    gen(R, n) { return [R.array(Math.max(1, n), () => R.pick(['A', 'B', 'C', 'D', 'E'])), R.int(0, 4)]; },
    edges: [[['A'], 0], [['A', 'A', 'A', 'B', 'B', 'B'], 0], [['A', 'A', 'A', 'B', 'B', 'B'], 2]],
  },
  'design-twitter': {
    gen(R, n) {
      let tweetId = 0;
      return [R.array(Math.max(2, n), () => {
        const kind = R.int(0, 9);
        const a = R.int(1, 4); const b = R.int(1, 4);
        if (kind < 4) { tweetId += 1; return ['postTweet', a, tweetId]; }
        if (kind < 6) return ['follow', a, b];
        if (kind < 7) return ['unfollow', a, b];
        return ['getNewsFeed', a];
      })];
    },
    perf: { n: 5000 },
  },
  'find-median-from-data-stream': {
    compare: 'float',
    gen(R, n) {
      const ops = [['add', R.int(-50, 50)]];
      for (let i = 1; i < Math.max(2, n); i += 1) ops.push(R.bool(0.6) ? ['add', R.int(-50, 50)] : ['median']);
      return [ops];
    },
    perf: { n: 30000 },
  },
};
