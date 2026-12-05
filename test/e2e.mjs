import { chromium } from 'playwright-core'; import fs from 'fs';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1500, height: 950 } }); pg.on('crash', () => console.log('PAGE CRASH')); pg.on('pageerror', (e) => console.log('PAGEERR', e.message));
await pg.goto('http://localhost:4173/'); await pg.waitForFunction(() => window.__studio);
console.log('caps', JSON.stringify(await pg.evaluate(() => window.__studio.caps)));
fs.mkdirSync('out', { recursive: true });
for (const [tpl, fmt, ov] of JSON.parse(process.env.JOBS)) {
  await pg.evaluate(([t,f]) => window.__studio.applyPreset(t,f), [tpl, fmt]);
  const t0 = Date.now();
  const r = await pg.evaluate(async (ov) => { const x = await window.__studio.exportVideo({ quality: 'standard', overlay: ov, includeAudio: false, onProgress: () => {} }); const d = await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(x.blob); }); const { blob, ...info } = x; return { info, d }; }, ov).catch((e) => ({ err: String(e) }));
  if (r.d) fs.writeFileSync(`out/${tpl}-${fmt}${ov ? '-overlay.webm' : '.mp4'}`, Buffer.from(r.d, 'base64'));
  console.log(tpl, fmt, ov, ((Date.now()-t0)/1000).toFixed(0)+'s', JSON.stringify(r.info||r.err).slice(0, 400));
}
await b.close();
