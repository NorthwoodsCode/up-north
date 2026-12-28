// Explore test: the world loads from ?explore=1&test=1, renders a frame with WebGL, shows 64 or more distinct colours, raises no errors.
// Under the CI's software renderer every project takes the Low tier and the lite model, so the phone runs do not prove the compact
// path of D-77; tests/quality.test.js and tests/world.test.js do.
import {test, expect} from '@playwright/test';

test('the world renders one frame with no errors', async ({page}) => {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/?explore=1&test=1');
  const main = page.locator('main[data-frame="rendered"]');
  await expect(main).toHaveCount(1, {timeout: 120000});
  await expect(main).toHaveAttribute('data-renderer', 'webgl');
  await page.evaluate(() => window.__un.frame());
  const pixels = await page.evaluate(() => window.__un.pixels());
  expect(pixels.distinct).toBeGreaterThanOrEqual(64);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
