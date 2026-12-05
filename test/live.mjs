import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await pg.goto(process.env.URL); await pg.waitForFunction(() => window.__studio, null, { timeout: 30000 });
const navs = await pg.$$eval('nav button, .nav button, nav a', (e) => e.map((x) => x.textContent.trim())); console.log('nav', navs);
for (let i = 0; i < navs.length; i++) { await pg.locator('nav button, .nav button, nav a').nth(i).click(); await pg.waitForTimeout(300); await pg.screenshot({ path: `shots/live-${i}.png` }); }
await pg.evaluate(() => window.__studio.loadSample()); console.log('notes', await pg.evaluate(() => window.__studio.P.notes.length));
console.log('errors', JSON.stringify(errs)); await b.close();
