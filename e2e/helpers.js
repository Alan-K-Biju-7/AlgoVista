const { expect } = require('@playwright/test');

// Collect uncaught errors and console errors. (A signed-out visit no longer
// produces a failed request, so nothing is ignored.)
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function openEditor(page, problemId) {
  await page.addInitScript(() => { window.__ALGOVISTA_E2E__ = true; });
  await page.goto(`/practice/${problemId}`);
  await page.getByRole('tab', { name: 'Editor', exact: true }).click();
  await expect(page.locator('.code-editor-frame')).toBeVisible();
  // Monaco loads lazily; wait for either Monaco or the fallback textarea.
  await expect(page.locator('.code-editor-monaco .view-lines, .code-editor-fallback').first()).toBeVisible();
}

async function setCode(page, code) {
  const fallback = page.locator('.code-editor-fallback');
  if (await fallback.count()) {
    await fallback.fill(code);
    return;
  }
  // Set the text through Monaco's own API (exposed only when the test flag is
  // set) so auto-closing brackets and suggestions cannot change the code.
  await page.waitForFunction(() => typeof window.__algovistaSetEditorValue === 'function');
  await page.evaluate((text) => window.__algovistaSetEditorValue(text), code);
}

async function runTests(page) {
  const run = page.getByRole('button', { name: 'Run Tests' });
  await run.click();
  await expect(run).toBeEnabled({ timeout: 15_000 });
  return page.locator('.test-console').first();
}

module.exports = { watchErrors, openEditor, setCode, runTests };
