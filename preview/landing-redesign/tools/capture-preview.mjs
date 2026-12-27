import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { once } from 'node:events';
import { createPreviewServer, previewRoot } from './serve.mjs';
import { launchBrowser } from './browser.mjs';

const output = path.join(previewRoot, 'review', 'screenshots');
await mkdir(output, { recursive: true });
const server = createPreviewServer().listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await launchBrowser();
  for (const [name, width, height] of [['desktop', 1440, 1000], ['laptop', 1280, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.on('pageerror', error => console.error('PAGE ERROR', error.message));
    await page.goto(origin, { waitUntil: 'networkidle' });
    for (let n = 0; n < 5; n++) await page.locator('#next-step').click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, `userx-${name}-hero.png`) });
    await page.screenshot({ path: path.join(output, `userx-${name}-full.png`), fullPage: true });
    await page.locator('#demo').screenshot({ path: path.join(output, `userx-${name}-demo.png`) });
    console.log(JSON.stringify({ name, width, overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), heading: await page.locator('h1').textContent(), height: await page.evaluate(() => document.documentElement.scrollHeight) }));
    if (name === 'desktop' || name === 'mobile') {
      for (const section of ['use-cases', 'how-it-works', 'developers', 'founder', 'faq', 'download']) {
        await page.locator(`#${section}`).screenshot({ path: path.join(output, `userx-${name}-${section}.png`) });
      }
    }
    await page.close();
  }
} finally { await browser?.close(); server.close(); }
