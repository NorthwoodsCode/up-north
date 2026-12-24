// Smoke test: the placeholder title loads, shows the proof line from stats.json and raises no console or page errors.
import {test, expect} from '@playwright/test';

test('the title loads with its proof line and no errors', async ({page}) => {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/');
  await expect(page).toHaveTitle('Up North');
  await expect(page.getByRole('heading', {name: 'Up North'})).toBeVisible();
  await expect(page.getByTestId('proof')).toContainText('modules', {timeout: 10000});
  for (const id of ['play', 'behind', 'settings']) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
