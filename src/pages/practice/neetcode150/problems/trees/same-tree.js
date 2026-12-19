export default {
  id: 'same-tree',
  title: 'Same Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return true if two binary trees are structurally identical and have the same node values.',
  examples: [
    { input: 'p = [1,2,3], q = [1,2,3]', output: 'true' },
    { input: 'p = [1,2], q = [1,null,2]', output: 'false' },
  ],
  testCases: [
    { input: [[1,2,3], [1,2,3]], expected: true },
    { input: [[1,2], [1,null,2]], expected: false },
    { input: [[1,2,1], [1,1,2]], expected: false },
  ],
  hints: [
    'If both nodes are null, that part matches.',
    'If exactly one node is null, the trees differ.',
    'Otherwise compare values and recurse on left and right children.',
  ],
  pattern_explanation:
    'Tree equality is a structural recursive check: every matching node requires equal values plus equal left and right subtrees.',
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

function solve(p, q) {
  function same(a, b) {
    if (!a && !b) return true;
    if (!a || !b || a.val !== b.val) return false;
    return same(a.left, b.left) && same(a.right, b.right);
  }
  return same(buildTree(p), buildTree(q));
}`,
};
