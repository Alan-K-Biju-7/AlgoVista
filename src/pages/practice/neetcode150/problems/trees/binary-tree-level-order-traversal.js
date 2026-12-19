export default {
  id: 'binary-tree-level-order-traversal',
  title: 'Binary Tree Level Order Traversal',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(n)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the level order traversal of a binary tree as a list of node values by depth.',
  examples: [
    { input: 'root = [3,9,20,null,null,15,7]', output: '[[3],[9,20],[15,7]]' },
    { input: 'root = [1]', output: '[[1]]' },
  ],
  testCases: [
    { input: [[3,9,20,null,null,15,7]], expected: [[3],[9,20],[15,7]] },
    { input: [[1]], expected: [[1]] },
    { input: [[]], expected: [] },
  ],
  hints: [
    'Use a queue instead of recursion if you want to process by level.',
    'At the start of each level, note the queue size.',
    'Process exactly that many nodes to build one level.',
  ],
  pattern_explanation:
    'Breadth-first search naturally visits a tree in depth order, and queue length boundaries separate one level from the next.',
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
    out.push(level.map((node) => node.val));
    level = level.flatMap((node) => [node.left, node.right].filter(Boolean));
  }
  return out;
}`,
};
