// One-sentence diagnosis of a failing case for the tutor: trace the learner's
// code and the reference on the same input and describe the first place they
// part ways. Only this sentence is sent, never the reference code.
import { runTrace } from './traceRunner';
import { compareRuns, describeDifference, findRepeatedState } from './traceCompare';

async function referenceSource(problem, language) {
  if (language !== 'python') return problem.solution;
  const { PYTHON_SOLUTIONS } = await import('../neetcode150/python/index');
  return PYTHON_SOLUTIONS[problem.id] || null;
}

export async function diagnoseFailure({ problem, code, language, testCase, judgeOptions = {} }) {
  if (!testCase || !['javascript', 'python'].includes(language)) return null;
  const refCode = await referenceSource(problem, language);
  const options = { language, input: testCase.input, expected: testCase.expected, ...judgeOptions };
  const [yours, reference] = await Promise.all([
    runTrace({ ...options, code }),
    refCode ? runTrace({ ...options, code: refCode }) : Promise.resolve(null),
  ]);
  if (yours.result?.passed) return null;
  if (yours.stoppedEarly) {
    const repeat = findRepeatedState(yours.steps);
    return {
      text: repeat
        ? `The trace never finishes: by line ${repeat.line} the variables repeat exactly, so a loop never makes progress.`
        : 'The trace never finishes: a loop keeps running without making progress.',
      line: repeat?.line ?? null,
    };
  }
  if (!yours.steps.length) return yours.error ? { text: `The code stops before its first step: ${yours.error}`, line: null } : null;
  const diff = compareRuns(yours.steps, reference?.steps, { error: yours.error, stoppedEarly: yours.stoppedEarly });
  const text = describeDifference(diff);
  return text ? { text: `Trace: ${text}`, line: diff?.line ?? null } : null;
}
