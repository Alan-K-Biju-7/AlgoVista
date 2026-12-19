export default {
  id: 'diameter-of-binary-tree',
  title: 'Diameter of Binary Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the length of the longest path between any two nodes in a binary tree.',
  examples: [
    { input: 'root = [1,2,3,4,5]', output: '3' },
    { input: 'root = [1,2]', output: '1' },
  ],
  testCases: [
    { input: [[1,2,3,4,5]], expected: 3 },
    { input: [[1,2]], expected: 1 },
    { input: [[1]], expected: 0 },
  ],
  hints: [
    'The longest path through a node uses the height of its left subtree plus the height of its right subtree.',
    'Use DFS to compute heights bottom-up.',
    'Track the maximum diameter seen so far during traversal.',
  ],
  pattern_explanation:
    'A single DFS can compute subtree heights and update the best diameter at each node using left height plus right height.',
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
  let best = 0;
  function height(node) {
    if (!node) return 0;
    const left = height(node.left);
    const right = height(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
  }
  height(buildTree(values));
  return best;
}`,
};
