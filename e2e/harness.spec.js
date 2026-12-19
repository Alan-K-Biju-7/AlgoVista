const { test, expect } = require('@playwright/test');
const { watchErrors, openEditor, setCode } = require('./helpers');

async function press(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run Tests' })).toBeEnabled({ timeout: 60_000 });
  return page.locator('.test-console').first();
}

const COPY_LIST = `function solve(head) {
  const copies = new Map();
  for (let n = head; n; n = n.next) copies.set(n, new Node(n.val));
  for (let n = head; n; n = n.next) {
    copies.get(n).next = n.next ? copies.get(n.next) : null;
    copies.get(n).random = n.random ? copies.get(n.random) : null;
  }
  return head ? copies.get(head) : null;
}`;

test.describe('problems with real objects', () => {
  test.setTimeout(120_000);

  test('copy list: a real deep copy is accepted on submit', async ({ page }) => {
    const errors = watchErrors(page);
    await openEditor(page, 'copy-list-with-random-pointer');
    await setCode(page, COPY_LIST);
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
    expect(errors).toEqual([]);
  });

  test('copy list: returning the original list is rejected with a reason', async ({ page }) => {
    await openEditor(page, 'copy-list-with-random-pointer');
    await setCode(page, 'function solve(head) { return head; }');
    const output = await press(page, 'Run Tests');
    await expect(output).toContainText('reuses an original node');
  });

  test('encode/decode cannot share a variable between the two halves', async ({ page }) => {
    await openEditor(page, 'encode-decode-strings');
    await setCode(page, 'let saved;\nfunction encode(strs) { saved = strs; return ""; }\nfunction decode() { return saved; }');
    const output = await press(page, 'Run Tests');
    await expect(output).toContainText('Wrong Answer');
  });

  test('serialize/deserialize: a working codec is accepted', async ({ page }) => {
    await openEditor(page, 'serialize-and-deserialize-binary-tree');
    await setCode(page, [
      'function serialize(root) { return JSON.stringify(root); }',
      'function deserialize(data) { return JSON.parse(data); }',
    ].join('\n'));
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
  });

  test('clone graph in Python: a real copy is accepted', async ({ page }) => {
    await openEditor(page, 'clone-graph');
    await page.getByLabel('Programming language').selectOption('python');
    await setCode(page, [
      'def solve(node):',
      '    if node is None:',
      '        return None',
      '    copies = {}',
      '    def clone(n):',
      '        if n not in copies:',
      '            copies[n] = Node(n.val)',
      '            copies[n].neighbors = [clone(x) for x in n.neighbors]',
      '        return copies[n]',
      '    return clone(node)',
    ].join('\n'));
    const output = await press(page, 'Submit');
    await expect(output).toContainText('Accepted');
  });
});
