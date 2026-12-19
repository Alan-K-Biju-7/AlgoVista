const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode, runTests } = require('./helpers');

test('the tutor climbs the hint ladder, grounded in the trace of a failing run', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  // Sign up (the e2e server has no AI key, so the built-in tutor answers).
  await page.goto('/coach');
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.locator('#auth-name').fill('Ladder Learner');
  await page.locator('#auth-email').fill(`ladder-${Date.now()}@example.com`);
  await page.locator('#auth-password').fill('a long test password');
  await page.locator('form button[type="submit"]').first().click();
  await expect(page.getByRole('textbox', { name: /Ask the AI coach/ })).toBeEnabled();

  await openEditor(page, 'two-sum');
  // Off by one: the inner loop starts at i, so it pairs an element with itself.
  await setCode(page, `function solve(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return [];
}`);
  const output = await runTests(page);
  await expect(output).toContainText('Wrong Answer');
  await page.getByRole('button', { name: /Explain this failure/ }).first().click();

  const tutor = page.locator('.av-tutor');
  await expect(tutor.getByRole('checkbox', { name: /Include where my code first goes wrong/ })).toBeChecked();
  await tutor.getByRole('button', { name: 'Next hint: Nudge' }).click();
  await expect(tutor.getByRole('button', { name: 'Next hint: Question' })).toBeVisible({ timeout: 30_000 });
  await expect(tutor).toContainText(/first differs on line|returned/);
  await expect(tutor).toContainText(/Last shared: Trace:/);

  await tutor.getByRole('button', { name: 'Next hint: Question' }).click();
  await expect(tutor.getByRole('button', { name: 'Next hint: Key line' })).toBeVisible({ timeout: 30_000 });
  await expect(tutor).toContainText(/hash map/i);
  expect(errors).toEqual([]);
});
