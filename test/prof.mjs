import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage(); pg.on('pageerror',e=>console.log('ERR',e.message)); pg.on('crash',()=>console.log('CRASH'));
await pg.goto('http://localhost:4173/'); await pg.waitForFunction(() => window.__studio);
for (const [t,f] of [['shorts','vertical'],['lesson','horizontal']]) { await pg.evaluate(([t,f]) => window.__studio.applyPreset(t,f), [t,f]);
 console.log(t, await pg.evaluate(() => { const t0=performance.now(); for (let i=0;i<20;i++) window.__studio.draw(3+i*0.033); return (performance.now()-t0)/20; }), 'ms/frame draw'); }
await b.close();
