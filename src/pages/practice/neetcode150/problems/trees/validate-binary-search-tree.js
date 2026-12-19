export default {
  id: 'validate-binary-search-tree',
  title: 'Validate Binary Search Tree',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return true if the binary tree is a valid binary search tree, otherwise return false.',
  examples: [
    { input: 'root = [2,1,3]', output: 'true' },
    { input: 'root = [5,1,4,null,null,3,6]', output: 'false' },
  ],
  testCases: [
    { input: [[2,1,3]], expected: true },
    { input: [[5,1,4,null,null,3,6]], expected: false },
    { input: [[5,4,6,null,null,3,7]], expected: false },
  ],
  hints: [
    'Each node inherits a valid numeric range from its ancestors.',
    'The left subtree must stay strictly below the current value.',
    'The right subtree must stay strictly above the current value.',
  ],
  pattern_explanation:
    'BST validation is a range-check DFS, where each recursive call tightens the allowed minimum and maximum bounds.',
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
  function valid(node, low, high) {
    if (!node) return true;
    if (!(low < node.val && node.val < high)) return false;
    return valid(node.left, low, node.val) && valid(node.right, node.val, high);
  }
  return valid(buildTree(values), -Infinity, Infinity);
}`,
};
