export default {
  id: 'subtree-of-another-tree',
  title: 'Subtree of Another Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n * m)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return true if subRoot is a subtree of root.',
  examples: [
    { input: 'root = [3,4,5,1,2], subRoot = [4,1,2]', output: 'true' },
    { input: 'root = [3,4,5,1,2,null,null,null,null,0], subRoot = [4,1,2]', output: 'false' },
  ],
  testCases: [
    { input: [[3,4,5,1,2], [4,1,2]], expected: true },
    { input: [[3,4,5,1,2,null,null,null,null,0], [4,1,2]], expected: false },
    { input: [[1,1], [1]], expected: true },
  ],
  hints: [
    'You already know how to compare two trees for exact equality.',
    'At each node in root, ask whether the subtree there matches subRoot.',
    'If not, recurse into the left and right subtree.',
  ],
  pattern_explanation:
    'This combines tree traversal with tree equality checking: search every possible root candidate and compare structures recursively.',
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

function solve(root, subRoot) {
  function same(a, b) {
    if (!a && !b) return true;
    if (!a || !b || a.val !== b.val) return false;
    return same(a.left, b.left) && same(a.right, b.right);
  }
  const sub = buildTree(subRoot);
  function dfs(node) {
    if (!node) return !sub;
    return same(node, sub) || dfs(node.left) || dfs(node.right);
  }
  return dfs(buildTree(root));
}`,
};
