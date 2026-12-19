export default {
  id: 'maximum-depth-of-binary-tree',
  title: 'Maximum Depth of Binary Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the maximum depth of a binary tree.',
  examples: [
    { input: 'root = [3,9,20,null,null,15,7]', output: '3' },
    { input: 'root = [1,null,2]', output: '2' },
  ],
  testCases: [
    { input: [[3,9,20,null,null,15,7]], expected: 3 },
    { input: [[1,null,2]], expected: 2 },
    { input: [[]], expected: 0 },
  ],
  hints: [
    'The depth of an empty tree is 0.',
    'The depth of a node depends on the deeper of its two subtrees.',
    'Use recursion to compute subtree depths.',
  ],
  pattern_explanation:
    'Each subtree returns its own depth, and the current node adds one on top of the larger child depth.',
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
  function depth(node) {
    if (!node) return 0;
    return 1 + Math.max(depth(node.left), depth(node.right));
  }
  return depth(buildTree(values));
}`,
};
