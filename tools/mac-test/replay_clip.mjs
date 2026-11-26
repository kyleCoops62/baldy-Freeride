// replay -> V saves the replay as a .webm clip when it reaches the end (2x speed to keep it short)
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1300,820'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true }); const page = await ctx.newPage();
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:8770/baldy.html?map=test'); await page.waitForFunction(() => !document.getElementById('b-start').disabled, null, { timeout: 240000 });
await page.evaluate(() => { __game.start('park'); });
for (let i = 0; i < 8; i++) { const k = i % 2 ? 'a' : 'd'; await page.keyboard.down(k); await page.waitForTimeout(500); await page.keyboard.up(k); }
await page.keyboard.press('KeyY'); await page.waitForTimeout(300); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
const dl = page.waitForEvent('download', { timeout: 30000 }).catch(() => null); await page.keyboard.press('KeyV');
const d = await dl; if (d) { const p = 'results/' + d.suggestedFilename(); await d.saveAs(p); const fs = await import('fs'); console.log('clip', p, fs.statSync(p).size, 'bytes'); } else console.log('no clip');
await browser.close();
