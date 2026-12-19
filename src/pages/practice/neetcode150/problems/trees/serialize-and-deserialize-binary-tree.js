export default {
  id: 'serialize-and-deserialize-binary-tree',
  title: 'Serialize and Deserialize Binary Tree',
  difficulty: 'Hard',
  pattern: 'Trees',
  timeO: 'O(n)',
  spaceO: 'O(n)',
  viz: 'tree',
  concept: 'trees',
  description:
    'Write serialize(root), which turns a binary tree into a string, and deserialize(data), which rebuilds exactly the same tree from that string. Any string format works. The two functions run in separate programs, so only the string can carry the tree. Trees are shown in level order.',
  examples: [
    { input: 'root = [1,2,3,null,null,4,5]', output: 'deserialize(serialize(root)) = [1,2,3,null,null,4,5]' },
    { input: 'root = []', output: 'deserialize(serialize(root)) = []' },
  ],
  testCases: [
    { input: [[1,2,3,null,null,4,5]], expected: [1,2,3,null,null,4,5] },
    { input: [[]], expected: [] },
  ],
  hints: [
    'A traversal order plus null markers is enough to preserve tree structure.',
    'Level-order with placeholders is easy to serialize and rebuild.',
    'Deserialization should consume values in the same order they were encoded.',
  ],
  pattern_explanation:
    'Serialization works by recording both node values and missing-child positions, so deserialization can rebuild the exact original structure.',
  solution: `// class TreeNode { val; left; right } is provided: new TreeNode(val, left, right)
function serialize(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) { out.push('N'); continue; }
    out.push(String(node.val));
    stack.push(node.right, node.left);
  }
  return out.join(',');
}

function deserialize(data) {
  const values = data.split(',');
  let i = 0;
  // Pre-order with null markers, rebuilt with an explicit stack of
  // "fill this side next" slots so deep trees do not overflow recursion.
  const read = () => (values[i] === 'N' ? (i++, null) : new TreeNode(Number(values[i++])));
  const root = read();
  const slots = root ? [[root, 'right'], [root, 'left']] : [];
  while (slots.length) {
    const [parent, side] = slots.pop();
    const child = read();
    parent[side] = child;
    if (child) slots.push([child, 'right'], [child, 'left']);
  }
  return root;
}`,
};
