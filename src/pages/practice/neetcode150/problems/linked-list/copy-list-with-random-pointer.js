export default {
  id: 'copy-list-with-random-pointer',
  title: 'Copy List With Random Pointer',
  difficulty: 'Medium',
  pattern: 'Linked List',
  timeO: 'O(n)',
  spaceO: 'O(n)',
  viz: 'linked-list',
  concept: 'linked-list',
  description:
    'You get the head of a linked list where each Node has val, next and random (random points to any node in the list, or null). Return the head of a deep copy: new nodes only, with next and random wired the same way. In tests the list is written as [val, index of random] pairs.',
  examples: [
    { input: 'head = [[7,null],[13,0],[11,4],[10,2],[1,0]]', output: '[[7,null],[13,0],[11,4],[10,2],[1,0]] (built from new nodes)' },
    { input: 'head = [[1,1],[2,1]]', output: '[[1,1],[2,1]] (built from new nodes)' },
  ],
  testCases: [
    {
      input: [[[7,null],[13,0],[11,4],[10,2],[1,0]]],
      expected: [[7,null],[13,0],[11,4],[10,2],[1,0]]
    },
    {
      input: [[[1,1],[2,1]]],
      expected: [[1,1],[2,1]]
    }
  ],
  hints: [
    'Each original node needs its own new clone node.',
    'A map from old node index to new node index helps wire random pointers.',
    'Make sure the copied random pointers never reference original nodes.',
  ],
  pattern_explanation:
    'The challenge is preserving two pointer relationships at once, which is why copying structure first and reconnecting references second works cleanly.',
  solution: `// class Node { val; next; random } is provided: new Node(val, next, random)
function solve(head) {
  const copies = new Map();
  for (let node = head; node; node = node.next) {
    copies.set(node, new Node(node.val));
  }
  for (let node = head; node; node = node.next) {
    const copy = copies.get(node);
    copy.next = node.next ? copies.get(node.next) : null;
    copy.random = node.random ? copies.get(node.random) : null;
  }
  return head ? copies.get(head) : null;
}`,
};
