# Practice judge

How AlgoVista decides whether a practice solution is correct.

## What a submission runs

| Button | Tests |
|---|---|
| **Run** | The visible tests: the problem's examples plus edge cases (10 per problem). |
| **Submit** | Visible tests, 40 hidden tests, and one large speed test. |

Code runs in the browser, in a locked-down Web Worker:

- JavaScript: `public/testRunnerWorker.js`
- Python 3.14 (Pyodide, served from this site): `public/pythonRunnerWorker.js`

Both use `public/judgeCore.js` to compare answers, so a verdict is the same in
either language.

## Comparing answers

Each problem has a `compare` rule in its generator spec:

- `exact` (default): the answer must match exactly.
- `unordered`: any order of the top-level list (Top K, Permutations, N-Queens …).
- `unorderedNested`: any order inside and between groups (Group Anagrams, 3Sum, Subsets …).
- `float`: numbers within 1e-5 (Median, Pow).
- `{ validator: name }`: any valid answer, checked against the input
  (`topologicalOrder`, `alienOrder`, `longestPalindrome`, `gasStationStart`).

`inPlaceArg` marks problems that may modify an argument and return nothing
(Rotate Image, Set Matrix Zeroes, Surrounded Regions, Walls and Gates).

## Where the tests come from

- `specs/*.js`: one generator per problem. `gen(R, n, opts)` returns arguments
  that respect the problem's constraints; `edges` lists hand-picked edge cases;
  `perf` sets the speed test (`false` to skip; `{ n, worst: true }` for a
  worst-case input).
- `random.js`: seeded random helpers (arrays, strings, grids, trees, BSTs).
- `../neetcode150/judge-tests/<id>.json`: the generated suites. Expected answers
  come from the reference solution. The speed test's large input is rebuilt
  from its seed in the browser, and its expected answer is computed there.

## Commands

```bash
npm run judge:generate                 # rebuild every suite
node scripts/generate-judge-tests.mjs two-sum   # rebuild one
npm run judge:verify                   # suites are current + independent checks
npm run judge:verify-python            # Python solutions pass every suite (needs python3)
```

`judge:verify` checks every expected answer against an independent
brute-force oracle (`scripts/judge-oracles.mjs`), confirms that constant,
echo and known-wrong programs fail, that reordered correct answers pass where
order does not matter, and that known quadratic solutions fail the speed test.

## Adding a problem

1. Add the problem file (with a JavaScript `solution`) under `neetcode150/problems/`.
2. Add a generator to the matching `specs/*.js` file.
3. Add an oracle to `scripts/judge-oracles.mjs` and a Python solution under
   `neetcode150/python/`.
4. Run `npm run judge:generate`, `npm run judge:verify` and
   `npm run judge:verify-python`.

## Known limits

- Copy List with Random Pointer, Clone Graph, Encode/Decode Strings and
  Serialize Tree are judged on plain data, so returning the input unchanged
  also passes. Judging real object copies needs the step tracer (Phase 2).
- One large speed test separates O(n) from O(n²); it cannot separate O(n)
  from O(log n) (e.g. linear scan vs binary search).
- Hidden tests run in the learner's browser, so a determined learner can read
  them. They exist for learning, not for contests.

## Object harnesses

Four problems cannot be judged by comparing plain return values, because copying the input or sharing a variable would pass. Their spec sets `harness`, which is written into the suite JSON and passed to both workers:

| Harness | Problem | Learner gets | Checked |
| --- | --- | --- | --- |
| `randomList` | Copy List With Random Pointer | the head `Node(val, next, random)` | no original node is returned or pointed to; read back as `[val, randomIndex]` pairs |
| `graph` | Clone Graph | node 1 as `Node(val, neighbors)` | no original node is reachable; read back as an adjacency list |
| `stringCodec` | Encode and Decode Strings | `encode(strs)` and `decode(str)` | `encode` must return a string; `decode` runs in a fresh copy of the program |
| `treeCodec` | Serialize and Deserialize Binary Tree | `serialize(root)` and `deserialize(data)` with `TreeNode` | `serialize` must return a string; `deserialize` runs in a fresh copy; the tree is read back in level order |

The JavaScript harness lives in `public/judgeCore.js` (`runHarness`) and is used by the browser worker, the test generator and the checker. The Python harness is the `_Session` class in `public/pythonRunnerWorker.js`; `npm run judge:verify-python` runs that same code under CPython. `verify-judge-tests.mjs` runs cheating programs (return the original, share a variable between encode and decode, and so on) through the harness and fails if any passes.
