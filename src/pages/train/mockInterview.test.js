import { describe, expect, test } from 'vitest';
import { getAllProblemsFlat } from '../practice/allProblems';
import { buildReport, evaluatePlan, loadMockHistory, pickInterviewProblem, saveMockReport } from './mockInterview';
import { buildMasteryMap } from './mastery';

const problems = getAllProblemsFlat();
const twoSum = problems.find((p) => p.id === 'two-sum');

const goodPlan = {
  approach: 'First I create a hash map from value to index. Then for each number I check whether its complement '
    + '(target minus the number) is already in the map; if it is I return both indexes, otherwise I store the number '
    + 'and move on. Finally, if nothing matches, I return an empty result.',
  complexity: 'O(n)',
  edgeCases: 'empty array, duplicates like [3,3], negative numbers',
};

const passing = [
  { passed: true }, { passed: true, hidden: true }, { passed: true, hidden: true, performance: true },
];

describe('plan checklist', () => {
  test('a complete explanation passes every check', () => {
    const review = evaluatePlan(twoSum, goodPlan);
    expect(review.checks.every((c) => c.ok)).toBe(true);
    expect(review.edgeCount).toBeGreaterThanOrEqual(2);
  });

  test('a vague explanation misses technique, steps, complexity and edge cases', () => {
    const review = evaluatePlan(twoSum, { approach: 'loop over it and find the answer', complexity: 'O(n²)', edgeCases: '' });
    const failed = review.checks.filter((c) => !c.ok).map((c) => c.id);
    expect(failed).toEqual(expect.arrayContaining(['technique', 'steps', 'complexity', 'edges']));
    expect(review.checks.find((c) => c.id === 'complexity').tip).toContain('O(n)');
  });
});

describe('report', () => {
  test('a clean, on-time, accepted interview scores 100', () => {
    const report = buildReport({
      problem: twoSum, plan: goodPlan, planReview: evaluatePlan(twoSum, goodPlan),
      results: passing, submits: 1, hintsUsed: 0, elapsedSeconds: 600,
    });
    expect(report).toMatchObject({ total: 100, accepted: true, verdict: 'Strong hire' });
  });

  test('hints, failed submissions and running over time are deducted', () => {
    const report = buildReport({
      problem: twoSum, plan: goodPlan, planReview: evaluatePlan(twoSum, goodPlan),
      results: passing, submits: 3, hintsUsed: 2, elapsedSeconds: 20 * 60 + 150,
    });
    expect(report.penalties).toEqual({ hints: 10, failedSubmits: 6, late: 6 });
    expect(report.total).toBe(78);
  });

  test('a slow but correct solution loses the speed points and is told why', () => {
    const results = [{ passed: true }, { passed: true, hidden: true }, { passed: false, hidden: true, performance: true }];
    const report = buildReport({
      problem: twoSum, plan: goodPlan, planReview: evaluatePlan(twoSum, goodPlan), results, submits: 1, elapsedSeconds: 60,
    });
    expect(report.accepted).toBe(false);
    expect(report.scores.complexity).toBe(10);
    expect(report.nextSteps.join(' ')).toMatch(/too slow/);
  });

  test('giving up with no runs scores only the explanation', () => {
    const report = buildReport({
      problem: twoSum, plan: goodPlan, planReview: evaluatePlan(twoSum, goodPlan), results: null, elapsedSeconds: 60, finishedBy: 'gave-up',
    });
    expect(report.scores.correctness).toBe(0);
    expect(report.total).toBe(25 + 10 + 10);
    expect(report.verdict).toBe('No hire yet');
  });
});

describe('problem choice and history', () => {
  test('picks the requested difficulty and avoids recent problems when it can', () => {
    const easy = problems.filter((p) => p.difficulty === 'Easy').map((p) => p.id);
    const picked = pickInterviewProblem(problems, { difficulty: 'Easy', recentIds: easy.slice(1), rng: () => 0 });
    expect(picked.id).toBe(easy[0]);
  });

  test('history keeps the 20 most recent valid reports', () => {
    const memory = new Map();
    const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
    for (let i = 0; i < 25; i += 1) saveMockReport({ problemId: `p${i}`, total: i, at: String(i) }, storage);
    const history = loadMockHistory(storage);
    expect(history).toHaveLength(20);
    expect(history[0].problemId).toBe('p24');
    expect(loadMockHistory({ getItem: () => '[{"bad":1}]' })).toEqual([]);
  });
});

describe('mastery map', () => {
  test('a technique becomes interview-ready only with durable evidence on two problems, one not Easy', () => {
    const records = {
      'two-sum': { evidenceLevel: 'durable' },
      'contains-duplicate': { evidenceLevel: 'transfer' },
    };
    const map = buildMasteryMap(problems, {
      getStatus: (id) => (records[id] ? 'solved' : 'unsolved'),
      getRecord: (id) => records[id],
    });
    const hash = map.find((t) => t.key === 'hashLookup');
    expect(hash.ready).toBe(false);
    expect(hash.reason).toMatch(/Medium/);

    records['longest-consecutive-sequence'] = { evidenceLevel: 'durable' };
    const ready = buildMasteryMap(problems, {
      getStatus: (id) => (records[id] ? 'solved' : 'unsolved'),
      getRecord: (id) => records[id],
    }).find((t) => t.key === 'hashLookup');
    expect(ready.ready).toBe(true);

    const weakDrill = buildMasteryMap(problems, {
      getStatus: (id) => (records[id] ? 'solved' : 'unsolved'),
      getRecord: (id) => records[id],
      drillStats: { hashLookup: { seen: 10, correct: 5 } },
    }).find((t) => t.key === 'hashLookup');
    expect(weakDrill.ready).toBe(false);
    expect(weakDrill.reason).toMatch(/recognition/i);
  });

  test('the next problem suggested is the weakest, easiest one', () => {
    const map = buildMasteryMap(problems, { getStatus: () => 'unsolved', getRecord: () => undefined });
    const stack = map.find((t) => t.key === 'stack');
    expect(stack.next.difficulty).toBe('Easy');
    expect(map.reduce((n, t) => n + t.total, 0)).toBe(150);
  });
});
