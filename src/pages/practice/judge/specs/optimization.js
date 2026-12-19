// Test generators for 1-D DP, 2-D DP, Greedy, Intervals, Math & Geometry and
// Bit Manipulation.

const intervalsOf = (R, count, maxStart = 50, maxLength = 10, minLength = 0) =>
  R.array(count, () => { const start = R.int(0, maxStart); return [start, start + R.int(minLength, maxLength)]; });

export default {
  // --- 1-D dynamic programming ---------------------------------------------
  'climbing-stairs': { gen(R) { return [R.int(1, 45)]; }, edges: [[1], [2], [45]], perf: false },
  'min-cost-climbing-stairs': { gen(R, n) { return [R.ints(Math.max(2, n), 0, 999)]; }, edges: [[[0, 0]], [[10, 15, 20]]] },
  'house-robber': { gen(R, n) { return [R.ints(Math.max(1, n), 0, 400)]; }, edges: [[[0]], [[2, 1]], [[2, 7, 9, 3, 1]]] },
  'house-robber-ii': { gen(R, n) { return [R.ints(Math.max(1, n), 0, 400)]; }, edges: [[[5]], [[1, 2]], [[2, 3, 2]]] },
  'longest-palindromic-substring': {
    // Several palindromes can tie; any longest one is accepted.
    gen(R, n) { return [R.string(Math.max(1, n), 'ab')]; },
    edges: [['a'], ['ac'], ['cbbd'], ['racecar']],
    compare: { validator: 'longestPalindrome' },
    perf: { n: 2000 },
  },
  'palindromic-substrings': { gen(R, n) { return [R.string(Math.max(1, n), 'abc')]; }, edges: [['a'], ['aaa']], perf: { n: 2000 } },
  'decode-ways': {
    // Speed test: forty 1s has the most decodings that still fit in 32 bits,
    // and makes plain recursion without memoization take ~10^8 calls.
    gen(R, n, opts = {}) { return [opts.worst ? '1'.repeat(n) : R.string(Math.max(1, n), R.bool() ? '0123456789' : '1226')]; },
    edges: [['0'], ['06'], ['10'], ['100'], ['226'], ['27']],
    perf: { n: 40, worst: true },
  },
  'coin-change': {
    gen(R, n) { return [R.distinctInts(R.int(1, 5), 1, 30), R.int(0, Math.max(0, n * 7))]; },
    edges: [[[2], 3], [[1], 0], [[186, 419, 83, 408], 6249]],
    perf: { n: 1400 },
  },
  'maximum-product-subarray': { gen(R, n) { return [R.ints(Math.max(1, n), -4, 4)]; }, edges: [[[-2]], [[-2, 0, -1]], [[-2, 3, -4]], [[0, 2]]], perf: { n: 50000 } },
  'word-break': {
    gen(R, n) {
      const dict = [...new Set(R.array(R.int(1, 5), () => R.string(R.int(1, 3), 'ab')))];
      const s = R.bool() ? R.array(R.int(1, Math.max(1, Math.min(n, 10))), () => R.pick(dict)).join('') : R.string(Math.max(1, Math.min(n, 15)), 'ab');
      return [s, dict];
    },
    edges: [['a', ['b']], ['leetcode', ['leet', 'code']], ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat']]],
    perf: false,
  },
  'longest-increasing-subsequence': { gen(R, n) { return [R.ints(Math.max(1, n), -20, 20)]; }, edges: [[[7]], [[7, 7, 7]], [[0, 1, 0, 3, 2, 3]]], perf: { n: 3000 } },
  'partition-equal-subset-sum': { gen(R, n) { return [R.ints(Math.max(1, Math.min(n, 20)), 1, 30)]; }, edges: [[[1]], [[1, 1]], [[1, 5, 11, 5]], [[1, 2, 3, 5]]], perf: { n: 200 } },

  // --- 2-D dynamic programming ---------------------------------------------
  'unique-paths': { gen(R) { return [R.int(1, 15), R.int(1, 15)]; }, edges: [[1, 1], [3, 7]], perf: false },
  'longest-common-subsequence': { gen(R, n) { return [R.string(Math.max(1, n), 'abc'), R.string(Math.max(1, R.int(1, n)), 'abc')]; }, edges: [['a', 'b'], ['abc', 'abc']], perf: { n: 1500 } },
  'best-time-to-buy-and-sell-stock-with-cooldown': { gen(R, n) { return [R.ints(Math.max(1, n), 0, 50)]; }, edges: [[[1]], [[1, 2, 3, 0, 2]]], perf: { n: 5000 } },
  'coin-change-ii': {
    gen(R, n) { return [R.int(0, Math.max(0, n * 5)), R.distinctInts(R.int(1, 5), 1, 20)]; },
    edges: [[0, [7]], [3, [2]], [10, [10]]],
    perf: { n: 1000 },
  },
  'target-sum': { gen(R, n) { return [R.ints(Math.max(1, Math.min(n, 15)), 0, 10), R.int(-20, 20)]; }, edges: [[[1], 1], [[1], 2], [[0, 0, 0], 0]], perf: false },
  'interleaving-string': {
    gen(R, n) {
      const s1 = R.string(R.int(0, n), 'ab');
      const s2 = R.string(R.int(0, n), 'ab');
      if (R.bool()) {
        let i = 0; let j = 0; let s3 = '';
        while (i < s1.length || j < s2.length) s3 += (j >= s2.length || (i < s1.length && R.bool())) ? s1[i++] : s2[j++];
        return [s1, s2, s3];
      }
      return [s1, s2, R.string(s1.length + s2.length, 'ab')];
    },
    edges: [['', '', ''], ['a', '', 'a'], ['', '', 'a'], ['aabcc', 'dbbca', 'aadbbbaccc']],
    perf: false,
  },
  'longest-increasing-path-in-a-matrix': {
    gen(R, n) { const s = Math.max(1, Math.min(n, 10)); return [R.grid(R.int(1, s), R.int(1, s), () => R.int(0, 9))]; },
    edges: [[[[1]]], [[[3, 4, 5], [3, 2, 6], [2, 2, 1]]]],
    perf: { n: 150 },
  },
  'distinct-subsequences': { gen(R, n) { return [R.string(Math.max(1, n), 'ab'), R.string(R.int(1, 4), 'ab')]; }, edges: [['a', 'b'], ['rabbbit', 'rabbit']], perf: false },
  'edit-distance': { gen(R, n) { return [R.string(R.int(0, n), 'abc'), R.string(R.int(0, n), 'abc')]; }, edges: [['', ''], ['', 'a'], ['horse', 'ros']], perf: { n: 1500 } },
  'burst-balloons': { gen(R, n) { return [R.ints(Math.max(1, Math.min(n, 30)), 0, 10)]; }, edges: [[[1, 5]], [[0]]], perf: false },
  'regular-expression-matching': {
    gen(R, n) {
      const s = R.string(R.int(0, Math.min(n, 10)), 'ab');
      let p = '';
      for (let i = 0; i < R.int(1, 6); i += 1) {
        p += R.pick(['a', 'b', '.']);
        if (R.bool(0.4)) p += '*';
      }
      return [s, p];
    },
    edges: [['aa', 'a'], ['aa', 'a*'], ['ab', '.*'], ['', 'c*'], ['mississippi', 'mis*is*p*.']],
    perf: false,
  },

  // --- Greedy ----------------------------------------------------------------
  'maximum-subarray': { gen(R, n) { return [R.ints(Math.max(1, n), -10, 10)]; }, edges: [[[-1]], [[5, 4, -1, 7, 8]], [[-2, -1]]] },
  'jump-game': { gen(R, n) { return [R.ints(Math.max(1, n), 0, 3)]; }, edges: [[[0]], [[0, 1]], [[3, 2, 1, 0, 4]]] },
  'jump-game-ii': {
    gen(R, n) {
      // Guarantee the end is reachable: every value at least 1.
      return [R.ints(Math.max(1, n), 1, 4)];
    },
    edges: [[[0]], [[1, 1]], [[2, 3, 1, 1, 4]]],
  },
  'gas-station': {
    compare: { validator: 'gasStationStart' },
    gen(R, n) { const size = Math.max(1, n); return [R.ints(size, 0, 6), R.ints(size, 0, 6)]; },
    edges: [[[5], [4]], [[2, 3, 4], [3, 4, 3]]],
  },
  'hand-of-straights': {
    gen(R, n) {
      const groupSize = R.int(1, 4);
      if (R.bool()) {
        const hand = [];
        for (let g = 0; g < Math.max(1, Math.floor(n / groupSize)); g += 1) {
          const start = R.int(0, 20);
          for (let k = 0; k < groupSize; k += 1) hand.push(start + k);
        }
        return [R.shuffle(hand), groupSize];
      }
      return [R.ints(Math.max(1, n), 0, 10), groupSize];
    },
    edges: [[[1], 1], [[1, 2, 3, 4, 5], 4], [[1, 2, 3, 6, 2, 3, 4, 7, 8], 3]],
  },
  'merge-triplets-to-form-target-triplet': {
    gen(R, n) { return [R.array(Math.max(1, n), () => R.ints(3, 1, 6)), R.ints(3, 1, 6)]; },
    edges: [[[[1, 1, 1]], [1, 1, 1]], [[[3, 4, 5], [4, 5, 6]], [3, 2, 5]]],
  },
  'partition-labels': { gen(R, n) { return [R.string(Math.max(1, n), 'abcdefgh')]; }, edges: [['a'], ['eccbbbbdec']] },
  'valid-parenthesis-string': { gen(R, n) { return [R.string(Math.max(1, n), '()*')]; }, edges: [['*'], ['('], ['(*)'], ['(*))']] },

  // --- Intervals -------------------------------------------------------------
  'insert-interval': {
    gen(R, n) {
      // Non-overlapping, sorted intervals.
      const intervals = [];
      let at = R.int(0, 3);
      for (let i = 0; i < R.int(0, n); i += 1) { const end = at + R.int(0, 4); intervals.push([at, end]); at = end + R.int(1, 4); }
      const start = R.int(0, at + 3);
      return [intervals, [start, start + R.int(0, 8)]];
    },
    edges: [[[], [5, 7]], [[[1, 5]], [2, 3]], [[[1, 5]], [6, 8]], [[[3, 5]], [0, 1]]],
  },
  'merge-intervals': {
    compare: 'unordered',
    gen(R, n) { return [intervalsOf(R, Math.max(1, n))]; },
    edges: [[[[1, 4]]], [[[1, 4], [4, 5]]], [[[1, 4], [0, 4]]]],
  },
  'non-overlapping-intervals': {
    gen(R, n) { return [intervalsOf(R, Math.max(1, n)).map(([a, b]) => [a, b === a ? b + 1 : b])]; },
    edges: [[[[1, 2]]], [[[1, 2], [1, 2], [1, 2]]], [[[1, 2], [2, 3]]]],
  },
  'meeting-rooms': {
    gen(R, n) { return [intervalsOf(R, R.int(0, n), 60, 8, 1)]; },
    edges: [[[]], [[[0, 30], [5, 10], [15, 20]]], [[[7, 10], [2, 4]]], [[[1, 5], [5, 10]]]],
  },
  'meeting-rooms-ii': {
    gen(R, n) { return [intervalsOf(R, R.int(0, n), 60, 8, 1)]; },
    edges: [[[]], [[[0, 30], [5, 10], [15, 20]]], [[[1, 5], [5, 10]]]],
  },
  'minimum-interval-to-include-each-query': {
    gen(R, n) { return [intervalsOf(R, Math.max(1, n), 30, 8), R.ints(Math.max(1, n), 0, 40)]; },
    edges: [[[[1, 4]], [0, 1, 4, 5]]],
    perf: { n: 20000 },
  },

  // --- Math & Geometry -------------------------------------------------------
  'rotate-image': {
    inPlaceArg: 0,
    gen(R, n) { const s = Math.max(1, Math.min(n, 12)); return [R.grid(s, s, () => R.int(-100, 100))]; },
    edges: [[[[1]]], [[[1, 2], [3, 4]]]],
    perf: { n: 300 },
  },
  'spiral-matrix': {
    gen(R, n) { const s = Math.max(1, Math.min(n, 10)); return [R.grid(R.int(1, s), R.int(1, s), () => R.int(-100, 100))]; },
    edges: [[[[1]]], [[[1, 2, 3]]], [[[1], [2], [3]]]],
    perf: { n: 300 },
  },
  'set-matrix-zeroes': {
    inPlaceArg: 0,
    gen(R, n) { const s = Math.max(1, Math.min(n, 10)); return [R.grid(R.int(1, s), R.int(1, s), () => (R.bool(0.15) ? 0 : R.int(1, 9)))]; },
    edges: [[[[0]]], [[[1, 0]]], [[[0, 1], [1, 1]]]],
    perf: { n: 300 },
  },
  'happy-number': { gen(R) { return [R.int(1, 100000)]; }, edges: [[1], [2], [7], [19]], perf: false },
  'plus-one': {
    gen(R, n) { const d = R.ints(Math.max(1, n), 0, 9); if (d.length > 1 && d[0] === 0) d[0] = R.int(1, 9); if (R.bool(0.3)) d.fill(9); return [d]; },
    edges: [[[0]], [[9]], [[9, 9]], [[1, 2, 9]]],
  },
  'powx-n': {
    compare: 'float',
    gen(R) { return [Math.round((R.next() * 4 - 2) * 100) / 100 || 1, R.int(-10, 10)]; },
    edges: [[2, 10], [2, -2], [1, 2147483647], [-1, -2147483648], [0.5, 3]],
    perf: false,
  },
  'multiply-strings': {
    gen(R, n) {
      const num = () => { const len = R.int(1, Math.max(1, n)); const d = R.string(len, '0123456789'); return d.replace(/^0+(?=\d)/, ''); };
      return [num(), num()];
    },
    edges: [['0', '52'], ['9', '9'], ['123', '456'], ['999', '0']],
    perf: { n: 2000 },
  },
  'detect-squares': {
    gen(R, n) {
      return [R.array(Math.max(2, n), () => [R.bool(0.6) ? 'add' : 'count', [R.int(0, 6), R.int(0, 6)]])];
    },
    perf: { n: 3000 },
  },

  // --- Bit manipulation ------------------------------------------------------
  'reverse-integer': { gen(R) { return [R.int(-2147483648, 2147483647)]; }, edges: [[0], [120], [-123], [1534236469], [-2147483648]], perf: false },
  'single-number': {
    gen(R, n) { const values = R.distinctInts(Math.max(1, n), -1000, 1000); return [R.shuffle([...values, ...values.slice(1)])]; },
    edges: [[[1]], [[4, 1, 2, 1, 2]]],
  },
  'number-of-1-bits': { gen(R) { return [R.int(0, 2147483647)]; }, edges: [[0], [1], [2147483647]], perf: false },
  'counting-bits': { gen(R) { return [R.int(0, 200)]; }, edges: [[0], [1], [5]], perf: false },
  'reverse-bits': { gen(R) { return [R.int(0, 4294967295)]; }, edges: [[0], [1], [4294967293]], perf: false },
  'missing-number': {
    gen(R, n) { const size = Math.max(1, n); const all = R.shuffle(R.array(size + 1, (i) => i)); all.splice(R.int(0, size), 1); return [all]; },
    edges: [[[0]], [[1]], [[3, 0, 1]]],
  },
  'sum-of-two-integers': { gen(R) { return [R.int(-1000, 1000), R.int(-1000, 1000)]; }, edges: [[0, 0], [-1, 1], [-12, -8]], perf: false },
};
