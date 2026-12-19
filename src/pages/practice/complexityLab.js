// Complexity lab: time a solution on inputs that double in size and estimate
// how its running time grows.

export const LADDER_STEPS = 6;
export const NOISE_FLOOR_MS = 0.6;

/** Input sizes that double up to the problem's speed-test size. */
export function ladderSizes(maxN, steps = LADDER_STEPS) {
  const top = Math.max(8, Math.floor(maxN));
  const sizes = [];
  for (let i = steps - 1; i >= 0; i -= 1) sizes.push(Math.max(2, Math.round(top / 2 ** i)));
  return [...new Set(sizes)];
}

/**
 * Least-squares slope of log(time) against log(n), using only points above
 * the timer's noise floor. Slope ≈ 1 means linear, ≈ 2 quadratic.
 */
export function growthSlope(points) {
  const usable = points.filter((p) => p.ms >= NOISE_FLOOR_MS && p.n > 0);
  if (usable.length < 3) return null;
  const xs = usable.map((p) => Math.log(p.n));
  const ys = usable.map((p) => Math.log(p.ms));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den ? num / den : null;
}

const CLASSES = [
  { max: 0.35, label: 'about constant or logarithmic', rank: 1 },
  { max: 1.3, label: 'about linear (n or n log n)', rank: 2 },
  { max: 1.65, label: 'between n log n and n²', rank: 3 },
  { max: 2.45, label: 'about quadratic (n²)', rank: 4 },
  { max: Infinity, label: 'faster-growing than n²', rank: 5 },
];

const TARGET_RANK = {
  'O(1)': 1, 'O(log n)': 1, 'O(n)': 2, 'O(n log n)': 2, 'O(n log k)': 2, 'O(n·k log k)': 2,
  'O(m·n)': 2, 'O(n²)': 4, 'O(n³)': 5, 'O(2ⁿ)': 5,
};

export function classifySlope(slope) {
  if (slope === null || slope === undefined) return null;
  return CLASSES.find((c) => slope <= c.max);
}

/**
 * Verdict for the learner. `target` is the technique's complexity class from
 * the pattern map; inputs in the ladder grow along the problem's main size,
 * so O(m·n) problems count as linear in that size.
 */
export function verdict(points, target, { stoppedAt = null } = {}) {
  const slope = growthSlope(points);
  const cls = classifySlope(slope);
  if (stoppedAt) {
    const before = cls ? ` Up to that point, time grew ${cls.label}.` : '';
    return { tone: 'bad', text: `Stopped at n = ${stoppedAt.toLocaleString()}: the time limit ran out before the largest input.${before} This grows too fast.`, slope };
  }
  if (!cls) {
    return { tone: 'neutral', text: 'Too fast to measure: even the largest input finished in under a millisecond. That is a good sign.' };
  }
  const targetRank = TARGET_RANK[target];
  const growth = `Time grows ${cls.label} (slope ${slope.toFixed(2)} on a log–log scale).`;
  if (!targetRank) return { tone: 'neutral', text: growth, slope };
  if (cls.rank > targetRank) return { tone: 'bad', text: `${growth} The target is ${target}, so there is a faster approach.`, slope };
  return { tone: 'good', text: `${growth} That matches the target of ${target}.`, slope };
}

/** Reference curves through the first measured point, for the chart. */
export function referenceCurves(points) {
  const base = points.find((p) => p.ms >= NOISE_FLOOR_MS) || points[0];
  if (!base) return [];
  const f = {
    'O(n)': (n) => n,
    'O(n log n)': (n) => n * Math.log2(Math.max(2, n)),
    'O(n²)': (n) => n * n,
  };
  return Object.entries(f).map(([label, fn]) => ({
    label,
    points: points.map((p) => ({ n: p.n, ms: base.ms * (fn(p.n) / fn(base.n)) })),
  }));
}
