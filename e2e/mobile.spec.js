const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode, runTests } = require('./helpers');

// The main journeys at a 390 px phone width: everything reachable, nothing
// wider than the screen.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function noSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test('home and beginner path fit a phone screen', async ({ page }) => {
  const errors = watchErrors(page);
  for (const path of ['/', '/dsa-beginners', '/concepts', '/about']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await noSidewaysScroll(page);
  }
  expect(errors).toEqual([]);
});

test('solve a problem on a phone', async ({ page }) => {
  await openEditor(page, 'two-sum');
  await setCode(page, `function solve(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
    seen.set(nums[i], i);
  }
  return [];
}`);
  const output = await runTests(page);
  await expect(output).toContainText('10/10 passed');
  await noSidewaysScroll(page);
});

test('step a simulator and use the pattern drill on a phone', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/simulator#bubble');
  await page.getByRole('tab', { name: 'Visualize' }).click();
  const pane = page.locator('.simulator-visualize-pane');
  await pane.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(pane.getByText(/Swapped positions 0 and 1/)).toBeVisible();

  await page.goto('/train');
  const card = page.getByRole('article');
  for (const name of [/Which technique fits/, /Which data structure/, /Target time complexity/]) {
    await card.getByRole('group', { name }).locator('label').first().tap();
  }
  await card.getByRole('button', { name: 'Check my answer' }).tap();
  await expect(card.getByText('Recognise it next time')).toBeVisible();
  await noSidewaysScroll(page);
  expect(errors).toEqual([]);
});
