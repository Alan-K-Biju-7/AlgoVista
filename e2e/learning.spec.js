const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode, runTests } = require('./helpers');

async function editorText(page) {
  const fallback = page.locator('.code-editor-fallback');
  if (await fallback.count()) return fallback.inputValue();
  await page.waitForFunction(() => typeof window.__algovistaGetEditorValue === 'function');
  return page.evaluate(() => window.__algovistaGetEditorValue());
}

test.describe('learning tools on a problem', () => {
  test.setTimeout(120_000);

  test('explanations go from plain words to an interview script', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/practice/two-sum?mode=learn');
    const panel = page.locator('.explain-levels');
    await expect(panel.getByRole('tab', { name: "I'm new" })).toHaveAttribute('aria-selected', 'true');
    await panel.getByRole('tab', { name: 'Interview-ready' }).click();
    await expect(panel).toContainText('Say it in 30 seconds');
    await expect(panel).toContainText('Hash map lookup');
    await page.reload();
    await expect(page.locator('.explain-levels').getByRole('tab', { name: 'Interview-ready' })).toHaveAttribute('aria-selected', 'true');
    expect(errors).toEqual([]);
  });

  test('build it yourself: filling the missing line passes the tests', async ({ page }) => {
    await page.addInitScript(() => { window.__ALGOVISTA_E2E__ = true; });
    await page.goto('/practice/two-sum?mode=learn');
    await page.getByRole('button', { name: 'Build it yourself: fill one line' }).click();
    const banner = page.locator('.fill-blank-banner');
    await expect(banner).toContainText('is missing');
    const blanked = await editorText(page);
    expect(blanked).toContain('// ✏️ Fill in this line');

    // Unfilled, the tests fail.
    let output = await runTests(page);
    await expect(output).not.toContainText('10/10 passed');

    await banner.getByRole('button', { name: 'Show the line' }).click();
    const answer = await banner.locator('code').textContent();
    await setCode(page, blanked.replace('// ✏️ Fill in this line', answer));
    output = await runTests(page);
    await expect(output).toContainText('10/10 passed');
  });

  test('the speed lab tells a linear solution from a quadratic one', async ({ page }) => {
    const errors = watchErrors(page);
    await openEditor(page, 'contains-duplicate');
    await setCode(page, 'function solve(nums) { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] === nums[j]) return true; return false; }');
    await page.getByRole('tab', { name: 'Speed lab' }).click();
    await page.getByRole('button', { name: 'Measure my code' }).click();
    const verdict = page.locator('.complexity-lab__verdict');
    await expect(verdict).toBeVisible({ timeout: 90_000 });
    await expect(verdict).toContainText(/faster approach|Stopped at n/);

    await page.getByRole('tab', { name: 'Editor', exact: true }).click();
    await setCode(page, 'function solve(nums) { return new Set(nums).size !== nums.length; }');
    await page.getByRole('tab', { name: 'Speed lab' }).click();
    await page.getByRole('button', { name: 'Measure my code' }).click();
    await expect(page.locator('.complexity-lab__verdict')).toContainText(/matches the target|Too fast to measure/, { timeout: 90_000 });
    await expect(page.locator('.complexity-chart')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a failed submission lands in the mistake notebook', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await setCode(page, 'function solve(nums, target) { return [0, 1]; }');
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Run Tests' })).toBeEnabled({ timeout: 30_000 });
    await page.goto('/train/mistakes');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();
    await expect(page.getByText('Wrong answer', { exact: false }).first()).toBeVisible();
  });

  test('the placement check sends a learner to the right section', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/dsa-beginners');
    await page.getByRole('button', { name: 'Take the placement check' }).click();
    for (let i = 0; i < 10; i += 1) {
      await page.getByRole('button', { name: "I don't know" }).click();
      await page.getByRole('button', { name: i < 9 ? 'Next' : 'See where to start' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Start with Foundations' })).toBeVisible();
    await page.getByRole('button', { name: 'Start at Foundations' }).click();
    await expect(page.getByText(/Your starting point: Foundations/)).toBeVisible();
    expect(errors).toEqual([]);
  });
});
