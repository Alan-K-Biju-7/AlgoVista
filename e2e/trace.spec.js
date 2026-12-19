const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode } = require('./helpers');

async function runThenTrace(page) {
  const run = page.getByRole('button', { name: 'Run Tests' });
  await run.click();
  await expect(run).toBeEnabled({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Trace this case step by step' }).first().click();
  await expect(page.locator('.trace-viewer')).toBeVisible({ timeout: 30_000 });
}

test.describe('step-by-step tracer', () => {
  test.setTimeout(90_000);

  test('finds the first variable that departs from the reference', async ({ page }) => {
    const errors = watchErrors(page);
    await openEditor(page, 'two-sum');
    // Bug: stores the current value before checking, so it can pair a value with itself.
    await setCode(page, `function solve(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    seen.set(nums[i], i);
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
  }
  return [];
}`);
    await runThenTrace(page);
    const diff = page.locator('.trace-diff');
    await expect(diff).toContainText('First difference');
    await expect(diff).toContainText('returned [0, 0]');
    await expect(page.locator('.trace-code .is-marked')).toHaveCount(1);
    await page.getByRole('button', { name: 'Show in reference' }).click();
    await expect(page.getByRole('tab', { name: 'Reference' })).toHaveAttribute('aria-selected', 'true');
    expect(errors).toEqual([]);
  });

  test('explains an endless loop by the state that repeats', async ({ page }) => {
    await openEditor(page, 'binary-search');
    await setCode(page, `function solve(nums, target) {
  let lo = 0, hi = nums.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid;
    else hi = mid;
  }
  return -1;
}`);
    await runThenTrace(page);
    await expect(page.locator('.trace-diff')).toContainText('Never finishes');
    await expect(page.locator('.trace-diff')).toContainText('comes back unchanged');
  });

  test('steps with the keyboard and draws pointers over the array', async ({ page }) => {
    await openEditor(page, 'binary-search');
    await page.getByRole('tab', { name: 'Trace', exact: true }).click();
    await page.getByRole('button', { name: 'Trace my code' }).click();
    await page.getByRole('tab', { name: 'Reference' }).click();
    const viewer = page.locator('.trace-viewer');
    await viewer.focus();
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.trace-controls__count')).toHaveText(/^5 \//);
    await expect(page.locator('.trace-array .trace-pointer').first()).toBeVisible();
  });

  test('traces Python too', async ({ page }) => {
    await openEditor(page, 'reverse-linked-list');
    await page.getByLabel('Programming language').selectOption('python');
    await page.getByRole('tab', { name: 'Trace', exact: true }).click();
    await page.getByRole('button', { name: 'Trace my code' }).click();
    await page.getByRole('tab', { name: 'Reference' }).click();
    await expect(page.locator('.trace-viewer')).toBeVisible({ timeout: 60_000 });
    const slider = page.getByRole('slider', { name: 'Step' });
    const max = Number(await slider.getAttribute('max'));
    await slider.fill(String(Math.floor(max * 0.6)));
    await expect(page.locator('.trace-list').first()).toBeVisible();
  });

  test('story mode can play the solution', async ({ page }) => {
    await page.goto('/practice/maximum-depth-of-binary-tree');
    await page.getByRole('button', { name: 'Watch the solution run' }).click();
    await expect(page.getByRole('tab', { name: 'Reference' })).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
    const slider = page.getByRole('slider', { name: 'Step' });
    await slider.fill(String(Math.floor(Number(await slider.getAttribute('max')) * 0.5)));
    await expect(page.locator('.trace-tree')).toBeVisible();
    await expect(page.locator('.trace-recursion')).toBeVisible();
  });
});
