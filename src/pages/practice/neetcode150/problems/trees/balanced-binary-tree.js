export default {
  id: 'balanced-binary-tree',
  title: 'Balanced Binary Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return true if the binary tree is height-balanced, otherwise return false.',
  examples: [
    { input: 'root = [3,9,20,null,null,15,7]', output: 'true' },
    { input: 'root = [1,2,2,3,3,null,null,4,4]', output: 'false' },
  ],
  testCases: [
    { input: [[3,9,20,null,null,15,7]], expected: true },
    { input: [[1,2,2,3,3,null,null,4,4]], expected: false },
    { input: [[]], expected: true },
  ],
  hints: [
    'You need subtree heights to check balance.',
    'A node is balanced only if both subtrees are balanced and their heights differ by at most 1.',
    'Return both the balance status and the height from DFS.',
  ],
  pattern_explanation:
    'A bottom-up DFS avoids recomputing heights by returning both subtree height and whether that subtree is balanced.',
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
  // Height of a balanced subtree, or -1 as soon as any subtree is unbalanced.
  function height(node) {
    if (!node) return 0;
    const left = height(node.left);
    if (left < 0) return -1;
    const right = height(node.right);
    if (right < 0 || Math.abs(left - right) > 1) return -1;
    return 1 + Math.max(left, right);
  }
  return height(buildTree(values)) >= 0;
}`,
};
