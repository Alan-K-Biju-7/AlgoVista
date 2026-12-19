#!/usr/bin/env node
/*
 * Runs every Python reference solution with CPython against the same judge
 * suites the browser uses (visible, hidden and the speed test), so the Python
 * solutions shown to learners are known to be correct and fast enough.
 *   node scripts/verify-python-solutions.mjs [problem-id ...]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const judge = require('../public/judgeCore.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SUITES = path.join(ROOT, 'src/pages/practice/neetcode150/judge-tests');
const PYTHON = process.env.PYTHON || 'python3';
// Pyodide in a browser runs roughly 1.5-3x slower than native CPython.
const BROWSER_SLOWDOWN = 3;
const PYTHON_SPEED_FACTOR = 25; // keep in sync with ProblemDetail.jsx

const HARNESS = String.raw`
import json, sys, time
code = open(sys.argv[1]).read()
cases = json.load(open(sys.argv[2]))
in_place = json.loads(sys.argv[3])
ns = {"__name__": "__main__"}
exec(compile(code, "<solution.py>", "exec"), ns)
fn = ns["solve"]
out = []
sys.setrecursionlimit(3000)
for args in cases:
    start = time.perf_counter()
    try:
        value = fn(*args)
        if value is None and in_place is not None:
            value = args[in_place]
        out.append({"ok": True, "value": value, "ms": (time.perf_counter() - start) * 1000})
    except Exception as e:
        out.append({"ok": False, "error": f"{type(e).__name__}: {e}"})
print(json.dumps(out, default=lambda v: sorted(v, key=repr) if isinstance(v, (set, frozenset)) else list(v)))
`;

const only = new Set(process.argv.slice(2));
const server = await createServer({ root: ROOT, configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const failures = [];
let checked = 0;
try {
  const { PYTHON_SOLUTIONS } = await server.ssrLoadModule('/src/pages/practice/neetcode150/python/index.js');
  const { JUDGE_SPECS } = await server.ssrLoadModule('/src/pages/practice/judge/specs/index.js');
  const { createRandom } = await server.ssrLoadModule('/src/pages/practice/judge/random.js');
  const { getAllProblemsFlat } = await server.ssrLoadModule('/src/pages/practice/allProblems.js');
  const jsSolutions = Object.fromEntries(getAllProblemsFlat().map((p) => [p.id, p.solution]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'algovista-py-'));
  fs.writeFileSync(path.join(tmp, 'harness.py'), HARNESS);

  for (const file of fs.readdirSync(SUITES)) {
    const suite = JSON.parse(fs.readFileSync(path.join(SUITES, file), 'utf8'));
    if (only.size && !only.has(suite.id)) continue;
    const code = PYTHON_SOLUTIONS[suite.id];
    if (!code) { failures.push(`${suite.id}: no Python solution`); continue; }
    const cases = [...suite.visible, ...suite.hidden];
    let perfCase = null;
    if (suite.performance) {
      const { seed, n, opts, timeLimitMs } = suite.performance;
      const input = JUDGE_SPECS[suite.id].gen(createRandom(seed), n, opts || {});
      // Expected answer from the JavaScript reference, as in the browser.
      const vm = await import('node:vm');
      const ref = vm.runInNewContext(`${jsSolutions[suite.id]};solve`, { Map, Set, Math, JSON, Array, Object, Number, String, Infinity });
      const copy = structuredClone(input);
      let expected = ref(...copy);
      if (expected === undefined && Number.isInteger(suite.inPlaceArg)) expected = copy[suite.inPlaceArg];
      perfCase = { input, expected, limit: timeLimitMs * PYTHON_SPEED_FACTOR };
    }
    const all = perfCase ? [...cases, perfCase] : cases;
    fs.writeFileSync(path.join(tmp, 'code.py'), code);
    fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(all.map((c) => c.input)));
    const run = spawnSync(PYTHON, [path.join(tmp, 'harness.py'), path.join(tmp, 'code.py'), path.join(tmp, 'cases.json'), JSON.stringify(Number.isInteger(suite.inPlaceArg) ? suite.inPlaceArg : null)], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120_000 });
    if (run.status !== 0) { failures.push(`${suite.id}: python failed: ${(run.stderr || run.error?.message || '').trim().split('\n').pop()}`); continue; }
    const outputs = JSON.parse(run.stdout);
    for (let i = 0; i < all.length; i += 1) {
      const c = all[i];
      const o = outputs[i];
      if (!o.ok) { failures.push(`${suite.id}: ${o.error} on ${JSON.stringify(c.input).slice(0, 120)}`); break; }
      if (!judge.compare(o.value, c.expected, suite.compare, c.input)) {
        failures.push(`${suite.id}: wrong answer on ${JSON.stringify(c.input).slice(0, 120)}: got ${JSON.stringify(o.value).slice(0, 80)} expected ${JSON.stringify(c.expected).slice(0, 80)}`);
        break;
      }
      if (c === perfCase && o.ms * BROWSER_SLOWDOWN > c.limit) failures.push(`${suite.id}: speed test ${Math.round(o.ms)} ms native (≈${Math.round(o.ms * BROWSER_SLOWDOWN)} ms in browser) exceeds the ${c.limit} ms Python limit`);
    }
    checked += 1;
  }
} finally {
  await server.close();
}
console.log(`${checked} Python solutions checked against their judge suites.`);
if (failures.length) {
  console.error(`\n${failures.length} issue(s):\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('All Python solutions pass, including the speed tests.');
}
