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
