const { test, expect } = require('@playwright/test');
const { watchErrors } = require('./helpers');

const MODULES = [
  'array', 'linkedlist', 'stack', 'queue', 'bst', 'avl', 'graph', 'heap', 'hashtable',
  'trie', 'bsearch', 'bubble', 'insertion', 'selection', 'mergesort', 'quicksort',
  'dijkstra', 'bellmanford',
];

async function openModule(page, id) {
  await page.goto(`/simulator#${id}`);
  await page.getByRole('tab', { name: 'Visualize' }).click();
  const pane = page.locator('.simulator-visualize-pane');
  await expect(pane).toBeVisible();
  return pane;
}

test.describe('simulators', () => {
  for (const id of MODULES) {
    test(`${id} opens and steps without errors`, async ({ page }) => {
      const errors = watchErrors(page);
      const pane = await openModule(page, id);
      const step = pane.getByRole('button', { name: /^Step( ▶)?$/ }).first();
      if (await step.count()) {
        for (let i = 0; i < 5; i += 1) {
          if (await step.isEnabled()) await step.click();
        }
      }
      expect(errors).toEqual([]);
    });
  }

  test('Bellman-Ford finds the negative cycle in the preset', async ({ page }) => {
    const pane = await openModule(page, 'bellmanford');
    await pane.getByLabel('Bellman-Ford example graph').selectOption('negCycle');
    const step = pane.getByRole('button', { name: 'Step', exact: true });
    for (let i = 0; i < 200 && await step.isEnabled(); i += 1) await step.click();
    await expect(pane).toContainText('Negative cycle detected');
  });

  test('Trie autocomplete returns at most 8 suggestions', async ({ page }) => {
    const pane = await openModule(page, 'trie');
    const input = pane.locator('input').first();
    for (const word of ['ab', 'ac', 'ad', 'ae', 'af', 'ag', 'ah', 'ai', 'aj']) {
      await input.fill(word);
      await pane.getByRole('button', { name: 'Insert', exact: true }).click();
      const stepButton = pane.getByRole('button', { name: 'Step ▶' });
      while (await stepButton.isEnabled()) await stepButton.click();
    }
    await input.fill('a');
    await pane.getByRole('button', { name: 'Autocomplete' }).click();
    const stepButton = pane.getByRole('button', { name: 'Step ▶' });
    while (await stepButton.isEnabled()) await stepButton.click();
    await expect(pane).toContainText('Found 8 suggestion(s)');
  });

  test('Dijkstra accepts zero weights and rejects negative ones', async ({ page }) => {
    const pane = await openModule(page, 'dijkstra');
    const inputs = pane.locator('input:not([type="checkbox"])');
    await inputs.nth(0).fill('A');
    await inputs.nth(1).fill('D');
    await inputs.nth(2).fill('-1');
    await pane.getByRole('button', { name: '+' }).click();
    await expect(pane).toContainText('Bellman-Ford for negative ones');
    await inputs.nth(2).fill('0');
    await pane.getByRole('button', { name: '+' }).click();
    await expect(pane).not.toContainText('Invalid edge');
  });

  test('BST rejects decimals', async ({ page }) => {
    const pane = await openModule(page, 'bst');
    await pane.locator('input').first().fill('3.5');
    await pane.getByRole('button', { name: 'Insert', exact: true }).click();
    await expect(pane).toContainText('whole number');
  });
});
