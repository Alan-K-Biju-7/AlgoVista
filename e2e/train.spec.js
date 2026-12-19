const { test, expect } = require('@playwright/test');
const { watchErrors } = require('./helpers');

test.describe('interview training', () => {
  test('a full pattern-drill round can be played to the summary', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/train');
    await expect(page.getByRole('heading', { level: 1, name: 'Pattern drill' })).toBeVisible();
    for (let i = 0; i < 10; i += 1) {
      const card = page.getByRole('article');
      // Keyboard path: group 1 → A, then B, then C advance automatically.
      await page.keyboard.press('1');
      await page.keyboard.press('a');
      await page.keyboard.press('a');
      await page.keyboard.press('a');
      await card.getByRole('button', { name: 'Check my answer' }).click();
      await expect(card.getByText('Recognise it next time')).toBeVisible();
      await card.getByRole('button', { name: /Next problem|See my round/ }).click();
    }
    await expect(page.getByRole('heading', { name: /Round complete: \d+%/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('every training tab opens without errors at phone width', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [path, heading] of [['/train/review', 'Review'], ['/train/interview', 'Mock interview'], ['/train/mastery', 'Mastery map']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('a solved problem shows up in the review schedule', async ({ page }) => {
    await page.goto('/train/review');
    await page.evaluate(() => {
      localStorage.setItem('algovista.practice.records.v1', JSON.stringify({
        'two-sum': { attempts: 1, passes: 1, nextReviewAt: new Date(Date.now() - 86400000).toISOString(), reviewIntervalDays: 3, reviewEase: 250 },
      }));
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Due now (1)' })).toBeVisible();
    await page.getByRole('link', { name: 'Review Two Sum' }).click();
    await expect(page).toHaveURL(/\/practice\/two-sum\?mode=review/);
  });

  test('predict mode asks before a simulator step and scores the answer', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/simulator#bubble');
    await page.getByRole('tab', { name: 'Visualize' }).click();
    const pane = page.locator('.simulator-visualize-pane');
    await pane.getByTestId('predict-toggle-bubble-sort').check();
    await pane.getByRole('button', { name: 'Step', exact: true }).click();
    await expect(pane.getByText(/Comparing 5 \(index 0\) with 1 \(index 1\)/)).toBeVisible();
    await pane.getByRole('button', { name: 'Yes, swap' }).click();
    await expect(pane.getByText('1/1 right')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('predict mode in every step-based simulator', () => {
  const SIMS = [
    ['bubble', 'bubble-sort'], ['insertion', 'insertion-sort'], ['selection', 'selection-sort'],
    ['bsearch', 'binary-search'], ['dijkstra', 'dijkstra'], ['bellmanford', 'bellman-ford'],
    ['quicksort', 'quick-sort'], ['mergesort', 'merge-sort'],
  ];
  for (const [hash, id] of SIMS) {
    test(`${id}: questions appear and answering keeps the simulator stepping`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`/simulator#${hash}`);
      await page.getByRole('tab', { name: 'Visualize' }).click();
      const pane = page.locator('.simulator-visualize-pane');
      await pane.getByTestId(`predict-toggle-${id}`).check();
      if (hash === 'bsearch') {
        await pane.getByPlaceholder('number to find').fill('45');
        await pane.getByRole('button', { name: /Prepare/ }).click();
      }
      const step = pane.getByRole('button', { name: /^Step( ▶)?$/ }).first();
      let asked = 0;
      for (let i = 0; i < 40; i += 1) {
        const question = pane.locator('.predict__question');
        if (await question.count()) {
          await question.getByRole('button').first().click();
          asked += 1;
          continue;
        }
        if (!(await step.isEnabled())) break;
        await step.click();
      }
      expect(asked).toBeGreaterThan(0);
      await expect(pane.locator('.predict__score')).toContainText(`/${asked} right`);
      expect(errors).toEqual([]);
    });
  }
});
