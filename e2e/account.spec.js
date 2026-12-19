const { test, expect } = require('@playwright/test');
const { watchErrors } = require('./helpers');

test('register and get a coach answer without an AI key', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/coach');
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.locator('#auth-name').fill('E2E Learner');
  await page.locator('#auth-email').fill(`e2e-${Date.now()}@example.com`);
  await page.locator('#auth-password').fill('a long test password');
  await page.locator('form button[type="submit"]').first().click();

  const question = page.getByRole('textbox', { name: /Ask the AI coach/ });
  await expect(question).toBeEnabled();
  await question.fill('How do I know when to use a stack?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.coach-bubble--assistant').last()).toContainText(/Offline guidance|Coach guidance|AI-generated/);
  await expect(page.locator('.coach-bubble--assistant').last()).not.toContainText('not answered');
  expect(errors).toEqual([]);
});
