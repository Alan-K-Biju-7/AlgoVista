export default {
  id: 'clone-graph',
  title: 'Clone Graph',
  difficulty: 'Medium',
  pattern: 'Graphs',
  timeO: 'O(V + E)',
  spaceO: 'O(V)',
  viz: 'graph',
  concept: 'graphs',
  description:
    'You get node 1 of a connected undirected graph. Each Node has val and neighbors (an array of Nodes). Return a deep copy of the whole graph: new nodes only, with the same values and neighbour order. In tests the graph is written as an adjacency list for nodes 1..n.',
  examples: [
    { input: 'adjList = [[2,4],[1,3],[2,4],[1,3]]', output: '[[2,4],[1,3],[2,4],[1,3]]' },
    { input: 'adjList = [[]]', output: '[[]]' },
  ],
  testCases: [
    { input: [[[2,4],[1,3],[2,4],[1,3]]], expected: [[2,4],[1,3],[2,4],[1,3]] },
    { input: [[[]]], expected: [[]] },
    { input: [[]], expected: [] },
  ],
  hints: [
    'If you revisit a node during traversal, you should return the already-created copy.',
    'Use a map from original node id to cloned node.',
    'Clone neighbors recursively or iteratively after creating the current copy.',
  ],
  pattern_explanation:
    'Graph cloning is graph traversal plus memoization: each original node maps to exactly one clone.',
  solution: `// class Node { val; neighbors } is provided: new Node(val, neighbors = [])
function solve(node) {
  if (!node) return null;
  const copies = new Map([[node, new Node(node.val)]]);
  const queue = [node];

  while (queue.length) {
    const current = queue.shift();
    for (const neighbor of current.neighbors) {
      if (!copies.has(neighbor)) {
        copies.set(neighbor, new Node(neighbor.val));
        queue.push(neighbor);
      }
      copies.get(current).neighbors.push(copies.get(neighbor));
    }
  }
  return copies.get(node);
}`,
};
