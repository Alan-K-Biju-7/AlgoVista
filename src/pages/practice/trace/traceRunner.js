// Runs one test case with step tracing, in JavaScript or Python, using the
// same isolated workers as the judge.
import { runTestsAsync } from '../testRunner';
import { runPythonTestsAsync } from '../pythonRunner';

export const TRACE_STEP_LIMIT = 4000;

/**
 * runTrace({ language, code, input, expected, compare, inPlaceArg })
 *   -> { steps, truncated, result, error }
 */
export async function runTrace({ language, code, input, expected = null, compare = 'exact', inPlaceArg = null, harness = null, maxSteps = TRACE_STEP_LIMIT }) {
  const testCase = { input, expected };
  const options = { compare, inPlaceArg, harness, trace: true, maxSteps };
  let results;
  if (language === 'python') {
    results = await runPythonTestsAsync(code, [testCase], { ...options, timeoutMs: 15_000 });
  } else {
    const { instrumentJavaScript } = await import('./instrumentJs');
    const instrumented = instrumentJavaScript(code);
    if (instrumented.error) {
      return { steps: [], truncated: false, result: null, error: instrumented.error, errorLine: instrumented.line };
    }
    results = await runTestsAsync(instrumented.code, [testCase], { ...options, timeoutMs: 8000 });
  }
  const result = results[0] || null;
  const trace = results.trace || { steps: [], truncated: false };
  let error = null;
  const stoppedEarly = Boolean(trace.truncated) || /trace-limit|Trace stopped/.test(result?.error || '');
  if (result && !result.passed && result.error) {
    error = stoppedEarly
      ? `it was still running after ${maxSteps.toLocaleString()} steps, which usually means a loop that never ends.`
      : result.error;
  }
  return { steps: trace.steps || [], truncated: stoppedEarly, stoppedEarly, result, error };
}
