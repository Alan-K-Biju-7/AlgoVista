export function safeInput(problem) {
  return problem.testCases?.[0]?.input || [];
}

export function formatValue(value) {
  if (typeof value === 'string') return value;
  const json = JSON.stringify(value);
  return json === undefined ? String(value) : json;
}

export function firstSentence(text = '') {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^.*?[.!?](?:\s|$)/);
  return (match ? match[0] : trimmed).trim();
}

export function capItems(items, limit = 10) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, limit);
}

export function listItems(problem, limit = 10) {
  const input = safeInput(problem);
  const firstArg = input[0];
  if (Array.isArray(firstArg) && !Array.isArray(firstArg[0])) return capItems(firstArg, limit);
  if (Array.isArray(firstArg) && Array.isArray(firstArg[0])) return capItems(firstArg.flat(), limit);
  return String(firstArg ?? problem.title).slice(0, limit).split('');
}

export function matrixItems(problem) {
  const firstArg = safeInput(problem)[0];
  if (Array.isArray(firstArg) && Array.isArray(firstArg[0])) {
    return firstArg.slice(0, 5).map((row) => row.slice(0, 6));
  }

  if ((problem.viz || '').includes('dp')) {
    return Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: 5 }, (_, col) => (row === 0 || col === 0 ? 0 : row + col - 1))
    );
  }

  const items = listItems(problem, 20);
  return Array.from({ length: Math.ceil(items.length / 5) || 1 }, (_, row) =>
    items.slice(row * 5, row * 5 + 5)
  ).slice(0, 4);
}

export function indexedRole(index, activeIndex, doneUntil) {
  if (index === activeIndex) return 'active';
  if (index <= doneUntil) return 'done';
  return null;
}

export function arrayVisual(values, activeIndex = -1, doneUntil = -1, state = [], extraRoles = {}) {
  return {
    kind: 'array',
    items: values.map((value, index) => ({
      value,
      role: extraRoles[index] || indexedRole(index, activeIndex, doneUntil),
    })),
    state,
  };
}

export function matrixVisual(cells, active = null, done = new Set(), state = [], mode = 'grid') {
  return {
    kind: 'matrix',
    mode,
    cells: cells.map((row, rowIndex) =>
      row.map((value, colIndex) => {
        const key = `${rowIndex},${colIndex}`;
        return {
          value,
          role: active?.[0] === rowIndex && active?.[1] === colIndex
            ? 'active'
            : done.has(key)
              ? 'done'
              : null,
        };
      })
    ),
    state,
  };
}

export function genericVisual(problem, activeIndex = 0, doneUntil = -1, state = []) {
  const viz = problem.viz || '';
  const items = listItems(problem, 10);

  if (viz === 'linked-list') {
    return {
      kind: 'linked-list',
      nodes: items.map((value, index) => ({ value, role: indexedRole(index, activeIndex, doneUntil) })),
      state,
    };
  }

  if (viz === 'tree' || viz === 'heap') {
    return {
      kind: 'tree',
      mode: viz,
      nodes: items.slice(0, 7).map((value, index) => ({
        value: value == null ? 'null' : value,
        role: indexedRole(index, activeIndex, doneUntil),
      })),
      state,
    };
  }

  if (viz.includes('grid') || viz === 'matrix' || viz === 'dp' || viz === 'grid-dp') {
    return {
      kind: 'matrix',
      mode: viz.includes('dp') || viz === 'dp' ? 'dp' : 'grid',
      cells: matrixItems(problem).map((row, rowIndex) =>
        row.map((value, colIndex) => ({
          value,
          role: rowIndex === 0 && colIndex === activeIndex ? 'active' : rowIndex + colIndex <= doneUntil ? 'done' : null,
        }))
      ),
      state,
    };
  }

  if (viz === 'intervals') {
    const input = safeInput(problem)[0];
    const intervals = Array.isArray(input?.[0]) ? input.slice(0, 6) : [[1, 3], [2, 6], [8, 10], [15, 18]];
    return {
      kind: 'intervals',
      intervals: intervals.map(([start, end], index) => ({
        start,
        end,
        role: indexedRole(index, activeIndex, doneUntil),
      })),
      state,
    };
  }

  if (viz === 'graph') {
    const input = safeInput(problem);
    const nodeCount = Number.isInteger(input[0]) ? Math.min(input[0], 6) : 6;
    const edges = Array.isArray(input[1]) ? input[1] : [];
    return {
      kind: 'graph',
      nodes: Array.from({ length: nodeCount }, (_, index) => ({
        value: String.fromCharCode(65 + index),
        role: indexedRole(index, activeIndex, doneUntil),
      })),
      edges: edges.slice(0, 7),
      state,
    };
  }

  if (viz === 'bit') {
    const value = Number(safeInput(problem)[0] ?? items[0] ?? 13);
    const bits = Number.isFinite(value) ? value.toString(2).padStart(8, '0').slice(-8).split('') : '00001101'.split('');
    return {
      kind: 'bit',
      bits: bits.map((bit, index) => ({ value: bit, role: indexedRole(index, activeIndex, doneUntil) })),
      state,
    };
  }

  if (viz === 'trie') {
    const wordSource = safeInput(problem).find((value) => typeof value === 'string')
      || (Array.isArray(safeInput(problem)[0]) ? safeInput(problem)[0].find((value) => typeof value === 'string') : null)
      || problem.title;
    return {
      kind: 'trie',
      chars: String(wordSource).slice(0, 8).split('').map((value, index) => ({
        value,
        role: indexedRole(index, activeIndex, doneUntil),
      })),
      state,
    };
  }

  if (viz === 'recursion-tree') {
    return {
      kind: 'recursion-tree',
      nodes: ['start', 'choose', 'skip', 'accept', 'backtrack'].map((value, index) => ({
        value,
        role: indexedRole(index, activeIndex, doneUntil),
      })),
      state,
    };
  }

  return {
    kind: 'array',
    items: items.map((value, index) => ({ value, role: indexedRole(index, activeIndex, doneUntil) })),
    state,
  };
}

export function genericSteps(problem) {
  const example = problem.examples?.[0];

  return [
    {
      title: 'Understand the mission',
      narration: firstSentence(problem.description) || `Solve ${problem.title}.`,
      focus: example ? `${example.input} -> ${example.output}` : 'Start with the first test case.',
      visual: genericVisual(problem, 0),
    },
    {
      title: 'Name the state',
      narration: problem.pattern_explanation || `Use the ${problem.pattern} pattern to keep only useful state.`,
      focus: 'State is the information that must survive from one step to the next.',
      visual: genericVisual(
        problem,
        1,
        0,
        [
          ['pattern', problem.pattern || problem.concept || 'strategy'],
          ['time', problem.timeO || 'analyze loops'],
          ['space', problem.spaceO || 'track state'],
        ]
      ),
    },
    {
      title: 'Advance one decision',
      narration: problem.hints?.[0] || 'Move through the input and update the state using the rule you chose.',
      focus: problem.hints?.[1] || 'Each move should either store information, discard impossible work, or improve the answer.',
      visual: genericVisual(problem, 1, 0, [['active decision', problem.hints?.[0] || 'apply rule']]),
    },
    {
      title: 'Lock the invariant',
      narration: problem.hints?.[2] || 'Check that the state is still true after the update.',
      focus: 'If the invariant breaks, the code may pass examples but fail edge cases.',
      visual: genericVisual(problem, 2, 1, [['invariant', problem.pattern_explanation || 'state remains truthful']]),
    },
    {
      title: 'Return the answer',
      narration: 'When every required input element has been processed, return the state that represents the answer.',
      focus: `Expected: ${formatValue(problem.testCases?.[0]?.expected ?? 'see examples')}`,
      visual: genericVisual(problem, -1, 999, [['answer', formatValue(problem.testCases?.[0]?.expected ?? '')]]),
    },
  ];
}
