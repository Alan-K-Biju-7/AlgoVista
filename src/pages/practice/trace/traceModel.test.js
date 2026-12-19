import { instrumentJavaScript } from './instrumentJs';
import { runInWorker } from './traceWorkerHarness';
import { describeStep, narrate, recursionTree, callStackAt } from './traceModel';
import { compareRuns, describeDifference } from './traceCompare';

const traceOf = (source, input) => runInWorker({ code: instrumentJavaScript(source).code, testCases: [{ input, expected: null }], trace: true, maxSteps: 3000 }).trace.steps;

const REFERENCE = `function solve(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`;
// Bug: hi starts one past the end and moves to mid, not mid - 1.
const BUGGY = `function solve(nums, target) {
  let lo = 0, hi = nums.length;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return -1;
}`;

describe('trace model', () => {
  it('draws arrays with pointer arrows and marks changed variables', () => {
    const steps = traceOf(REFERENCE, [[1, 3, 5, 7, 9], 7]);
    const i = steps.findIndex((s) => s.e === 'line' && s.line === 5 && s.vars.mid);
    const view = describeStep(steps[i], steps[i - 1]);
    const nums = view.arrays.find((a) => a.name === 'nums');
    expect(nums.items).toEqual(['1', '3', '5', '7', '9']);
    expect(nums.pointers.map((p) => p.name).sort()).toEqual(['hi', 'lo', 'mid']);
    expect(view.scalars.find((s) => s.name === 'mid').changed).toBe(true);
    expect(narrate(steps[i], steps[i - 1])).toMatch(/mid = 2/);
  });

  it('builds a linked list once, labelling every pointer', () => {
    const steps = traceOf(`function solve(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = { val: values[i], next: head };
  let slow = head, fast = head;
  while (fast && fast.next) { slow = slow.next; fast = fast.next.next; }
  return slow.val;
}`, [[1, 2, 3, 4, 5]]);
    const last = steps.filter((s) => s.e === 'line').at(-1);
    const view = describeStep(last, null);
    expect(view.lists).toHaveLength(1);
    expect(view.lists[0].nodes.map((n) => n.label)).toEqual(['1', '2', '3', '4', '5']);
    expect(view.lists[0].nodes[0].labels).toContain('head');
    expect(view.lists[0].nodes[2].labels).toContain('slow');
    expect(view.lists[0].nodes[4].labels).toContain('fast');
  });

  it('builds the recursion tree and call stack', () => {
    const steps = traceOf('function solve(n) {\n  if (n <= 1) return n;\n  return solve(n - 1) + solve(n - 2);\n}', [3]);
    const tree = recursionTree(steps);
    expect(tree.recursive).toBe(true);
    expect(tree.calls).toBe(5);
    expect(tree.root.children[0].children).toHaveLength(2);
    const deepest = steps.findIndex((s) => s.e === 'call' && s.d === 3);
    expect(callStackAt(steps, deepest).map((f) => f.args)).toEqual(['n=3', 'n=2', 'n=1']);
  });
});

describe('comparing runs', () => {
  it('points at the first variable that departs from the reference', () => {
    const input = [[1, 3, 5, 7, 9], 2];
    const diff = compareRuns(traceOf(BUGGY, input), traceOf(REFERENCE, input));
    expect(diff).toMatchObject({ kind: 'variable', name: 'hi', line: 2, yours: '5', reference: '4' });
    expect(describeDifference(diff)).toMatch(/`hi` first differs on line 2/);
  });

  it('reports nothing when the runs agree', () => {
    const input = [[1, 3, 5], 5];
    expect(compareRuns(traceOf(REFERENCE, input), traceOf(REFERENCE, input))).toBeNull();
  });

  it('recognises a return that fires too early', () => {
    const reference = 'function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}';
    const early = 'function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    seen.set(nums[i], i);\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n  }\n  return [];\n}';
    const input = [[3, 2, 4], 6];
    const diff = compareRuns(traceOf(early, input), traceOf(reference, input));
    expect(diff).toMatchObject({ kind: 'early-return', yours: '[0, 0]', reference: '[1, 2]', line: 6 });
    expect(describeDifference(diff)).toMatch(/fires too early/);
  });

  it('falls back to the returned value when no variable names are shared', () => {
    const other = 'function solve(arr, t) {\n  return arr.indexOf(t) + 1;\n}';
    const input = [[1, 3, 5], 5];
    expect(compareRuns(traceOf(other, input), traceOf(REFERENCE, input))).toMatchObject({ kind: 'return', yours: '3', reference: '2' });
  });
});
