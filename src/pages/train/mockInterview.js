import { patternFor } from './patternCatalog';

export const MOCK_HISTORY_KEY = 'algovista.train.mock.v1';
export const TIME_LIMIT_MINUTES = { Easy: 20, Medium: 35, Hard: 50 };
export const HINT_COST = 5;
export const FAILED_SUBMIT_COST = 3;

// Words that show the technique was named, in the learner's own phrasing.
const TECHNIQUE_WORDS = {
  hashLookup: ['hash', 'map', 'set', 'dictionary', 'dict', 'seen', 'lookup', 'complement'],
  counting: ['count', 'frequency', 'freq', 'bucket', 'tally', 'histogram'],
  prefixSuffix: ['prefix', 'suffix', 'left pass', 'right pass', 'running product', 'two passes'],
  twoPointers: ['two pointer', 'two-pointer', 'left and right', 'both ends', 'l and r', 'pointers'],
  slidingWindow: ['window', 'expand', 'shrink', 'left pointer', 'two pointer'],
  monoDeque: ['deque', 'monotonic', 'decreasing queue'],
  stack: ['stack', 'push', 'pop'],
  monoStack: ['monotonic', 'stack', 'next greater', 'decreasing stack', 'increasing stack'],
  binarySearch: ['binary search', 'mid', 'halve', 'half', 'log n', 'lo', 'hi'],
  binarySearchAnswer: ['binary search', 'search the answer', 'search on the answer', 'feasible', 'can we', 'mid'],
  fastSlow: ['fast', 'slow', 'tortoise', 'hare', 'floyd', 'cycle'],
  listRewire: ['dummy', 'prev', 'next pointer', 'reverse', 'rewire', 'relink', 'pointer'],
  hashLinkedList: ['hash', 'map', 'linked list', 'doubly', 'ordered dict', 'ordereddict'],
  treeDfs: ['dfs', 'recursion', 'recursive', 'depth-first', 'depth first', 'post-order', 'postorder', 'subtree'],
  treeBfs: ['bfs', 'queue', 'level', 'breadth'],
  bstProperty: ['bst', 'binary search tree', 'in-order', 'inorder', 'range', 'bounds', 'smaller', 'greater'],
  trie: ['trie', 'prefix tree', 'children'],
  heapTopK: ['heap', 'priority queue', 'min-heap', 'max-heap', 'heapq'],
  twoHeaps: ['two heaps', 'max-heap', 'min-heap', 'heap'],
  backtracking: ['backtrack', 'recursion', 'recursive', 'choose', 'undo', 'explore', 'dfs'],
  gridSearch: ['dfs', 'bfs', 'flood', 'visited', 'neighbours', 'neighbors', 'grid'],
  multiBfs: ['bfs', 'multi-source', 'multi source', 'queue', 'all sources', 'level'],
  topoSort: ['topological', 'topo', 'in-degree', 'indegree', 'kahn', 'cycle', 'prerequisite'],
  unionFind: ['union', 'find', 'disjoint', 'dsu', 'parent', 'component'],
  graphTraversal: ['bfs', 'dfs', 'visited', 'graph', 'adjacency', 'clone map'],
  shortestPath: ['dijkstra', 'heap', 'priority queue', 'shortest'],
  bellmanFord: ['bellman', 'relax', 'k stops', 'rounds', 'k + 1', 'k+1'],
  mst: ['prim', 'kruskal', 'spanning', 'mst', 'heap'],
  eulerPath: ['euler', 'hierholzer', 'every edge', 'every ticket', 'post-order', 'reverse'],
  dp1: ['dp', 'dynamic programming', 'memo', 'subproblem', 'recurrence', 'tabulation', 'bottom-up', 'bottom up'],
  dp2: ['dp', 'dynamic programming', 'table', 'grid', 'memo', 'dp[i][j]', 'recurrence', '2d'],
  kadane: ['kadane', 'running', 'current sum', 'extend', 'start fresh', 'max ending'],
  greedy: ['greedy', 'farthest', 'furthest', 'locally', 'always pick', 'best so far'],
  intervals: ['sort', 'interval', 'overlap', 'merge', 'start', 'end'],
  bits: ['xor', 'bit', 'shift', 'mask', '&', '>>'],
  mathSimulation: ['simulate', 'layer', 'transpose', 'digit', 'carry', 'formula', 'math'],
};

const EDGE_WORDS = [
  ['empty', 'no elements', 'length 0', 'n = 0', 'n=0'],
  ['single', 'one element', 'length 1', 'only one', 'n = 1', 'n=1'],
  ['duplicate', 'repeated', 'same value', 'all equal', 'all the same'],
  ['negative', 'zero', '0'],
  ['overflow', 'large', 'big', 'max int', '2^31', 'huge'],
  ['sorted', 'reverse sorted', 'descending', 'already'],
  ['null', 'none', 'leaf', 'no children', 'skewed'],
  ['cycle', 'disconnected', 'self-loop', 'isolated'],
  ['no answer', 'impossible', 'not found', 'return -1', 'no solution'],
];

const STEP_WORDS = ['first', 'then', 'next', 'finally', 'after', 'for each', 'while', 'until', 'return', '1.', '2.', '1)', '2)', 'step'];

function includesAny(text, words) {
  return words.filter((word) => text.includes(word));
}

/**
 * Offline checklist for the "explain your approach" step. It cannot judge
 * whether the idea is right, only whether the explanation covers what an
 * interviewer listens for: a named technique, a plan in steps, a complexity,
 * and edge cases.
 */
export function evaluatePlan(problem, plan) {
  const info = patternFor(problem.id);
  const text = ` ${String(plan.approach || '').toLowerCase()} `;
  const edgeText = String(plan.edgeCases || '').toLowerCase();
  const techniqueHits = info ? includesAny(text, TECHNIQUE_WORDS[info.techniqueKey] || []) : [];
  const stepHits = includesAny(text, STEP_WORDS);
  const edgeGroups = EDGE_WORDS.filter((group) => includesAny(` ${edgeText} ${text} `, group).length > 0);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const complexityRight = Boolean(info && plan.complexity === info.complexity);

  const checks = [
    {
      id: 'technique',
      ok: techniqueHits.length > 0,
      label: 'Named the technique',
      tip: info ? `An interviewer listens for the idea by name: ${info.technique.name.toLowerCase()}.` : '',
    },
    {
      id: 'steps',
      ok: stepHits.length >= 2 && words >= 25,
      label: 'Walked through the steps',
      tip: 'Say it as an ordered plan: what you set up, what each step does, what you return.',
    },
    {
      id: 'complexity',
      ok: complexityRight,
      label: 'Stated the right time complexity',
      tip: info ? `The target is ${info.complexity}.` : '',
    },
    {
      id: 'edges',
      ok: edgeGroups.length >= 2,
      label: 'Raised at least two edge cases',
      tip: 'Common ones: empty input, a single element, duplicates, negatives, no valid answer.',
    },
    {
      id: 'concise',
      ok: words > 0 && words <= 220,
      label: 'Kept it short enough to say aloud',
      tip: 'Aim for under a minute of speaking, about 60–200 words.',
    },
  ];
  return {
    checks,
    passed: checks.filter((c) => c.ok).length,
    edgeCount: edgeGroups.length,
    techniqueHits,
    words,
  };
}

/**
 * Final report, out of 100: communication 25, correctness 35, complexity 20,
 * edge cases 20, minus hint and failed-submission costs and a lateness cost.
 */
export function buildReport({ problem, plan, planReview, results, submits = 0, hintsUsed = 0, elapsedSeconds = 0, finishedBy = 'submit' }) {
  const limitSeconds = (TIME_LIMIT_MINUTES[problem.difficulty] || 35) * 60;
  const list = Array.isArray(results) ? results : [];
  const accepted = list.length > 0 && list.every((r) => r.passed);
  const graded = list.filter((r) => !r.performance);
  const passRatio = graded.length ? graded.filter((r) => r.passed).length / graded.length : 0;
  const speed = list.find((r) => r.performance);
  const hiddenFailures = list.filter((r) => r.hidden && !r.performance && !r.passed).length;
  const failedSubmits = Math.max(0, submits - (accepted ? 1 : 0));

  const check = (id) => planReview.checks.find((c) => c.id === id)?.ok;
  const communication = (check('technique') ? 9 : 0) + (check('steps') ? 10 : 0) + (check('concise') ? 6 : 0);
  const correctness = accepted ? 35 : Math.round(passRatio * 25);
  const complexity = (check('complexity') ? 10 : 0) + (speed ? (speed.passed ? 10 : 0) : accepted ? 10 : 0);
  const edges = Math.min(10, planReview.edgeCount * 5) + (list.length && hiddenFailures === 0 && passRatio > 0 ? 10 : 0);

  const late = Math.max(0, elapsedSeconds - limitSeconds);
  const penalties = {
    hints: hintsUsed * HINT_COST,
    failedSubmits: failedSubmits * FAILED_SUBMIT_COST,
    late: Math.min(15, Math.ceil(late / 60) * 2),
  };
  const raw = communication + correctness + complexity + edges;
  const total = Math.max(0, raw - penalties.hints - penalties.failedSubmits - penalties.late);

  let verdict;
  if (total >= 85) verdict = 'Strong hire';
  else if (total >= 70) verdict = 'Hire';
  else if (total >= 50) verdict = 'Lean no hire';
  else verdict = 'No hire yet';

  const nextSteps = [];
  if (!accepted) nextSteps.push(`Finish ${problem.title} in practice and trace the failing case.`);
  for (const c of planReview.checks) if (!c.ok && c.tip) nextSteps.push(c.tip);
  if (speed && !speed.passed) nextSteps.push('Your solution was too slow on the large test: aim for the target complexity before coding.');
  if (penalties.late) nextSteps.push('You ran over time. Practise saying the plan in two minutes, then code.');

  return {
    problemId: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    accepted,
    finishedBy,
    elapsedSeconds,
    limitSeconds,
    scores: { communication, correctness, complexity, edges },
    max: { communication: 25, correctness: 35, complexity: 20, edges: 20 },
    penalties,
    total,
    verdict,
    plan: { complexity: plan.complexity },
    nextSteps: nextSteps.slice(0, 4),
    at: new Date().toISOString(),
  };
}

export function pickInterviewProblem(problems, { difficulty = 'Medium', topic = 'all', recentIds = [], rng = Math.random } = {}) {
  const pool = problems.filter((p) => (difficulty === 'any' || p.difficulty === difficulty)
    && (topic === 'all' || p.pattern === topic));
  const fresh = pool.filter((p) => !recentIds.includes(p.id));
  const from = fresh.length ? fresh : pool;
  return from.length ? from[Math.floor(rng() * from.length)] : null;
}

export function loadMockHistory(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(MOCK_HISTORY_KEY) || '[]');
    return Array.isArray(parsed)
      ? parsed.filter((r) => r && typeof r.problemId === 'string' && Number.isFinite(r.total)).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

export function saveMockReport(report, storage = globalThis.localStorage) {
  const history = [report, ...loadMockHistory(storage)].slice(0, 20);
  try {
    storage?.setItem(MOCK_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Full or blocked storage: the report is still shown.
  }
  return history;
}
