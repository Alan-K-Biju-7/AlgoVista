import { instrumentJavaScript } from './instrumentJs';
import { runInWorker } from './traceWorkerHarness';

function trace(source, input, expected = null) {
  const { code, error } = instrumentJavaScript(source);
  if (error) throw new Error(error);
  return runInWorker({ code, testCases: [{ input, expected }], trace: true, maxSteps: 2000 });
}

describe('JavaScript step tracer', () => {
  it('records each line with the visible variables, and keeps the answer correct', () => {
    const done = trace(`function solve(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`, [[2, 7, 11, 15], 9], [0, 1]);
    expect(done.results[0].passed).toBe(true);
    const steps = done.trace.steps;
    expect(steps[0]).toMatchObject({ e: 'call', fn: 'solve', line: 1 });
    const lines = steps.filter((s) => s.e === 'line').map((s) => s.line);
    expect(lines.slice(0, 5)).toEqual([2, 3, 4, 5, 6]);
    const atLine5 = steps.find((s) => s.e === 'line' && s.line === 5);
    expect(atLine5.vars.i).toEqual({ v: 0 });
    expect(atLine5.vars.need).toEqual({ v: 7 });
    const ret = steps.find((s) => s.e === 'return');
    expect(ret.heap[ret.value.r].items).toEqual([{ v: 0 }, { v: 1 }]);
  });

  it('skips variables that are not initialised yet instead of failing', () => {
    const done = trace('function solve(a) {\n  const b = a + 1;\n  let c = b * 2;\n  return c;\n}', [1], 4);
    const first = done.trace.steps.find((s) => s.e === 'line');
    expect(first.vars).toEqual({ a: { v: 1 } });
    expect(done.results[0].passed).toBe(true);
  });

  it('tracks recursion depth and return values', () => {
    const done = trace('function solve(n) {\n  if (n <= 1) return n;\n  return solve(n - 1) + solve(n - 2);\n}', [4], 3);
    const calls = done.trace.steps.filter((s) => s.e === 'call');
    expect(calls.length).toBe(9);
    expect(Math.max(...calls.map((s) => s.d))).toBe(4);
    expect(done.results[0].passed).toBe(true);
  });

  it('keeps object identity so linked lists and pointers can be drawn', () => {
    const done = trace(`function solve(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = { val: values[i], next: head };
  let slow = head, fast = head;
  while (fast && fast.next) { slow = slow.next; fast = fast.next.next; }
  return slow.val;
}`, [[1, 2, 3, 4, 5]], 3);
    expect(done.results[0].passed).toBe(true);
    const last = done.trace.steps.filter((s) => s.e === 'line').at(-1);
    const slowId = last.vars.slow.r;
    const headId = last.vars.head.r;
    expect(slowId).not.toBe(headId);
    expect(last.heap[headId].fields.next.r).toBeTruthy();
  });

  it('supports classes, private fields, arrow functions and expression bodies', () => {
    const done = trace(`class Counter {
  #count = 0;
  add(x) { this.#count += x; return this.#count; }
}
const double = (x) => x * 2;
function solve(xs) {
  const c = new Counter();
  let total = 0;
  for (const x of xs) total = c.add(double(x));
  return total;
}`, [[1, 2, 3]], 12);
    expect(done.results[0].passed).toBe(true);
    expect(done.trace.steps.some((s) => s.e === 'call' && s.fn === 'double')).toBe(true);
    expect(done.trace.steps.some((s) => s.e === 'call' && s.fn === 'add')).toBe(true);
  });

  it('stops at the step limit without hanging', () => {
    const { code } = instrumentJavaScript('function solve() { let i = 0; while (true) { i++; } }');
    const done = runInWorker({ code, testCases: [{ input: [], expected: 0 }], trace: true, maxSteps: 300 });
    expect(done.trace.steps.length).toBe(300);
    expect(done.trace.truncated).toBe(true);
  });

  it('reports syntax errors with a line number', () => {
    expect(instrumentJavaScript('function solve() {\n  return (;\n}')).toMatchObject({ line: 2 });
  });
});
