const { test, expect } = require('@playwright/test');
const { openEditor, setCode } = require('./helpers');

async function choosePython(page) {
  await page.getByLabel('Programming language').selectOption('python');
  await expect(page.getByRole('button', { name: 'Run Tests' })).toBeEnabled();
}

async function press(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run Tests' })).toBeEnabled({ timeout: 60_000 });
  return page.locator('.test-console').first();
}

test.describe('Python in the browser', () => {
  test.setTimeout(120_000);

  test('accepts a correct Python solution on submit', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await choosePython(page);
    await setCode(page, [
      'def solve(nums, target):',
      '    seen = {}',
      '    for i, value in enumerate(nums):',
      '        if target - value in seen:',
      '            return [seen[target - value], i]',
      '        seen[value] = i',
      '    return []',
    ].join('\n'));
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
    await expect(output).toContainText('Hidden 40/40');
  });

  test('reports Python errors with the line number', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await choosePython(page);
    await setCode(page, 'def solve(nums, target):\n    return nums[len(nums)]');
    const output = await press(page, 'Run Tests');
    await expect(output).toContainText('IndexError');
    await expect(output).toContainText('line 2');
  });

  test('stops an infinite loop', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await choosePython(page);
    await setCode(page, 'def solve(nums, target):\n    while True:\n        pass');
    const output = await press(page, 'Run Tests');
    await expect(output).toContainText('Time Limit Exceeded');
  });

  test('cannot reach the network', async ({ page }) => {
    await openEditor(page, 'two-sum');
    await choosePython(page);
    await setCode(page, 'import js\ndef solve(nums, target):\n    return [str(js.fetch), 0]');
    const output = await press(page, 'Run Tests');
    await expect(output).not.toContainText('function fetch');
  });
});
