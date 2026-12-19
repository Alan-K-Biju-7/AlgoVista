export default {
  id: 'kth-smallest-integer-in-bst',
  title: 'Kth Smallest Integer in BST',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the kth smallest value in a binary search tree.',
  examples: [
    { input: 'root = [3,1,4,null,2], k = 1', output: '1' },
    { input: 'root = [5,3,6,2,4,null,null,1], k = 3', output: '3' },
  ],
  testCases: [
    { input: [[3,1,4,null,2], 1], expected: 1 },
    { input: [[5,3,6,2,4,null,null,1], 3], expected: 3 },
    { input: [[2,1,3], 2], expected: 2 },
  ],
  hints: [
    'In-order traversal of a BST yields values in ascending order.',
    'Count nodes as you visit them.',
    'Return when you reach the kth visit.',
  ],
  pattern_explanation:
    'BST ordering turns in-order traversal into a sorted walk, so counting visits gives the kth smallest element directly.',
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

function solve(values, k) {
  // Iterative in-order walk: the k-th visited node is the answer.
  const stack = [];
  let node = buildTree(values);
  while (node || stack.length) {
    while (node) { stack.push(node); node = node.left; }
    node = stack.pop();
    k -= 1;
    if (k === 0) return node.val;
    node = node.right;
  }
  return null;
}`,
};
