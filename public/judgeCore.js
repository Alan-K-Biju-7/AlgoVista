/*
 * AlgoVista judge core: decides whether a learner's answer matches the
 * expected answer for a problem. Shared by the browser runner worker
 * (loaded with importScripts before any learner code runs) and by the Node
 * scripts that generate and verify test cases.
 *
 * Every built-in it needs is captured when this file loads, so learner code
 * that later overwrites Array.prototype.sort, JSON.stringify and so on cannot
 * change a verdict.
 */
(function attachJudgeCore(root) {
  'use strict';

  const isArray = Array.isArray.bind(Array);
  const arraySlice = Function.call.bind(Array.prototype.slice);
  const arraySort = Function.call.bind(Array.prototype.sort);
  const arrayMap = Function.call.bind(Array.prototype.map);
  const arrayEvery = Function.call.bind(Array.prototype.every);
  const arrayForEach = Function.call.bind(Array.prototype.forEach);
  const stringify = JSON.stringify.bind(JSON);
  const objectKeys = Object.keys.bind(Object);
  const objectIs = Object.is.bind(Object);
  const hasOwn = Function.call.bind(Object.prototype.hasOwnProperty);
  const mathAbs = Math.abs.bind(Math);
  const mathMax = Math.max.bind(Math);
  const NativeSet = Set;
  const NativeMap = Map;
  const setHas = Function.call.bind(Set.prototype.has);
  const setAdd = Function.call.bind(Set.prototype.add);
  const mapGet = Function.call.bind(Map.prototype.get);
  const mapSet = Function.call.bind(Map.prototype.set);
  const mapHas = Function.call.bind(Map.prototype.has);
  const stringSplit = Function.call.bind(String.prototype.split);
  const stringIndexOf = Function.call.bind(String.prototype.indexOf);

  const FLOAT_EPSILON = 1e-5;

  function deepEqual(actual, expected, epsilon) {
    if (typeof actual === 'number' && typeof expected === 'number') {
      if (objectIs(actual, expected)) return true;
      const tolerance = epsilon ?? 1e-9;
      return mathAbs(actual - expected) <= tolerance * mathMax(1, mathAbs(expected));
    }
    if (isArray(actual) && isArray(expected)) {
      return actual.length === expected.length
        && arrayEvery(actual, (value, index) => deepEqual(value, expected[index], epsilon));
    }
    if (actual && expected && typeof actual === 'object' && typeof expected === 'object'
      && !isArray(actual) && !isArray(expected)) {
      const actualKeys = objectKeys(actual);
      const expectedKeys = objectKeys(expected);
      return actualKeys.length === expectedKeys.length
        && arrayEvery(actualKeys, (key) => hasOwn(expected, key) && deepEqual(actual[key], expected[key], epsilon));
    }
    return objectIs(actual, expected);
  }

  function canonicalKey(value) {
    try {
      return stringify(value) ?? 'undefined';
    } catch {
      return '[unserializable]';
    }
  }

  function sortedByKey(list) {
    const copy = arraySlice(list);
    return arraySort(copy, (a, b) => {
      const ka = canonicalKey(a);
      const kb = canonicalKey(b);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }

  function sortInner(list) {
    return arrayMap(list, (item) => (isArray(item) ? sortedByKey(item) : item));
  }

  // --- Validators for problems with more than one correct answer ---------

  // Course Schedule II: any order that respects every prerequisite, or [] when
  // no order exists (the reference answer tells us which case applies).
  function validTopologicalOrder(actual, expected, input) {
    const numCourses = input[0];
    const prerequisites = input[1] || [];
    if (!isArray(actual)) return false;
    if (isArray(expected) && expected.length === 0) return actual.length === 0;
    if (actual.length !== numCourses) return false;
    const position = new NativeMap();
    let valid = true;
    arrayForEach(actual, (course, index) => {
      if (!Number.isInteger(course) || course < 0 || course >= numCourses || mapHas(position, course)) valid = false;
      mapSet(position, course, index);
    });
    if (!valid) return false;
    return arrayEvery(prerequisites, (pair) => mapGet(position, pair[1]) < mapGet(position, pair[0]));
  }

  // Alien Dictionary: any letter order consistent with the sorted word list,
  // or "" when the list is contradictory.
  function validAlienOrder(actual, expected, input) {
    const words = input[0] || [];
    if (typeof actual !== 'string') return false;
    if (expected === '') return actual === '';
    const letters = new NativeSet();
    arrayForEach(words, (word) => arrayForEach(stringSplit(word, ''), (ch) => setAdd(letters, ch)));
    const chars = stringSplit(actual, '');
    if (chars.length !== letters.size) return false;
    const rank = new NativeMap();
    let valid = true;
    arrayForEach(chars, (ch, index) => {
      if (!setHas(letters, ch) || mapHas(rank, ch)) valid = false;
      mapSet(rank, ch, index);
    });
    if (!valid) return false;
    for (let i = 0; i + 1 < words.length; i += 1) {
      const a = words[i];
      const b = words[i + 1];
      const limit = a.length < b.length ? a.length : b.length;
      let j = 0;
      while (j < limit && a[j] === b[j]) j += 1;
      if (j < limit && mapGet(rank, a[j]) > mapGet(rank, b[j])) return false;
    }
    return true;
  }

  // Longest Palindromic Substring: any palindrome in s of the longest length.
  function validLongestPalindrome(actual, expected, input) {
    const s = input[0] || '';
    if (typeof actual !== 'string' || typeof expected !== 'string') return false;
    if (actual.length !== expected.length) return false;
    let isPalindrome = true;
    for (let i = 0, j = actual.length - 1; i < j; i += 1, j -= 1) if (actual[i] !== actual[j]) isPalindrome = false;
    return isPalindrome && stringIndexOf(s, actual) !== -1;
  }

  // Gas Station: -1 when the trip is impossible, otherwise any start index
  // from which the full circuit can be completed.
  function validGasStationStart(actual, expected, input) {
    const gas = input[0] || [];
    const cost = input[1] || [];
    if (expected === -1) return actual === -1;
    if (!Number.isInteger(actual) || actual < 0 || actual >= gas.length) return false;
    let tank = 0;
    for (let step = 0; step < gas.length; step += 1) {
      const i = (actual + step) % gas.length;
      tank += gas[i] - cost[i];
      if (tank < 0) return false;
    }
    return true;
  }

  const VALIDATORS = {
    topologicalOrder: validTopologicalOrder,
    alienOrder: validAlienOrder,
    longestPalindrome: validLongestPalindrome,
    gasStationStart: validGasStationStart,
  };

  /**
   * compare(actual, expected, spec, input) -> boolean
   * spec: 'exact' (default) | 'unordered' | 'unorderedNested' | 'float'
   *       | { validator: 'topologicalOrder' | 'alienOrder' }
   */
  function compare(actual, expected, spec, input) {
    const mode = spec || 'exact';
    if (mode && typeof mode === 'object' && mode.validator) {
      const validator = VALIDATORS[mode.validator];
      return validator ? Boolean(validator(actual, expected, input || [])) : false;
    }
    switch (mode) {
      case 'float':
        return deepEqual(actual, expected, FLOAT_EPSILON);
      case 'unordered':
        return isArray(actual) && isArray(expected)
          && deepEqual(sortedByKey(actual), sortedByKey(expected));
      case 'unorderedNested':
        return isArray(actual) && isArray(expected)
          && deepEqual(sortedByKey(sortInner(actual)), sortedByKey(sortInner(expected)));
      default:
        return deepEqual(actual, expected);
    }
  }

  function describeComparison(spec) {
    if (spec && typeof spec === 'object' && spec.validator) return 'Any valid answer is accepted.';
    if (spec === 'unordered') return 'Any order is accepted.';
    if (spec === 'unorderedNested') return 'Any order is accepted, inside and between groups.';
    if (spec === 'float') return `Numbers within ${FLOAT_EPSILON} are accepted.`;
    return 'The answer must match exactly.';
  }

  // ---------------------------------------------------------------------
  // Object harnesses: some problems pass real objects (a linked list with
  // random pointers, a graph of nodes, a tree) or need two functions that
  // must not share memory (encode/decode). The harness builds the objects,
  // calls the learner's functions, and turns what comes back into plain data
  // that the comparators above can judge. Copy problems also check that no
  // original node was returned.
  // ---------------------------------------------------------------------
  const arrayPush = Function.call.bind(Array.prototype.push);
  const HARNESS_LIMIT = 200000;

  function RandomNode(val, next, random) {
    this.val = val === undefined ? 0 : val;
    this.next = next === undefined ? null : next;
    this.random = random === undefined ? null : random;
  }
  function GraphNode(val, neighbors) {
    this.val = val === undefined ? 0 : val;
    this.neighbors = neighbors === undefined ? [] : neighbors;
  }
  function TreeNode(val, left, right) {
    this.val = val === undefined ? 0 : val;
    this.left = left === undefined ? null : left;
    this.right = right === undefined ? null : right;
  }

  function fail(message) {
    throw new Error(message);
  }

  function buildTree(values, Tree) {
    if (!isArray(values) || !values.length || values[0] === null) return null;
    const root = new Tree(values[0]);
    const queue = [root];
    let head = 0;
    let i = 1;
    while (head < queue.length && i < values.length) {
      const node = queue[head++];
      if (i < values.length && values[i] !== null) { node.left = new Tree(values[i]); arrayPush(queue, node.left); }
      i += 1;
      if (i < values.length && values[i] !== null) { node.right = new Tree(values[i]); arrayPush(queue, node.right); }
      i += 1;
    }
    return root;
  }

  function readTree(root) {
    if (root === null || root === undefined) return [];
    const out = [];
    const queue = [root];
    const seen = new NativeSet();
    let head = 0;
    while (head < queue.length) {
      const node = queue[head++];
      if (node === null || node === undefined) { arrayPush(out, null); continue; }
      if (typeof node !== 'object') fail('deserialize must return tree nodes (objects with val, left and right).');
      if (setHas(seen, node)) fail('The rebuilt tree contains a cycle or a shared node.');
      setAdd(seen, node);
      if (seen.size > HARNESS_LIMIT) fail('The rebuilt tree is far larger than the original.');
      arrayPush(out, node.val === undefined ? null : node.val);
      arrayPush(queue, node.left === undefined ? null : node.left);
      arrayPush(queue, node.right === undefined ? null : node.right);
    }
    while (out.length && out[out.length - 1] === null) out.length -= 1;
    return out;
  }

  function normalizeLevelOrder(values) {
    const out = isArray(values) ? arraySlice(values) : [];
    while (out.length && out[out.length - 1] === null) out.length -= 1;
    return out;
  }

  function requireFunction(instance, name) {
    const fn = instance && instance[name];
    if (typeof fn !== 'function') fail(`Define a function named ${name}(...) for this problem.`);
    return fn;
  }

  const HARNESSES = {
    // Input: [[val, randomIndex|null], ...]. Learner gets the head node.
    randomList: {
      bindings: { Node: RandomNode },
      describe: 'Your function receives the head Node (val, next, random) and must return the head of a deep copy.',
      run(input, instantiate) {
        const solve = requireFunction(instantiate(this.bindings), 'solve');
        const encoded = input[0] || [];
        const originals = arrayMap(encoded, (pair) => new RandomNode(pair[0]));
        const originalSet = new NativeSet();
        arrayForEach(originals, (node, index) => {
          setAdd(originalSet, node);
          node.next = originals[index + 1] || null;
          node.random = encoded[index][1] === null ? null : originals[encoded[index][1]];
        });
        const head = solve(originals[0] || null);
        const order = [];
        const index = new NativeMap();
        for (let node = head; node !== null && node !== undefined; node = node.next) {
          if (typeof node !== 'object') fail('Return list nodes (objects with val, next and random).');
          if (setHas(originalSet, node)) fail('The returned list reuses an original node: build new nodes for a deep copy.');
          if (mapHas(index, node)) fail('The returned list loops back on itself through next.');
          mapSet(index, node, order.length);
          arrayPush(order, node);
          if (order.length > HARNESS_LIMIT) fail('The returned list is far longer than the original.');
        }
        return arrayMap(order, (node) => {
          const random = node.random === undefined ? null : node.random;
          if (random === null) return [node.val, null];
          if (setHas(originalSet, random)) fail('A random pointer in the copy points into the original list.');
          if (!mapHas(index, random)) fail('A random pointer in the copy points outside the copied list.');
          return [node.val, mapGet(index, random)];
        });
      },
    },
    // Input: adjacency list for nodes 1..n. Learner gets node 1.
    graph: {
      bindings: { Node: GraphNode },
      describe: 'Your function receives node 1 of the graph (val, neighbors) and must return its deep copy.',
      run(input, instantiate) {
        const solve = requireFunction(instantiate(this.bindings), 'solve');
        const adj = input[0] || [];
        const originals = arrayMap(adj, (_, i) => new GraphNode(i + 1));
        const originalSet = new NativeSet();
        arrayForEach(originals, (node, i) => {
          setAdd(originalSet, node);
          node.neighbors = arrayMap(adj[i], (v) => originals[v - 1]);
        });
        const start = solve(originals[0] || null);
        if (start === null || start === undefined) return [];
        const byVal = new NativeMap();
        const queue = [start];
        const seen = new NativeSet();
        setAdd(seen, start);
        let head = 0;
        while (head < queue.length) {
          const node = queue[head++];
          if (!node || typeof node !== 'object') fail('Return graph nodes (objects with val and neighbors).');
          if (setHas(originalSet, node)) fail('The returned graph reuses an original node: build new nodes for a deep copy.');
          if (mapHas(byVal, node.val)) fail(`Two different copied nodes have the value ${node.val}.`);
          mapSet(byVal, node.val, node);
          const neighbors = isArray(node.neighbors) ? node.neighbors : fail('Each copied node needs a neighbors array.');
          arrayForEach(neighbors, (next) => {
            if (!setHas(seen, next)) { setAdd(seen, next); arrayPush(queue, next); }
          });
          if (seen.size > HARNESS_LIMIT) fail('The returned graph is far larger than the original.');
        }
        const out = [];
        for (let v = 1; v <= byVal.size; v += 1) {
          const node = mapGet(byVal, v);
          if (!node) fail('The copied graph is missing a node or has wrong values.');
          arrayPush(out, arrayMap(node.neighbors, (n) => (n && typeof n === 'object' ? n.val : null)));
        }
        return out;
      },
    },
    // encode() and decode() run in two separate copies of the program, so
    // the only thing that can pass between them is the encoded string.
    stringCodec: {
      bindings: {},
      describe: 'encode(strs) must return one string; decode(str) runs separately and must rebuild the list.',
      run(input, instantiate) {
        const encode = requireFunction(instantiate(this.bindings), 'encode');
        const decode = requireFunction(instantiate(this.bindings), 'decode');
        const encoded = encode(arraySlice(input[0] || []));
        if (typeof encoded !== 'string') fail(`encode must return a single string, not ${encoded === null ? 'null' : typeof encoded}.`);
        return decode(encoded);
      },
    },
    treeCodec: {
      bindings: { TreeNode },
      describe: 'serialize(root) must return a string; deserialize(data) runs separately and must rebuild the same tree.',
      run(input, instantiate) {
        const serialize = requireFunction(instantiate(this.bindings), 'serialize');
        const deserialize = requireFunction(instantiate(this.bindings), 'deserialize');
        const data = serialize(buildTree(input[0], TreeNode));
        if (typeof data !== 'string') fail(`serialize must return a string, not ${data === null ? 'null' : typeof data}.`);
        return readTree(deserialize(data));
      },
    },
  };

  /**
   * runHarness(kind, input, instantiate) -> plain output value
   * instantiate(bindings) must evaluate the program afresh (with the given
   * constructors in scope) and return { name: function } for its functions.
   */
  function runHarness(kind, input, instantiate) {
    const harness = HARNESSES[kind];
    if (!harness) fail(`Unknown harness ${kind}.`);
    return harness.run(input, instantiate);
  }

  const HARNESS_FUNCTIONS = {
    randomList: ['solve'],
    graph: ['solve'],
    stringCodec: ['encode', 'decode'],
    treeCodec: ['serialize', 'deserialize'],
  };

  const api = {
    compare,
    deepEqual,
    describeComparison,
    validatorNames: objectKeys(VALIDATORS),
    runHarness,
    harnessNames: objectKeys(HARNESSES),
    harnessFunctions: HARNESS_FUNCTIONS,
    describeHarness: (kind) => (HARNESSES[kind] ? HARNESSES[kind].describe : ''),
    normalizeLevelOrder,
    FLOAT_EPSILON,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AlgoVistaJudge = api;
  }
})(typeof self !== 'undefined' ? self : globalThis);
