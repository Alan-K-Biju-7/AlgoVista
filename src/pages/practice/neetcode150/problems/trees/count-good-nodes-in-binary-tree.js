export default {
  id: 'count-good-nodes-in-binary-tree',
  title: 'Count Good Nodes in Binary Tree',
  difficulty: 'Medium',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(h)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Return the number of good nodes in the binary tree.',
  examples: [
    { input: 'root = [3,1,4,3,null,1,5]', output: '4' },
    { input: 'root = [3,3,null,4,2]', output: '3' },
  ],
  testCases: [
    { input: [[3,1,4,3,null,1,5]], expected: 4 },
    { input: [[3,3,null,4,2]], expected: 3 },
    { input: [[1]], expected: 1 },
  ],
  hints: [
    'A node is good if its value is at least the maximum seen on the path from the root.',
    'Pass the path maximum down during DFS.',
    'Update the path maximum before recursing into children.',
  ],
  pattern_explanation:
    'This is a path-state DFS: each recursive call carries the best value seen so far and uses it to classify the current node.',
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
  function dfs(node, maxSoFar) {
    if (!node) return 0;
    const good = node.val >= maxSoFar ? 1 : 0;
    const nextMax = Math.max(maxSoFar, node.val);
    return good + dfs(node.left, nextMax) + dfs(node.right, nextMax);
  }
  return dfs(buildTree(values), -Infinity);
}`,
};
