export default {
  id: 'invert-binary-tree',
  title: 'Invert Binary Tree',
  difficulty: 'Easy',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Invert a binary tree by swapping the left and right child of every node.',
  examples: [
    { input: 'root = [4,2,7,1,3,6,9]', output: '[4,7,2,9,6,3,1]' },
    { input: 'root = [2,1,3]', output: '[2,3,1]' },
  ],
  testCases: [
    { input: [[4,2,7,1,3,6,9]], expected: [4,7,2,9,6,3,1] },
    { input: [[2,1,3]], expected: [2,3,1] },
    { input: [[]], expected: [] },
  ],
  hints: [
    'At each node, swap the left and right subtree.',
    'Then recursively invert each child subtree.',
    'The null node is the base case.',
  ],
  pattern_explanation:
    'This is a direct recursive tree transformation: solve the same swap operation independently on each subtree.',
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

function toLevelOrder(root) {
  const out = [];
  const queue = [root];
  while (queue.length) {
    const node = queue.shift();
    if (!node) { out.push(null); continue; }
    out.push(node.val);
    queue.push(node.left, node.right);
  }
  while (out.length && out[out.length - 1] == null) out.pop();
  return out;
}

function solve(values) {
  function invert(node) {
    if (!node) return null;
    [node.left, node.right] = [invert(node.right), invert(node.left)];
    return node;
  }
  return toLevelOrder(invert(buildTree(values)));
}`,
};
