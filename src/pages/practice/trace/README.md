# Step tracer

Runs a learner's own JavaScript or Python on one test case and records every
step, so the Trace tab can replay it with the data structures drawn.

## How a trace is recorded

- **JavaScript** (`instrumentJs.js`): the code is parsed with Acorn and printed
  back with Astring, with a call to a recording hook before every statement and
  at every function entry and return. Line numbers refer to the original code.
  The instrumented code runs in the same locked-down worker as the judge
  (`public/testRunnerWorker.js`, trace mode).
- **Python** (`public/pythonRunnerWorker.js`): `sys.settrace` records line, call
  and return events for frames from the learner's file.

Both produce the same step format: `{ e, line, d, fn, vars, heap }`. Objects
are stored once per step in `heap` with stable ids, so identity survives
(two variables pointing at the same list node, cycles, shared subtrees).
A trace stops after 4,000 steps.

## What is drawn (`traceModel.js`)

- Arrays and strings as cells, with arrows for index-like variables
  (`i`, `j`, `lo`, `hi`, `mid`, `left`, `right`, `slow`, `fast`, …).
- 2-D arrays as tables (DP tables, grids), with the `[i][j]` cell outlined.
- Maps and sets as key → value chips; new entries are highlighted.
- Objects with `next` as linked lists; objects with `left`/`right` as trees.
  Each structure is drawn once, with every variable that points into it.
- Changed values, the call stack and, for recursive code, the recursion tree.

## Finding the bug (`traceCompare.js`)

When the answer is wrong, the reference solution is traced on the same input
and the two runs are compared through the variables they share: for each
name, the sequence of values it takes. The earliest different value is
reported with the line that wrote it. If every shared value matches but one
run stops sooner, the report is an early (or late) return. If the trace hit
the step limit, the first repeated state (same line, same values) explains the
endless loop.
