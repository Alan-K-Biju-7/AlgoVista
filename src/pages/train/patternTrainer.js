import { COMPLEXITY_CLASSES, PROBLEM_PATTERNS, TECHNIQUES, patternFor } from './patternCatalog';

export const TRAINER_STORAGE_KEY = 'algovista.train.patterns.v1';
export const ROUND_SIZE = 10;

// Techniques that are easy to confuse with each other. Wrong options are
// drawn from here first, so a drill tests discrimination, not elimination.
const CONFUSABLE = {
  hashLookup: ['counting', 'twoPointers', 'slidingWindow', 'prefixSuffix'],
  counting: ['hashLookup', 'slidingWindow', 'heapTopK'],
  prefixSuffix: ['kadane', 'twoPointers', 'dp1'],
  twoPointers: ['slidingWindow', 'binarySearch', 'hashLookup'],
  slidingWindow: ['twoPointers', 'hashLookup', 'monoDeque', 'dp1'],
  monoDeque: ['slidingWindow', 'heapTopK', 'monoStack'],
  stack: ['monoStack', 'backtracking', 'greedy'],
  monoStack: ['stack', 'monoDeque', 'twoPointers'],
  binarySearch: ['binarySearchAnswer', 'twoPointers', 'bstProperty'],
  binarySearchAnswer: ['binarySearch', 'greedy', 'heapTopK'],
  fastSlow: ['hashLookup', 'twoPointers', 'listRewire'],
  listRewire: ['fastSlow', 'hashLinkedList', 'stack'],
  hashLinkedList: ['listRewire', 'hashLookup', 'heapTopK'],
  treeDfs: ['treeBfs', 'bstProperty', 'backtracking'],
  treeBfs: ['treeDfs', 'multiBfs', 'graphTraversal'],
  bstProperty: ['treeDfs', 'binarySearch', 'treeBfs'],
  trie: ['hashLookup', 'backtracking', 'treeDfs'],
  heapTopK: ['twoHeaps', 'counting', 'intervals'],
  twoHeaps: ['heapTopK', 'binarySearch', 'bstProperty'],
  backtracking: ['dp1', 'treeDfs', 'gridSearch'],
  gridSearch: ['multiBfs', 'backtracking', 'unionFind'],
  multiBfs: ['gridSearch', 'shortestPath', 'treeBfs'],
  topoSort: ['graphTraversal', 'unionFind', 'stack'],
  unionFind: ['graphTraversal', 'topoSort', 'gridSearch'],
  graphTraversal: ['topoSort', 'shortestPath', 'unionFind'],
  shortestPath: ['bellmanFord', 'multiBfs', 'mst'],
  bellmanFord: ['shortestPath', 'dp2', 'multiBfs'],
  mst: ['shortestPath', 'unionFind', 'greedy'],
  eulerPath: ['topoSort', 'backtracking', 'graphTraversal'],
  dp1: ['greedy', 'backtracking', 'dp2', 'kadane'],
  dp2: ['dp1', 'backtracking', 'greedy'],
  kadane: ['dp1', 'slidingWindow', 'prefixSuffix'],
  greedy: ['dp1', 'intervals', 'kadane'],
  intervals: ['greedy', 'heapTopK', 'binarySearch'],
  bits: ['mathSimulation', 'hashLookup', 'counting'],
  mathSimulation: ['bits', 'twoPointers', 'dp2'],
};

const NEIGHBOUR_COMPLEXITY = {
  'O(1)': ['O(log n)', 'O(n)'],
  'O(log n)': ['O(1)', 'O(n)', 'O(n log n)'],
  'O(n)': ['O(n log n)', 'O(n²)', 'O(log n)'],
  'O(n log n)': ['O(n)', 'O(n²)', 'O(n log k)'],
  'O(n log k)': ['O(n log n)', 'O(n)', 'O(n·k log k)'],
  'O(n·k log k)': ['O(n log n)', 'O(n²)', 'O(n)'],
  'O(n²)': ['O(n log n)', 'O(n)', 'O(n³)'],
  'O(m·n)': ['O(n²)', 'O(n)', 'O(2ⁿ)'],
  'O(n³)': ['O(n²)', 'O(m·n)', 'O(2ⁿ)'],
  'O(2ⁿ)': ['O(n²)', 'O(n log n)', 'O(n³)'],
};

export function createRng(seed = Date.now()) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickOptions(correct, preferred, pool, rng, size = 4) {
  const chosen = [correct];
  for (const candidate of [...shuffle(preferred, rng), ...shuffle(pool, rng)]) {
    if (chosen.length >= size) break;
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }
  return shuffle(chosen, rng);
}

export function buildQuestion(problem, rng = createRng()) {
  const info = patternFor(problem.id);
  if (!info) return null;
  const { techniqueKey, technique, complexity } = info;
  const techniqueOptions = pickOptions(
    techniqueKey,
    CONFUSABLE[techniqueKey] || [],
    Object.keys(TECHNIQUES),
    rng,
  ).map((key) => ({ key, label: TECHNIQUES[key].name }));

  const correctStructure = technique.structure;
  const structurePool = [...new Set(Object.values(TECHNIQUES).map((t) => t.structure))];
  const structureNeighbours = (CONFUSABLE[techniqueKey] || []).map((key) => TECHNIQUES[key].structure);
  // Leave out near-duplicates of the answer ("Queue" next to "Queue seeded
  // with every source"), which would mark a reasonable answer wrong.
  const head = (label) => label.toLowerCase().split(/[\s(/+]/)[0];
  const distinct = (label) => head(label) !== head(correctStructure);
  const structureOptions = pickOptions(
    correctStructure,
    structureNeighbours.filter(distinct),
    structurePool.filter(distinct),
    rng,
  ).map((label) => ({ key: label, label }));

  const complexityOptions = pickOptions(
    complexity,
    NEIGHBOUR_COMPLEXITY[complexity] || [],
    COMPLEXITY_CLASSES,
    rng,
  ).map((label) => ({ key: label, label }));

  return {
    problemId: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    topic: problem.pattern,
    statement: problem.description,
    example: problem.examples?.[0] || null,
    answer: { technique: techniqueKey, structure: correctStructure, complexity },
    options: { technique: techniqueOptions, structure: structureOptions, complexity: complexityOptions },
    explain: { ...info, catalogComplexity: problem.timeO },
  };
}

// Weakest techniques first: an unseen technique counts as 50% accuracy.
export function techniqueWeight(stats, key) {
  const entry = stats?.[key];
  if (!entry || !entry.seen) return 1;
  const accuracy = entry.correct / entry.seen;
  return 0.25 + (1 - accuracy) * 1.5;
}

export function buildRound(problems, { size = ROUND_SIZE, seed, topic = 'all', stats = {} } = {}) {
  const rng = createRng(seed ?? Date.now());
  const eligible = problems.filter((p) => PROBLEM_PATTERNS[p.id] && (topic === 'all' || p.pattern === topic));
  const weighted = eligible.map((problem) => ({
    problem,
    score: rng() * techniqueWeight(stats, PROBLEM_PATTERNS[problem.id][0]),
  }));
  weighted.sort((a, b) => b.score - a.score);

  // Avoid a round that is mostly one technique.
  const perTechnique = {};
  const picked = [];
  for (const { problem } of weighted) {
    const key = PROBLEM_PATTERNS[problem.id][0];
    if ((perTechnique[key] || 0) >= 2) continue;
    perTechnique[key] = (perTechnique[key] || 0) + 1;
    picked.push(problem);
    if (picked.length >= size) break;
  }
  return picked.map((problem) => buildQuestion(problem, rng)).filter(Boolean);
}

export function scoreAnswer(question, response) {
  const parts = {
    technique: response.technique === question.answer.technique,
    structure: response.structure === question.answer.structure,
    complexity: response.complexity === question.answer.complexity,
  };
  const points = (parts.technique ? 2 : 0) + (parts.structure ? 1 : 0) + (parts.complexity ? 1 : 0);
  return { parts, points, max: 4, perfect: points === 4 };
}

export function updateStats(stats, question, result, now = new Date()) {
  const key = question.answer.technique;
  const previous = stats[key] || { seen: 0, correct: 0, streak: 0 };
  const correct = result.parts.technique;
  return {
    ...stats,
    [key]: {
      seen: previous.seen + 1,
      correct: previous.correct + (correct ? 1 : 0),
      streak: correct ? previous.streak + 1 : 0,
      lastSeenAt: now.toISOString(),
    },
  };
}

export function summariseRound(results) {
  const points = results.reduce((sum, r) => sum + r.result.points, 0);
  const max = results.reduce((sum, r) => sum + r.result.max, 0);
  const missed = results.filter((r) => !r.result.parts.technique).map((r) => r.question);
  const confusions = {};
  for (const r of results) {
    if (r.result.parts.technique) continue;
    const pair = `${r.response.technique}→${r.question.answer.technique}`;
    confusions[pair] = (confusions[pair] || 0) + 1;
  }
  return {
    points,
    max,
    pct: max ? Math.round((points / max) * 100) : 0,
    techniqueCorrect: results.filter((r) => r.result.parts.technique).length,
    missed,
    confusions: Object.entries(confusions)
      .sort((a, b) => b[1] - a[1])
      .map(([pair, count]) => {
        const [chosen, actual] = pair.split('→');
        return { chosen: TECHNIQUES[chosen]?.name || chosen, actual: TECHNIQUES[actual]?.name || actual, count };
      }),
  };
}

export function loadTrainerStats(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(TRAINER_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!TECHNIQUES[key] || !value || typeof value !== 'object') continue;
      const seen = Math.max(0, Math.floor(Number(value.seen) || 0));
      const correct = Math.min(seen, Math.max(0, Math.floor(Number(value.correct) || 0)));
      clean[key] = { seen, correct, streak: Math.max(0, Math.floor(Number(value.streak) || 0)), lastSeenAt: String(value.lastSeenAt || '') };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveTrainerStats(stats, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TRAINER_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Storage can be full or blocked; the drill still works for this visit.
  }
}
