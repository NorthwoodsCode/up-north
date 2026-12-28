// Takes the two reference stills (dawn and explore) at 1280 x 720 from a local server and writes docs/stills/dawn.jpg and explore.jpg.
// The address names the High tier (the desktop hardware default: shadow map, mirror pass, tone pass) because a software renderer
// would otherwise take the Low tier, which has none of them, and the stills could not be compared with the references.
import {chromium} from '@playwright/test';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from '../server.js';

const outDir = fileURLToPath(new URL('../docs/stills/', import.meta.url));
const launchOptions = {args: ['--enable-unsafe-swiftshader']};
if (process.env.CHROME_PATH) {
  launchOptions.executablePath = process.env.CHROME_PATH;
}

const server = createServer({port: 0});
await new Promise((resolve) => server.once('listening', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch(launchOptions);
let failed = false;
try {
  fs.mkdirSync(outDir, {recursive: true});
  for (const name of ['dawn', 'explore']) {
    const page = await browser.newPage({viewport: {width: 1280, height: 720}});
    page.on('pageerror', (error) => console.error(name + ': ' + error));
    await page.goto(base + '/?explore=1&test=1&quality=High&still=' + name);
    await page.waitForSelector('main[data-frame="rendered"]', {timeout: 120000});
    await page.evaluate(async () => {
      await window.__un.frame();
      await window.__un.frame();
    });
    const file = outDir + name + '.jpg';
    fs.writeFileSync(file, await page.screenshot({type: 'jpeg', quality: 90}));
    console.log(name + '.jpg ' + fs.statSync(file).size + ' bytes');
    await page.close();
  }
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
