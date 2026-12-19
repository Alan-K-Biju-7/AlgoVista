import { runPythonTestsAsync } from '../pythonRunner';
import { runTestsAsync } from '../testRunner';
import { buildSubmissionCases, judgeOptions, loadJudgeSuite, visibleCases } from './judgeSuite';

// Python in the browser is much slower than JavaScript, so its speed limit is
// scaled; the speed test still separates O(n) from O(n²).
export const PYTHON_SPEED_FACTOR = 25;

/**
 * Judge code against a problem. kind 'run' uses the visible tests; 'submit'
 * adds the hidden tests and one large speed test. Returns the result array
 * (with compare/submission/totals attached), the cases, and the first failing
 * hidden case for tracing.
 */
export async function judgeCode({ problem, code, language = 'javascript', kind = 'run', suite = null }) {
  const judgeSuite = suite || await loadJudgeSuite(problem.id);
  const options = judgeOptions(judgeSuite);
  const isSubmit = kind === 'submit';
  const cases = isSubmit ? await buildSubmissionCases(problem, judgeSuite) : visibleCases(problem, judgeSuite);
  const isPython = language === 'python';
  if (isPython) {
    cases.forEach((c) => { if (c.performance) c.timeLimitMs = Math.min(15_000, c.timeLimitMs * PYTHON_SPEED_FACTOR); });
  }
  const perfLimit = cases.find((c) => c.performance)?.timeLimitMs || 0;
  const timeoutMs = isSubmit ? (isPython ? 15_000 : 5000) + perfLimit : (isPython ? 8000 : 3000);
  const run = isPython ? runPythonTestsAsync : runTestsAsync;
  let res = await run(code, cases, { ...options, timeoutMs });
  // A time-out on the large speed test stops the whole run, so rerun the
  // smaller tests to report their real results next to "too slow".
  const timedOut = res[0]?.kind === 'timeout' ? res[0] : null;
  if (timedOut && cases[timedOut.caseIndex]?.performance) {
    const smaller = cases.filter((c) => !c.performance);
    const rest = await run(code, smaller, { ...options, timeoutMs });
    const speedFailure = {
      ...timedOut,
      performance: true,
      hidden: true,
      input: '',
      error: `Stopped after ${timeoutMs} ms on the large speed test (${judgeSuite.performance.n.toLocaleString()} items). A faster approach is needed.`,
    };
    res = Object.assign([...rest, speedFailure], { runtimeMs: rest.runtimeMs });
  }
  const firstHiddenFailure = res.findIndex((r) => r.hidden && !r.passed && !r.performance);
  res.compare = options.compare;
  res.submission = isSubmit;
  res.totals = {
    visible: cases.filter((c) => !c.hidden).length,
    hidden: cases.filter((c) => c.hidden && !c.performance).length,
    performance: cases.some((c) => c.performance),
  };
  return {
    results: res,
    cases,
    accepted: Boolean(res.length && res.every((r) => r.passed)),
    failingHiddenCase: firstHiddenFailure >= 0 ? { ...cases[firstHiddenFailure], label: 'failing hidden test' } : null,
  };
}
