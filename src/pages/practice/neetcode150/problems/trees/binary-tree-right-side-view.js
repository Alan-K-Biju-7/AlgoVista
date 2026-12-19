export default {
  id: 'binary-tree-right-side-view',
  title: 'Binary Tree Right Side View',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(n)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the values of the nodes visible when looking at the tree from the right side.',
  examples: [
    { input: 'root = [1,2,3,null,5,null,4]', output: '[1,3,4]' },
    { input: 'root = [1,2,3,4,null,null,null,5]', output: '[1,3,4,5]' },
  ],
  testCases: [
    { input: [[1,2,3,null,5,null,4]], expected: [1,3,4] },
    { input: [[1,2,3,4,null,null,null,5]], expected: [1,3,4,5] },
    { input: [[]], expected: [] },
  ],
  hints: [
    'Only one node per depth is visible from the right.',
    'With BFS, that is the last node processed at each level.',
    'With DFS, visit right children before left children.',
  ],
  pattern_explanation:
    'Right-side visibility is a per-level question, so either BFS level boundaries or right-first DFS can capture the visible node at each depth.',
  solution: `function buildTree(values) {
  // LeetCode-style level order: children of each real node, left to right.
  if (!values.length || values[0] == null) return null;
  const root = { val: values[0], left: null, right: null };
  const queue = [root];
  let i = 1;
  while (queue.length && i < values.length) {
    const node = queue.shift();
    if (i < values.length && values[i] != null) {
      node.left = { val: values[i], left: null, right: null };
      queue.push(node.left);
    }
    i += 1;
    if (i < values.length && values[i] != null) {
      node.right = { val: values[i], left: null, right: null };
      queue.push(node.right);
    }
    i += 1;
  }
  return root;
}

function solve(values) {
  const root = buildTree(values);
  if (!root) return [];
  const out = [];
  let level = [root];
  while (level.length) {
    out.push(level[level.length - 1].val);
    level = level.flatMap((node) => [node.left, node.right].filter(Boolean));
  }
  return out;
}`,
};
