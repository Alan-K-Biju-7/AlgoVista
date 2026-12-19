#!/usr/bin/env node
/*
 * Checks the generated judge suites from three independent angles:
 *  1. every expected answer agrees with an independent brute-force oracle;
 *  2. obviously wrong programs (a constant answer, echoing the input, and
 *     a list of known-wrong solutions) fail at least one test;
 *  3. for "any order" problems, a shuffled correct answer is still accepted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createServer } from 'vite';
import { ORACLES } from './judge-oracles.mjs';

const require = createRequire(import.meta.url);
const judge = require('../public/judgeCore.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'src/pages/practice/neetcode150/judge-tests');

const KNOWN_WRONG = {
  'contains-duplicate': (n) => n[0] === n[n.length - 1],
  'valid-anagram': (a, b) => a.length === b.length && [...a].every((c) => b.includes(c)),
  'two-sum': (nums) => [0, nums.length - 1],
  'maximum-subarray': (nums) => Math.max(...nums),
  'best-time-to-buy-and-sell-stock': (p) => Math.max(0, Math.max(...p) - Math.min(...p)),
  'climbing-stairs': (n) => n,
  'house-robber': (nums) => Math.max(nums.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0), nums.filter((_, i) => i % 2).reduce((a, b) => a + b, 0)),
  'valid-parentheses': (s) => s.length % 2 === 0,
  'longest-consecutive-sequence': (nums) => new Set(nums).size,
  'binary-search': (nums, t) => nums.findIndex((v) => v >= t),
  'merge-intervals': (iv) => iv,
  'missing-number': (nums) => nums.length,
  'jump-game': (nums) => nums[0] > 0 || nums.length === 1,
  'coin-change': (coins, amount) => Math.ceil(amount / Math.max(...coins)),
  'maximum-depth-of-binary-tree': (v) => Math.ceil(Math.log2(v.length + 1)),
  'validate-binary-search-tree': (v) => v.every((x, i) => i === 0 || x == null || (i % 2 === 1 ? x < v[Math.floor((i - 1) / 2)] : x > v[Math.floor((i - 1) / 2)])),
};

// Programs that try to pass an object-harness problem without solving it.
const HARNESS_CHEATS = {
  randomList: [
    ['return the original head', 'function solve(head) { return head; }'],
    ['copy next but keep original random pointers', 'function solve(head) { const m = new Map(); for (let n = head; n; n = n.next) m.set(n, new Node(n.val)); for (let n = head; n; n = n.next) { m.get(n).next = n.next ? m.get(n.next) : null; m.get(n).random = n.random; } return head ? m.get(head) : null; }'],
  ],
  graph: [
    ['return the original node', 'function solve(node) { return node; }'],
    ['copy only the first node', 'function solve(node) { return node ? new Node(node.val, node.neighbors) : null; }'],
  ],
  stringCodec: [
    ['pass the list through a shared variable', 'let saved; function encode(strs) { saved = strs; return ""; } function decode() { return saved; }'],
    ['join with a separator', 'function encode(strs) { return strs.join("#"); } function decode(s) { return s.split("#"); }'],
  ],
  treeCodec: [
    ['pass the tree through a shared variable', 'let saved; function serialize(root) { saved = root; return ""; } function deserialize() { return saved; }'],
    ['values only, no structure', 'function serialize(root) { const out = []; const q = [root]; while (q.length) { const n = q.shift(); if (n) { out.push(n.val); q.push(n.left, n.right); } } return out.join(","); } function deserialize(s) { if (!s) return null; const v = s.split(",").map(Number); const root = new TreeNode(v[0]); let cur = root; for (const x of v.slice(1)) { cur.right = new TreeNode(x); cur = cur.right; } return root; }'],
  ],
};

function passesEvery(suite, cases, program) {
  const names = judge.harnessFunctions[suite.harness];
  const instantiate = (bindings) => vm.runInNewContext(
    `(function () {\n${program}\nreturn { ${names.map((n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ')} };\n})()`,
    { Map, Set, Math, JSON, Array, Object, Number, String, ...bindings },
  );
  return cases.every((c) => {
    try {
      return judge.compare(judge.runHarness(suite.harness, structuredClone(c.input), instantiate), c.expected, suite.compare, c.input);
    } catch {
      return false;
    }
  });
}

const shuffle = (list) => [...list].reverse();
const problems = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
const issues = [];
let oracleChecks = 0;
let skipped = 0;

for (const suite of problems) {
  const cases = [...suite.visible, ...suite.hidden];
  const oracle = ORACLES[suite.id];
  if (!oracle) issues.push(`${suite.id}: no oracle`);
  for (const testCase of cases) {
    if (oracle) {
      const out = oracle(...structuredClone(testCase.input));
      if (out === null) { skipped += 1; continue; }
      oracleChecks += 1;
      if (!judge.compare(out, testCase.expected, suite.compare, testCase.input)) {
        issues.push(`${suite.id}: oracle disagrees on ${JSON.stringify(testCase.input).slice(0, 160)} expected ${JSON.stringify(testCase.expected).slice(0, 80)} oracle ${JSON.stringify(out).slice(0, 80)}`);
        break;
      }
    }
  }
  if (suite.harness) {
    // Object-harness problems: run cheating programs through the same harness
    // the browser uses. Each must fail at least one test.
    for (const [label, program] of HARNESS_CHEATS[suite.harness] || []) {
      if (passesEvery(suite, cases, program)) issues.push(`${suite.id}: a cheating program (${label}) passes every test`);
    }
  }
  const constant = cases[0].expected;
  if (cases.every((c) => judge.compare(constant, c.expected, suite.compare, c.input))) issues.push(`${suite.id}: a constant answer passes every test`);
  if (!suite.harness && cases.every((c) => judge.compare(structuredClone(c.input[0]), c.expected, suite.compare, c.input))) issues.push(`${suite.id}: echoing the first argument passes every test`);
  if (KNOWN_WRONG[suite.id] && cases.every((c) => judge.compare(KNOWN_WRONG[suite.id](...structuredClone(c.input)), c.expected, suite.compare, c.input))) {
    issues.push(`${suite.id}: a known-wrong solution passes every test`);
  }
  if (suite.compare === 'unordered' || suite.compare === 'unorderedNested') {
    for (const c of cases) {
      if (!Array.isArray(c.expected)) continue;
      const shuffled = suite.compare === 'unorderedNested' ? shuffle(c.expected.map((x) => (Array.isArray(x) ? shuffle(x) : x))) : shuffle(c.expected);
      if (!judge.compare(shuffled, c.expected, suite.compare, c.input)) { issues.push(`${suite.id}: a reordered correct answer is rejected`); break; }
    }
  }
}

// 4. Known-slow (but correct) solutions must exceed the speed-test limit.
const KNOWN_SLOW = {
  'contains-duplicate': 'function solve(n){for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++)if(n[i]===n[j])return true;return false;}',
  'two-sum': 'function solve(n,t){for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++)if(n[i]+n[j]===t)return[i,j];return[];}',
  'product-except-self': 'function solve(n){return n.map((_,i)=>{let p=1;for(let j=0;j<n.length;j++)if(j!==i)p*=n[j];return p;});}',
  'best-time-to-buy-and-sell-stock': 'function solve(p){let b=0;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)b=Math.max(b,p[j]-p[i]);return b;}',
  'daily-temperatures': 'function solve(t){return t.map((v,i)=>{for(let j=i+1;j<t.length;j++)if(t[j]>v)return j-i;return 0;});}',
  'trapping-rain-water': 'function solve(h){let s=0;for(let i=0;i<h.length;i++){let l=0,r=0;for(let j=0;j<=i;j++)l=Math.max(l,h[j]);for(let j=i;j<h.length;j++)r=Math.max(r,h[j]);s+=Math.min(l,r)-h[i];}return s;}',
  'maximum-subarray': 'function solve(n){let b=-Infinity;for(let i=0;i<n.length;i++){let s=0;for(let j=i;j<n.length;j++){s+=n[j];b=Math.max(b,s);}}return b;}',
  'largest-rectangle-in-histogram': 'function solve(h){let b=0;for(let i=0;i<h.length;i++){let m=Infinity;for(let j=i;j<h.length;j++){m=Math.min(m,h[j]);b=Math.max(b,m*(j-i+1));}}return b;}',
};
const server = await createServer({ root: ROOT, configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { JUDGE_SPECS } = await server.ssrLoadModule('/src/pages/practice/judge/specs/index.js');
  const { createRandom } = await server.ssrLoadModule('/src/pages/practice/judge/random.js');
  for (const [id, code] of Object.entries(KNOWN_SLOW)) {
    const suite = problems.find((p) => p.id === id);
    if (!suite?.performance) { issues.push(`${id}: has no speed test`); continue; }
    const { seed, n, opts, timeLimitMs } = suite.performance;
    const input = JUDGE_SPECS[id].gen(createRandom(seed), n, opts || {});
    const context = vm.createContext({ Math, Infinity });
    const fn = vm.runInContext(`${code};solve`, context);
    const started = Date.now();
    try {
      vm.runInContext('fn(...input)', Object.assign(context, { fn, input }), { timeout: timeLimitMs + 500 });
    } catch { /* stopped by the timeout: slow enough */ }
    if (Date.now() - started <= timeLimitMs) issues.push(`${id}: a quadratic solution finished within the speed limit (${Date.now() - started} ms <= ${timeLimitMs} ms)`);
  }
} finally {
  await server.close();
}

console.log(`${problems.length} suites, ${oracleChecks} answers confirmed by an oracle (${skipped} too large for brute force), ${Object.keys(KNOWN_SLOW).length} speed tests checked against slow solutions.`);
const real = issues;
if (real.length) {
  console.error(`\n${real.length} issue(s):\n  ${real.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('All checks passed.');
}
