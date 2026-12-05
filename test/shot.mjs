import { chromium } from 'playwright-core'; import fs from 'fs';
const exe = process.env.CHROME || undefined;
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1500, height: 950 } }); pg.on('console', (m) => console.log('console:', m.text())); pg.on('pageerror', (e) => console.log('PAGEERR', e.message));
await pg.goto(process.env.URL || 'http://localhost:4173/'); await pg.waitForFunction(() => window.__studio); fs.mkdirSync('shots', { recursive: true });
await pg.screenshot({ path: 'shots/dashboard.png' });
const sh = async (tpl, fmt, ts) => { await pg.evaluate(([tpl, fmt]) => { window.__studio.applyPreset(tpl, fmt); }, [tpl, fmt]); for (const t of ts) { await pg.evaluate((t) => window.__studio.draw(t), t); const d = await pg.evaluate(() => window.__studio.cv.toDataURL('image/png')); fs.writeFileSync(`shots/${tpl}-${fmt}-${t}.png`, Buffer.from(d.split(',')[1], 'base64')); } };
await sh('shorts', 'vertical', [1, 5, 9, 17]); await sh('lesson', 'horizontal', [2, 8, 9.2, 12, 20]); await sh('playalong', 'horizontal', [1, 6]); await sh('quiz', 'vertical', [3, 10, 12]); await sh('quiz', 'horizontal', [10]); await sh('playalong', 'vertical', [6]);
await b.close();
