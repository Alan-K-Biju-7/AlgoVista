import { safeInput, formatValue, arrayVisual, matrixVisual } from './shared';

export function twoSumSteps(problem) {
  const [nums = [], target = 0] = safeInput(problem);
  const seen = new Map();
  const steps = [{
    title: 'Prepare complement memory',
    narration: `Target is ${target}. For each number x, look for target - x in the hash map.`,
    focus: 'The map stores value -> index for numbers already passed.',
    visual: { kind: 'array', items: nums.map((value) => ({ value })), state: [['target', target], ['seen', '{}']] },
  }];

  for (let i = 0; i < nums.length; i++) {
    const value = nums[i];
    const need = target - value;
    const foundIndex = seen.get(need);
    steps.push({
      title: foundIndex !== undefined ? 'Complement found' : `Inspect index ${i}`,
      narration: `At nums[${i}] = ${value}, need ${need} to reach ${target}.`,
      focus: foundIndex !== undefined
        ? `${need} was stored at index ${foundIndex}. Return [${foundIndex}, ${i}].`
        : `${need} is not in the map yet, so store ${value} -> ${i}.`,
      visual: {
        kind: 'array',
        items: nums.map((nextValue, index) => ({
          value: nextValue,
          role: index === i ? 'active' : index === foundIndex ? 'match' : index < i ? 'done' : null,
        })),
        state: [
          ['current', `${value} at ${i}`],
          ['need', need],
          ['seen', JSON.stringify(Object.fromEntries(seen))],
          ...(foundIndex !== undefined ? [['return', `[${foundIndex}, ${i}]`]] : []),
        ],
      },
    });
    if (foundIndex !== undefined) return steps;
    seen.set(value, i);
  }

  return steps;
}

export function groupAnagramsSteps(problem) {
  const [strs = []] = safeInput(problem);
  const groups = new Map();
  const steps = [{
    title: 'Create signature buckets',
    narration: 'Every anagram group needs one canonical key.',
    focus: 'Sort the letters in a word; anagrams collapse to the same key.',
    visual: arrayVisual(strs, -1, -1, [['groups', '{}']]),
  }];

  strs.forEach((word, index) => {
    const key = String(word).split('').sort().join('');
    const nextGroup = [...(groups.get(key) || []), word];
    groups.set(key, nextGroup);
    steps.push({
      title: `Place "${word}" under "${key}"`,
      narration: `"${word}" becomes key "${key}", so it joins every earlier word with the same signature.`,
      focus: `${nextGroup.join(', ')} now share the same sorted-letter fingerprint.`,
      visual: arrayVisual(
        strs,
        index,
        index - 1,
        [
          ['signature', key],
          ['bucket', `[${nextGroup.join(', ')}]`],
          ['groups', JSON.stringify(Object.fromEntries(groups))],
        ]
      ),
    });
  });

  steps.push({
    title: 'Return grouped buckets',
    narration: 'The hash map values are the answer groups.',
    focus: 'Order does not matter; each bucket contains words with one signature.',
    visual: arrayVisual(strs, -1, strs.length, [['answer', formatValue([...groups.values()])]]),
  });

  return steps;
}

export function containsDuplicateSteps(problem) {
  const [nums = []] = safeInput(problem);
  const seen = new Set();
  const steps = [{
    title: 'Start with an empty set',
    narration: 'The set remembers every value already seen.',
    focus: 'If a value appears in the set before insertion, it is a duplicate.',
    visual: { kind: 'array', items: nums.map((value) => ({ value })), state: [['seen', '{}']] },
  }];

  for (let i = 0; i < nums.length; i++) {
    const duplicate = seen.has(nums[i]);
    steps.push({
      title: duplicate ? 'Duplicate detected' : `Visit ${nums[i]}`,
      narration: `Check nums[${i}] = ${nums[i]} against the set.`,
      focus: duplicate ? `${nums[i]} is already present, so return true.` : `${nums[i]} is new, add it to the set.`,
      visual: {
        kind: 'array',
        items: nums.map((value, index) => ({
          value,
          role: index === i ? (duplicate ? 'match' : 'active') : index < i ? 'done' : null,
        })),
        state: [['seen', `{${[...seen].join(', ')}}`], ['duplicate?', duplicate ? 'yes' : 'no']],
      },
    });
    if (duplicate) return steps;
    seen.add(nums[i]);
  }

  steps.push({
    title: 'All values unique',
    narration: 'No value was found twice.',
    focus: 'Return false.',
    visual: { kind: 'result', items: nums.map((value) => ({ value, role: 'done' })), state: [['answer', false]] },
  });
  return steps;
}

export function productExceptSelfSteps(problem) {
  const [nums = []] = safeInput(problem);
  const out = new Array(nums.length).fill(1);
  const steps = [{
    title: 'Initialize output with neutral products',
    narration: 'Every position starts at 1 so prefix and suffix products can multiply into it.',
    focus: 'No division is needed; each index receives everything on its left and everything on its right.',
    visual: matrixVisual([nums, out], null, new Set(), [['left product', 1], ['right product', 1]], 'dp'),
  }];

  let left = 1;
  for (let i = 0; i < nums.length; i++) {
    out[i] = left;
    steps.push({
      title: `Write prefix for index ${i}`,
      narration: `Before reading nums[${i}], the product of everything to its left is ${left}.`,
      focus: `out[${i}] becomes ${left}; then left multiplies by ${nums[i]}.`,
      visual: matrixVisual(
        [nums, [...out]],
        [1, i],
        new Set(Array.from({ length: i }, (_, col) => `1,${col}`)),
        [['left product', left], ['next left', left * nums[i]]],
        'dp'
      ),
    });
    left *= nums[i];
  }

  let right = 1;
  for (let i = nums.length - 1; i >= 0; i--) {
    const before = out[i];
    out[i] *= right;
    steps.push({
      title: `Fold suffix into index ${i}`,
      narration: `The product to the right is ${right}; multiply it into the stored prefix ${before}.`,
      focus: `out[${i}] becomes ${out[i]}. Then right multiplies by ${nums[i]}.`,
      visual: matrixVisual(
        [nums, [...out]],
        [1, i],
        new Set(Array.from({ length: nums.length - i - 1 }, (_, offset) => `1,${i + 1 + offset}`)),
        [['right product', right], ['answer so far', formatValue(out)]],
        'dp'
      ),
    });
    right *= nums[i];
  }

  steps.push({
    title: 'All products assembled',
    narration: 'Each output cell has all values except the number at that same index.',
    focus: `Return ${formatValue(out)}.`,
    visual: matrixVisual([nums, out], null, new Set(out.map((_, index) => `1,${index}`)), [['answer', formatValue(out)]], 'dp'),
  });

  return steps;
}

export function validAnagramSteps(problem) {
  const [s = '', t = ''] = safeInput(problem);
  const counts = {};
  const steps = [{
    title: 'Compare lengths',
    narration: `s has length ${s.length}; t has length ${t.length}.`,
    focus: s.length === t.length ? 'Lengths match, so compare character counts.' : 'Different lengths can never be anagrams.',
    visual: { kind: 'string-pair', source: s, target: t, active: null, state: [['same length?', s.length === t.length ? 'yes' : 'no']] },
  }];

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    counts[ch] = (counts[ch] || 0) + 1;
    steps.push({
      title: `Count "${ch}" from s`,
      narration: `Increase the frequency for "${ch}".`,
      focus: 'The table now represents letters available to match against t.',
      visual: { kind: 'string-pair', source: s, target: t, active: { row: 's', index: i }, state: Object.entries(counts) },
    });
  }

  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    const before = counts[ch] || 0;
    if (before <= 0) {
      steps.push({
        title: `Mismatch at "${ch}"`,
        narration: `"${ch}" has no remaining count from s.`,
        focus: 'Return false because t needs a character s cannot supply.',
        visual: { kind: 'string-pair', source: s, target: t, active: { row: 't', index: i }, state: Object.entries(counts) },
      });
      return steps;
    }
    counts[ch] = before - 1;
    steps.push({
      title: `Match "${ch}" from t`,
      narration: `Decrease the frequency for "${ch}".`,
      focus: counts[ch] === 0 ? `"${ch}" is now fully matched.` : `"${ch}" still has ${counts[ch]} remaining.`,
      visual: { kind: 'string-pair', source: s, target: t, active: { row: 't', index: i }, state: Object.entries(counts) },
    });
  }

  steps.push({
    title: 'All counts balanced',
    narration: 'Every character in t consumed one matching count from s.',
    focus: 'Return true.',
    visual: { kind: 'result', items: t.split('').map((value) => ({ value, role: 'done' })), state: [['answer', true]] },
  });
  return steps;
}

export function validPalindromeSteps(problem) {
  const [raw = ''] = safeInput(problem);
  const chars = String(raw).split('');
  const isAlphaNum = (ch) => /[a-z0-9]/i.test(ch);
  let left = 0;
  let right = chars.length - 1;
  const steps = [{
    title: 'Place two mirror pointers',
    narration: 'One pointer starts at the left edge and one at the right edge.',
    focus: 'Only letters and digits count, and comparisons are lowercase.',
    visual: arrayVisual(chars, left, -1, [['left', left], ['right', right]]),
  }];

  while (left < right && steps.length < 18) {
    while (left < right && !isAlphaNum(chars[left])) {
      steps.push({
        title: `Skip left "${chars[left]}"`,
        narration: `"${chars[left]}" is not alphanumeric, so it cannot affect palindrome symmetry.`,
        focus: `Move left from ${left} to ${left + 1}.`,
        visual: arrayVisual(chars, left, left - 1, [['left', left], ['right', right], ['skip', chars[left]]], { [right]: 'match' }),
      });
      left++;
    }

    while (left < right && !isAlphaNum(chars[right])) {
      steps.push({
        title: `Skip right "${chars[right]}"`,
        narration: `"${chars[right]}" is not alphanumeric, so it cannot affect palindrome symmetry.`,
        focus: `Move right from ${right} to ${right - 1}.`,
        visual: arrayVisual(chars, right, left - 1, [['left', left], ['right', right], ['skip', chars[right]]], { [left]: 'match' }),
      });
      right--;
    }

    const same = chars[left]?.toLowerCase() === chars[right]?.toLowerCase();
    steps.push({
      title: same ? `Compare "${chars[left]}" and "${chars[right]}"` : 'Mirror mismatch',
      narration: `Compare lowercase versions at indexes ${left} and ${right}.`,
      focus: same ? 'They match, so shrink inward.' : 'They differ, so return false.',
      visual: arrayVisual(
        chars,
        left,
        left - 1,
        [['left char', chars[left]], ['right char', chars[right]], ['same?', same ? 'yes' : 'no']],
        { [right]: same ? 'match' : 'danger', [left]: same ? 'match' : 'danger' }
      ),
    });
    if (!same) return steps;
    left++;
    right--;
  }

  steps.push({
    title: 'Pointers crossed cleanly',
    narration: 'Every mirrored character matched.',
    focus: 'Return true.',
    visual: arrayVisual(chars, -1, chars.length, [['answer', true]]),
  });

  return steps;
}

export function stockProfitSteps(problem) {
  const [prices = []] = safeInput(problem);
  let minPrice = Infinity;
  let minIndex = -1;
  let best = 0;
  let bestPair = null;
  const steps = [{
    title: 'Start with no buy day',
    narration: 'Scan prices once while remembering the cheapest price so far.',
    focus: 'At each day, selling today is only useful after the cheapest earlier buy.',
    visual: arrayVisual(prices, 0, -1, [['min price', '∞'], ['best profit', 0]]),
  }];

  prices.forEach((price, index) => {
    if (price < minPrice) {
      minPrice = price;
      minIndex = index;
      steps.push({
        title: `New cheapest buy: ${price}`,
        narration: `Day ${index} is now the best buy candidate.`,
        focus: 'A lower buy price improves every future sell calculation.',
        visual: arrayVisual(prices, index, index - 1, [['buy day', index], ['min price', minPrice], ['best profit', best]]),
      });
      return;
    }

    const profit = price - minPrice;
    if (profit > best) {
      best = profit;
      bestPair = [minIndex, index];
    }
    steps.push({
      title: `Try selling at day ${index}`,
      narration: `Sell price ${price} minus cheapest buy ${minPrice} gives profit ${profit}.`,
      focus: profit === best ? `Best profit is now ${best}.` : `Best remains ${best}.`,
      visual: arrayVisual(
        prices,
        index,
        index - 1,
        [['buy day', minIndex], ['sell day', index], ['profit today', profit], ['best', best]],
        { [minIndex]: 'match', ...(bestPair ? { [bestPair[0]]: 'match', [bestPair[1]]: 'match' } : {}) }
      ),
    });
  });

  steps.push({
    title: 'Return maximum profit',
    narration: 'The best buy-sell pair seen during the scan is final.',
    focus: `Return ${best}.`,
    visual: arrayVisual(prices, -1, prices.length, [['best pair', bestPair ? `[${bestPair.join(', ')}]` : 'none'], ['answer', best]]),
  });

  return steps;
}
