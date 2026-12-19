export default {
  id: 'lowest-common-ancestor-of-a-binary-search-tree',
  title: 'Lowest Common Ancestor of a Binary Search Tree',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(h)',
  spaceO: 'O(1)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the lowest common ancestor of two nodes in a binary search tree.',
  examples: [
    { input: 'root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 8', output: '6' },
    { input: 'root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 4', output: '2' },
  ],
  testCases: [
    { input: [[6,2,8,0,4,7,9,null,null,3,5], 2, 8], expected: 6 },
    { input: [[6,2,8,0,4,7,9,null,null,3,5], 2, 4], expected: 2 },
    { input: [[2,1], 2, 1], expected: 2 },
  ],
  hints: [
    'Use the BST ordering property.',
    'If both nodes are smaller, go left; if both are larger, go right.',
    'If they split around the current node, you found the LCA.',
  ],
  pattern_explanation:
    'The BST property lets you move directly toward both nodes until their paths diverge, which identifies the lowest common ancestor.',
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

function solve(values, p, q) {
  let node = buildTree(values);
  while (node) {
    if (p < node.val && q < node.val) node = node.left;
    else if (p > node.val && q > node.val) node = node.right;
    else return node.val;
  }
  return null;
}`,
};
