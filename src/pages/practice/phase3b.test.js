import { describe, expect, test } from 'vitest';
import { getAllProblemsFlat } from './allProblems';
import { buildExplanationLayers, LEVELS } from './explanationLayers';
import { describeInput, loadMistakes, recordMistake, resolveMistakes, summariseMistakes, updateMistake } from './mistakeNotebook';
import { growthSlope, ladderSizes, referenceCurves, verdict } from './complexityLab';
import { blankCandidates, buildBlank } from './fillBlank';
import { PYTHON_SOLUTIONS } from './neetcode150/python';
import { DSA_BEGINNERS_CURRICULUM } from '../../data/dsaBeginnersCurriculum';
import { PLACEMENT_QUESTIONS, placeLearner } from '../../data/placementQuiz';

const problems = getAllProblemsFlat();
const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

describe('layered explanations', () => {
  test('every problem gets all four levels with no missing pieces', () => {
    for (const problem of problems) {
      const layers = buildExplanationLayers(problem);
      expect(Object.keys(layers)).toEqual(LEVELS.map((l) => l.id));
      const text = JSON.stringify(layers);
      expect(text, problem.id).not.toMatch(/undefined|null\.|\bNaN\b|\[object Object\]/);
      expect(layers.steps.steps.length).toBeGreaterThanOrEqual(3);
      expect(layers.interview.facts.find(([k]) => k === 'Time')[1]).toBeTruthy();
      expect(layers.interview.script, problem.id).toMatch(/I'll use/);
    }
  });
});

describe('mistake notebook', () => {
  const problem = problems.find((p) => p.id === 'two-sum');
  const failing = [
    { passed: true, input: '[[2,7],9]' },
    { passed: false, kind: 'wrong-answer', hidden: true, input: '[[],0]', expected: '[]', got: 'null' },
  ];

  test('records the first failing case, merges repeats and resolves on acceptance', () => {
    const storage = memoryStorage();
    recordMistake({ problem, language: 'javascript', results: failing, code: 'function solve() {}' }, 'u1', storage);
    let list = recordMistake({ problem, language: 'javascript', results: failing, code: 'x' }, 'u1', storage);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ problemId: 'two-sum', count: 2, hidden: true, inputShape: 'an empty input', resolved: false, code: 'x' });
    expect(loadMistakes('', storage)).toEqual([]); // another account scope stays separate
    list = updateMistake(list[0].id, { note: 'forgot empty input' }, 'u1', storage);
    expect(list[0].note).toBe('forgot empty input');
    list = resolveMistakes('two-sum', 'u1', storage);
    expect(list[0].resolved).toBe(true);
    expect(summariseMistakes(list)).toMatchObject({ open: 0, fixed: 1 });
  });

  test('nothing is recorded when everything passed, and corrupt storage is ignored', () => {
    const storage = memoryStorage();
    expect(recordMistake({ problem, results: [{ passed: true }] }, '', storage)).toEqual([]);
    expect(loadMistakes('', { getItem: () => '{bad' })).toEqual([]);
  });

  test('input shapes are named in plain words', () => {
    expect(describeInput([[]])).toBe('an empty input');
    expect(describeInput([[4]])).toBe('a single element');
    expect(describeInput([[3, -1, 2]])).toBe('negative numbers');
    expect(describeInput([[1, 2, 2]])).toBe('duplicate values');
    expect(describeInput([''])).toBe('an empty string');
    expect(describeInput([[1, 2, 3]])).toBeNull();
  });
});

describe('complexity lab', () => {
  const linear = [1000, 2000, 4000, 8000, 16000].map((n) => ({ n, ms: n / 1000 }));
  const quadratic = [1000, 2000, 4000, 8000].map((n) => ({ n, ms: (n / 1000) ** 2 }));

  test('sizes double up to the speed-test size', () => {
    expect(ladderSizes(100000)).toEqual([3125, 6250, 12500, 25000, 50000, 100000]);
    expect(ladderSizes(4)).toEqual([2, 4, 8].filter((n) => n <= 8));
  });

  test('slopes separate linear from quadratic and ignore timer noise', () => {
    expect(growthSlope(linear)).toBeCloseTo(1, 5);
    expect(growthSlope(quadratic)).toBeCloseTo(2, 5);
    expect(growthSlope([{ n: 10, ms: 0.1 }, { n: 20, ms: 0.2 }, { n: 40, ms: 0.1 }])).toBeNull();
  });

  test('verdicts compare against the target class', () => {
    expect(verdict(linear, 'O(n)').tone).toBe('good');
    expect(verdict(quadratic, 'O(n)')).toMatchObject({ tone: 'bad' });
    expect(verdict(quadratic, 'O(n²)').tone).toBe('good');
    expect(verdict(linear, 'O(n)', { stoppedAt: 50000 }).text).toMatch(/Stopped at n = 50,000/);
    expect(verdict([{ n: 10, ms: 0.01 }], 'O(n)').tone).toBe('neutral');
  });

  test('reference curves pass through the first measured point', () => {
    const curves = referenceCurves(linear);
    expect(curves.map((c) => c.label)).toEqual(['O(n)', 'O(n log n)', 'O(n²)']);
    curves.forEach((c) => expect(c.points[0].ms).toBeCloseTo(linear[0].ms));
    expect(curves[0].points[4].ms).toBeCloseTo(16);
  });
});

describe('fill in the blank', () => {
  test('most reference solutions in both languages offer a line to fill', () => {
    const js = problems.filter((p) => blankCandidates(p.solution, 'javascript').length).length;
    const py = problems.filter((p) => blankCandidates(PYTHON_SOLUTIONS[p.id], 'python').length).length;
    expect(js).toBeGreaterThanOrEqual(135);
    expect(py).toBeGreaterThanOrEqual(135);
  });

  test('the blank keeps indentation, never removes a brace, and cycles through lines', () => {
    const solution = problems.find((p) => p.id === 'two-sum').solution;
    const first = buildBlank(solution, 'javascript', 0);
    const second = buildBlank(solution, 'javascript', 1);
    expect(first.code).toContain('// ✏️ Fill in this line');
    expect(first.code.split('\n')).toHaveLength(solution.split('\n').length);
    expect(first.answer).not.toMatch(/[{}]/);
    const count = (text, ch) => text.split(ch).length;
    expect(count(first.code, '{')).toBe(count(solution, '{'));
    if (first.candidates > 1) expect(second.lineNumber).not.toBe(first.lineNumber);
    const line = first.code.split('\n')[first.lineNumber - 1];
    expect(line.match(/^\s*/)[0]).toBe(solution.split('\n')[first.lineNumber - 1].match(/^\s*/)[0]);
  });

  test('Python blanks never hide a block opener', () => {
    for (const p of problems) {
      const built = buildBlank(PYTHON_SOLUTIONS[p.id], 'python');
      if (built) expect(built.answer.endsWith(':'), p.id).toBe(false);
    }
  });
});

describe('placement check', () => {
  const order = DSA_BEGINNERS_CURRICULUM.map((s) => s.id);

  test('every question points at a real section, in curriculum order', () => {
    const indexes = PLACEMENT_QUESTIONS.map((q) => order.indexOf(q.sectionId));
    expect(indexes.every((i) => i >= 0)).toBe(true);
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
    PLACEMENT_QUESTIONS.forEach((q) => expect(q.options[q.answer]).toBeTruthy());
  });

  test('the first miss decides where to start', () => {
    const answers = PLACEMENT_QUESTIONS.map((q) => q.answer);
    answers[4] = -1; // strings question
    const placed = placeLearner(answers, order);
    expect(placed).toMatchObject({ score: 9, startSectionId: 'strings', toRevisit: ['strings'] });
    expect(placed.passedSections).toEqual(['foundations', 'arrays']);
  });

  test('a perfect score starts after the last section tested; zero starts at the beginning', () => {
    expect(placeLearner(PLACEMENT_QUESTIONS.map((q) => q.answer), order).startSectionId).toBe('greedy');
    expect(placeLearner([], order)).toMatchObject({ score: 0, startSectionId: 'foundations', passedSections: [] });
  });
});
