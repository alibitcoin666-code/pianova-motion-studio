import { Project, Brand, MascotAnim, noteName } from './types';

export const SIZES = { vertical: [1080, 1920], horizontal: [1920, 1080] } as const;
export const FPS = 30;
export const sizeFor = (p: Project): [number, number] => {
  const f = p.template === 'shorts' ? 'vertical' : p.template === 'lesson' ? 'horizontal' : p.format;
  return [...SIZES[f]] as [number, number];
};

// ---------- assets
export const imgs: Record<string, HTMLImageElement> = {};
export let logoImg: HTMLImageElement | null = null;
export function setLogo(img: HTMLImageElement | null) { logoImg = img; }
export const POSES = ['wave', 'present', 'teach', 'think', 'cheer'] as const;
export const ANIM_POSE: Record<MascotAnim, string> = { welcome: 'wave', pointing: 'teach', explaining: 'present', thinking: 'think', celebrate: 'cheer', encourage: 'cheer', goodbye: 'wave' };
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
export async function loadAssets(base = './') {
  await Promise.all(POSES.map(async (k) => { imgs[k] = await loadImage(`${base}mascot/${k}.png`); }));
  await Promise.all(['400 20px Manrope', '500 20px Manrope', '700 20px Manrope', '800 20px Manrope'].map((f) => document.fonts.load(f)));
}

let OVERLAY = false;
// ---------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeIO = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const FONT = 'Manrope, system-ui, sans-serif';
const font = (c: CanvasRenderingContext2D, w: number, s: number) => { c.font = `${w} ${s}px ${FONT}`; };
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, o: { size: number; w?: number; color: string; align?: CanvasTextAlign; ls?: number; alpha?: number; base?: CanvasTextBaseline }) {
  c.save(); font(c, o.w ?? 700, o.size); c.fillStyle = o.color; c.textAlign = o.align ?? 'left'; c.textBaseline = o.base ?? 'alphabetic';
  (c as any).letterSpacing = `${o.ls ?? 0}px`; c.globalAlpha *= o.alpha ?? 1; c.fillText(s, x, y); c.restore();
}
function wrap(c: CanvasRenderingContext2D, s: string, maxW: number, size: number, w = 500): string[] {
  font(c, w, size); const words = s.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function para(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, size: number, o: { w?: number; color: string; lh?: number; align?: CanvasTextAlign; alpha?: number; max?: number }) {
  const ls = wrap(c, s, maxW, size, o.w ?? 500).slice(0, o.max ?? 99); const lh = o.lh ?? size * 1.35;
  ls.forEach((l, i) => txt(c, l, x, y + i * lh, { size, w: o.w ?? 500, color: o.color, align: o.align, alpha: o.alpha }));
  return ls.length * lh;
}
function glowRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string, blur: number) {
  c.save(); c.shadowColor = color; c.shadowBlur = blur; c.fillStyle = color; rr(c, x, y, w, h, r); c.fill(); c.restore();
}

// ---------- timeline
export interface TL { intro: number; lead: number; body: number; outro: number; total: number; }
export function noteSpan(p: Project) { return p.notes.length ? Math.max(...p.notes.map((n) => n.time + n.dur)) : 4; }
export function timeline(p: Project): TL {
  const span = noteSpan(p) / p.tempo;
  let intro = 0, lead = 1.2, body = span + 1, outro = 3;
  if (p.template === 'lesson') { intro = 4.5; lead = 1.5; body = Math.max(span + 1, p.footage ? (p.footage.duration - p.footage.start) / p.tempo : 0); outro = 5; }
  if (p.template === 'playalong') { intro = 0; lead = 3; body = span + 1; outro = 2.5; }
  if (p.template === 'quiz') { intro = 0; lead = 0; body = 1.2 + p.quiz.timer + 3.8; outro = 2.5; }
  if (p.template === 'shorts' && p.footage) body = Math.max(body, Math.min(60 - lead - outro, (p.footage.duration - p.footage.start) / p.tempo));
  return { intro, lead, body, outro, total: intro + lead + body + outro };
}
export const footageTime = (p: Project, t: number) => (p.footage ? p.footage.start + Math.max(0, t - timeline(p).intro) * p.tempo : 0);

// ---------- keyboard geometry
const WIDX = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);
const widx = (m: number) => Math.floor(m / 12) * 7 + WIDX[m % 12];
export interface KB { lo: number; hi: number; x: number; y: number; w: number; h: number; ww: number; nWhite: number; }
export function keyRange(p: Project) {
  const ms = p.notes.map((n) => n.midi).concat(p.template === 'quiz' ? p.quiz.highlight : []);
  let lo = ms.length ? Math.min(...ms) : 48, hi = ms.length ? Math.max(...ms) : 72;
  lo -= lo % 12; hi += 11 - (hi % 12); // C .. B
  while (hi - lo + 1 < 24) { if (hi + 1 - 0 <= 108 && (hi - lo) % 24 < 12) hi += 12; else lo -= 12; }
  return { lo, hi };
}
function kbGeo(p: Project, x: number, y: number, w: number, h: number): KB {
  const { lo, hi } = keyRange(p); let nWhite = 0; for (let m = lo; m <= hi; m++) if (!isBlack(m)) nWhite++;
  return { lo, hi, x, y, w, h, ww: w / nWhite, nWhite };
}
function keyX(k: KB, m: number) { // returns [x, width, black]
  if (!isBlack(m)) return [k.x + (widx(m) - widx(k.lo)) * k.ww, k.ww, false] as const;
  const bw = k.ww * 0.62; const cx = k.x + (widx(m - 1) + 1 - widx(k.lo)) * k.ww; return [cx - bw / 2, bw, true] as const;
}

// ---------- background & chrome
function background(c: CanvasRenderingContext2D, W: number, H: number, t: number, b: Brand) {
  c.fillStyle = b.bg; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W * 0.5, H * 0.28, 0, W * 0.5, H * 0.28, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(216,182,106,0.13)'); g.addColorStop(0.55, 'rgba(37,42,48,0.35)'); g.addColorStop(1, 'rgba(9,11,14,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(W * 0.92, H * 0.95, 0, W * 0.92, H * 0.95, Math.max(W, H) * 0.5);
  g2.addColorStop(0, 'rgba(223,120,68,0.10)'); g2.addColorStop(1, 'rgba(223,120,68,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
  c.save(); for (let i = 0; i < 26; i++) { // slow gold dust (deterministic)
    const s = i * 97.13; const x = ((Math.sin(s) * 0.5 + 0.5) * W + t * (6 + (i % 5) * 2)) % W; const y = ((Math.cos(s * 1.7) * 0.5 + 0.5) * H - t * (5 + (i % 4) * 3) + H * 3) % H;
    c.globalAlpha = 0.10 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.8 + i)); c.fillStyle = b.gold; c.beginPath(); c.arc(x, y, 1.4 + (i % 3) * 0.8, 0, 7); c.fill(); } c.restore();
}
function brandBar(c: CanvasRenderingContext2D, W: number, y: number, p: Project, b: Brand, right: string, m = 56) {
  if (logoImg) { const h = 44, w = h * logoImg.width / logoImg.height; c.drawImage(logoImg, m, y - 34, w, h); txt(c, b.name, m + w + 14, y, { size: 30, w: 800, color: b.ivory, ls: 5 }); }
  else { txt(c, b.name, m, y, { size: 30, w: 800, color: b.gold, ls: 7 }); }
  txt(c, right, W - m, y, { size: 22, w: 700, color: b.ivory, align: 'right', ls: 3, alpha: 0.75 });
}
function chip(c: CanvasRenderingContext2D, s: string, x: number, y: number, b: Brand, o: { size?: number; fill?: string; color?: string; align?: 'left' | 'right' | 'center' } = {}) {
  const size = o.size ?? 22; font(c, 800, size); (c as any).letterSpacing = '3px'; const w = c.measureText(s).width + 40; (c as any).letterSpacing = '0px';
  const x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  c.save(); rr(c, x0, y, w, size + 24, (size + 24) / 2); c.fillStyle = o.fill ?? 'rgba(216,182,106,0.14)'; c.fill(); c.strokeStyle = b.gold; c.globalAlpha = 0.6; c.lineWidth = 1.5; c.stroke(); c.restore();
  txt(c, s, x0 + 20, y + size + 6, { size, w: 800, color: o.color ?? b.gold, ls: 3 }); return w;
}

// ---------- mascot
export function mascot(c: CanvasRenderingContext2D, anim: MascotAnim, cx: number, baseY: number, h: number, t: number, alpha = 1) {
  const img = imgs[ANIM_POSE[anim]]; if (!img) return;
  const w = h * img.width / img.height; let rot = 0, dy = 0, sc = 1;
  switch (anim) {
    case 'welcome': rot = Math.sin(t * 2.4) * 0.05; dy = Math.sin(t * 2.4) * 6; break;
    case 'goodbye': rot = Math.sin(t * 3.2) * 0.06; dy = Math.abs(Math.sin(t * 1.6)) * -10; break;
    case 'pointing': rot = -0.03 + Math.sin(t * 1.5) * 0.015; dy = Math.sin(t * 1.5) * 4; break;
    case 'explaining': dy = Math.sin(t * 1.8) * 6; rot = Math.sin(t * 0.9) * 0.02; break;
    case 'thinking': rot = Math.sin(t * 0.9) * 0.05; dy = Math.sin(t * 1.2) * 4; break;
    case 'celebrate': dy = -Math.abs(Math.sin(t * 4.2)) * h * 0.06; sc = 1 + Math.abs(Math.sin(t * 4.2)) * 0.03; rot = Math.sin(t * 4.2) * 0.03; break;
    case 'encourage': sc = 1 + Math.sin(t * 2.6) * 0.025; dy = Math.sin(t * 2.6) * 5; break;
  }
  c.save(); c.globalAlpha *= alpha;
  c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(cx, baseY + 4, w * 0.30 * sc, h * 0.025, 0, 0, 7); c.fill();
  c.translate(cx, baseY + dy); c.rotate(rot); c.scale(sc, sc);
  c.shadowColor = 'rgba(216,182,106,0.35)'; c.shadowBlur = h * 0.08;
  c.drawImage(img, -w / 2, -h, w, h); c.restore();
}

// ---------- piano visualizer
function currentIdx(p: Project, mt: number) { return p.notes.findIndex((n) => mt >= n.time && mt < n.time + n.dur); }
export interface VisOpts { fallH: number; showNames: boolean; showFingers: boolean; secWindow: number; }
function visualizer(c: CanvasRenderingContext2D, p: Project, b: Brand, t: number, tl: TL, k: KB, laneTop: number, o: VisOpts, hl: number[] = []) {
  const laneH = k.y - laneTop; const pps = laneH / o.secWindow;
  const noteT0 = tl.intro + tl.lead + p.offset; const mt = (t - noteT0) * p.tempo; // musical time
  // lane background + subtle octave guides
  c.save(); rr(c, k.x, laneTop, k.w, laneH, 18); c.clip(); c.fillStyle = 'rgba(37,42,48,0.55)'; c.fillRect(k.x, laneTop, k.w, laneH);
  for (let m = k.lo; m <= k.hi; m++) { if (m % 12 === 0 || m % 12 === 5) { const [x] = keyX(k, m); c.fillStyle = 'rgba(243,238,227,0.07)'; c.fillRect(x, laneTop, 1.5, laneH); } }
  const hitY = k.y;
  const gl = c.createLinearGradient(0, hitY - 60, 0, hitY); gl.addColorStop(0, 'rgba(216,182,106,0)'); gl.addColorStop(1, 'rgba(216,182,106,0.20)'); c.fillStyle = gl; c.fillRect(k.x, hitY - 60, k.w, 60);
  p.notes.forEach((n, i) => {
    const start = (n.time / p.tempo) + noteT0, end = ((n.time + n.dur) / p.tempo) + noteT0;
    const yb = hitY - (start - t) * pps * 1; const yt = hitY - (end - t) * pps * 1; // bottom/top in lane coordinates
    if (yb < laneTop - 4 || yt > hitY + 2) return;
    const [x, w, blk] = keyX(k, n.midi); const nw = w * (blk ? 1 : 0.84), nx = x + (w - nw) / 2;
    const top = Math.max(yt, laneTop), bot = Math.min(yb, hitY); const h = Math.max(10, bot - top);
    const active = t >= start && t < end;
    c.save(); rr(c, nx, bot - h, nw, h, Math.min(12, nw / 3));
    const g = c.createLinearGradient(0, bot - h, 0, bot); g.addColorStop(0, active ? '#F1D9A0' : b.gold); g.addColorStop(1, active ? b.gold : '#B8924A');
    c.fillStyle = g; c.shadowColor = active ? b.gold : 'rgba(216,182,106,0.35)'; c.shadowBlur = active ? 28 : 8; c.fill(); c.restore();
    if (h > 34) {
      if (o.showFingers && n.finger) txt(c, String(n.finger), nx + nw / 2, bot - h / 2 + Math.min(14, nw * 0.3), { size: Math.min(34, nw * 0.7), w: 800, color: b.bg, align: 'center' });
      else if (o.showNames && h > 60 && nw > 34) txt(c, noteName(n.midi), nx + nw / 2, bot - 12, { size: Math.min(20, nw * 0.4), w: 700, color: b.bg, align: 'center', alpha: 0.8 });
    }
  });
  c.restore();
  // keyboard
  const act = new Set<number>(); p.notes.forEach((n) => { const s = n.time / p.tempo + noteT0, e = (n.time + n.dur) / p.tempo + noteT0; if (t >= s && t < e) act.add(n.midi); });
  hl.forEach((m) => act.add(m));
  const finOf = (m: number) => p.notes.find((n) => { const s = n.time / p.tempo + noteT0, e = (n.time + n.dur) / p.tempo + noteT0; return n.midi === m && t >= s && t < e; })?.finger;
  const kb = (black: boolean) => { for (let m = k.lo; m <= k.hi; m++) { if (isBlack(m) !== black) continue; const [x, w] = keyX(k, m); const on = act.has(m);
    const kh = black ? k.h * 0.62 : k.h; c.save(); rr(c, x + (black ? 0 : 1.5), k.y, w - (black ? 0 : 3), kh, black ? 6 : 8);
    if (black) { c.fillStyle = on ? b.gold : '#14171B'; c.shadowColor = on ? b.gold : 'transparent'; c.shadowBlur = on ? 26 : 0; } else { c.fillStyle = on ? b.gold : b.ivory; c.shadowColor = on ? b.gold : 'transparent'; c.shadowBlur = on ? 30 : 0; }
    c.fill(); c.restore();
    if (!black && m % 12 === 0) txt(c, noteName(m), x + w / 2, k.y + kh - 14, { size: Math.max(12, k.ww * 0.2), w: 700, color: '#1a1d21', align: 'center', alpha: 0.55 });
    if (on) { const f = finOf(m); const lab = o.showFingers && f ? String(f) : o.showNames ? noteName(m).replace(/\d/, '') : ''; if (lab) txt(c, lab, x + w / 2, k.y + kh * (black ? 0.42 : 0.70), { size: Math.max(16, k.ww * 0.42), w: 800, color: b.bg, align: 'center' }); } } };
  kb(false); kb(true);
  c.save(); c.fillStyle = b.gold; c.globalAlpha = 0.9; c.fillRect(k.x, k.y - 3, k.w, 3); c.restore();
  return { mt, active: currentIdx(p, mt) };
}

// ---------- footage / hand panel
function footageBox(c: CanvasRenderingContext2D, p: Project, b: Brand, t: number, x: number, y: number, w: number, h: number, anim: MascotAnim, label: string) {
  c.save(); rr(c, x, y, w, h, 28); c.clip(); if (!OVERLAY) { c.fillStyle = '#0d0f12'; c.fillRect(x, y, w, h); }
  const f = p.footage;
  if (OVERLAY) { /* transparent window for your footage */ } else if (f && f.video.readyState >= 2 && f.video.videoWidth) {
    const vw = f.video.videoWidth, vh = f.video.videoHeight; const s = f.fit === 'cover' ? Math.max(w / vw, h / vh) : Math.min(w / vw, h / vh);
    c.drawImage(f.video, x + (w - vw * s) / 2, y + (h - vh * s) / 2, vw * s, vh * s);
  } else {
    const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#1a1e23'); g.addColorStop(1, '#0f1215'); c.fillStyle = g; c.fillRect(x, y, w, h);
    mascot(c, anim, x + w * 0.5, y + h - 14, h * 0.78, t);
    txt(c, label, x + w / 2, y + 60, { size: Math.min(34, w / 16), w: 800, color: b.gold, align: 'center', ls: 4 });
  }
  c.restore(); c.save(); rr(c, x, y, w, h, 28); c.strokeStyle = 'rgba(216,182,106,0.55)'; c.lineWidth = 2; c.stroke(); c.restore();
}

function captionBar(c: CanvasRenderingContext2D, p: Project, b: Brand, t: number, tl: TL, cx: number, y: number, maxW: number, size: number) {
  if (!p.burnCaptions || !p.captions.length) return; const ft = (t - tl.intro) * p.tempo + (p.footage ? p.footage.start : 0);
  const q = p.captions.find((q) => ft >= q.t0 && ft < q.t1); if (!q) return;
  const a = clamp((ft - q.t0) / 0.15) * clamp((q.t1 - ft) / 0.15); const ls = wrap(c, q.text, maxW - 80, size, 700); const lh = size * 1.3; const h = ls.length * lh + 30;
  c.save(); c.globalAlpha = a; rr(c, cx - maxW / 2, y - size - 12, maxW, h, 20); c.fillStyle = 'rgba(9,11,14,0.78)'; c.fill();
  ls.forEach((l, i) => txt(c, l, cx, y + i * lh, { size, w: 700, color: b.ivory, align: 'center' })); c.restore();
}

function endCard(c: CanvasRenderingContext2D, p: Project, b: Brand, W: number, H: number, t: number, t0: number, goodbye = true) {
  const a = ease((t - t0) / 0.6); if (a <= 0) return; const lt = t - t0;
  if (!OVERLAY) { c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(9,11,14,0.92)'; c.fillRect(0, 0, W, H); c.restore(); }
  c.save(); c.globalAlpha = a; const v = H > W; const tx = v ? W / 2 : W * 0.64;
  if (v) mascot(c, goodbye ? 'goodbye' : 'celebrate', W / 2, H * 0.50, H * 0.30, lt); else mascot(c, goodbye ? 'goodbye' : 'celebrate', W * 0.27, H * 0.90, H * 0.78, lt);
  const y0 = v ? H * 0.585 : H * 0.34;
  txt(c, b.name, tx, y0, { size: v ? 84 : 78, w: 800, color: b.gold, align: 'center', ls: 14 });
  txt(c, b.tagline, tx, y0 + (v ? 66 : 70), { size: v ? 44 : 40, w: 800, color: b.ivory, align: 'center', ls: 6 });
  txt(c, `By ${b.creator}`, tx, y0 + (v ? 118 : 124), { size: v ? 30 : 28, w: 500, color: b.ivory, align: 'center', alpha: 0.75, ls: 3 });
  const a2 = ease((lt - 0.5) / 0.5); c.globalAlpha = a * a2;
  if (v) { para(c, 'Follow for more one-hand piano lessons', W / 2, H * 0.74, W - 200, 36, { color: b.ivory, align: 'center', w: 600, max: 2 }); if (p.nextLesson) para(c, p.nextLesson, W / 2, H * 0.80, W - 200, 30, { color: b.gold, align: 'center', w: 700, max: 2 }); }
  else { txt(c, 'Practice this for five minutes a day.', tx, y0 + 230, { size: 34, w: 600, color: b.ivory, align: 'center' }); if (p.nextLesson) txt(c, p.nextLesson, tx, y0 + 285, { size: 30, w: 700, color: b.gold, align: 'center' }); }
  c.restore();
}

// ---------- templates
function drawShorts(c: CanvasRenderingContext2D, p: Project, b: Brand, W: number, H: number, t: number, tl: TL) {
  brandBar(c, W, 86, p, b, `LESSON ${String(p.lessonNo).padStart(2, '0')}`);
  const hookA = ease(t / 0.6);
  c.save(); c.globalAlpha = hookA; c.translate(0, (1 - hookA) * 30);
  const hl = wrap(c, p.hook.toUpperCase(), W - 120, 76, 800).slice(0, 2); hl.forEach((l, i) => txt(c, l, 60, 190 + i * 88, { size: 76, w: 800, color: b.ivory, ls: -1 }));
  c.fillStyle = b.gold; c.fillRect(60, 190 + hl.length * 88 - 40, 120 * hookA, 6); c.restore();
  footageBox(c, p, b, t, 40, 380, W - 80, 620, 'explaining', p.title.toUpperCase());
  if (p.showMascot && p.footage) mascot(c, 'welcome', W - 150, 1000, 260, t, ease((t - 0.2) / 0.5) * (1 - ease((t - 3.2) / 0.5)));
  chip(c, `${p.hand} · ${p.title.toUpperCase()}`.slice(0, 44), 40, 1020, b, { size: 20 });
  const kb = new Array(1).fill(0).map(() => kbGeo(p, 40, 1450, W - 80, 230))[0];
  visualizer(c, p, b, t, tl, kb, 1100, { fallH: 350, showNames: p.showNames, showFingers: p.showFingers, secWindow: 2.6 });
  captionBar(c, p, b, t, tl, W / 2, 1755, W - 80, 40);
  endCard(c, p, b, W, H, t, tl.total - tl.outro);
}

function drawLesson(c: CanvasRenderingContext2D, p: Project, b: Brand, W: number, H: number, t: number, tl: TL) {
  const bt = t - tl.intro;
  if (t < tl.intro + 0.5) { // intro
    const a = 1 - ease((t - tl.intro) / 0.5); c.save(); c.globalAlpha = a;
    mascot(c, 'welcome', 480, 960, 760, t);
    txt(c, b.name, 960, 300, { size: 34, w: 800, color: b.gold, ls: 12, alpha: ease((t - 0.2) / 0.6) });
    txt(c, `LESSON ${String(p.lessonNo).padStart(2, '0')}`, 960, 420, { size: 40, w: 800, color: b.orange, ls: 10, alpha: ease((t - 0.5) / 0.6) });
    c.save(); c.globalAlpha *= ease((t - 0.8) / 0.7); c.translate(0, (1 - ease((t - 0.8) / 0.7)) * 24); const ls = wrap(c, p.title, 860, 88, 800).slice(0, 3);
    ls.forEach((l, i) => txt(c, l, 960, 520 + i * 100, { size: 88, w: 800, color: b.ivory, ls: -1 })); c.restore();
    c.fillStyle = b.gold; c.fillRect(960, 500 + ls.length * 100, 160 * ease((t - 1.4) / 0.6), 5);
    txt(c, b.promise, 960, 560 + ls.length * 100, { size: 34, w: 500, color: b.ivory, alpha: 0.8 * ease((t - 1.6) / 0.6) });
    txt(c, `${b.tagline}  ·  By ${b.creator}`, 960, 1000, { size: 24, w: 700, color: b.gold, ls: 4, alpha: ease((t - 2.2) / 0.6) });
    c.restore(); if (t < tl.intro) return;
  }
  const A = ease((t - tl.intro) / 0.6);
  c.save(); c.globalAlpha = A;
  brandBar(c, W, 62, p, b, `LESSON ${String(p.lessonNo).padStart(2, '0')}  ·  ${p.title.toUpperCase()}`.slice(0, 60), 60);
  footageBox(c, p, b, t, 60, 100, 1100, 520, 'pointing', p.title.toUpperCase());
  if (p.showMascot && p.footage) mascot(c, 'pointing', 1090, 620, 200, t);
  // right panel
  const px = 1210, py = 100, pw = 650, ph = 520; rr(c, px, py, pw, ph, 28); c.fillStyle = 'rgba(37,42,48,0.72)'; c.fill(); c.strokeStyle = 'rgba(216,182,106,0.25)'; c.lineWidth = 1.5; c.stroke();
  const panel = p.panels.find((q) => bt >= q.from && bt < q.to) || p.panels[p.panels.length - 1];
  if (panel) { const pa = ease((bt - panel.from) / 0.5); c.save(); c.globalAlpha *= pa; c.translate((1 - pa) * 30, 0);
    chip(c, panel.kind === 'practice' ? 'PRACTICE' : 'EXPLAIN', px + 36, py + 30, b, { size: 18, fill: panel.kind === 'practice' ? 'rgba(223,120,68,0.2)' : undefined, color: panel.kind === 'practice' ? b.orange : b.gold });
    para(c, panel.title, px + 36, py + 130, pw - 72, 40, { w: 800, color: b.ivory, max: 2 }); para(c, panel.body, px + 36, py + 190, pw - 72, 28, { w: 500, color: b.ivory, alpha: 0.85, lh: 40, max: 5 }); c.restore(); }
  // finger positioning
  const mt = (t - (tl.intro + tl.lead + p.offset)) * p.tempo; const ci = currentIdx(p, mt); const cur = ci >= 0 ? p.notes[ci] : undefined;
  const left = p.hand === 'LEFT HAND'; const order = left ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5]; const fy = py + ph - 120;
  txt(c, 'FINGERING', px + 36, fy - 36, { size: 18, w: 800, color: b.gold, ls: 4 });
  order.forEach((f, i) => { const cx = px + 36 + 40 + i * 84, on = cur?.finger === f; c.save(); c.beginPath(); c.arc(cx, fy + 20, 32, 0, 7); c.fillStyle = on ? b.gold : 'rgba(243,238,227,0.08)'; c.shadowColor = on ? b.gold : 'transparent'; c.shadowBlur = on ? 26 : 0; c.fill(); c.restore();
    txt(c, String(f), cx, fy + 32, { size: 30, w: 800, color: on ? b.bg : b.ivory, align: 'center', alpha: on ? 1 : 0.7 }); });
  if (cur) txt(c, `${noteName(cur.midi)}${cur.finger ? '  ·  finger ' + cur.finger : ''}`, px + pw - 36, fy + 32, { size: 34, w: 800, color: b.gold, align: 'right' });
  else txt(c, p.hand, px + pw - 36, fy + 32, { size: 22, w: 800, color: b.ivory, align: 'right', ls: 3, alpha: 0.6 });
  const k = kbGeo(p, 60, 890, W - 120, 140);
  visualizer(c, p, b, t, tl, k, 650, { fallH: 190, showNames: p.showNames, showFingers: p.showFingers, secWindow: 2.4 });
  // progress
  const prog = clamp(bt / (tl.total - tl.intro - tl.outro)); c.fillStyle = 'rgba(243,238,227,0.12)'; rr(c, 60, 1056, W - 120, 8, 4); c.fill(); c.fillStyle = b.gold; rr(c, 60, 1056, (W - 120) * prog, 8, 4); c.fill();
  p.panels.forEach((q) => { const x = 60 + (W - 120) * clamp(q.from / (tl.total - tl.intro - tl.outro)); c.fillStyle = q.kind === 'practice' ? b.orange : b.ivory; c.fillRect(x - 1.5, 1050, 3, 20); });
  captionBar(c, p, b, t, tl, 610, 595, 1000, 30);
  c.restore();
  endCard(c, p, b, W, H, t, tl.total - tl.outro);
}

function drawPlayalong(c: CanvasRenderingContext2D, p: Project, b: Brand, W: number, H: number, t: number, tl: TL) {
  const v = H > W; const m = v ? 40 : 60;
  brandBar(c, W, v ? 86 : 64, p, b, 'PLAY ALONG', m);
  txt(c, p.title.toUpperCase(), m, v ? 170 : 130, { size: v ? 54 : 46, w: 800, color: b.ivory });
  const pct = Math.round(p.tempo * 100); let x = m; x += chip(c, `${p.hand}`, x, v ? 200 : 156, b, { size: 20 }) + 14;
  chip(c, `TEMPO ${pct}%${pct < 100 ? ' · SLOW PRACTICE' : ' · NORMAL TEMPO'}`, x, v ? 200 : 156, b, { size: 20, fill: pct < 100 ? 'rgba(223,120,68,0.18)' : undefined, color: pct < 100 ? b.orange : b.gold });
  const kh = v ? 260 : 190; const k = kbGeo(p, m, H - kh - (v ? 140 : 70), W - 2 * m, kh);
  visualizer(c, p, b, t, tl, k, v ? 330 : 240, { fallH: 0, showNames: p.showNames, showFingers: p.showFingers, secWindow: v ? 3.2 : 2.8 });
  if (p.showMascot) mascot(c, t < tl.lead ? 'welcome' : 'encourage', W - (v ? 130 : 170), v ? 300 : 220, v ? 190 : 150, t);
  if (t < tl.lead) { const n = Math.ceil(tl.lead - t); const f = 1 - ((tl.lead - t) % 1); c.save(); c.globalAlpha = 1 - f * 0.6; txt(c, String(n), W / 2, (v ? 330 : 240) + (k.y - (v ? 330 : 240)) / 2 + 70, { size: 220 * (1 + f * 0.2), w: 800, color: b.gold, align: 'center' }); c.restore(); }
  const bt = t - tl.lead; if (bt > 0) { const prog = clamp(bt / (tl.body)); c.fillStyle = 'rgba(243,238,227,0.12)'; rr(c, m, H - 40, W - 2 * m, 8, 4); c.fill(); c.fillStyle = b.gold; rr(c, m, H - 40, (W - 2 * m) * prog, 8, 4); c.fill(); }
  endCard(c, p, b, W, H, t, tl.total - tl.outro, false);
}

function drawQuiz(c: CanvasRenderingContext2D, p: Project, b: Brand, W: number, H: number, t: number, tl: TL) {
  const v = H > W, q = p.quiz, m = v ? 50 : 80; const tReveal = 1.2 + q.timer; const revealed = t >= tReveal;
  brandBar(c, W, v ? 86 : 64, p, b, 'PIANOVA QUIZ', m);
  chip(c, q.kind.toUpperCase(), m, v ? 150 : 110, b, { size: 20 });
  const qa = ease(t / 0.6); c.save(); c.globalAlpha = qa; c.translate(0, (1 - qa) * 24);
  const qs = v ? 62 : 54; const hq = para(c, q.question, m, v ? 290 : 230, W - 2 * m - (v ? 150 : 280), qs, { w: 800, color: b.ivory, lh: qs * 1.2, max: 4 }); c.restore();
  // timer ring/bar
  const tp = clamp((t - 1.2) / q.timer); const remain = Math.max(0, Math.ceil(q.timer - (t - 1.2)));
  const tx = v ? W - m - 70 : W - m - 90, ty = v ? 200 : 170; c.save(); c.lineWidth = 12; c.strokeStyle = 'rgba(243,238,227,0.12)'; c.beginPath(); c.arc(tx, ty, 52, 0, 7); c.stroke();
  c.strokeStyle = tp > 0.75 ? b.orange : b.gold; c.lineCap = 'round'; c.beginPath(); c.arc(tx, ty, 52, -Math.PI / 2, -Math.PI / 2 + (1 - tp) * Math.PI * 2); if (t >= 1.2 && !revealed) c.stroke(); c.restore();
  txt(c, revealed ? '✓' : t < 1.2 ? String(q.timer) : String(remain), tx, ty + 18, { size: 50, w: 800, color: revealed ? b.gold : b.ivory, align: 'center' });
  // answers
  const top = v ? 290 + hq + 30 : 230 + hq + 40; const kh = v ? 220 : 170; const kTop = H - kh - (v ? 120 : 60); const avail = kTop - top - 200 + 100; const cols = v ? 1 : 2; const rows = Math.ceil(q.answers.length / cols);
  const gap = 24, ah = Math.min(v ? 170 : 110, (kTop - top - 120 - gap * (rows - 1)) / rows), aw = (W - 2 * m - gap * (cols - 1)) / cols;
  q.answers.forEach((a, i) => { const col = i % cols, row = Math.floor(i / cols); const x = m + col * (aw + gap), y = top + row * (ah + gap); const ap = ease((t - 0.5 - i * 0.12) / 0.5);
    c.save(); c.globalAlpha = ap * (revealed && i !== q.correct ? 0.35 : 1); c.translate((1 - ap) * -40, 0);
    const good = revealed && i === q.correct; rr(c, x, y, aw, ah, 24); c.fillStyle = good ? b.gold : 'rgba(37,42,48,0.9)'; if (good) { c.shadowColor = b.gold; c.shadowBlur = 36; } c.fill(); c.shadowBlur = 0; c.strokeStyle = good ? b.gold : 'rgba(216,182,106,0.35)'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(x + 54, y + ah / 2, 28, 0, 7); c.fillStyle = good ? b.bg : 'rgba(216,182,106,0.18)'; c.fill(); txt(c, 'ABCD'[i], x + 54, y + ah / 2 + 10, { size: 28, w: 800, color: good ? b.gold : b.gold, align: 'center' });
    txt(c, a, x + 104, y + ah / 2 + 11, { size: v ? 40 : 36, w: 700, color: good ? b.bg : b.ivory }); c.restore(); });
  const k = kbGeo(p, m, kTop, W - 2 * m, kh); const hlN = t > 0.8 ? q.highlight : [];
  visualizer(c, { ...p, notes: [] }, b, t, tl, k, kTop - 8, { fallH: 0, showNames: true, showFingers: false, secWindow: 1 }, hlN);
  if (revealed) { const ra = ease((t - tReveal) / 0.5); c.save(); c.globalAlpha = ra; rr(c, m, kTop - 190, W - 2 * m - (v ? 0 : 0), 150, 24); c.fillStyle = 'rgba(9,11,14,0.92)'; c.fill(); c.strokeStyle = b.gold; c.lineWidth = 2; c.stroke();
    para(c, q.explanation, m + 30, kTop - 190 + 52, W - 2 * m - 60 - 150, v ? 30 : 28, { w: 600, color: b.ivory, max: 3, lh: 40 }); c.restore();
    mascot(c, 'celebrate', W - m - 70, kTop - 30, v ? 200 : 170, t - tReveal, ra); }
  else if (p.showMascot) mascot(c, 'thinking', W - m - 70, kTop - 20, v ? 190 : 160, t);
  endCard(c, p, b, W, H, t, tl.total - tl.outro);
}

// ---------- public
export function draw(c: CanvasRenderingContext2D, p: Project, b: Brand, t: number, opt: { overlay?: boolean } = {}) {
  const [W, H] = sizeFor(p); const tl = timeline(p); t = clamp(t, 0, tl.total);
  c.save(); c.clearRect(0, 0, W, H);
  if (!opt.overlay) background(c, W, H, t, b);
  OVERLAY = !!opt.overlay;
  ({ shorts: drawShorts, lesson: drawLesson, playalong: drawPlayalong, quiz: drawQuiz } as const)[p.template](c, p, b, W, H, t, tl);
  c.restore();
}
