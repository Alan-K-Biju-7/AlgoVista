const { test, expect } = require('@playwright/test');
const { openEditor, setCode } = require('./helpers');

async function press(page, name) {
  const button = page.getByRole('button', { name, exact: true });
  await button.click();
  await expect(page.getByRole('button', { name: 'Run Tests' })).toBeEnabled({ timeout: 30_000 });
  return page.locator('.test-console').first();
}

test.describe('judge with hidden and speed tests', () => {
  test('a correct solution is accepted on submit', async ({ page }) => {
    await openEditor(page, 'contains-duplicate');
    await setCode(page, 'function solve(nums) { return new Set(nums).size !== nums.length; }');
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
    await expect(output).toContainText('Hidden 40/40');
    await expect(output).toContainText('Speed ✓');
  });

  test('a known-wrong solution is caught by the visible tests', async ({ page }) => {
    await openEditor(page, 'contains-duplicate');
    await setCode(page, 'function solve(nums) { return nums[0] === nums[nums.length - 1]; }');
    const output = await press(page, 'Run Tests');
    await expect(output).toContainText('Wrong Answer');
  });

  test('a correct but quadratic solution is reported as too slow', async ({ page }) => {
    await openEditor(page, 'contains-duplicate');
    await setCode(page, 'function solve(nums) { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] === nums[j]) return true; return false; }');
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Too slow');
  });

  test('any order is accepted where the problem allows it', async ({ page }) => {
    await openEditor(page, 'permutations');
    await setCode(page, `function solve(nums) {
  const out = [];
  const a = [...nums];
  const go = (i) => {
    if (i === a.length) { out.push([...a]); return; }
    for (let j = i; j < a.length; j++) {
      [a[i], a[j]] = [a[j], a[i]];
      go(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
  };
  go(0);
  return out;
}`);
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
  });

  test('any valid course order is accepted', async ({ page }) => {
    await openEditor(page, 'course-schedule-ii');
    // Kahn's algorithm, but processing the highest-numbered ready course first.
    await setCode(page, `function solve(n, pre) {
  const indeg = Array(n).fill(0);
  const next = Array.from({ length: n }, () => []);
  for (const [a, b] of pre) { indeg[a]++; next[b].push(a); }
  const ready = [];
  for (let i = 0; i < n; i++) if (indeg[i] === 0) ready.push(i);
  const order = [];
  while (ready.length) {
    ready.sort((x, y) => x - y);
    const c = ready.pop();
    order.push(c);
    for (const d of next[c]) if (--indeg[d] === 0) ready.push(d);
  }
  return order.length === n ? order : [];
}`);
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
  });
});
