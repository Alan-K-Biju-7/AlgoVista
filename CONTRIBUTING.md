# Contributing to AlgoVista

Thanks for helping. This guide covers the local setup, the checks every change must pass, and the
step-by-step recipe for adding a practice problem.

## Setup

```bash
npm ci
npm start          # Vite frontend
npm run backend    # Node API on http://127.0.0.1:8787 (local JSON database), in a second terminal
```

Node 24 is required (see `package.json` → `engines`).

## Before you open a pull request

```bash
npm run lint                # must pass with zero warnings
npm run test:ci             # unit, component, server, judge and tutor-knowledge checks
npm run judge:verify-python # if you touched problems, judge specs or Python solutions
npm run test:e2e            # if you touched pages, workers or the server
```

House rules:

- Keep source files under 600 lines. Split by feature (see `src/pages/practice/problemDetail/`,
  `src/pages/simulator/`, `server/routes/` for examples).
- New UI must pass the axe checks in `e2e/a11y.spec.js` (WCAG 2.1 A/AA, including colour contrast). If an
  element's visible text names it, do not override it with a different `aria-label`.
- Learner code only ever runs inside the workers in `public/`. Never evaluate it on the page.

## Adding a practice problem

A problem touches six places. Use an existing problem in the same topic as a template.

1. **Problem file** — `src/pages/practice/neetcode150/problems/<topic>/<id>.js`, exporting `id`, `title`,
   `difficulty`, `pattern` (the topic name), `timeO`, `spaceO`, `viz`, `concept`, `description`,
   `examples`, `testCases` (`{ input: [args...], expected }`), `hints` (three, from gentle to specific),
   `pattern_explanation` and a JavaScript `solution` that defines `function solve(...)`.
   Add it to the topic's `index.js`.
2. **Judge spec** — `src/pages/practice/judge/specs/*.js`: a seeded `gen(R, n, opts)` that returns random
   inputs, `edges` (hand-picked edge cases), `perf: { n, worst }` for the speed test (or `perf: false` when
   inputs stay small), and `compare` / `inPlaceArg` / `harness` when the answer is order-free, written into an
   argument, or needs real objects. See `src/pages/practice/judge/README.md`.
3. **Oracle** — `scripts/judge-oracles.mjs`: an obviously correct, brute-force version. Every generated test
   is checked against it, so it must not share code with the reference solution.
4. **Python solution** — `src/pages/practice/neetcode150/python/*.js`, same inputs and outputs as the
   JavaScript reference.
5. **Technique** — `src/pages/train/patternCatalog.js` → `PROBLEM_PATTERNS`: the technique key, its
   complexity class and a short clue from the statement (the clue must not name the technique).
6. **Generated files** — run:

   ```bash
   npm run judge:generate -- <id>     # writes neetcode150/judge-tests/<id>.json
   npm run tutor:knowledge            # refreshes server/tutor/problemKnowledge.json
   npm run judge:verify               # oracles, wrong programs, shuffled answers
   npm run judge:verify-python -- <id>
   ```

   Commit the generated JSON. CI fails if it is out of date.

If the problem count changes, update `PRACTICE_PROBLEM_COUNT` in `src/data/catalogStats.js` (a test checks it).

## Reporting security issues

Please do not open a public issue. Follow [SECURITY.md](SECURITY.md).
