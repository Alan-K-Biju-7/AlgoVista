// Loads a problem's generated judge suite and turns it into runnable test
// cases. Suites are split per problem and loaded on demand, so the catalog
// does not grow the first page load.
import { runTestsAsync } from '../testRunner';

const SUITES = import.meta.glob('../neetcode150/judge-tests/*.json', { import: 'default' });

const cache = new Map();

export async function loadJudgeSuite(problemId) {
  if (cache.has(problemId)) return cache.get(problemId);
  const loader = SUITES[`../neetcode150/judge-tests/${problemId}.json`];
  const promise = loader ? loader().catch(() => null) : Promise.resolve(null);
  cache.set(problemId, promise);
  return promise;
}

export function judgeOptions(suite) {
  return {
    compare: suite?.compare || 'exact',
    inPlaceArg: Number.isInteger(suite?.inPlaceArg) ? suite.inPlaceArg : null,
    harness: typeof suite?.harness === 'string' ? suite.harness : null,
  };
}

export function visibleCases(problem, suite) {
  return suite?.visible?.length ? suite.visible : (problem.testCases || []);
}

// The speed test input is rebuilt from its seed (it is too large to store),
// and its expected answer comes from running the reference solution on it.
export async function buildPerformanceCase(problem, suite) {
  const perf = suite?.performance;
  if (!perf || !problem.solution) return null;
  const [{ JUDGE_SPECS }, { createRandom }] = await Promise.all([
    import('./specs/index'),
    import('./random'),
  ]);
  const spec = JUDGE_SPECS[problem.id];
  if (!spec) return null;
  const input = spec.gen(createRandom(perf.seed), perf.n, perf.opts || {});
  const [reference] = await runTestsAsync(problem.solution, [{ input, expected: null }], {
    ...judgeOptions(suite),
    collectOutputs: true,
    timeoutMs: 10_000,
  });
  if (!reference || reference.error || !('output' in reference)) return null;
  return {
    input,
    expected: reference.output,
    timeLimitMs: perf.timeLimitMs,
    performance: true,
    hidden: true,
  };
}

// Everything a submission is judged on: visible, hidden and speed tests.
export async function buildSubmissionCases(problem, suite) {
  const visible = visibleCases(problem, suite).map((c) => ({ ...c, hidden: false }));
  const hidden = (suite?.hidden || []).map((c) => ({ ...c, hidden: true }));
  const performanceCase = await buildPerformanceCase(problem, suite);
  return [...visible, ...hidden, ...(performanceCase ? [performanceCase] : [])];
}
