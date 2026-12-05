// Cloud / headless render. Runs the SAME in-browser exporter inside Chrome on a CI machine.
// Usage: node scripts/cloud-render.mjs jobs/example.json   (needs `npm run build` first and CHROME=/path/to/chrome)
import { chromium } from 'playwright-core'; import { preview } from 'vite'; import fs from 'fs'; import path from 'path';
const jobFile = process.argv[2] || 'jobs/example.json'; const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
const exe = process.env.CHROME; if (!exe) throw new Error('Set CHROME to a Chrome binary that supports H.264 (Chrome for Testing).');
fs.mkdirSync('dist/_job', { recursive: true }); const staged = {};
for (const k of ['midi', 'fingering', 'footage', 'audio']) if (job[k]) { fs.copyFileSync(job[k], 'dist/_job/' + path.basename(job[k])); staged[k] = '_job/' + path.basename(job[k]); }
const server = await preview({ preview: { port: 4173, strictPort: true }, build: { outDir: 'dist' } });
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const pg = await b.newPage({ viewport: { width: 1400, height: 900 } }); pg.on('pageerror', (e) => console.log('PAGEERR', e.message)); pg.on('crash', () => console.log('PAGE CRASH'));
pg.on('dialog', (d) => { console.log('DIALOG', d.message()); d.dismiss(); });
let code = 0;
try {
  await pg.goto('http://localhost:4173/'); await pg.waitForFunction(() => window.__studio);
  console.log('caps', JSON.stringify(await pg.evaluate(() => window.__studio.caps)));
  await pg.evaluate(async ([job, staged]) => {
    const S = window.__studio; S.applyPreset(job.template, job.format, job.patch || {});
    if (staged.midi) { const buf = await (await fetch(staged.midi)).arrayBuffer(); await S.loadMidiFile({ buf, name: staged.midi.split('/').pop() }); }
    else if (job.useSample) await S.loadSample();
    if (staged.footage) { const r = await fetch(staged.footage); await S.setFootage(new File([await r.blob()], staged.footage.split('/').pop())); }
  }, [job, staged]);
  const t0 = Date.now(); let last = 0;
  const r = await pg.evaluate(async (job) => {
    const x = await window.__studio.exportVideo({ quality: job.quality || 'standard', overlay: !!job.overlay, includeAudio: job.includeAudio !== false, onProgress: () => {} });
    const d = await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(x.blob); });
    const { blob, ...info } = x; return { info, d };
  }, job);
  fs.mkdirSync('out', { recursive: true }); const out = 'out/' + (job.output || r.info.name); fs.writeFileSync(out, Buffer.from(r.d, 'base64'));
  fs.writeFileSync(out + '.json', JSON.stringify(r.info, null, 1));
  console.log('RENDERED', out, JSON.stringify(r.info), ((Date.now() - t0) / 1000).toFixed(0) + 's');
} catch (e) { console.error('RENDER FAILED', e); code = 1; }
await b.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(code);
