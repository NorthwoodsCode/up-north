// Playwright configuration: three Chromium projects (desktop, phone portrait, phone landscape) against the local static server.
import {defineConfig} from '@playwright/test';

const executablePath = process.env.CHROME_PATH || undefined;
const launchOptions = {args: ['--enable-unsafe-swiftshader']};
if (executablePath) {
  launchOptions.executablePath = executablePath;
}

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240000,
  expect: {timeout: 15000},
  retries: 0,
  reporter: 'list',
  fullyParallel: false,
  use: {baseURL: 'http://127.0.0.1:4173', launchOptions},
  projects: [
    {name: 'desktop', use: {browserName: 'chromium', viewport: {width: 1280, height: 720}}},
    {
      name: 'phone-portrait',
      use: {browserName: 'chromium', viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3}
    },
    {
      name: 'phone-landscape',
      use: {browserName: 'chromium', viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true}
    }
  ],
  webServer: {
    command: 'node server.js',
    env: {PORT: '4173'},
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  }
});
