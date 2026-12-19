// Turns raw trace steps (from the JavaScript or Python worker) into a model
// the viewer can draw: scalars, arrays with pointer arrows, grids, maps and
// sets, linked lists, trees, the call stack and the recursion tree.
//
// A step looks like { e: 'line'|'call'|'return', line, d (depth), fn,
//   vars: { name: ref }, heap: { id: entry }, value? } where a ref is
//   { v } a plain value, { n } a special number/text, { u } undefined,
//   { fn } a function, or { r: id } an object stored in the heap.

const POINTER_NAME = /^(i|j|k|l|r|m|n?idx|index|ptr|p|q|lo|hi|low|high|mid|left|right|start|end|begin|stop|slow|fast|head|tail|top|front|back|cur|curr|prev|next|row|col|x|y|a|b|w|window(start|end)?|(left|right|start|end|lo|hi|read|write|insert)\w*|\w*(idx|index|ptr|pos))$/i;

export function isRef(ref) { return Boolean(ref && typeof ref === 'object' && 'r' in ref); }
export function isPrimitive(ref) { return Boolean(ref && typeof ref === 'object' && ('v' in ref || 'n' in ref || 'u' in ref)); }

export function primitiveValue(ref) {
  if (!ref) return undefined;
  if ('v' in ref) return ref.v;
  if ('n' in ref) return ref.n;
  return undefined;
}

export function formatRef(ref, heap, depth = 0, seen = new Set()) {
  if (!ref) return '—';
  if ('u' in ref) return depth === 0 ? 'undefined' : '∅';
  if ('fn' in ref) return `ƒ ${ref.fn}`;
  if ('n' in ref) return String(ref.n);
  if ('v' in ref) return ref.v === null ? 'null' : typeof ref.v === 'string' ? JSON.stringify(ref.v) : String(ref.v);
  const entry = heap?.[ref.r];
  if (!entry) return '…';
  if (seen.has(ref.r) || depth > 3) return entry.cls ? `${entry.cls}…` : '…';
  const nextSeen = new Set(seen).add(ref.r);
  const more = (shown, total) => (total > shown ? ', …' : '');
  switch (entry.k) {
    case 'array':
      return `[${entry.items.slice(0, 12).map((r) => formatRef(r, heap, depth + 1, nextSeen)).join(', ')}${more(Math.min(12, entry.items.length), entry.len)}]`;
    case 'set':
      return `{${entry.items.slice(0, 12).map((r) => formatRef(r, heap, depth + 1, nextSeen)).join(', ')}${more(Math.min(12, entry.items.length), entry.len)}}`;
    case 'map':
      return `{${entry.entries.slice(0, 8).map(([k, v]) => `${formatRef(k, heap, depth + 1, nextSeen)}: ${formatRef(v, heap, depth + 1, nextSeen)}`).join(', ')}${more(Math.min(8, entry.entries.length), entry.len)}}`;
    case 'object': {
      // Tree and list nodes read best as "node(3)" rather than nested objects.
      if (isNodeLike(entry)) {
        const label = entry.fields.val ?? entry.fields.value ?? entry.fields.key;
        return `${entry.cls || 'node'}(${label ? formatRef(label, heap, 3, nextSeen) : '…'})`;
      }
      const fields = Object.entries(entry.fields || {}).slice(0, 4).map(([k, v]) => `${k}: ${formatRef(v, heap, depth + 1, nextSeen)}`);
      return `${entry.cls || ''}{${fields.join(', ')}}`;
    }
    default:
      return entry.cls || 'object';
  }
}

// Plain, comparable value (used for change detection and run comparison).
export function canonical(ref, heap, seen = new Set(), depth = 0) {
  if (!ref) return null;
  if (!isRef(ref)) return 'v' in ref ? ref.v : 'n' in ref ? `#${ref.n}` : 'u' in ref ? '#undefined' : `#fn`;
  const entry = heap?.[ref.r];
  if (!entry || seen.has(ref.r) || depth > 6) return '#ref';
  const next = new Set(seen).add(ref.r);
  switch (entry.k) {
    case 'array': return entry.items.map((r) => canonical(r, heap, next, depth + 1));
    case 'set': return { set: entry.items.map((r) => canonical(r, heap, next, depth + 1)).map((x) => JSON.stringify(x)).sort() };
    case 'map': return { map: entry.entries.map(([k, v]) => [JSON.stringify(canonical(k, heap, next, depth + 1)), canonical(v, heap, next, depth + 1)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)) };
    case 'object': return { cls: entry.cls, f: Object.fromEntries(Object.entries(entry.fields || {}).map(([k, v]) => [k, canonical(v, heap, next, depth + 1)])) };
    default: return '#opaque';
  }
}

export function sameValue(a, heapA, b, heapB) {
  return JSON.stringify(canonical(a, heapA)) === JSON.stringify(canonical(b, heapB));
}

// --- Structure detection --------------------------------------------------

function isNodeLike(entry) { return entry?.k === 'object' && entry.fields && ('next' in entry.fields || 'left' in entry.fields || 'right' in entry.fields); }
const isListNode = (entry) => entry?.k === 'object' && entry.fields && 'next' in entry.fields && !('left' in entry.fields);
const isTreeNode = (entry) => entry?.k === 'object' && entry.fields && ('left' in entry.fields || 'right' in entry.fields);
const nodeValue = (entry, heap) => {
  const field = entry.fields.val ?? entry.fields.value ?? entry.fields.key ?? entry.fields.data;
  return field ? formatRef(field, heap, 1) : entry.cls || '•';
};

function listChain(startId, heap) {
  const nodes = [];
  const seen = new Set();
  let id = startId;
  while (id && !seen.has(id) && nodes.length < 60) {
    const entry = heap[id];
    if (!isListNode(entry)) break;
    seen.add(id);
    const next = entry.fields.next;
    nodes.push({ id, label: nodeValue(entry, heap) });
    id = isRef(next) ? next.r : null;
  }
  return { nodes, cycleTo: id && seen.has(id) ? id : null };
}

// Lay nodes out by in-order position, so every node has its own column and
// nothing overlaps however deep the tree is.
function treeFrom(rootId, heap) {
  const nodes = [];
  const seen = new Set();
  let column = 0;
  const visit = (id, depth, parent) => {
    if (!id || seen.has(id) || depth > 9 || nodes.length > 80) return;
    const entry = heap[id];
    if (!isTreeNode(entry)) return;
    seen.add(id);
    const left = entry.fields.left; const right = entry.fields.right;
    if (isRef(left)) visit(left.r, depth + 1, id);
    nodes.push({ id, label: nodeValue(entry, heap), depth, column: column++, parent });
    if (isRef(right)) visit(right.r, depth + 1, id);
  };
  visit(rootId, 0, null);
  return { nodes, columns: column };
}

function reachable(fromId, heap, limit = 200) {
  const out = new Set();
  const stack = [fromId];
  while (stack.length && out.size < limit) {
    const id = stack.pop();
    if (out.has(id)) continue;
    const entry = heap[id];
    if (!isNodeLike(entry)) continue;
    out.add(id);
    ['next', 'left', 'right'].forEach((f) => { const ref = entry.fields[f]; if (isRef(ref)) stack.push(ref.r); });
  }
  return out;
}

/**
 * Describe what to draw for one step.
 * Returns { scalars, arrays, grids, maps, lists, trees, others }.
 */
export function describeStep(step, previous) {
  const vars = step?.vars || {};
  const heap = step?.heap || {};
  const prevVars = previous && previous.fn === step.fn && previous.d === step.d ? previous.vars || {} : null;
  const prevHeap = previous?.heap || {};
  const changed = (name) => Boolean(prevVars && (!(name in prevVars) || !sameValue(vars[name], heap, prevVars[name], prevHeap)));

  const scalars = [];
  const pointers = []; // { name, value }
  const arrays = [];
  const grids = [];
  const maps = [];
  const others = [];
  const nodeVars = []; // { name, id }

  for (const [name, ref] of Object.entries(vars)) {
    if (!isRef(ref)) {
      scalars.push({ name, text: formatRef(ref, heap), changed: changed(name) });
      const value = primitiveValue(ref);
      if (Number.isInteger(value) && POINTER_NAME.test(name)) pointers.push({ name, value });
      if (typeof value === 'string' && value.length > 1 && value.length <= 80) arrays.push({ name, kind: 'string', items: [...value], changed: changed(name), changedCells: [] });
      continue;
    }
    const entry = heap[ref.r];
    if (!entry) continue;
    if (isNodeLike(entry)) {
      nodeVars.push({ name, id: ref.r });
      continue;
    }
    if (entry.k === 'array') {
      const prevEntry = prevVars && isRef(prevVars[name]) ? prevHeap[prevVars[name].r] : null;
      const rows = entry.items.map((r) => (isRef(r) ? heap[r.r] : null));
      if (entry.items.length && rows.every((row) => row && row.k === 'array' && row.items.every((c) => !isRef(c)))) {
        const prevRows = prevEntry?.items?.map((r) => (isRef(r) ? prevHeap[r.r] : null));
        grids.push({
          name,
          rows: rows.map((row, ri) => row.items.map((cell, ci) => ({
            text: formatRef(cell, heap, 1),
            changed: Boolean(prevRows && JSON.stringify(prevRows[ri]?.items?.[ci]) !== JSON.stringify(cell)),
          }))),
          changed: changed(name),
        });
        continue;
      }
      const items = entry.items.map((r) => formatRef(r, heap, 1));
      const changedCells = prevEntry?.items
        ? entry.items.map((r, i) => JSON.stringify(canonical(r, heap)) !== JSON.stringify(canonical(prevEntry.items[i], prevHeap)))
        : [];
      arrays.push({ name, kind: /stack|stk|^st$/i.test(name) ? 'stack' : /queue|^q$|deque/i.test(name) ? 'queue' : /heap|pq/i.test(name) ? 'heap' : 'array', items, len: entry.len, changed: changed(name), changedCells });
      continue;
    }
    if (entry.k === 'map' || entry.k === 'set') {
      const prevEntry = prevVars && isRef(prevVars[name]) ? prevHeap[prevVars[name].r] : null;
      const prevKeys = new Set((prevEntry?.entries || prevEntry?.items || []).map((x) => JSON.stringify(entry.k === 'map' ? canonical(x[0], prevHeap) : canonical(x, prevHeap))));
      maps.push({
        name,
        kind: entry.k,
        cls: entry.cls,
        len: entry.len,
        rows: entry.k === 'map'
          ? entry.entries.map(([k, v]) => ({ key: formatRef(k, heap, 1), value: formatRef(v, heap, 1), isNew: Boolean(prevEntry) && !prevKeys.has(JSON.stringify(canonical(k, heap))) }))
          : entry.items.map((k) => ({ key: formatRef(k, heap, 1), value: null, isNew: Boolean(prevEntry) && !prevKeys.has(JSON.stringify(canonical(k, heap))) })),
        changed: changed(name),
      });
      continue;
    }
    others.push({ name, text: formatRef(ref, heap), changed: changed(name) });
  }

  // Highlight the current cell of a table when row/column indexes point into it.
  const value = (names) => pointers.find((p) => names.test(p.name));
  grids.forEach((grid) => {
    const row = value(/^(i|r|row|y)$/i); const col = value(/^(j|c|col|x)$/i);
    if (row && col && row.value >= 0 && row.value < grid.rows.length && col.value >= 0 && col.value < (grid.rows[0]?.length || 0)) {
      grid.cursor = { row: row.value, col: col.value, label: `${row.name}, ${col.name}` };
    }
  });

  // Pointer arrows over every 1-D array or string whose length they fit.
  arrays.forEach((array) => {
    array.pointers = pointers.filter((p) => p.value >= -1 && p.value <= array.items.length && p.name !== array.name);
  });
  // Only keep strings as cell rows when some pointer indexes into them.
  const shownArrays = arrays.filter((a) => a.kind !== 'string' || a.pointers.length > 0);

  // Linked lists and trees: draw each structure once, from the node no other
  // variable's structure reaches, labelling every node a variable points at.
  const lists = [];
  const trees = [];
  const covered = new Set();
  const roots = nodeVars.filter((v) => !nodeVars.some((o) => o.id !== v.id && reachable(o.id, heap).has(v.id) && !reachable(v.id, heap).has(o.id)));
  for (const root of roots) {
    if (covered.has(root.id)) continue;
    const labels = (id) => nodeVars.filter((v) => v.id === id).map((v) => v.name);
    if (isListNode(heap[root.id])) {
      const { nodes, cycleTo } = listChain(root.id, heap);
      nodes.forEach((n) => covered.add(n.id));
      lists.push({ nodes: nodes.map((n) => ({ ...n, labels: labels(n.id) })), cycleTo });
    } else {
      const { nodes, columns } = treeFrom(root.id, heap);
      nodes.forEach((n) => covered.add(n.id));
      trees.push({ columns, nodes: nodes.map((n) => ({ ...n, labels: labels(n.id) })) });
    }
  }

  return { scalars, arrays: shownArrays, grids, maps, lists, trees, others };
}

// --- Whole-trace helpers ---------------------------------------------------

// Steps worth showing: line steps, plus calls and returns.
export function narrate(step, previous) {
  if (!step) return '';
  if (step.e === 'call') {
    const args = Object.entries(step.vars || {}).map(([k, v]) => { const t = formatRef(v, step.heap); return `${k} = ${t.length > 40 ? `${t.slice(0, 39)}…` : t}`; }).join(', ');
    return `Call ${step.fn}(${args})`;
  }
  if (step.e === 'return') return `${step.fn || 'function'} returns ${formatRef(step.value, step.heap)}`;
  const prevVars = previous && previous.fn === step.fn && previous.d === step.d ? previous.vars : null;
  if (!prevVars) return `Line ${step.line}`;
  const short = (text) => (text.length > 48 ? `${text.slice(0, 47)}…` : text);
  const changes = Object.keys(step.vars)
    .filter((name) => !(name in prevVars) || !sameValue(step.vars[name], step.heap, prevVars[name], previous.heap))
    .slice(0, 3)
    .map((name) => (name in prevVars
      ? `${name}: ${short(formatRef(prevVars[name], previous.heap))} → ${short(formatRef(step.vars[name], step.heap))}`
      : `${name} = ${short(formatRef(step.vars[name], step.heap))}`));
  return changes.length ? `Line ${step.line} · ${changes.join(' · ')}` : `Line ${step.line}`;
}

export function callStackAt(steps, index) {
  const stack = [];
  for (let i = 0; i <= index && i < steps.length; i += 1) {
    const s = steps[i];
    if (s.e === 'call') stack.push({ fn: s.fn, args: Object.entries(s.vars || {}).map(([k, v]) => `${k}=${formatRef(v, s.heap)}`).join(', '), step: i });
    if (s.e === 'return' && stack.length) stack.pop();
  }
  return stack;
}

// Tree of calls: shown when a function calls itself or nests calls.
export function recursionTree(steps, limit = 160) {
  const root = { fn: 'root', children: [], step: 0 };
  const stack = [root];
  let count = 0;
  steps.forEach((s, i) => {
    if (s.e === 'call') {
      count += 1;
      const node = { fn: s.fn, args: Object.values(s.vars || {}).map((v) => formatRef(v, s.heap)).join(', '), children: [], step: i, ret: null };
      if (count <= limit) stack[stack.length - 1].children.push(node);
      stack.push(node);
    } else if (s.e === 'return' && stack.length > 1) {
      const node = stack.pop();
      node.ret = formatRef(s.value, s.heap);
      node.endStep = i;
    }
  });
  const maxDepth = steps.reduce((m, s) => Math.max(m, s.d || 0), 0);
  const recursive = maxDepth > 2 || steps.some((s, i) => s.e === 'call' && steps.slice(0, i).some((p) => p.e === 'call' && p.fn === s.fn && p.d < s.d));
  return { root, calls: count, recursive, truncated: count > limit };
}
