'use strict';

// Tests for the judge shared by the browser runners and the test generator.
const assert = require('node:assert/strict');
const test = require('node:test');
const judge = require('../public/judgeCore.js');

test('exact comparison', () => {
  assert.equal(judge.compare([1, 2], [1, 2]), true);
  assert.equal(judge.compare([2, 1], [1, 2]), false);
  assert.equal(judge.compare({ a: 1 }, { a: 1 }), true);
  assert.equal(judge.compare(null, []), false);
});

test('unordered and unorderedNested comparisons', () => {
  assert.equal(judge.compare([[1, 2], [3]], [[3], [1, 2]], 'unordered'), true);
  assert.equal(judge.compare([[2, 1], [3]], [[3], [1, 2]], 'unordered'), false);
  assert.equal(judge.compare([[2, 1], [3]], [[3], [1, 2]], 'unorderedNested'), true);
  assert.equal(judge.compare([[1], [1]], [[1]], 'unorderedNested'), false, 'duplicates count');
});

test('float comparison uses a tolerance', () => {
  assert.equal(judge.compare(0.30000000000000004, 0.3, 'float'), true);
  assert.equal(judge.compare(2.5001, 2.5, 'float'), false);
});

test('topological order validator', () => {
  const input = [4, [[1, 0], [2, 0], [3, 1], [3, 2]]];
  assert.equal(judge.compare([0, 2, 1, 3], [0, 1, 2, 3], { validator: 'topologicalOrder' }, input), true);
  assert.equal(judge.compare([1, 0, 2, 3], [0, 1, 2, 3], { validator: 'topologicalOrder' }, input), false);
  assert.equal(judge.compare([], [], { validator: 'topologicalOrder' }, [2, [[0, 1], [1, 0]]]), true);
});

test('alien order, longest palindrome and gas station validators', () => {
  const words = [['wrt', 'wrf', 'er', 'ett', 'rftt']];
  assert.equal(judge.compare('wertf', 'wertf', { validator: 'alienOrder' }, words), true);
  assert.equal(judge.compare('ewrtf', 'wertf', { validator: 'alienOrder' }, words), false);
  assert.equal(judge.compare('aba', 'bab', { validator: 'longestPalindrome' }, ['babad']), true);
  assert.equal(judge.compare('ab', 'bab', { validator: 'longestPalindrome' }, ['babad']), false);
  assert.equal(judge.compare(1, 0, { validator: 'gasStationStart' }, [[1, 1], [1, 1]]), true);
  assert.equal(judge.compare(0, -1, { validator: 'gasStationStart' }, [[1], [2]]), false);
});

test('verdicts cannot be changed by overwriting built-ins after load', () => {
  const sort = Array.prototype.sort;
  const stringify = JSON.stringify;
  try {
    Array.prototype.sort = function forged() { return this; };
    JSON.stringify = () => '"same"';
    assert.equal(judge.compare([[2], [1]], [[1], [3]], 'unordered'), false);
  } finally {
    Array.prototype.sort = sort;
    JSON.stringify = stringify;
  }
});

// ---- Object harnesses -------------------------------------------------------
const vm = require('node:vm');

function instantiateFrom(program, names) {
  return (bindings) => vm.runInNewContext(
    `(function () {\n${program}\nreturn { ${names.map((n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ')} };\n})()`,
    { Map, Set, Array, Object, String, Number, ...bindings },
  );
}
// Values built inside the vm come from another realm; the worker turns them
// into plain data before judging, and so does this helper.
const plain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const run = (kind, program, input) => plain(judge.runHarness(kind, input, instantiateFrom(program, judge.harnessFunctions[kind])));

test('randomList: a real deep copy is read back as [val, randomIndex] pairs', () => {
  const copy = 'function solve(h) { const m = new Map(); for (let n = h; n; n = n.next) m.set(n, new Node(n.val)); for (let n = h; n; n = n.next) { m.get(n).next = m.get(n.next) || null; m.get(n).random = n.random ? m.get(n.random) : null; } return h ? m.get(h) : null; }';
  assert.deepEqual(run('randomList', copy, [[[7, null], [13, 0], [11, 4], [10, 2], [1, 0]]]), [[7, null], [13, 0], [11, 4], [10, 2], [1, 0]]);
  assert.deepEqual(run('randomList', copy, [[]]), []);
  assert.throws(() => run('randomList', 'function solve(h) { return h; }', [[[1, null]]]), /reuses an original node/);
  assert.throws(() => run('randomList', 'function solve(h) { const c = new Node(h.val); c.random = h; return c; }', [[[1, 0]]]), /points into the original/);
  assert.throws(() => run('randomList', 'function solve(h) { const c = new Node(1); c.next = c; return c; }', [[[1, null]]]), /loops back/);
});

test('graph: copies are walked from the returned node; originals are rejected', () => {
  const clone = 'function solve(node) { if (!node) return null; const m = new Map([[node, new Node(node.val)]]); const q = [node]; while (q.length) { const c = q.shift(); for (const n of c.neighbors) { if (!m.has(n)) { m.set(n, new Node(n.val)); q.push(n); } m.get(c).neighbors.push(m.get(n)); } } return m.get(node); }';
  assert.deepEqual(run('graph', clone, [[[2, 4], [1, 3], [2, 4], [1, 3]]]), [[2, 4], [1, 3], [2, 4], [1, 3]]);
  assert.deepEqual(run('graph', clone, [[]]), []);
  assert.throws(() => run('graph', 'function solve(n) { return n; }', [[[2], [1]]]), /reuses an original node/);
});

test('codecs run encode and decode in separate programs', () => {
  const lengthPrefix = 'function encode(a) { return a.map((s) => s.length + ":" + s).join(""); } function decode(s) { const out = []; let i = 0; while (i < s.length) { const j = s.indexOf(":", i); const n = Number(s.slice(i, j)); out.push(s.slice(j + 1, j + 1 + n)); i = j + 1 + n; } return out; }';
  assert.deepEqual(run('stringCodec', lengthPrefix, [['a:b', '', '9']]), ['a:b', '', '9']);
  assert.equal(run('stringCodec', 'let saved; function encode(a) { saved = a; return ""; } function decode() { return saved; }', [['x']]), undefined);
  assert.throws(() => run('stringCodec', 'function encode(a) { return a; } function decode(s) { return s; }', [['x']]), /must return a single string/);
  assert.throws(() => run('stringCodec', 'function encode(a) { return ""; }', [['x']]), /Define a function named decode/);

  const tree = 'function serialize(r) { return JSON.stringify(r); } function deserialize(d) { return JSON.parse(d); }';
  assert.deepEqual(run('treeCodec', tree, [[1, 2, 3, null, null, 4, 5]]), [1, 2, 3, null, null, 4, 5]);
  assert.deepEqual(run('treeCodec', tree, [[]]), []);
  assert.deepEqual(run('treeCodec', 'let s; function serialize(r) { s = r; return "x"; } function deserialize() { return s; }', [[1, 2]]), []);
});
