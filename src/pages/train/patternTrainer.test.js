import { describe, expect, test } from 'vitest';
import { getAllProblemsFlat } from '../practice/allProblems';
import { COMPLEXITY_CLASSES, PROBLEM_PATTERNS, TECHNIQUES } from './patternCatalog';
import {
  buildQuestion,
  buildRound,
  createRng,
  loadTrainerStats,
  saveTrainerStats,
  scoreAnswer,
  summariseRound,
  updateStats,
} from './patternTrainer';

const problems = getAllProblemsFlat();

describe('pattern catalog', () => {
  test('every problem in the catalog has a technique, a valid complexity class and a clue', () => {
    expect(problems).toHaveLength(150);
    for (const problem of problems) {
      const entry = PROBLEM_PATTERNS[problem.id];
      expect(entry, problem.id).toBeTruthy();
      const [technique, complexity, clue] = entry;
      expect(TECHNIQUES[technique], `${problem.id} technique`).toBeTruthy();
      expect(COMPLEXITY_CLASSES, `${problem.id} complexity`).toContain(complexity);
      expect(clue.length).toBeGreaterThan(5);
    }
  });

  test('the map has no ids that are not in the catalog', () => {
    const ids = new Set(problems.map((p) => p.id));
    expect(Object.keys(PROBLEM_PATTERNS).filter((id) => !ids.has(id))).toEqual([]);
  });

  test('the clue never gives away the technique by name', () => {
    for (const [id, [technique, , clue]] of Object.entries(PROBLEM_PATTERNS)) {
      expect(clue.toLowerCase(), id).not.toContain(TECHNIQUES[technique].name.toLowerCase());
    }
  });
});

describe('questions', () => {
  test('each question has four distinct options per part, including the right one', () => {
    const rng = createRng(7);
    for (const problem of problems) {
      const q = buildQuestion(problem, rng);
      for (const field of ['technique', 'structure', 'complexity']) {
        const keys = q.options[field].map((o) => o.key);
        expect(new Set(keys).size, `${problem.id} ${field}`).toBe(4);
        expect(keys).toContain(q.answer[field]);
      }
    }
  });

  test('structure distractors never start with the same word as the answer', () => {
    const rng = createRng(11);
    const head = (label) => label.toLowerCase().split(/[\s(/+]/)[0];
    for (const problem of problems) {
      const q = buildQuestion(problem, rng);
      const wrong = q.options.structure.filter((o) => o.key !== q.answer.structure);
      expect(wrong.every((o) => head(o.label) !== head(q.answer.structure)), problem.id).toBe(true);
    }
  });

  test('the title is not part of the statement shown before answering', () => {
    const q = buildQuestion(problems.find((p) => p.id === 'sliding-window-maximum'), createRng(1));
    expect(q.statement.toLowerCase()).not.toContain('sliding window maximum');
  });

  test('scoring gives 2 points for the technique and 1 each for structure and complexity', () => {
    const q = buildQuestion(problems.find((p) => p.id === 'two-sum'), createRng(3));
    expect(scoreAnswer(q, q.answer)).toMatchObject({ points: 4, perfect: true });
    expect(scoreAnswer(q, { ...q.answer, complexity: 'O(n²)' })).toMatchObject({ points: 3, perfect: false });
    expect(scoreAnswer(q, { ...q.answer, technique: 'twoPointers' })).toMatchObject({ points: 2 });
  });
});

describe('rounds', () => {
  test('a seeded round is reproducible, unique, and has at most two of any technique', () => {
    const a = buildRound(problems, { seed: 42 });
    const b = buildRound(problems, { seed: 42 });
    expect(a.map((q) => q.problemId)).toEqual(b.map((q) => q.problemId));
    expect(new Set(a.map((q) => q.problemId)).size).toBe(10);
    const counts = {};
    a.forEach((q) => { counts[q.answer.technique] = (counts[q.answer.technique] || 0) + 1; });
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(2);
  });

  test('a topic filter only draws from that topic', () => {
    const round = buildRound(problems, { seed: 5, topic: 'Graphs' });
    expect(round.length).toBeGreaterThan(0);
    expect(round.every((q) => q.topic === 'Graphs')).toBe(true);
  });

  test('weak techniques come up more often than mastered ones', () => {
    const stats = {};
    for (const key of Object.keys(TECHNIQUES)) stats[key] = { seen: 20, correct: 20, streak: 20 };
    stats.monoStack = { seen: 20, correct: 2, streak: 0 };
    let hits = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      hits += buildRound(problems, { seed, stats }).filter((q) => q.answer.technique === 'monoStack').length;
    }
    let baseline = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      baseline += buildRound(problems, { seed }).filter((q) => q.answer.technique === 'monoStack').length;
    }
    expect(hits).toBeGreaterThan(baseline * 1.5);
  });

  test('summaries list confusions and missed problems', () => {
    const round = buildRound(problems, { seed: 9, size: 3 });
    const results = round.map((question, i) => {
      const response = i === 0
        ? { ...question.answer, technique: question.options.technique.find((o) => o.key !== question.answer.technique).key }
        : question.answer;
      return { question, response, result: scoreAnswer(question, response) };
    });
    const summary = summariseRound(results);
    expect(summary.techniqueCorrect).toBe(2);
    expect(summary.missed.map((q) => q.problemId)).toEqual([round[0].problemId]);
    expect(summary.confusions[0].actual).toBe(TECHNIQUES[round[0].answer.technique].name);
    expect(summary.max).toBe(12);
  });
});

describe('stats storage', () => {
  test('stats update per technique and survive a save/load round trip', () => {
    const q = buildQuestion(problems.find((p) => p.id === 'daily-temperatures'), createRng(2));
    let stats = updateStats({}, q, scoreAnswer(q, q.answer), new Date('2026-01-01'));
    stats = updateStats(stats, q, scoreAnswer(q, { ...q.answer, technique: 'stack' }), new Date('2026-01-02'));
    expect(stats.monoStack).toMatchObject({ seen: 2, correct: 1, streak: 0 });

    const memory = new Map();
    const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
    saveTrainerStats(stats, storage);
    expect(loadTrainerStats(storage)).toEqual(stats);
  });

  test('corrupt or hostile stored stats are cleaned', () => {
    const storage = {
      getItem: () => JSON.stringify({ monoStack: { seen: 3, correct: 99 }, __proto__x: { seen: 1 }, bogus: 4 }),
    };
    expect(loadTrainerStats(storage)).toEqual({ monoStack: { seen: 3, correct: 3, streak: 0, lastSeenAt: '' } });
    expect(loadTrainerStats({ getItem: () => '{not json' })).toEqual({});
  });
});
