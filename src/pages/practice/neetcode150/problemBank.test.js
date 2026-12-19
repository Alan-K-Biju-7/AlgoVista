import judge from '../../../../public/judgeCore.js';
import { JUDGE_SPECS } from '../judge/specs';
import {
  NEETCODE150,
  NEETCODE_TOPICS,
  NEETCODE_TOPIC_ORDER,
  NEETCODE_TOPIC_META,
  getNeetcode150Problems,
  isNeetcode150,
} from './index';
import { evaluateTrustedReferenceSolution } from '../../../test-support/trustedSolutionEvaluator';

// Problems with an object harness (real nodes, or encode/decode run
// separately) are evaluated the same way the browser worker does.
function evaluateWithHarness(solution, testCases, harness) {
  const names = judge.harnessFunctions[harness];
  const instantiate = (bindings) => new Function(
    ...Object.keys(bindings),
    `"use strict"; return (function () {\n${solution}\nreturn { ${names.map((n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ')} };\n})();`,
  )(...Object.values(bindings));
  return testCases.map((testCase) => {
    try {
      const got = judge.runHarness(harness, structuredClone(testCase.input), instantiate);
      return { passed: judge.compare(got, testCase.expected, 'exact'), input: testCase.input, expected: testCase.expected, got };
    } catch (error) {
      return { passed: false, input: testCase.input, expected: testCase.expected, error: error.message };
    }
  });
}

describe('NeetCode 150 problem bank', () => {
  test('ships exactly 150 uniquely identified problems across configured topics', () => {
    const ids = NEETCODE150.map((problem) => problem.id);

    expect(NEETCODE150).toHaveLength(150);
    expect(new Set(ids).size).toBe(150);
    expect(getNeetcode150Problems()).toBe(NEETCODE150);
    expect(isNeetcode150(ids[0])).toBe(true);
    expect(isNeetcode150('not-a-real-problem')).toBe(false);
  });

  test('keeps topic metadata and problem ownership in sync', () => {
    expect(NEETCODE_TOPICS.map((topic) => topic.id)).toEqual(NEETCODE_TOPIC_ORDER);

    for (const topic of NEETCODE_TOPICS) {
      expect(topic).toEqual(expect.objectContaining(NEETCODE_TOPIC_META[topic.id]));
      expect(topic.problems.length).toBeGreaterThan(0);

      for (const problem of topic.problems) {
        expect(problem).toEqual(
          expect.objectContaining({
            id: expect.any(String),
            title: expect.any(String),
            difficulty: expect.stringMatching(/^(Easy|Medium|Hard)$/),
            description: expect.any(String),
            solution: expect.any(String),
            testCases: expect.any(Array),
            hints: expect.any(Array),
          })
        );
        expect(problem.concept).toBe(topic.id);
        expect(problem.testCases.length).toBeGreaterThan(0);
      }
    }
  });

  test('all bundled reference solutions pass their own executable test cases', () => {
    const failures = [];

    for (const problem of NEETCODE150) {
      const harness = JUDGE_SPECS[problem.id]?.harness;
      const results = harness
        ? evaluateWithHarness(problem.solution, problem.testCases, harness)
        : evaluateTrustedReferenceSolution(problem.solution, problem.testCases);
      results.forEach((result, caseIndex) => {
        if (!result.passed) {
          failures.push({
            id: problem.id,
            caseIndex,
            input: result.input,
            expected: result.expected,
            got: result.got,
            error: result.error,
          });
        }
      });
    }

    expect(failures).toEqual([]);
  });
});
