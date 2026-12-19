const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

// WCAG 2.1 A/AA checks (including colour contrast) on the main pages.
const PAGES = [
  ['home', '/'],
  ['beginner path', '/dsa-beginners'],
  ['concepts', '/concepts'],
  ['practice list', '/practice'],
  ['practice problem', '/practice/two-sum'],
  ['simulator', '/simulator#bubble'],
  ['pattern drill', '/train'],
  ['review', '/train/review'],
  ['mock interview', '/train/interview'],
  ['mistakes', '/train/mistakes'],
  ['mastery map', '/train/mastery'],
  ['coach sign-in', '/coach'],
  ['about', '/about'],
];

for (const [name, path] of PAGES) {
  test(`${name} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    await page.locator('main, #root').first().waitFor();
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .exclude('.monaco-editor')
      .analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0].target.join(' ')}`);
    expect(summary).toEqual([]);
  });
}
