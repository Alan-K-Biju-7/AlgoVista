// Test generators for Arrays & Hashing, Two Pointers, Sliding Window and Stack.
// Each entry: gen(R, n) -> argument list that respects the problem's
// constraints. Optional: compare, edges (extra hand-picked inputs), perf
// (false to skip the speed test, or { n } to choose its size).

const LOWER = 'abcdefghijklmnopqrstuvwxyz';

export default {
  'two-sum': {
    compare: 'unordered',
    gen(R, n, opts = {}) {
      const size = Math.max(2, n);
      const span = Math.max(1000, size * 10);
      const nums = R.distinctInts(size, -span, span);
      // Worst case for a nested-loop search: the pair sits at the very end.
      const i = opts.worst ? size - 2 : R.int(0, size - 1);
      let j = opts.worst ? size - 1 : R.int(0, size - 1);
      if (j === i) j = (i + 1) % size;
      const target = nums[i] + nums[j];
      // Keep exactly one valid pair: make the remaining values unable to pair.
      const others = nums.map((v, k) => (k === i || k === j ? v : 3 * span + k * 3));
      return [others, target];
    },
    edges: [[[0, 4, 3, 0], 0], [[-3, 4, 3, 90], 0], [[1, 2], 3]],
    perf: { n: 100000, worst: true },
  },
  'valid-anagram': {
    gen(R, n) {
      const s = R.string(n, 'abcde');
      const t = R.bool() ? R.shuffle([...s]).join('') : R.string(R.bool() ? n : n + 1, 'abcde');
      return [s, t];
    },
    edges: [['a', 'a'], ['ab', 'a'], ['aacc', 'ccac'], ['aab', 'abb']],
  },
  'contains-duplicate': {
    // Worst case: no duplicates, so a nested-loop search must compare every pair.
    gen(R, n, opts = {}) { return [opts.worst ? R.distinctInts(n, -1e9, 1e9) : R.bool() ? R.distinctInts(n, -10000, 10000) : R.ints(n, -n, n)]; },
    perf: { n: 100000, worst: true },
    edges: [[[]], [[7]], [[1, 2, 3, 4, 5, 1]], [[2, 14, 18, 22, 22]], [[1, 5, -2, -4, 0]]],
  },
  'group-anagrams': {
    compare: 'unorderedNested',
    gen(R, n) {
      const roots = R.array(Math.max(1, Math.floor(n / 3)), () => R.string(R.int(0, 4), 'abcd'));
      return [R.array(n, () => R.shuffle([...R.pick(roots)]).join(''))];
    },
    edges: [[['a']], [['', '']], [['abc', 'bca', 'xyz', 'zyx', 'q']]],
    perf: { n: 5000 },
  },
  'top-k-frequent-elements': {
    compare: 'unordered',
    gen(R, n) {
      // Distinct frequencies so the top k is unique.
      const values = R.distinctInts(Math.max(1, Math.min(n, 12)), -50, 50);
      const nums = R.shuffle(values.flatMap((v, i) => Array(i + 1).fill(v)));
      return [nums, R.int(1, values.length)];
    },
    edges: [[[1], 1], [[4, 4, 4, 2, 2, 7], 2]],
    perf: { n: 150 },
  },
  'product-except-self': {
    gen(R, n, opts = {}) { const [lo, hi] = opts.values || [-5, 5]; return [R.ints(Math.max(2, n), lo, hi)]; },
    edges: [[[0, 0]], [[1, 0]], [[-1, 1, 0, -3, 3]], [[2, 3]]],
    perf: { n: 100000, values: [-1, 1] },
  },
  'valid-sudoku': {
    gen(R) {
      const board = R.grid(9, 9, () => '.');
      const filled = R.int(5, 25);
      for (let k = 0; k < filled; k += 1) board[R.int(0, 8)][R.int(0, 8)] = String(R.int(1, 9));
      return [board];
    },
    perf: false,
  },
  'encode-decode-strings': {
    harness: 'stringCodec',
    gen(R, n) { return [R.array(n, () => R.string(R.int(0, 6), 'ab#:,;/9 '))]; },
    edges: [[[]], [['']], [['#', '4#', '##']]],
    perf: { n: 5000 },
  },
  'longest-consecutive-sequence': {
    gen(R, n) { return [R.ints(n, -n, n)]; },
    edges: [[[]], [[1, 2, 0, 1]], [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6]]],
  },
  'valid-palindrome': {
    gen(R, n) {
      const half = R.string(n, 'abAB1 ,:');
      return [R.bool() ? half + [...half].reverse().join('') : half];
    },
    edges: [[' '], ['.,'], ['0P'], ['A man, a plan, a canal: Panama']],
    perf: { n: 20000 },
  },
  'two-sum-ii-input-array-is-sorted': {
    perf: { n: 100000, worst: true },
    gen(R, n, opts = {}) {
      const size = Math.max(2, n);
      const span = Math.max(1000, size * 10);
      const nums = R.distinctInts(size, -span, span).sort((a, b) => a - b);
      const i = opts.worst ? Math.floor(size / 2) : R.int(0, size - 2);
      const j = opts.worst ? size - 1 : R.int(i + 1, size - 1);
      // Spread other values far apart so only one pair hits the target.
      const spread = nums.map((v, k) => (k === i || k === j ? v : v * 1000 + k));
      const sorted = [...spread].sort((a, b) => a - b);
      return [sorted, spread[i] + spread[j]];
    },
    edges: [[[-1, 0], -1], [[2, 3, 4], 6]],
  },
  '3sum': {
    compare: 'unorderedNested',
    gen(R, n, opts = {}) { const [lo, hi] = opts.values || [-6, 6]; return [R.ints(n, lo, hi)]; },
    edges: [[[0, 0, 0]], [[0, 1, 1]], [[0, 0, 0, 0]], [[-2, 0, 1, 1, 2]]],
    perf: { n: 1500, values: [-50, 50] },
  },
  'container-with-most-water': {
    gen(R, n) { return [R.ints(Math.max(2, n), 0, 100)]; },
    edges: [[[1, 1]], [[1, 2, 1]], [[1, 8, 6, 2, 5, 4, 8, 3, 7]]],
  },
  'trapping-rain-water': {
    gen(R, n) { return [R.ints(n, 0, 6)]; },
    edges: [[[]], [[3]], [[4, 2, 0, 3, 2, 5]], [[5, 4, 3, 2, 1]]],
  },
  'best-time-to-buy-and-sell-stock': {
    gen(R, n) { return [R.ints(Math.max(1, n), 0, 100)]; },
    edges: [[[1]], [[7, 6, 4, 3, 1]], [[2, 4, 1]]],
  },
  'longest-substring-without-repeating-characters': {
    gen(R, n, opts = {}) { return [R.string(n, opts.alphabet || 'abcde ')]; },
    edges: [[''], [' '], ['dvdf'], ['abba'], ['pwwkew']],
    perf: { n: 20000, alphabet: LOWER },
  },
  'longest-repeating-character-replacement': {
    gen(R, n, opts = {}) { return [R.string(Math.max(1, n), opts.alphabet || 'ABC'), R.int(0, Math.max(0, Math.min(n, 50)))]; },
    edges: [['A', 0], ['ABAB', 2], ['AABABBA', 1]],
    perf: { n: 20000, alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  },
  'permutation-in-string': {
    gen(R, n) {
      const s2 = R.string(Math.max(1, n), 'abc');
      const start = R.int(0, s2.length - 1);
      const s1 = R.bool()
        ? R.shuffle([...s2.slice(start, start + R.int(1, 4))]).join('')
        : R.string(R.int(1, 4), 'abcd');
      return [s1, s2];
    },
    edges: [['ab', 'a'], ['adc', 'dcda'], ['hello', 'ooolleoooleh']],
    perf: { n: 20000 },
  },
  'minimum-window-substring': {
    gen(R, n) { return [R.string(Math.max(1, n), 'ABCD'), R.string(R.int(1, 4), 'ABCD')]; },
    edges: [['a', 'a'], ['a', 'aa'], ['ab', 'b'], ['aa', 'aa']],
    perf: { n: 20000 },
  },
  'sliding-window-maximum': {
    gen(R, n, opts = {}) {
      const nums = R.ints(Math.max(1, n), -20, 20);
      return [nums, opts.k || R.int(1, nums.length)];
    },
    edges: [[[1], 1], [[1, -1], 1], [[9, 11], 2], [[4, -2], 2]],
    perf: { n: 20000, k: 5000 },
  },
  'valid-parentheses': {
    gen(R, n) {
      if (R.bool()) {
        const stack = [];
        let out = '';
        const pairs = { '(': ')', '[': ']', '{': '}' };
        for (let i = 0; i < n; i += 1) {
          if (stack.length && R.bool()) out += pairs[stack.pop()];
          else { const open = R.pick(['(', '[', '{']); stack.push(open); out += open; }
        }
        while (stack.length) out += pairs[stack.pop()];
        return [out];
      }
      return [R.string(Math.max(1, n), '()[]{}')];
    },
    edges: [[']'], ['(('], ['([)]'], ['{[]}']],
    perf: { n: 20000 },
  },
  'min-stack': {
    gen(R, n) {
      // pop, top and getMin are only called on a non-empty stack.
      const ops = [];
      let size = 0;
      for (let i = 0; i < Math.max(2, n); i += 1) {
        if (size === 0 || R.bool(0.45)) { ops.push(['push', R.int(-50, 50)]); size += 1; }
        else {
          const op = R.pick(['pop', 'top', 'getMin']);
          ops.push([op]);
          if (op === 'pop') size -= 1;
        }
      }
      return [ops];
    },
    perf: { n: 100000 },
  },
  'evaluate-reverse-polish-notation': {
    gen(R, n) {
      // Build a random expression tree, avoiding division by zero.
      const build = (depth) => {
        if (depth === 0 || R.bool(0.3)) { const v = R.int(-9, 9); return { tokens: [String(v)], value: v }; }
        const left = build(depth - 1);
        const right = build(depth - 1);
        let op = R.pick(['+', '-', '*', '/']);
        if (op === '/' && right.value === 0) op = '+';
        const value = op === '+' ? left.value + right.value : op === '-' ? left.value - right.value
          : op === '*' ? left.value * right.value : Math.trunc(left.value / right.value);
        return { tokens: [...left.tokens, ...right.tokens, op], value };
      };
      return [build(Math.min(5, 1 + Math.floor(n / 4))).tokens];
    },
    edges: [[['7']], [['4', '13', '5', '/', '+']], [['-7', '2', '/']]],
    perf: false,
  },
  'generate-parentheses': {
    compare: 'unordered',
    gen(R) { return [R.int(1, 7)]; },
    edges: [[1], [2]],
    perf: false,
  },
  'daily-temperatures': {
    // Worst case for scanning ahead: temperatures that keep falling, then one warm day.
    gen(R, n, opts = {}) {
      if (opts.worst) return [[...R.array(n - 1, (i) => 100000 - i), 200000]];
      return [R.ints(Math.max(1, n), 30, 100)];
    },
    edges: [[[30]], [[30, 60, 90]], [[90, 60, 30]]],
    perf: { n: 100000, worst: true },
  },
  'car-fleet': {
    gen(R, n) {
      const target = R.int(10, 100);
      const count = Math.max(1, Math.min(n, target));
      const position = R.distinctInts(count, 0, target - 1);
      return [target, position, R.ints(count, 1, 10)];
    },
    edges: [[10, [3], [3]], [100, [0, 2, 4], [4, 2, 1]]],
  },
  'largest-rectangle-in-histogram': {
    gen(R, n, opts = {}) { const [lo, hi] = opts.values || [0, 10]; return [R.ints(Math.max(1, n), lo, hi)]; },
    edges: [[[2, 4]], [[0]], [[2, 1, 5, 6, 2, 3]], [[1, 1, 1, 1]]],
    perf: { n: 20000, values: [0, 10000] },
  },
};
