#!/usr/bin/env node
/*
 * Builds the judge test suite for every practice problem.
 *
 *   node scripts/generate-judge-tests.mjs            # write all suites
 *   node scripts/generate-judge-tests.mjs --check    # fail if any suite is stale
 *   node scripts/generate-judge-tests.mjs two-sum    # only some problems
 *
 * For each problem it combines the hand-written examples, the generator's
 * edge cases and seeded random inputs, computes the expected answer with the
 * problem's reference solution, and writes
 * src/pages/practice/neetcode150/judge-tests/<id>.json. Speed tests are not
 * stored (their inputs are large); only their seed and time limit are.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const judge = require('../public/judgeCore.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'src/pages/practice/neetcode150/judge-tests');
const VISIBLE_TARGET = 10;
const HIDDEN_TARGET = 40;
const SUITE_VERSION = 1;

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const onlyIds = new Set(args.filter((a) => !a.startsWith('--')));

function seedFor(id, salt = 0) {
  let h = 2166136261 ^ salt;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function compileReference(problem) {
  const globals = { console, Map, Set, Math, JSON, Array, Object, Number, String, Infinity, BigInt };
  if (problem.harness) {
    // Evaluate the reference afresh for every call, exactly as the browser
    // worker does, so encode/decode really run in separate programs.
    const names = judge.harnessFunctions[problem.harness];
    const instantiate = (bindings) => vm.runInContext(
      `(function () {\n${problem.solution}\nreturn { ${names.map((n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ')} };\n})()`,
      vm.createContext({ ...globals, ...bindings }),
    );
    return (input) => judge.runHarness(problem.harness, structuredClone(input), instantiate);
  }
  const context = vm.createContext(globals);
  const fn = vm.runInContext(`${problem.solution}\n;typeof solve === 'function' ? solve : null`, context);
  if (!fn) throw new Error(`${problem.id}: reference solution has no solve()`);
  return (input) => {
    const copy = structuredClone(input);
    const result = fn(...copy);
    return result === undefined && Number.isInteger(problem.inPlaceArg) ? copy[problem.inPlaceArg] : result;
  };
}

function sizeFor(index) {
  // Cycle through tiny, small and medium inputs.
  const band = index % 3;
  return band === 0 ? 1 + (index % 4) : band === 1 ? 4 + (index % 6) : 12 + (index % 19);
}

async function main() {
  const server = await createServer({
    root: ROOT,
    configFile: false,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });
  try {
    const { getAllProblemsFlat } = await server.ssrLoadModule('/src/pages/practice/allProblems.js');
    const { JUDGE_SPECS } = await server.ssrLoadModule('/src/pages/practice/judge/specs/index.js');
    const { createRandom } = await server.ssrLoadModule('/src/pages/practice/judge/random.js');

    fs.mkdirSync(OUT_DIR, { recursive: true });
    const problems = getAllProblemsFlat().filter((p) => !onlyIds.size || onlyIds.has(p.id));
    const problems_without_spec = [];
    const stale = [];
    const failures = [];

    for (const problem of problems) {
      const spec = JUDGE_SPECS[problem.id];
      if (!spec) { problems_without_spec.push(problem.id); continue; }
      const problemWithMeta = { ...problem, inPlaceArg: spec.inPlaceArg, harness: spec.harness };
      const reference = compileReference(problemWithMeta);
      const compareSpec = spec.compare || 'exact';

      try {
        // 1. The reference must pass the hand-written examples.
        for (const testCase of problem.testCases) {
          const actual = reference(testCase.input);
          if (!judge.compare(actual, testCase.expected, compareSpec, testCase.input)) {
            throw new Error(`reference fails its own example ${JSON.stringify(testCase.input).slice(0, 120)}`);
          }
        }

        const seen = new Set(problem.testCases.map((t) => JSON.stringify(t.input)));
        const makeCase = (input) => {
          const key = JSON.stringify(input);
          if (seen.has(key)) return null;
          seen.add(key);
          const expected = reference(input);
          if (expected === undefined) throw new Error(`reference returned undefined for ${key.slice(0, 120)}`);
          return { input, expected };
        };

        // 2. Visible: examples, then edge cases, then small random cases.
        const visible = problem.testCases.map((t) => ({ input: t.input, expected: t.expected }));
        for (const edge of spec.edges || []) {
          if (visible.length >= VISIBLE_TARGET) break;
          const c = makeCase(edge);
          if (c) visible.push(c);
        }
        const R = createRandom(seedFor(problem.id));
        let attempts = 0;
        while (visible.length < VISIBLE_TARGET && attempts < 200) {
          attempts += 1;
          const c = makeCase(spec.gen(R, 1 + (attempts % 5)));
          if (c) visible.push(c);
        }

        // 3. Hidden: seeded random cases of growing size.
        const hidden = [];
        attempts = 0;
        while (hidden.length < HIDDEN_TARGET && attempts < 400) {
          attempts += 1;
          const c = makeCase(spec.gen(R, sizeFor(attempts)));
          if (c) hidden.push(c);
        }

        // 4. Speed test: measure the reference on a large input.
        let performance = null;
        if (spec.perf !== false) {
          const perf = { n: 100000, ...(spec.perf || {}) };
          const perfSeed = seedFor(problem.id, 7);
          const { n, ...opts } = perf;
          const input = spec.gen(createRandom(perfSeed), n, opts);
          const started = process.hrtime.bigint();
          reference(input);
          const refMs = Number(process.hrtime.bigint() - started) / 1e6;
          const timeLimitMs = Math.min(2500, Math.max(400, Math.ceil(refMs * 25)));
          performance = { seed: perfSeed, n, opts, timeLimitMs, referenceMs: Math.round(refMs * 10) / 10 };
        }

        const suite = {
          version: SUITE_VERSION,
          id: problem.id,
          compare: compareSpec,
          ...(Number.isInteger(spec.inPlaceArg) ? { inPlaceArg: spec.inPlaceArg } : {}),
          ...(spec.harness ? { harness: spec.harness } : {}),
          visible,
          hidden,
          performance,
        };
        const file = path.join(OUT_DIR, `${problem.id}.json`);
        const text = `${JSON.stringify(suite)}\n`;
        if (checkOnly) {
          // Timing differs between machines, so compare everything but timing.
          const strip = (s) => { const c = JSON.parse(s); if (c.performance) { delete c.performance.timeLimitMs; delete c.performance.referenceMs; } return JSON.stringify(c); };
          if (!fs.existsSync(file) || strip(fs.readFileSync(file, 'utf8')) !== strip(text)) stale.push(problem.id);
        } else {
          fs.writeFileSync(file, text);
        }
        console.log(`${problem.id.padEnd(48)} visible ${String(visible.length).padStart(2)}  hidden ${String(hidden.length).padStart(2)}  ${performance ? `speed ${performance.referenceMs}ms→${performance.timeLimitMs}ms` : 'no speed test'}`);
      } catch (error) {
        failures.push(`${problem.id}: ${error.message}`);
      }
    }

    if (problems_without_spec.length) console.log(`\nNo generator yet (${problems_without_spec.length}): ${problems_without_spec.join(', ')}`);
    if (failures.length) {
      console.error(`\nFailures (${failures.length}):\n  ${failures.join('\n  ')}`);
      process.exitCode = 1;
    }
    if (checkOnly && stale.length) {
      console.error(`\nStale suites, rerun the generator: ${stale.join(', ')}`);
      process.exitCode = 1;
    }
  } finally {
    await server.close();
  }
}

main();
