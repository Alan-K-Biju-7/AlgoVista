// Ten-question placement check for the beginner path. Questions follow the
// curriculum order; the first section with a wrong answer is where the
// learner should start.

export const PLACEMENT_STORAGE_KEY = 'algovista.placement.v1';

export const PLACEMENT_QUESTIONS = [
  {
    id: 'big-o',
    sectionId: 'foundations',
    prompt: 'A loop runs once for every item in a list of n items, and does a fixed amount of work each time. How does its running time grow?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 2,
    explain: 'One pass with constant work per item is linear: double the items, double the time.',
  },
  {
    id: 'recursion',
    sectionId: 'foundations',
    prompt: 'What stops a recursive function from calling itself forever?',
    options: ['A base case that returns without recursing', 'A global counter', 'Using a for loop inside it', 'Returning a value'],
    answer: 0,
    explain: 'Every recursion needs a base case that answers directly; each call must move closer to it.',
  },
  {
    id: 'binary-search',
    sectionId: 'arrays',
    prompt: 'Binary search finds a value in O(log n). What must be true of the array?',
    options: ['It has no duplicates', 'It is sorted', 'Its length is a power of two', 'It contains only positive numbers'],
    answer: 1,
    explain: 'Only a sorted array lets one comparison rule out a whole half.',
  },
  {
    id: 'two-pointers',
    sectionId: 'arrays',
    prompt: 'In a sorted array you want two numbers that add up to a target. Left pointer at the start, right at the end, and their sum is too small. What do you move?',
    options: ['Move the right pointer left', 'Move the left pointer right', 'Move both pointers', 'Restart from the middle'],
    answer: 1,
    explain: 'Moving left rightward is the only move that can increase the sum.',
  },
  {
    id: 'strings',
    sectionId: 'strings',
    prompt: 'Two words are anagrams of each other when…',
    options: ['they have the same length', 'they use the same letters the same number of times', 'one is the other reversed', 'they start with the same letter'],
    answer: 1,
    explain: 'Anagrams have identical letter counts, which is why counting is the usual check.',
  },
  {
    id: 'linked-list',
    sectionId: 'linked-list',
    prompt: 'While reversing a singly linked list, why do you save node.next before changing node.next?',
    options: ['To make the code faster', 'Otherwise the rest of the list is lost', 'Because JavaScript requires it', 'To count the nodes'],
    answer: 1,
    explain: 'Once node.next points backwards, the only route to the rest of the list is the saved reference.',
  },
  {
    id: 'stack',
    sectionId: 'stack',
    prompt: 'Which structure checks that brackets like ( [ { } ] ) are balanced most naturally?',
    options: ['Queue', 'Stack', 'Hash set', 'Sorted array'],
    answer: 1,
    explain: 'Each closing bracket must match the most recent open one: last in, first out.',
  },
  {
    id: 'hashing',
    sectionId: 'hashing',
    prompt: 'You need to know whether you have already seen a value, many times over. The usual average cost per check with a hash set is…',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answer: 0,
    explain: 'Hashing jumps straight to the bucket, so a lookup is constant time on average.',
  },
  {
    id: 'trees',
    sectionId: 'trees',
    prompt: 'Which traversal of a binary search tree visits the values in sorted order?',
    options: ['Pre-order', 'In-order', 'Post-order', 'Level order'],
    answer: 1,
    explain: 'In-order visits left subtree, node, right subtree: smaller, then equal, then larger.',
  },
  {
    id: 'graphs',
    sectionId: 'graphs',
    prompt: 'In an unweighted graph, which search finds the shortest path (fewest edges) from a start node?',
    options: ['Depth-first search', 'Breadth-first search', 'Binary search', 'Topological sort'],
    answer: 1,
    explain: 'BFS explores in rings of distance 1, 2, 3…, so the first time it reaches a node is by a shortest path.',
  },
];

/**
 * Score answers (index per question, or undefined) and pick where to start:
 * the section of the first wrong answer, or the first section after the last
 * one tested when everything is right.
 */
export function placeLearner(answers, sectionOrder) {
  const results = PLACEMENT_QUESTIONS.map((q, i) => ({ question: q, correct: answers[i] === q.answer }));
  const firstMiss = results.find((r) => !r.correct);
  const score = results.filter((r) => r.correct).length;
  let startSectionId;
  if (firstMiss) {
    startSectionId = firstMiss.question.sectionId;
  } else {
    const lastTested = PLACEMENT_QUESTIONS[PLACEMENT_QUESTIONS.length - 1].sectionId;
    const at = sectionOrder.indexOf(lastTested);
    startSectionId = sectionOrder[Math.min(at + 1, sectionOrder.length - 1)];
  }
  const startIndex = sectionOrder.indexOf(startSectionId);
  const passedSections = sectionOrder.slice(0, Math.max(0, startIndex));
  const toRevisit = [...new Set(results.filter((r) => !r.correct).map((r) => r.question.sectionId))];
  return { score, total: results.length, startSectionId, passedSections, toRevisit, results };
}

export function loadPlacement(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(PLACEMENT_STORAGE_KEY) || 'null');
    return parsed && typeof parsed.startSectionId === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function savePlacement(placement, storage = globalThis.localStorage) {
  const stored = {
    startSectionId: placement.startSectionId,
    passedSections: placement.passedSections,
    toRevisit: placement.toRevisit,
    score: placement.score,
    total: placement.total,
    at: new Date().toISOString(),
  };
  try {
    storage?.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Still applied for this visit.
  }
  return stored;
}
