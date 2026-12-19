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
import vm from 'node:vm';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const judge = require('../public/judgeCore.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SUITES = path.join(ROOT, 'src/pages/practice/neetcode150/judge-tests');
const PYTHON = process.env.PYTHON || 'python3';
// Pyodide in a browser runs roughly 1.5-3x slower than native CPython.
const BROWSER_SLOWDOWN = 3;
const PYTHON_SPEED_FACTOR = 25; // keep in sync with judge/runSubmission.js

// Run the browser worker's own Python harness (the _Session class) under
// CPython, so the harness code learners hit is what gets checked here.
const WORKER = fs.readFileSync(path.join(ROOT, 'public/pythonRunnerWorker.js'), 'utf8');
const WORKER_HARNESS = WORKER.match(/const HARNESS = String\.raw`([\s\S]*?)`;/)[1];
const HARNESS = `${WORKER_HARNESS}
import json as json_, sys as sys_
code = open(sys_.argv[1]).read()
cases = json_.load(open(sys_.argv[2]))
in_place = json_.loads(sys_.argv[3])
harness_kind = json_.loads(sys_.argv[4])
session = _Session(code, harness_kind)
if session.error:
    raise SystemExit(session.error[1])
print(json_.dumps([json_.loads(session.run(json_.dumps(args), in_place)) for args in cases]))
`;

function jsReference(id, solution, harness) {
  const globals = { Map, Set, Math, JSON, Array, Object, Number, String, Infinity };
  if (harness) {
    const names = judge.harnessFunctions[harness];
    const instantiate = (bindings) => vm.runInNewContext(
      `(function () {\n${solution}\nreturn { ${names.map((n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ')} };\n})()`,
      { ...globals, ...bindings },
    );
    return (input) => judge.runHarness(harness, structuredClone(input), instantiate);
  }
  const fn = vm.runInNewContext(`${solution};solve`, globals);
  return (input, inPlaceArg) => {
    const copy = structuredClone(input);
    const out = fn(...copy);
    return out === undefined && Number.isInteger(inPlaceArg) ? copy[inPlaceArg] : out;
  };
}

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
      const expected = jsReference(suite.id, jsSolutions[suite.id], suite.harness)(input, suite.inPlaceArg);
      perfCase = { input, expected, limit: timeLimitMs * PYTHON_SPEED_FACTOR };
    }
    const all = perfCase ? [...cases, perfCase] : cases;
    fs.writeFileSync(path.join(tmp, 'code.py'), code);
    fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(all.map((c) => c.input)));
    const run = spawnSync(PYTHON, [path.join(tmp, 'harness.py'), path.join(tmp, 'code.py'), path.join(tmp, 'cases.json'), JSON.stringify(Number.isInteger(suite.inPlaceArg) ? suite.inPlaceArg : null), JSON.stringify(suite.harness || null)], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120_000 });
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
