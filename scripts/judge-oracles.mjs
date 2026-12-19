// Independent, deliberately simple (often brute-force) solutions used only to
// double-check the expected answers in the generated judge suites. They share
// no code with the reference solutions shown to learners.

const sum = (list) => list.reduce((a, b) => a + b, 0);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const sortNum = (list) => [...list].sort((a, b) => a - b);
const isPal = (s) => s === [...s].reverse().join('');

function buildTree(values) {
  if (!values.length || values[0] == null) return null;
  const root = { val: values[0], left: null, right: null };
  const queue = [root];
  let i = 1;
  while (queue.length && i < values.length) {
    const node = queue.shift();
    if (values[i] != null) { node.left = { val: values[i], left: null, right: null }; queue.push(node.left); }
    i += 1;
    if (i < values.length && values[i] != null) { node.right = { val: values[i], left: null, right: null }; queue.push(node.right); }
    i += 1;
  }
  return root;
}
function levelOrder(root) {
  const out = []; const q = [root];
  while (q.length) { const n = q.shift(); if (!n) { out.push(null); continue; } out.push(n.val); q.push(n.left, n.right); }
  while (out.length && out[out.length - 1] == null) out.pop();
  return out;
}
const height = (n) => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0);
const nodesOf = (n, out = []) => { if (n) { out.push(n); nodesOf(n.left, out); nodesOf(n.right, out); } return out; };
const sameTree = (a, b) => (!a && !b) || (!!a && !!b && a.val === b.val && sameTree(a.left, b.left) && sameTree(a.right, b.right));

function bfsGrid(grid, starts, passable) {
  const rows = grid.length; const cols = grid[0].length;
  const dist = grid.map((row) => row.map(() => Infinity));
  const q = [];
  starts.forEach(([r, c]) => { dist[r][c] = 0; q.push([r, c]); });
  for (let h = 0; h < q.length; h += 1) {
    const [r, c] = q[h];
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr; const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || dist[nr][nc] !== Infinity || !passable(nr, nc)) continue;
      dist[nr][nc] = dist[r][c] + 1; q.push([nr, nc]);
    }
  }
  return dist;
}

function components(n, edges) {
  const parent = range(n);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  let merged = 0;
  edges.forEach(([a, b]) => { const ra = find(a); const rb = find(b); if (ra !== rb) { parent[ra] = rb; merged += 1; } });
  return { count: n - merged, find };
}

function dijkstra(n, edges, src) {
  const dist = Array(n).fill(Infinity); dist[src] = 0;
  const done = Array(n).fill(false);
  for (let k = 0; k < n; k += 1) {
    let u = -1;
    for (let i = 0; i < n; i += 1) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity) break;
    done[u] = true;
    edges.forEach(([a, b, w]) => { if (a === u && dist[u] + w < dist[b]) dist[b] = dist[u] + w; });
  }
  return dist;
}

export const ORACLES = {
  'two-sum': (nums, t) => { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === t) return [i, j]; return []; },
  'valid-anagram': (s, t) => sortNum([...s].map((c) => c.charCodeAt(0))).join() === sortNum([...t].map((c) => c.charCodeAt(0))).join(),
  'contains-duplicate': (nums) => nums.some((v, i) => nums.indexOf(v) !== i),
  'group-anagrams': (strs) => { const m = {}; strs.forEach((s) => { const k = [...s].sort().join(); (m[k] = m[k] || []).push(s); }); return Object.values(m); },
  'top-k-frequent-elements': (nums, k) => { const c = {}; nums.forEach((v) => { c[v] = (c[v] || 0) + 1; }); return Object.keys(c).map(Number).sort((a, b) => c[b] - c[a]).slice(0, k); },
  'product-except-self': (nums) => nums.map((_, i) => nums.reduce((p, v, j) => (j === i ? p : p * v), 1) + 0),
  'valid-sudoku': (b) => {
    const ok = (cells) => { const v = cells.filter((x) => x !== '.'); return new Set(v).size === v.length; };
    for (let i = 0; i < 9; i++) {
      if (!ok(b[i]) || !ok(b.map((r) => r[i]))) return false;
      const box = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box.push(b[3 * Math.floor(i / 3) + r][3 * (i % 3) + c]);
      if (!ok(box)) return false;
    }
    return true;
  },
  'encode-decode-strings': (strs) => strs,
  'longest-consecutive-sequence': (nums) => { const s = new Set(nums); let best = 0; s.forEach((v) => { let len = 0; while (s.has(v + len)) len++; best = Math.max(best, len); }); return best; },
  'valid-palindrome': (s) => { const t = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return isPal(t); },
  'two-sum-ii-input-array-is-sorted': (nums, t) => { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === t) return [i + 1, j + 1]; return []; },
  '3sum': (nums) => { const out = new Map(); for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) for (let k = j + 1; k < nums.length; k++) if (nums[i] + nums[j] + nums[k] === 0) { const t = sortNum([nums[i], nums[j], nums[k]]); out.set(t.join(), t); } return [...out.values()]; },
  'container-with-most-water': (h) => { let best = 0; for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) best = Math.max(best, (j - i) * Math.min(h[i], h[j])); return best; },
  'trapping-rain-water': (h) => sum(h.map((v, i) => Math.max(0, Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - v))),
  'best-time-to-buy-and-sell-stock': (p) => { let best = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) best = Math.max(best, p[j] - p[i]); return best; },
  'longest-substring-without-repeating-characters': (s) => { let best = 0; for (let i = 0; i < s.length; i++) for (let j = i; j <= s.length; j++) { const t = s.slice(i, j); if (new Set(t).size === t.length) best = Math.max(best, t.length); } return best; },
  'longest-repeating-character-replacement': (s, k) => { let best = 0; for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) { const t = s.slice(i, j); const c = {}; let m = 0; for (const ch of t) m = Math.max(m, (c[ch] = (c[ch] || 0) + 1)); if (t.length - m <= k) best = Math.max(best, t.length); } return best; },
  'permutation-in-string': (s1, s2) => { const key = [...s1].sort().join(''); for (let i = 0; i + s1.length <= s2.length; i++) if ([...s2.slice(i, i + s1.length)].sort().join('') === key) return true; return false; },
  'minimum-window-substring': (s, t) => {
    const need = {}; [...t].forEach((c) => { need[c] = (need[c] || 0) + 1; });
    let best = '';
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) {
      const have = {}; [...s.slice(i, j)].forEach((c) => { have[c] = (have[c] || 0) + 1; });
      if (Object.keys(need).every((c) => (have[c] || 0) >= need[c]) && (!best || j - i < best.length)) best = s.slice(i, j);
    }
    return best;
  },
  'sliding-window-maximum': (nums, k) => range(nums.length - k + 1).map((i) => Math.max(...nums.slice(i, i + k))),
  'valid-parentheses': (s) => { let t = s; let prev; do { prev = t; t = t.replace(/\(\)|\[\]|\{\}/g, ''); } while (t !== prev); return t === ''; },
  'min-stack': (ops) => { const st = []; const out = []; ops.forEach(([op, v]) => { if (op === 'push') st.push(v); else if (op === 'pop') st.pop(); else if (op === 'top') out.push(st[st.length - 1]); else out.push(Math.min(...st)); }); return out; },
  'evaluate-reverse-polish-notation': (tokens) => { const st = []; tokens.forEach((t) => { if (!'+-*/'.includes(t) || t.length > 1) st.push(Number(t)); else { const b = st.pop(); const a = st.pop(); st.push(t === '+' ? a + b : t === '-' ? a - b : t === '*' ? a * b : Math.trunc(a / b)); } }); return st[0]; },
  'generate-parentheses': (n) => { const out = []; const go = (s, o, c) => { if (s.length === 2 * n) { out.push(s); return; } if (o < n) go(s + '(', o + 1, c); if (c < o) go(s + ')', o, c + 1); }; go('', 0, 0); return out; },
  'daily-temperatures': (t) => t.map((v, i) => { for (let j = i + 1; j < t.length; j++) if (t[j] > v) return j - i; return 0; }),
  'car-fleet': (target, pos, speed) => { const cars = pos.map((p, i) => [p, (target - p) / speed[i]]).sort((a, b) => b[0] - a[0]); let fleets = 0; let slowest = -1; cars.forEach(([, time]) => { if (time > slowest) { fleets++; slowest = time; } }); return fleets; },
  'largest-rectangle-in-histogram': (h) => { let best = 0; for (let i = 0; i < h.length; i++) { let m = Infinity; for (let j = i; j < h.length; j++) { m = Math.min(m, h[j]); best = Math.max(best, m * (j - i + 1)); } } return best; },
  'binary-search': (nums, t) => nums.indexOf(t),
  'search-a-2d-matrix': (m, t) => m.flat().includes(t),
  'koko-eating-bananas': (piles, h) => { for (let k = 1; ; k++) if (sum(piles.map((p) => Math.ceil(p / k))) <= h) return k; },
  'find-minimum-in-rotated-sorted-array': (nums) => Math.min(...nums),
  'search-in-rotated-sorted-array': (nums, t) => nums.indexOf(t),
  'time-based-key-value-store': (ops) => { const store = {}; const out = []; ops.forEach(([op, key, a, b]) => { if (op === 'set') (store[key] = store[key] || []).push([b, a]); else { const hits = (store[key] || []).filter(([ts]) => ts <= a); out.push(hits.length ? hits.reduce((x, y) => (y[0] >= x[0] ? y : x))[1] : ''); } }); return out; },
  'median-of-two-sorted-arrays': (a, b) => { const m = sortNum([...a, ...b]); const h = Math.floor(m.length / 2); return m.length % 2 ? m[h] : (m[h - 1] + m[h]) / 2; },
  'reverse-linked-list': (v) => [...v].reverse(),
  'merge-two-sorted-lists': (a, b) => sortNum([...a, ...b]),
  'reorder-list': (v) => { const out = []; let i = 0; let j = v.length - 1; while (i <= j) { out.push(v[i++]); if (i <= j) out.push(v[j--]); } return out; },
  'remove-nth-node-from-end-of-list': (v, n) => v.filter((_, i) => i !== v.length - n),
  'copy-list-with-random-pointer': (nodes) => nodes.map((x) => [...x]),
  'add-two-numbers': (a, b) => { const out = []; let carry = 0; for (let i = 0; i < Math.max(a.length, b.length) || carry; i++) { const s = (a[i] || 0) + (b[i] || 0) + carry; out.push(s % 10); carry = Math.floor(s / 10); } return out; },
  'linked-list-cycle': (v, pos) => pos >= 0 && pos < v.length,
  'find-the-duplicate-number': (nums) => nums.find((v, i) => nums.indexOf(v) !== i),
  'lru-cache': (cap, ...ops) => { const m = new Map(); const out = []; ops.forEach(([op, k, v]) => { if (op === 'get') { if (m.has(k)) { const x = m.get(k); m.delete(k); m.set(k, x); out.push(x); } else out.push(-1); } else { m.delete(k); m.set(k, v); if (m.size > cap) m.delete(m.keys().next().value); } }); return out; },
  'merge-k-sorted-lists': (lists) => sortNum(lists.flat()),
  'reverse-nodes-in-k-group': (v, k) => { const out = []; for (let i = 0; i < v.length; i += k) { const g = v.slice(i, i + k); out.push(...(g.length === k ? g.reverse() : g)); } return out; },
  'invert-binary-tree': (v) => { const inv = (n) => (n ? { val: n.val, left: inv(n.right), right: inv(n.left) } : null); return levelOrder(inv(buildTree(v))); },
  'maximum-depth-of-binary-tree': (v) => height(buildTree(v)),
  'diameter-of-binary-tree': (v) => Math.max(0, ...nodesOf(buildTree(v)).map((n) => height(n.left) + height(n.right))),
  'balanced-binary-tree': (v) => nodesOf(buildTree(v)).every((n) => Math.abs(height(n.left) - height(n.right)) <= 1),
  'same-tree': (p, q) => sameTree(buildTree(p), buildTree(q)),
  'subtree-of-another-tree': (a, b) => { const sub = buildTree(b); const all = nodesOf(buildTree(a)); return sub ? all.some((n) => sameTree(n, sub)) : true; },
  'lowest-common-ancestor-of-a-binary-search-tree': (v, p, q) => { const lo = Math.min(p, q); const hi = Math.max(p, q); let n = buildTree(v); while (n && !(lo <= n.val && n.val <= hi)) n = n.val > hi ? n.left : n.right; return n ? n.val : null; },
  'binary-tree-level-order-traversal': (v) => { const out = []; const walk = (n, d) => { if (!n) return; (out[d] = out[d] || []).push(n.val); walk(n.left, d + 1); walk(n.right, d + 1); }; walk(buildTree(v), 0); return out; },
  'binary-tree-right-side-view': (v) => { const out = []; const walk = (n, d) => { if (!n) return; out[d] = n.val; walk(n.left, d + 1); walk(n.right, d + 1); }; walk(buildTree(v), 0); return out; },
  'count-good-nodes-in-binary-tree': (v) => { let c = 0; const walk = (n, path) => { if (!n) return; if (path.every((x) => x <= n.val)) c++; walk(n.left, [...path, n.val]); walk(n.right, [...path, n.val]); }; walk(buildTree(v), []); return c; },
  'validate-binary-search-tree': (v) => { const ino = []; const walk = (n) => { if (n) { walk(n.left); ino.push(n.val); walk(n.right); } }; walk(buildTree(v)); return ino.every((x, i) => i === 0 || ino[i - 1] < x); },
  'kth-smallest-integer-in-bst': (v, k) => sortNum(v.filter((x) => x != null))[k - 1],
  'construct-binary-tree-from-preorder-and-inorder-traversal': (pre, ino) => { const b = (p, i) => (p.length ? (() => { const r = p[0]; const m = i.indexOf(r); return { val: r, left: b(p.slice(1, m + 1), i.slice(0, m)), right: b(p.slice(m + 1), i.slice(m + 1)) }; })() : null); return levelOrder(b(pre, ino)); },
  'binary-tree-maximum-path-sum': (v) => { const all = nodesOf(buildTree(v)); const down = (n) => (n ? n.val + Math.max(0, down(n.left), down(n.right)) : 0); return Math.max(...all.map((n) => n.val + Math.max(0, down(n.left)) + Math.max(0, down(n.right)))); },
  'implement-trie-prefix-tree': (ops) => { const words = new Set(); const out = []; ops.forEach(([op, w]) => { if (op === 'insert') words.add(w); else if (op === 'search') out.push(words.has(w)); else out.push([...words].some((x) => x.startsWith(w))); }); return out; },
  'design-add-and-search-words-data-structure': (ops) => { const words = []; const out = []; ops.forEach(([op, w]) => { if (op === 'addWord') words.push(w); else out.push(words.some((x) => x.length === w.length && [...w].every((c, i) => c === '.' || c === x[i]))); }); return out; },
  'word-search-ii': (board, words) => words.filter((w) => wordExists(board, w)),
  'kth-largest-element-in-a-stream': (k, nums, adds) => { const all = [...nums]; return adds.map((a) => { all.push(a); return sortNum(all)[all.length - k]; }); },
  'last-stone-weight': (stones) => { let s = [...stones]; while (s.length > 1) { s = sortNum(s); const y = s.pop(); const x = s.pop(); if (y !== x) s.push(y - x); } return s[0] || 0; },
  'k-closest-points-to-origin': (pts, k) => [...pts].sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).slice(0, k),
  'kth-largest-element-in-an-array': (nums, k) => sortNum(nums)[nums.length - k],
  'task-scheduler': (tasks, n) => { const c = Object.values(tasks.reduce((m, t) => ({ ...m, [t]: (m[t] || 0) + 1 }), {})); const max = Math.max(...c); const ties = c.filter((x) => x === max).length; return Math.max(tasks.length, (max - 1) * (n + 1) + ties); },
  'design-twitter': (ops) => { const tweets = []; const follows = {}; const out = []; ops.forEach(([op, a, b]) => { if (op === 'postTweet') tweets.push([a, b]); else if (op === 'follow') { if (a !== b) (follows[a] = follows[a] || new Set()).add(b); } else if (op === 'unfollow') follows[a]?.delete(b); else out.push(tweets.filter(([u]) => u === a || follows[a]?.has(u)).map(([, t]) => t).reverse().slice(0, 10)); }); return out; },
  'find-median-from-data-stream': (ops) => { const all = []; const out = []; ops.forEach(([op, v]) => { if (op === 'add') all.push(v); else { const s = sortNum(all); const h = Math.floor(s.length / 2); out.push(s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2); } }); return out; },
  subsets: (nums) => range(1 << nums.length).map((m) => nums.filter((_, i) => m >> i & 1)),
  'combination-sum': (cands, target) => { const out = []; const go = (i, left, path) => { if (left === 0) { out.push([...path]); return; } if (i >= cands.length || left < 0) return; go(i, left - cands[i], [...path, cands[i]]); go(i + 1, left, path); }; go(0, target, []); return out; },
  permutations: (nums) => (nums.length <= 1 ? [nums] : nums.flatMap((v, i) => ORACLES.permutations([...nums.slice(0, i), ...nums.slice(i + 1)]).map((p) => [v, ...p]))),
  'subsets-ii': (nums) => { const m = new Map(); range(1 << nums.length).forEach((mask) => { const s = sortNum(nums.filter((_, i) => mask >> i & 1)); m.set(s.join(), s); }); return [...m.values()]; },
  'combination-sum-ii': (cands, target) => { const m = new Map(); range(1 << cands.length).forEach((mask) => { const s = sortNum(cands.filter((_, i) => mask >> i & 1)); if (sum(s) === target) m.set(s.join(), s); }); return [...m.values()]; },
  'word-search': (board, word) => wordExists(board, word),
  'palindrome-partitioning': (s) => { if (!s) return [[]]; const out = []; for (let i = 1; i <= s.length; i++) if (isPal(s.slice(0, i))) ORACLES['palindrome-partitioning'](s.slice(i)).forEach((rest) => out.push([s.slice(0, i), ...rest])); return out; },
  'letter-combinations-of-a-phone-number': (d) => { if (!d) return []; const keys = { 2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl', 6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz' }; return [...d].reduce((acc, ch) => acc.flatMap((p) => [...keys[ch]].map((c) => p + c)), ['']); },
  'n-queens': (n) => { const out = []; const go = (cols) => { const r = cols.length; if (r === n) { out.push(cols.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - c - 1))); return; } for (let c = 0; c < n; c++) if (cols.every((cc, rr) => cc !== c && Math.abs(cc - c) !== r - rr)) go([...cols, c]); }; go([]); return out; },
  'number-of-islands': (g) => islandSizes(g, (v) => v === '1').length,
  'clone-graph': (adj) => adj.map((x) => [...x]),
  'max-area-of-island': (g) => Math.max(0, ...islandSizes(g, (v) => v === 1)),
  'pacific-atlantic-water-flow': (h) => { const out = []; const rows = h.length; const cols = h[0].length; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const seen = new Set(); const st = [[r, c]]; let pac = false; let atl = false; while (st.length) { const [y, x] = st.pop(); const k = y * cols + x; if (seen.has(k)) continue; seen.add(k); if (y === 0 || x === 0) pac = true; if (y === rows - 1 || x === cols - 1) atl = true; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => { const ny = y + dy; const nx = x + dx; if (ny >= 0 && nx >= 0 && ny < rows && nx < cols && h[ny][nx] <= h[y][x]) st.push([ny, nx]); }); } if (pac && atl) out.push([r, c]); } return out; },
  'surrounded-regions': (b) => { const rows = b.length; const cols = b[0].length; const edge = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r === 0 || c === 0 || r === rows - 1 || c === cols - 1) && b[r][c] === 'O') edge.push([r, c]); const d = bfsGrid(b, edge, (r, c) => b[r][c] === 'O'); return b.map((row, r) => row.map((v, c) => (v === 'O' && d[r][c] === Infinity ? 'X' : v))); },
  'rotting-oranges': (g) => { const rotten = []; g.forEach((row, r) => row.forEach((v, c) => { if (v === 2) rotten.push([r, c]); })); const d = bfsGrid(g, rotten, (r, c) => g[r][c] === 1); let best = 0; for (let r = 0; r < g.length; r++) for (let c = 0; c < g[0].length; c++) if (g[r][c] === 1) { if (d[r][c] === Infinity) return -1; best = Math.max(best, d[r][c]); } return best; },
  'walls-and-gates': (g) => { const gates = []; g.forEach((row, r) => row.forEach((v, c) => { if (v === 0) gates.push([r, c]); })); const d = bfsGrid(g, gates, (r, c) => g[r][c] !== -1); return g.map((row, r) => row.map((v, c) => (v === -1 || v === 0 ? v : d[r][c] === Infinity ? 2147483647 : d[r][c]))); },
  'course-schedule': (n, pre) => topoOrder(n, pre).length === n,
  'course-schedule-ii': (n, pre) => { const o = topoOrder(n, pre); return o.length === n ? o : []; },
  'redundant-connection': (edges) => { for (let i = edges.length - 1; i >= 0; i--) { const rest = edges.filter((_, j) => j !== i); const n = edges.length; if (components(n + 1, rest).count === 2) return edges[i]; } return []; },
  'number-of-connected-components-in-an-undirected-graph': (n, edges) => components(n, edges).count,
  'graph-valid-tree': (n, edges) => edges.length === n - 1 && components(n, edges).count === 1,
  'word-ladder': (begin, end, list) => { const words = new Set(list); if (!words.has(end)) return 0; const dist = new Map([[begin, 1]]); const q = [begin]; for (let h = 0; h < q.length; h++) { const w = q[h]; if (w === end) return dist.get(w); for (const x of words) if (!dist.has(x) && x.length === w.length && [...x].filter((c, i) => c !== w[i]).length === 1) { dist.set(x, dist.get(w) + 1); q.push(x); } } return 0; },
  'reconstruct-itinerary': (tickets) => { const sorted = [...tickets].sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)); const used = Array(sorted.length).fill(false); const path = ['JFK']; const go = () => { if (path.length === sorted.length + 1) return true; for (let i = 0; i < sorted.length; i++) if (!used[i] && sorted[i][0] === path[path.length - 1]) { used[i] = true; path.push(sorted[i][1]); if (go()) return true; path.pop(); used[i] = false; } return false; }; go(); return path; },
  'min-cost-to-connect-all-points': (pts) => { const edges = []; pts.forEach((a, i) => pts.forEach((b, j) => { if (i < j) edges.push([Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), i, j]); })); edges.sort((x, y) => x[0] - y[0]); const parent = range(pts.length); const f = (x) => (parent[x] === x ? x : (parent[x] = f(parent[x]))); let cost = 0; edges.forEach(([w, a, b]) => { const ra = f(a); const rb = f(b); if (ra !== rb) { parent[ra] = rb; cost += w; } }); return cost; },
  'network-delay-time': (times, n, k) => { const d = dijkstra(n + 1, times, k).slice(1); const m = Math.max(...d); return m === Infinity ? -1 : m; },
  'swim-in-rising-water': (g) => { const n = g.length; for (let t = 0; ; t++) { if (g[0][0] > t) continue; const d = bfsGrid(g, [[0, 0]], (r, c) => g[r][c] <= t); if (d[n - 1][n - 1] !== Infinity) return t; } },
  'alien-dictionary': (words) => {
    // Try every order of the letters (at most a handful in tests).
    const letters = [...new Set(words.join(''))];
    if (letters.length > 7) return null;
    const perms = (list) => (list.length <= 1 ? [list] : list.flatMap((c, i) => perms([...list.slice(0, i), ...list.slice(i + 1)]).map((p) => [c, ...p])));
    for (const order of perms(letters)) {
      const rank = Object.fromEntries(order.map((c, i) => [c, i]));
      const ok = words.every((w, i) => {
        if (i === 0) return true;
        const a = words[i - 1];
        for (let j = 0; j < Math.min(a.length, w.length); j++) if (a[j] !== w[j]) return rank[a[j]] < rank[w[j]];
        return a.length <= w.length;
      });
      if (ok) return order.join('');
    }
    return '';
  },
  'serialize-and-deserialize-binary-tree': (v) => { const root = buildTree(v); if (!root) return 'N'; const out = []; const q = [root]; while (q.length) { const n = q.shift(); if (!n) { out.push('N'); continue; } out.push(String(n.val)); q.push(n.left, n.right); } return out.join(','); },
  'cheapest-flights-within-k-stops': (n, flights, src, dst, k) => { let d = Array(n).fill(Infinity); d[src] = 0; for (let i = 0; i <= k; i++) { const nd = [...d]; flights.forEach(([a, b, w]) => { if (d[a] + w < nd[b]) nd[b] = d[a] + w; }); d = nd; } return d[dst] === Infinity ? -1 : d[dst]; },
  'climbing-stairs': (n) => { let a = 1; let b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; },
  'min-cost-climbing-stairs': (cost) => { const dp = [0, 0]; for (let i = 2; i <= cost.length; i++) dp[i] = Math.min(dp[i - 1] + cost[i - 1], dp[i - 2] + cost[i - 2]); return dp[cost.length]; },
  'house-robber': (nums) => { if (nums.length > 16) return robDp(nums); let best = 0; range(1 << nums.length).forEach((m) => { if (m & (m << 1)) return; best = Math.max(best, sum(nums.filter((_, i) => m >> i & 1))); }); return best; },
  'house-robber-ii': (nums) => (nums.length === 1 ? nums[0] : Math.max(robDp(nums.slice(1)), robDp(nums.slice(0, -1)))),
  'longest-palindromic-substring': (s) => { let best = ''; for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) if (j - i > best.length && isPal(s.slice(i, j))) best = s.slice(i, j); return best; },
  'palindromic-substrings': (s) => { let c = 0; for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) if (isPal(s.slice(i, j))) c++; return c; },
  'decode-ways': (s) => { const go = (i) => (i === s.length ? 1 : s[i] === '0' ? 0 : go(i + 1) + (i + 1 < s.length && Number(s.slice(i, i + 2)) <= 26 ? go(i + 2) : 0)); return s.length > 25 ? null : go(0); },
  'coin-change': (coins, amount) => { const dp = Array(amount + 1).fill(Infinity); dp[0] = 0; for (let a = 1; a <= amount; a++) coins.forEach((c) => { if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1); }); return dp[amount] === Infinity ? -1 : dp[amount]; },
  'maximum-product-subarray': (nums) => { let best = -Infinity; for (let i = 0; i < nums.length; i++) { let p = 1; for (let j = i; j < nums.length; j++) { p *= nums[j]; best = Math.max(best, p); } } return best + 0; },
  'word-break': (s, dict) => { const dp = [true]; for (let i = 1; i <= s.length; i++) dp[i] = dict.some((w) => i >= w.length && dp[i - w.length] && s.slice(i - w.length, i) === w); return dp[s.length]; },
  'longest-increasing-subsequence': (nums) => { const dp = nums.map(() => 1); nums.forEach((v, i) => { for (let j = 0; j < i; j++) if (nums[j] < v) dp[i] = Math.max(dp[i], dp[j] + 1); }); return Math.max(...dp); },
  'partition-equal-subset-sum': (nums) => { const total = sum(nums); if (total % 2) return false; let reach = new Set([0]); nums.forEach((v) => { reach = new Set([...reach, ...[...reach].map((x) => x + v)]); }); return reach.has(total / 2); },
  'unique-paths': (m, n) => { let r = 1; for (let i = 1; i <= m - 1; i++) r = (r * (n - 1 + i)) / i; return Math.round(r); },
  'longest-common-subsequence': (a, b) => { const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0)); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]); return dp[a.length][b.length]; },
  'best-time-to-buy-and-sell-stock-with-cooldown': (p) => { let hold = -Infinity; let sold = 0; let rest = 0; p.forEach((x) => { const pHold = hold; hold = Math.max(hold, rest - x); rest = Math.max(rest, sold); sold = pHold + x; }); return Math.max(sold, rest); },
  'coin-change-ii': (amount, coins) => { const dp = Array(amount + 1).fill(0); dp[0] = 1; coins.forEach((c) => { for (let a = c; a <= amount; a++) dp[a] += dp[a - c]; }); return dp[amount]; },
  'target-sum': (nums, target) => range(1 << nums.length).filter((m) => sum(nums.map((v, i) => (m >> i & 1 ? v : -v))) === target).length,
  'interleaving-string': (a, b, c) => { if (a.length + b.length !== c.length) return false; const memo = new Map(); const go = (i, j) => { if (i + j === c.length) return true; const k = `${i},${j}`; if (memo.has(k)) return memo.get(k); const r = (i < a.length && a[i] === c[i + j] && go(i + 1, j)) || (j < b.length && b[j] === c[i + j] && go(i, j + 1)); memo.set(k, r); return r; }; return go(0, 0); },
  'longest-increasing-path-in-a-matrix': (m) => { const rows = m.length; const cols = m[0].length; const memo = {}; const go = (r, c) => { const k = r * cols + c; if (memo[k]) return memo[k]; let best = 1; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const nr = r + dr; const nc = c + dc; if (nr >= 0 && nc >= 0 && nr < rows && nc < cols && m[nr][nc] > m[r][c]) best = Math.max(best, 1 + go(nr, nc)); }); return (memo[k] = best); }; let best = 0; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) best = Math.max(best, go(r, c)); return best; },
  'distinct-subsequences': (s, t) => { const go = (i, j) => (j === t.length ? 1 : i === s.length ? 0 : go(i + 1, j) + (s[i] === t[j] ? go(i + 1, j + 1) : 0)); return s.length > 22 ? null : go(0, 0); },
  'edit-distance': (a, b) => { const dp = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]); return dp[a.length][b.length]; },
  'burst-balloons': (nums) => { if (nums.length > 9) return null; const go = (list) => (list.length ? Math.max(...list.map((v, i) => (list[i - 1] ?? 1) * v * (list[i + 1] ?? 1) + go([...list.slice(0, i), ...list.slice(i + 1)]))) : 0); return go(nums); },
  'regular-expression-matching': (s, p) => new RegExp(`^${p}$`).test(s),
  'maximum-subarray': (nums) => { let best = -Infinity; for (let i = 0; i < nums.length; i++) { let s = 0; for (let j = i; j < nums.length; j++) { s += nums[j]; best = Math.max(best, s); } } return best; },
  'jump-game': (nums) => { const reach = [true]; for (let i = 1; i < nums.length; i++) reach[i] = range(i).some((j) => reach[j] && j + nums[j] >= i); return reach[nums.length - 1]; },
  'jump-game-ii': (nums) => { const dp = [0]; for (let i = 1; i < nums.length; i++) dp[i] = Math.min(...range(i).filter((j) => j + nums[j] >= i).map((j) => dp[j] + 1)); return dp[nums.length - 1]; },
  'gas-station': (gas, cost) => { for (let s = 0; s < gas.length; s++) { let tank = 0; let ok = true; for (let k = 0; k < gas.length; k++) { const i = (s + k) % gas.length; tank += gas[i] - cost[i]; if (tank < 0) { ok = false; break; } } if (ok) return s; } return -1; },
  'hand-of-straights': (hand, size) => { if (hand.length % size) return false; const c = new Map(); hand.forEach((v) => c.set(v, (c.get(v) || 0) + 1)); for (const v of sortNum(hand)) { if (!c.get(v)) continue; for (let k = 0; k < size; k++) { if (!c.get(v + k)) return false; c.set(v + k, c.get(v + k) - 1); } } return true; },
  'merge-triplets-to-form-target-triplet': (tr, t) => { const good = tr.filter((x) => x.every((v, i) => v <= t[i])); return [0, 1, 2].every((i) => good.some((x) => x[i] === t[i])); },
  'partition-labels': (s) => { const out = []; let start = 0; let end = 0; [...s].forEach((c, i) => { end = Math.max(end, s.lastIndexOf(c)); if (i === end) { out.push(end - start + 1); start = i + 1; } }); return out; },
  'valid-parenthesis-string': (s) => { const go = (i, open) => { if (open < 0) return false; if (i === s.length) return open === 0; if (s[i] === '(') return go(i + 1, open + 1); if (s[i] === ')') return go(i + 1, open - 1); return go(i + 1, open) || go(i + 1, open + 1) || go(i + 1, open - 1); }; return s.length > 14 ? null : go(0, 0); },
  'insert-interval': (iv, n) => mergeIntervals([...iv, n]),
  'merge-intervals': (iv) => mergeIntervals(iv),
  'non-overlapping-intervals': (iv) => { const s = [...iv].sort((a, b) => a[1] - b[1]); let kept = 0; let end = -Infinity; s.forEach(([a, b]) => { if (a >= end) { kept++; end = b; } }); return iv.length - kept; },
  'meeting-rooms': (iv) => iv.every((a, i) => iv.every((b, j) => i === j || a[1] <= b[0] || b[1] <= a[0])),
  'meeting-rooms-ii': (iv) => { let best = 0; iv.forEach(([s]) => { best = Math.max(best, iv.filter(([a, b]) => a <= s && s < b).length); }); return best; },
  'minimum-interval-to-include-each-query': (iv, qs) => qs.map((q) => { const sizes = iv.filter(([a, b]) => a <= q && q <= b).map(([a, b]) => b - a + 1); return sizes.length ? Math.min(...sizes) : -1; }),
  'rotate-image': (m) => m[0].map((_, c) => m.map((row) => row[c]).reverse()),
  'spiral-matrix': (m) => { const out = []; let t = 0; let b = m.length - 1; let l = 0; let r = m[0].length - 1; while (t <= b && l <= r) { for (let c = l; c <= r; c++) out.push(m[t][c]); t++; for (let rr = t; rr <= b; rr++) out.push(m[rr][r]); r--; if (t <= b) { for (let c = r; c >= l; c--) out.push(m[b][c]); b--; } if (l <= r) { for (let rr = b; rr >= t; rr--) out.push(m[rr][l]); l++; } } return out; },
  'set-matrix-zeroes': (m) => { const rows = new Set(); const cols = new Set(); m.forEach((row, r) => row.forEach((v, c) => { if (v === 0) { rows.add(r); cols.add(c); } })); return m.map((row, r) => row.map((v, c) => (rows.has(r) || cols.has(c) ? 0 : v))); },
  'happy-number': (n) => { const seen = new Set(); while (n !== 1 && !seen.has(n)) { seen.add(n); n = sum([...String(n)].map((d) => d * d)); } return n === 1; },
  'plus-one': (d) => [...String(BigInt(d.join('')) + 1n)].map(Number),
  'powx-n': (x, n) => x ** n,
  'multiply-strings': (a, b) => String(BigInt(a) * BigInt(b)),
  'detect-squares': (ops) => { const pts = []; return ops.map(([op, [x, y]]) => { if (op === 'add') { pts.push([x, y]); return null; } let c = 0; pts.forEach(([px, py]) => { if (Math.abs(px - x) !== Math.abs(py - y) || px === x) return; c += pts.filter(([a, b]) => a === x && b === py).length * pts.filter(([a, b]) => a === px && b === y).length; }); return c; }); },
  'reverse-integer': (x) => { const r = Number(String(Math.abs(x)).split('').reverse().join('')) * Math.sign(x); return r > 2147483647 || r < -2147483648 ? 0 : r + 0; },
  'single-number': (nums) => nums.find((v) => nums.filter((x) => x === v).length === 1),
  'number-of-1-bits': (n) => [...n.toString(2)].filter((c) => c === '1').length,
  'counting-bits': (n) => range(n + 1).map((i) => [...i.toString(2)].filter((c) => c === '1').length),
  'reverse-bits': (n) => parseInt(n.toString(2).padStart(32, '0').split('').reverse().join(''), 2),
  'missing-number': (nums) => range(nums.length + 1).find((i) => !nums.includes(i)),
  'sum-of-two-integers': (a, b) => a + b,
};

function robDp(nums) { let a = 0; let b = 0; nums.forEach((v) => { [a, b] = [b, Math.max(b, a + v)]; }); return b; }
function mergeIntervals(iv) { const s = [...iv].sort((a, b) => a[0] - b[0]); const out = []; s.forEach(([a, b]) => { if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b); else out.push([a, b]); }); return out; }
function topoOrder(n, pre) { const indeg = Array(n).fill(0); pre.forEach(([a]) => { indeg[a]++; }); const order = []; const done = Array(n).fill(false); let progress = true; while (progress) { progress = false; for (let i = 0; i < n; i++) if (!done[i] && indeg[i] === 0) { done[i] = true; order.push(i); pre.forEach(([a, b]) => { if (b === i) indeg[a]--; }); progress = true; } } return order; }
function islandSizes(g, land) { const seen = g.map((row) => row.map(() => false)); const sizes = []; g.forEach((row, r) => row.forEach((v, c) => { if (!land(v) || seen[r][c]) return; let size = 0; const st = [[r, c]]; seen[r][c] = true; while (st.length) { const [y, x] = st.pop(); size++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => { const ny = y + dy; const nx = x + dx; if (ny >= 0 && nx >= 0 && ny < g.length && nx < g[0].length && !seen[ny][nx] && land(g[ny][nx])) { seen[ny][nx] = true; st.push([ny, nx]); } }); } sizes.push(size); })); return sizes; }
function wordExists(board, word) { const rows = board.length; const cols = board[0].length; const go = (r, c, i, used) => { if (i === word.length) return true; if (r < 0 || c < 0 || r >= rows || c >= cols || used.has(r * cols + c) || board[r][c] !== word[i]) return false; used.add(r * cols + c); const ok = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => go(r + dr, c + dc, i + 1, used)); used.delete(r * cols + c); return ok; }; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (go(r, c, 0, new Set())) return true; return false; }
