const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode, runTests } = require('./helpers');

const CORRECT = `function solve(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
    seen.set(nums[i], i);
  }
  return [];
}`;

test.describe('practice runner in a real browser', () => {
  test('accepts a correct solution', async ({ page }) => {
    const errors = watchErrors(page);
    await openEditor(page, 'two-sum');
    await setCode(page, CORRECT);
    const output = await runTests(page);
    await expect(output).toContainText('10/10 passed');
    await expect(output).not.toContainText('Time Limit');
    expect(errors).toEqual([]);
  });

  test('reports a wrong answer', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await setCode(page, 'function solve(nums, target) { return [0, 0]; }');
    const output = await runTests(page);
    await expect(output).toContainText('Wrong Answer');
  });

  test('stops an infinite loop with a time limit', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await setCode(page, 'function solve() { while (true) {} }');
    const output = await runTests(page);
    await expect(output).toContainText('Time Limit Exceeded');
  });

  test('runs valid JavaScript that uses private fields and the word self', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await setCode(page, `class Finder {
  #seen = new Map();
  find(nums, target) {
    const self = this;
    for (let i = 0; i < nums.length; i++) {
      if (self.#seen.has(target - nums[i])) return [self.#seen.get(target - nums[i]), i];
      self.#seen.set(nums[i], i);
    }
    return [];
  }
}
function solve(nums, target) { return new Finder().find(nums, target); }`);
    const output = await runTests(page);
    await expect(output).toContainText('10/10 passed');
  });
});
