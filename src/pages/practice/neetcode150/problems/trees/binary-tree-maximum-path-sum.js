export default {
  id: 'binary-tree-maximum-path-sum',
  title: 'Binary Tree Maximum Path Sum',
  difficulty: 'Hard',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the maximum path sum of any non-empty path in the binary tree.',
  examples: [
    { input: 'root = [1,2,3]', output: '6' },
    { input: 'root = [-10,9,20,null,null,15,7]', output: '42' },
  ],
  testCases: [
    { input: [[1,2,3]], expected: 6 },
    { input: [[-10,9,20,null,null,15,7]], expected: 42 },
    { input: [[-3]], expected: -3 },
  ],
  hints: [
    'A path can bend at one node and use both left and right branches only there.',
    'When returning to a parent, you can extend through only one child.',
    'Ignore negative branch gains with max(0, gain).',
  ],
  pattern_explanation:
    'Tree DP separates two ideas: the best path anywhere in the subtree, and the best upward gain the current node can contribute to its parent.',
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
  let best = -Infinity;
  function gain(node) {
    if (!node) return 0;
    const left = Math.max(0, gain(node.left));
    const right = Math.max(0, gain(node.right));
    best = Math.max(best, node.val + left + right);
    return node.val + Math.max(left, right);
  }
  gain(buildTree(values));
  return best;
}`,
};
