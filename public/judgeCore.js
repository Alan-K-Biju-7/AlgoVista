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

  const api = {
    compare,
    deepEqual,
    describeComparison,
    validatorNames: objectKeys(VALIDATORS),
    FLOAT_EPSILON,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AlgoVistaJudge = api;
  }
})(typeof self !== 'undefined' ? self : globalThis);
