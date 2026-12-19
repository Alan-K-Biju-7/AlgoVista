import { safeInput, formatValue, arrayVisual, matrixVisual } from './shared';

export function longestSubstringSteps(problem) {
  const [s = ''] = safeInput(problem);
  const chars = String(s).split('');
  const seen = new Set();
  let left = 0;
  let best = 0;
  const steps = [{
    title: 'Open an empty unique window',
    narration: 'The window stores characters with no duplicates.',
    focus: 'Expand right one character at a time; shrink left only when needed.',
    visual: arrayVisual(chars, -1, -1, [['window', ''], ['best', 0]]),
  }];

  for (let right = 0; right < chars.length && steps.length < 18; right++) {
    while (seen.has(chars[right])) {
      steps.push({
        title: `Duplicate "${chars[right]}" found`,
        narration: `"${chars[right]}" already lives inside the window.`,
        focus: `Remove "${chars[left]}" at left index ${left}, then move left forward.`,
        visual: arrayVisual(
          chars,
          right,
          left - 1,
          [['left', left], ['right', right], ['window', chars.slice(left, right).join('')], ['best', best]],
          { [left]: 'danger' }
        ),
      });
      seen.delete(chars[left]);
      left++;
    }

    seen.add(chars[right]);
    best = Math.max(best, right - left + 1);
    const windowStart = left;
    const windowEnd = right;
    const windowLength = windowEnd - windowStart + 1;
    const windowRoles = Object.fromEntries(
      Array.from({ length: windowLength }, (_, offset) => [windowStart + offset, 'match'])
    );
    steps.push({
      title: `Extend to "${chars[right]}"`,
      narration: `The window [${windowStart}, ${windowEnd}] has unique characters.`,
      focus: `Window length is ${windowLength}; best is ${best}.`,
      visual: arrayVisual(
        chars,
        windowEnd,
        windowStart - 1,
        [
          ['left', windowStart],
          ['right', windowEnd],
          ['window', chars.slice(windowStart, windowEnd + 1).join('')],
          ['best', best],
        ],
        windowRoles
      ),
    });
  }

  steps.push({
    title: 'Return the best unique length',
    narration: 'Every valid window has been considered once.',
    focus: `Return ${best}.`,
    visual: arrayVisual(chars, -1, chars.length, [['answer', best]]),
  });

  return steps;
}

export function binarySearchSteps(problem) {
  const [nums = [], target = 0] = safeInput(problem);
  let left = 0;
  let right = nums.length - 1;
  const steps = [{
    title: 'Set the search window',
    narration: `Search for ${target} between indexes ${left} and ${right}.`,
    focus: 'The answer, if it exists, must stay inside [left, right].',
    visual: { kind: 'array', items: nums.map((value) => ({ value })), state: [['left', left], ['right', right], ['target', target]] },
  }];

  while (left <= right && steps.length < 12) {
    const windowLeft = left;
    const windowRight = right;
    const mid = Math.floor((left + right) / 2);
    const value = nums[mid];
    let focus;
    if (value === target) focus = `${value} equals target. Return index ${mid}.`;
    else if (value < target) focus = `${value} is too small. Move left to ${mid + 1}.`;
    else focus = `${value} is too large. Move right to ${mid - 1}.`;

    steps.push({
      title: `Probe middle index ${mid}`,
      narration: `mid = floor((${left} + ${right}) / 2) = ${mid}.`,
      focus,
      visual: {
        kind: 'array',
        items: nums.map((nextValue, index) => ({
          value: nextValue,
          role: index === mid ? 'active' : index < windowLeft || index > windowRight ? 'muted' : null,
        })),
        state: [['left', windowLeft], ['mid', mid], ['right', windowRight], ['value', value]],
      },
    });

    if (value === target) return steps;
    if (value < target) left = mid + 1;
    else right = mid - 1;
  }

  steps.push({
    title: 'Window exhausted',
    narration: 'left crossed right, so no valid index remains.',
    focus: 'Return -1.',
    visual: { kind: 'result', items: nums.map((value) => ({ value, role: 'muted' })), state: [['answer', -1]] },
  });
  return steps;
}

export function reverseLinkedListSteps(problem) {
  const [values = []] = safeInput(problem);
  let prev = [];
  let remaining = [...values];
  const steps = [{
    title: 'Set prev to null and curr to head',
    narration: 'Reverse one pointer at a time while preserving the next node.',
    focus: 'The reversed prefix lives behind prev; the untouched suffix starts at curr.',
    visual: {
      kind: 'linked-list',
      nodes: values.map((value, index) => ({ value, role: index === 0 ? 'active' : null })),
      state: [['prev', 'null'], ['curr', values[0] ?? 'null']],
    },
  }];

  while (remaining.length && steps.length < 12) {
    const curr = remaining.shift();
    const next = remaining[0] ?? 'null';
    steps.push({
      title: `Save next after ${curr}`,
      narration: `Before rewiring ${curr}, keep a reference to ${next}.`,
      focus: 'This prevents losing the rest of the list.',
      visual: {
        kind: 'linked-list',
        nodes: [...prev.slice().reverse(), curr, ...remaining].map((value, index) => ({
          value,
          role: value === curr ? 'active' : index < prev.length ? 'done' : null,
        })),
        state: [['prev', prev[0] ?? 'null'], ['curr', curr], ['next', next]],
      },
    });
    prev.unshift(curr);
    steps.push({
      title: `Point ${curr} backward`,
      narration: `${curr}.next now points to the reversed prefix.`,
      focus: `Move prev to ${curr} and curr to ${next}.`,
      visual: {
        kind: 'linked-list',
        nodes: [...prev, ...remaining].map((value, index) => ({
          value,
          role: value === curr ? 'match' : index < prev.length ? 'done' : null,
        })),
        state: [['reversed prefix', `[${prev.join(', ')}]`], ['next curr', next]],
      },
    });
  }

  steps.push({
    title: 'prev is the new head',
    narration: 'Every pointer has been reversed.',
    focus: `Return [${prev.join(', ')}].`,
    visual: {
      kind: 'linked-list',
      nodes: prev.map((value) => ({ value, role: 'done' })),
      state: [['answer', `[${prev.join(', ')}]`]],
    },
  });

  return steps;
}

export function stackParenthesesSteps(problem) {
  const [input = ''] = safeInput(problem);
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  const chars = input.split('');
  const steps = [{
    title: 'Read left to right',
    narration: 'Open brackets are pushed. Closing brackets must match the stack top.',
    focus: 'The newest open bracket is the first one that must close.',
    visual: { kind: 'stack', items: chars.map((value) => ({ value })), stack: [], state: [['valid?', 'unknown']] },
  }];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if ('([{'.includes(ch)) {
      stack.push(ch);
      steps.push({
        title: `Push "${ch}"`,
        narration: `"${ch}" opens a new unresolved group.`,
        focus: 'Push it on top of the stack.',
        visual: { kind: 'stack', items: chars.map((value, index) => ({ value, role: index === i ? 'active' : index < i ? 'done' : null })), stack: [...stack], state: [['top', stack.at(-1)]] },
      });
    } else {
      const top = stack.pop();
      const ok = top === pairs[ch];
      steps.push({
        title: ok ? `Match "${ch}"` : `Mismatch at "${ch}"`,
        narration: `"${ch}" expects "${pairs[ch]}" on top of the stack.`,
        focus: ok ? 'Top matches, so remove that open bracket.' : `Got "${top || 'empty'}"; return false.`,
        visual: { kind: 'stack', items: chars.map((value, index) => ({ value, role: index === i ? (ok ? 'match' : 'danger') : index < i ? 'done' : null })), stack: [...stack], state: [['expected', pairs[ch]], ['got', top || 'empty']] },
      });
      if (!ok) return steps;
    }
  }

  steps.push({
    title: stack.length ? 'Unclosed brackets remain' : 'Stack empty',
    narration: stack.length ? 'Some open brackets were never closed.' : 'Every open bracket matched a closer.',
    focus: stack.length ? 'Return false.' : 'Return true.',
    visual: { kind: 'stack', items: chars.map((value) => ({ value, role: 'done' })), stack: [...stack], state: [['answer', stack.length ? false : true]] },
  });
  return steps;
}

export function dailyTemperaturesSteps(problem) {
  const [temperatures = []] = safeInput(problem);
  const waits = new Array(temperatures.length).fill(0);
  const stack = [];
  const steps = [{
    title: 'Keep unresolved days on a stack',
    narration: 'The stack stores indexes whose warmer future day has not been found yet.',
    focus: 'Temperatures on the stack stay decreasing from bottom to top.',
    visual: { kind: 'stack', items: temperatures.map((value) => ({ value })), stack: [], state: [['answer', formatValue(waits)]] },
  }];

  for (let i = 0; i < temperatures.length && steps.length < 18; i++) {
    while (stack.length && temperatures[i] > temperatures[stack[stack.length - 1]]) {
      const prev = stack.pop();
      waits[prev] = i - prev;
      steps.push({
        title: `${temperatures[i]} warms day ${prev}`,
        narration: `Current day ${i} is warmer than unresolved day ${prev}.`,
        focus: `answer[${prev}] = ${i} - ${prev} = ${waits[prev]}.`,
        visual: {
          kind: 'stack',
          items: temperatures.map((value, index) => ({
            value,
            role: index === i ? 'active' : index === prev ? 'match' : index < i ? 'done' : null,
          })),
          stack: [...stack],
          state: [['resolved day', prev], ['wait', waits[prev]], ['answer', formatValue(waits)]],
        },
      });
    }
    stack.push(i);
    steps.push({
      title: `Push day ${i}`,
      narration: `Day ${i} remains unresolved until a warmer temperature appears.`,
      focus: `Stack now holds indexes [${stack.join(', ')}].`,
      visual: {
        kind: 'stack',
        items: temperatures.map((value, index) => ({
          value,
          role: index === i ? 'active' : index < i ? 'done' : null,
        })),
        stack: stack.map((index) => `${index}:${temperatures[index]}`),
        state: [['stack', `[${stack.join(', ')}]`], ['answer', formatValue(waits)]],
      },
    });
  }

  steps.push({
    title: 'Unresolved days stay zero',
    narration: 'Any index still on the stack has no warmer future day.',
    focus: `Return ${formatValue(waits)}.`,
    visual: { kind: 'stack', items: temperatures.map((value) => ({ value, role: 'done' })), stack: stack.map((index) => `${index}:${temperatures[index]}`), state: [['answer', formatValue(waits)]] },
  });

  return steps;
}

export function numberOfIslandsSteps(problem) {
  const [rawGrid = []] = safeInput(problem);
  const grid = rawGrid.map((row) => row.map(String));
  const rows = grid.length;
  const cols = grid[0]?.length || 0;
  const visited = new Set();
  let islands = 0;
  const steps = [{
    title: 'Scan the grid for unvisited land',
    narration: 'Every unvisited 1 begins a new connected component.',
    focus: 'Water and already visited land do not start new islands.',
    visual: matrixVisual(grid, null, visited, [['islands', islands]]),
  }];

  const neighbors = (r, c) => [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]
    .filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < rows && nc < cols);

  for (let r = 0; r < rows && steps.length < 18; r++) {
    for (let c = 0; c < cols && steps.length < 18; c++) {
      const key = `${r},${c}`;
      if (grid[r][c] !== '1' || visited.has(key)) continue;
      islands++;
      steps.push({
        title: `Island ${islands} starts at (${r}, ${c})`,
        narration: 'This land cell was never visited, so it starts a fresh flood fill.',
        focus: 'Count the island once, then mark every connected land cell.',
        visual: matrixVisual(grid, [r, c], visited, [['islands', islands], ['start', `(${r}, ${c})`]]),
      });

      const queue = [[r, c]];
      visited.add(key);
      while (queue.length && steps.length < 18) {
        const [cr, cc] = queue.shift();
        for (const [nr, nc] of neighbors(cr, cc)) {
          const nextKey = `${nr},${nc}`;
          if (grid[nr][nc] === '1' && !visited.has(nextKey)) {
            visited.add(nextKey);
            queue.push([nr, nc]);
          }
        }
        steps.push({
          title: `Flood fill from (${cr}, ${cc})`,
          narration: 'Mark connected land so it cannot be counted again.',
          focus: queue.length ? `Next frontier: ${queue.map(([qr, qc]) => `(${qr},${qc})`).join(' ')}` : 'This island is fully marked.',
          visual: matrixVisual(grid, [cr, cc], visited, [['islands', islands], ['frontier', queue.length || 'empty']]),
        });
      }
    }
  }

  steps.push({
    title: 'All components counted',
    narration: 'The scan has visited every land cell.',
    focus: `Return ${islands}.`,
    visual: matrixVisual(grid, null, visited, [['answer', islands]]),
  });

  return steps;
}
