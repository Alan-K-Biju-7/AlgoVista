// Seeded random input helpers for generating judge tests. The same seed always
// produces the same inputs, so generated tests are reproducible in Node (when
// building the hidden test files) and in the browser (for large speed tests).

export function createRandom(seed = 1) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const bool = (p = 0.5) => next() < p;
  const pick = (list) => list[int(0, list.length - 1)];
  const shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const array = (length, make) => Array.from({ length }, (_, i) => make(i));
  const ints = (length, lo, hi) => array(length, () => int(lo, hi));
  const distinctInts = (length, lo, hi) => {
    const span = hi - lo + 1;
    const count = Math.min(length, span);
    const seen = new Set();
    while (seen.size < count) seen.add(int(lo, hi));
    return shuffle([...seen]);
  };
  const sortedInts = (length, lo, hi) => ints(length, lo, hi).sort((a, b) => a - b);
  const string = (length, alphabet = 'abcdefghijklmnopqrstuvwxyz') =>
    array(length, () => alphabet[int(0, alphabet.length - 1)]).join('');
  const grid = (rows, cols, make) => array(rows, (r) => array(cols, (c) => make(r, c)));

  // Level-order array with nulls (LeetCode style) for a random binary tree.
  const binaryTree = (size, makeValue = () => int(-50, 50)) => {
    if (size <= 0) return [];
    const nodes = [{ value: makeValue(), left: null, right: null }];
    while (nodes.length < size) {
      const parent = pick(nodes);
      const side = bool() ? 'left' : 'right';
      if (!parent[side]) {
        const child = { value: makeValue(), left: null, right: null };
        parent[side] = child;
        nodes.push(child);
      }
    }
    return treeToLevelOrder(nodes[0]);
  };

  // Binary search tree with distinct values, built by random insertion order.
  const bst = (size, lo = -100, hi = 100) => {
    const values = distinctInts(size, lo, hi);
    let root = null;
    const insert = (node, value) => {
      if (!node) return { value, left: null, right: null };
      if (value < node.value) node.left = insert(node.left, value);
      else node.right = insert(node.right, value);
      return node;
    };
    values.forEach((value) => { root = insert(root, value); });
    return { levelOrder: treeToLevelOrder(root), values };
  };

  return { next, int, bool, pick, shuffle, array, ints, distinctInts, sortedInts, string, grid, binaryTree, bst };
}

export function treeToLevelOrder(root) {
  if (!root) return [];
  const out = [];
  const queue = [root];
  while (queue.length) {
    const node = queue.shift();
    if (!node) { out.push(null); continue; }
    out.push(node.value);
    queue.push(node.left, node.right);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

// Sizes used for generated tests. "large" is only used for speed tests.
export const SIZES = ['tiny', 'small', 'medium', 'large'];
export const sizeToN = { tiny: 3, small: 8, medium: 30, large: 20000 };
