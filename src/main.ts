import '@fontsource/manrope/400.css'; import '@fontsource/manrope/500.css'; import '@fontsource/manrope/700.css'; import '@fontsource/manrope/800.css';
import './style.css';
import { Project, Brand, Note, TemplateId, MascotAnim, noteName, Panel } from './types';
import { demoProject, defaultBrand, demoNotes, demoCaptions, demoPanels } from './demo';
import { draw, sizeFor, timeline, footageTime, loadAssets, loadImage, imgs, setLogo, mascot, POSES, ANIM_POSE, FPS } from './render';
import { parseMidi, normalize, applyFingering, ParsedMidi } from './midi';
import { parseSRT, toSRT } from './srt';
import { exportVideo, capabilities, ExportResult } from './export';

const BASE = import.meta.env.BASE_URL;
let P: Project = demoProject();
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };
let B: Brand = { ...defaultBrand, ...(() => { try { return JSON.parse(store.get('pianova.brand') || '{}'); } catch { return {}; } })() };
let parsed: ParsedMidi | null = null;
let view = 'dashboard'; let step = 0; const results: ExportResult[] = []; let caps: any = null;
const T = { t: 0, playing: false, last: 0 };
const $ = <E extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as E;
function h(tag: string, attrs: Record<string, any> = {}, ...kids: any[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const NAV = ['Dashboard', 'Create Video', 'Shorts Templates', 'Full Lesson Templates', 'Piano Visualizer', 'Mascot Library', 'Brand Settings', 'Export Center'];
const STEPS = ['Template', 'Upload Video', 'Upload MIDI', 'Edit Lesson', 'Preview', 'Export'];
const total = () => timeline(P).total;

// ---------- preview (one persistent canvas moved between views)
const cv = document.createElement('canvas'); const cx = cv.getContext('2d')!; const pvWrap = h('div', { class: 'pv' });
const scrub = h('input', { type: 'range', min: 0, max: 1000, value: 0 }) as HTMLInputElement; const timeLbl = h('span', { class: 'mono' }, '0:00 / 0:00');
const playBtn = h('button', { class: 'btn sm' }, 'Play');
pvWrap.append(cv, h('div', { class: 'pvbar' }, playBtn, scrub, timeLbl));
const audioEl = new Audio(); audioEl.preload = 'auto';
function fmt(s: number) { return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }
function syncMedia() {
  const f = P.footage, tl = timeline(P);
  if (f) { f.video.muted = !!P.audio || !T.playing; f.video.playbackRate = P.tempo; const target = footageTime(P, T.t);
    if (T.t < tl.intro || T.t > tl.total - tl.outro) { if (!f.video.paused) f.video.pause(); }
    else if (T.playing) { if (f.video.paused) f.video.play().catch(() => {}); if (Math.abs(f.video.currentTime - target) > 0.25) f.video.currentTime = target; }
    else if (Math.abs(f.video.currentTime - target) > 0.03) f.video.currentTime = target; }
  if (P.audio) { const when = tl.intro + tl.lead + P.offset; audioEl.playbackRate = P.tempo; if (T.playing && T.t >= when) { if (audioEl.paused) { audioEl.currentTime = (T.t - when) * 1; audioEl.play().catch(() => {}); } } else if (!audioEl.paused) audioEl.pause(); }
}
function paintPreview() {
  const [W, H] = sizeFor(P); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  draw(cx, P, B, T.t); const tt = total(); timeLbl.textContent = `${fmt(T.t)} / ${fmt(tt)}`; scrub.value = String(Math.round(T.t / tt * 1000));
}
function loop(now: number) {
  if (T.playing) { const dt = (now - T.last) / 1000; T.t += dt; if (T.t >= total()) { T.t = 0; T.playing = false; playBtn.textContent = 'Play'; syncMedia(); } syncMedia(); }
  T.last = now; paintPreview(); requestAnimationFrame(loop);
}
playBtn.addEventListener('click', () => { T.playing = !T.playing; playBtn.textContent = T.playing ? 'Pause' : 'Play'; T.last = performance.now(); syncMedia(); });
scrub.addEventListener('input', () => { T.t = (+scrub.value / 1000) * total(); syncMedia(); });
const attachPreview = (parent: HTMLElement) => { parent.append(pvWrap); };
function resetPlayback() { T.t = 0; T.playing = false; playBtn.textContent = 'Play'; syncMedia(); }

// ---------- generic controls
const field = (label: string, el: HTMLElement) => h('div', {}, h('label', {}, label), el);
const num = (v: number, set: (n: number) => void, o: { min?: number; max?: number; step?: number } = {}) => h('input', { type: 'number', value: v, min: o.min, max: o.max, step: o.step ?? 1, oninput: (e: any) => { const n = parseFloat(e.target.value); if (!isNaN(n)) set(n); } });
const text = (v: string, set: (s: string) => void) => h('input', { type: 'text', value: v, oninput: (e: any) => set(e.target.value) });
const check = (label: string, v: boolean, set: (b: boolean) => void) => h('label', { style: 'display:flex;gap:8px;align-items:center;margin:8px 0;text-transform:none;letter-spacing:0;font-size:13px' }, h('input', { type: 'checkbox', checked: v, onchange: (e: any) => set(e.target.checked) }), label);
function upload(label: string, accept: string, onFile: (f: File) => void | Promise<void>, hint = '') {
  const inp = h('input', { type: 'file', accept, style: 'display:none', onchange: async (e: any) => { const f = e.target.files[0]; if (f) await onFile(f); } }) as HTMLInputElement;
  return h('div', { class: 'drop', onclick: () => inp.click(), ondragover: (e: any) => e.preventDefault(), ondrop: async (e: any) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) await onFile(f); } }, inp, h('b', {}, label), h('div', { class: 'note' }, hint || accept));
}
const msg = (cls: string, s: string) => h('div', { class: cls }, s);

// ---------- actions
async function setFootage(f: File) {
  const url = URL.createObjectURL(f); const v = document.createElement('video'); v.src = url; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous';
  await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error('This browser cannot read that video. Use H.264 MP4 or MOV.')); }).catch((e) => { alert(e.message); throw e; });
  if (P.footage) URL.revokeObjectURL(P.footage.url);
  P.footage = { video: v, url, name: f.name, start: 0, fit: v.videoHeight > v.videoWidth ? 'cover' : 'cover', duration: v.duration, file: f };
  resetPlayback(); render();
}
async function setAudio(f: File) { P.audio = { name: f.name, file: f, url: URL.createObjectURL(f) }; audioEl.src = P.audio.url; resetPlayback(); render(); }
function useTrack(i: number) { if (!parsed) return; P.track = i; P.notes = normalize(parsed.tracks[i].notes); P.trackNames = parsed.tracks.map((t) => t.name); P.nTracks = parsed.tracks.length; resetPlayback(); }
async function loadMidiFile(f: File | { buf: ArrayBuffer; name: string }) {
  const buf = f instanceof File ? await f.arrayBuffer() : f.buf; const name = f instanceof File ? f.name : f.name;
  try { parsed = await parseMidi(buf, name); P.midiName = name; useTrack(0); P.panels = P.panels; render(); } catch (e: any) { alert('MIDI error: ' + e.message); }
}
async function loadSample() {
  const buf = await (await fetch(BASE + 'samples/pianova-c-position-left-hand.mid')).arrayBuffer(); await loadMidiFile({ buf, name: 'pianova-c-position-left-hand.mid' });
  const js = await (await fetch(BASE + 'samples/pianova-c-position-left-hand.fingering.json')).json(); applyFingering(P.notes, js); render();
}
function applyPreset(t: TemplateId, format: 'vertical' | 'horizontal', extra: Partial<Project> = {}) { P.template = t; P.format = format; Object.assign(P, extra); resetPlayback(); }
const noteToMidi = (s: string) => { const m = s.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/); if (!m) return NaN; const base: any = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }; return (parseInt(m[3]) + 1) * 12 + base[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };

// ---------- views
function stepper() { return h('div', { class: 'steps' }, STEPS.map((s, i) => h('button', { class: i === step ? 'on' : '', onclick: () => { step = i; render(); } }, h('span', {}, i + 1), s))); }
const tplCard = (id: TemplateId, title: string, desc: string, sub: string, fmtv: 'vertical' | 'horizontal', thumb: HTMLCanvasElement) => h('div', { class: 'card tcard' + (P.template === id ? ' on' : ''), onclick: () => { applyPreset(id, fmtv); render(); } }, thumb, h('b', {}, title), h('div', { class: 'note' }, desc), h('div', { style: 'margin-top:8px' }, h('span', { class: 'tag' }, sub)));
function thumbFor(id: TemplateId, format: 'vertical' | 'horizontal', t: number): HTMLCanvasElement {
  const q: Project = { ...P, template: id, format, footage: undefined, notes: P.notes.length ? P.notes : demoNotes() }; const [W, H] = sizeFor(q); const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')!, q, B, t); c.style.aspectRatio = `${W}/${H}`; return c;
}
function viewDashboard() {
  const hero = h('div', { class: 'hero' }, h('div', {}, h('div', { class: 'big' }, 'PIANOVA MOTION STUDIO'), h('h1', {}, 'One-hand piano videos, built for you.'), h('p', { class: 'sub' }, 'Upload your footage and a MIDI file, edit the lesson, preview it and export a YouTube-ready MP4 — all inside your browser, at zero cost.'),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { view = 'create'; step = 0; render(); } }, 'Create a video'), h('button', { class: 'btn ghost', onclick: () => { view = 'create'; step = 4; render(); } }, 'Open the demo'))), (() => { const c = document.createElement('canvas'); c.width = 600; c.height = 600; const x = c.getContext('2d')!; const t0 = performance.now(); const f = () => { if (!c.isConnected) return; x.clearRect(0, 0, 600, 600); mascot(x, 'welcome', 300, 580, 540, (performance.now() - t0) / 1000); requestAnimationFrame(f); }; requestAnimationFrame(f); return c; })());
  const flow = h('div', { class: 'grid g3' }, STEPS.map((s, i) => h('div', { class: 'card tcard', onclick: () => { view = 'create'; step = i; render(); } }, h('span', { class: 'tag' }, 'STEP ' + (i + 1)), h('h2', { style: 'margin-top:10px' }, s), h('div', { class: 'note' }, ['Pick Shorts, Full Lesson, Play Along or Quiz.', 'MP4 / MOV footage and optional WAV / MP3 audio.', 'MIDI, track and finger numbers you control.', 'Title, hook, panels, captions and quiz.', 'Play, scrub, tempo and sync offset.', 'Render a real MP4 in your browser.'][i]))));
  const sys = h('div', { class: 'card' }, h('h3', {}, 'This browser'), caps ? h('div', {}, h('span', { class: 'tag ' + (caps.webcodecs ? 'ok' : 'no') }, 'WebCodecs ' + (caps.webcodecs ? 'yes' : 'no')), h('span', { class: 'tag ' + (caps.h264 ? 'ok' : 'no') }, 'H.264 export ' + (caps.h264 ? 'yes' : 'no')), h('span', { class: 'tag ' + (caps.vp9 ? 'ok' : 'no') }, 'VP9 / transparent ' + (caps.vp9 ? 'yes' : 'no')), h('span', { class: 'tag ' + (caps.aac ? 'ok' : 'no') }, 'AAC audio ' + (caps.aac ? 'yes' : 'no')), !caps.h264 ? msg('warn', 'This browser cannot encode H.264. Use desktop Chrome or Edge for MP4 H.264; otherwise the export falls back to VP9.') : null) : 'Checking…');
  const free = h('div', { class: 'card' }, h('h3', {}, 'Free vs paid'), h('div', { class: 'note' }, 'Everything here is free: no account, no API key, no server. Your files never leave your computer. Optional extras: a Remotion cloud renderer (Lambda / Cloud Run) would cost money and is not used.'));
  return h('div', {}, hero, h('h2', {}, 'Your workflow'), flow, h('div', { class: 'grid g2', style: 'margin-top:16px' }, sys, free));
}
function stepTemplate() {
  return h('div', { class: 'grid g2' }, tplCard('shorts', 'A · Shorts', 'Hook, footage, keyboard, captions, mascot, branded end.', '1080×1920 · 15–60 s', 'vertical', thumbFor('shorts', 'vertical', 5)),
    tplCard('lesson', 'B · Full Lesson', 'Intro, footage, finger positioning, panels, progress, outro.', '1920×1080 · 5–12 min', 'horizontal', thumbFor('lesson', 'horizontal', 10)),
    tplCard('playalong', 'C · Play Along', 'Falling MIDI notes, slow or normal tempo, finger numbers.', 'Vertical or horizontal', P.format, thumbFor('playalong', P.format, 6)),
    tplCard('quiz', 'D · PIANOVA Quiz', 'Question, answers, timer, reveal and explanation.', 'Vertical or horizontal', P.format, thumbFor('quiz', P.format, 4)),
    (P.template === 'playalong' || P.template === 'quiz') ? field('Format for this template', h('select', { onchange: (e: any) => { P.format = e.target.value; resetPlayback(); render(); } }, ['vertical', 'horizontal'].map((f) => h('option', { value: f, selected: P.format === f }, f === 'vertical' ? 'Vertical 1080×1920' : 'Horizontal 1920×1080')))) : null);
}
function stepFootage() {
  const f = P.footage;
  return h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'Piano footage'), upload('Drop your MP4 / MOV here or click', '.mp4,.mov,video/mp4,video/quicktime', setFootage, 'Your original performance. The mascot never replaces your real playing.'),
    f ? h('div', {}, msg('good', `${f.name} · ${f.video.videoWidth}×${f.video.videoHeight} · ${f.duration.toFixed(1)} s`), field('Start the footage at (seconds)', num(f.start, (n) => { f.start = Math.max(0, n); }, { step: 0.1, min: 0 })), field('Fit', h('select', { onchange: (e: any) => { f.fit = e.target.value; } }, ['cover', 'contain'].map((o) => h('option', { value: o, selected: f.fit === o }, o === 'cover' ? 'Fill frame (crop)' : 'Fit inside (no crop)')))), h('button', { class: 'btn ghost sm', onclick: () => { P.footage = undefined; render(); } }, 'Remove footage')) : msg('warn', 'No footage yet. The preview uses the mascot as a placeholder presenter. Add real footage for the final video.')),
    h('div', { class: 'card' }, h('h3', {}, 'Audio (optional)'), upload('WAV or MP3 recording', '.wav,.mp3,audio/*', setAudio, 'If empty, the audio inside your footage is used.'), P.audio ? msg('good', 'Audio: ' + P.audio.name + ' — it starts with the first note (shift with Sync offset).') : null),
    h('div', { class: 'card' }, h('h3', {}, 'Captions (SRT)'), upload('Upload .srt subtitles', '.srt,text/plain', async (f) => { P.captions = parseSRT(await f.text()); render(); }, `${P.captions.length} caption lines loaded`)));
}
function stepMidi() {
  const withF = P.notes.filter((n) => n.finger).length;
  return h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'MIDI file'), upload('Upload a .mid / .midi file', '.mid,.midi,audio/midi', loadMidiFile, 'One-hand exercise. Pitches are never changed or invented.'),
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn ghost sm', onclick: loadSample }, 'Load sample MIDI + fingering'), h('button', { class: 'btn ghost sm', onclick: () => { parsed = null; P.notes = demoNotes(); P.midiName = 'Built-in demo exercise'; P.trackNames = ['Demo exercise (17 notes)']; P.nTracks = 1; P.track = 0; resetPlayback(); render(); } }, 'Use built-in demo')),
    msg('good', `${P.midiName}: ${P.notes.length} notes · ${withF} with finger numbers`)),
    P.nTracks > 1 ? h('div', { class: 'card' }, h('h3', {}, 'Choose the track (one hand only)'), h('select', { onchange: (e: any) => { useTrack(+e.target.value); render(); } }, P.trackNames.map((n, i) => h('option', { value: i, selected: i === P.track }, n))), msg('warn', 'Only one track is shown, so the video stays one-hand. Switching track clears finger numbers.')) : null,
    h('div', { class: 'card' }, h('h3', {}, 'Hand and fingering'), field('Which hand plays this exercise?', h('select', { onchange: (e: any) => { P.hand = e.target.value; } }, ['LEFT HAND', 'RIGHT HAND'].map((o) => h('option', { value: o, selected: P.hand === o }, o)))),
      h('div', { class: 'note', style: 'margin:10px 0' }, 'Finger numbers are never guessed. Set each one yourself in the Piano Visualizer table, or import a fingering file written by you.'),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { view = 'visualizer'; render(); } }, 'Edit finger numbers'), upload('Import fingering .json', '.json', async (f) => { const n = applyFingering(P.notes, JSON.parse(await f.text())); alert(`${n} finger numbers applied`); render(); }, '{"fingers":[5,4,3,...]}'))));
}
function panelsEditor() {
  const body = h('tbody'); const redraw = () => { body.innerHTML = ''; P.panels.forEach((q, i) => body.append(h('tr', {}, h('td', {}, num(q.from, (n) => (q.from = n), { step: 0.5 })), h('td', {}, num(q.to, (n) => (q.to = n), { step: 0.5 })), h('td', {}, text(q.title, (s) => (q.title = s))), h('td', {}, text(q.body, (s) => (q.body = s))), h('td', {}, h('select', { onchange: (e: any) => (q.kind = e.target.value) }, ['info', 'practice'].map((k) => h('option', { value: k, selected: (q.kind || 'info') === k }, k)))), h('td', {}, h('button', { class: 'btn ghost sm', onclick: () => { P.panels.splice(i, 1); redraw(); } }, 'x'))))); };
  redraw(); return h('div', { class: 'card' }, h('h3', {}, 'Explanation panels (Full Lesson)'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['From s', 'To s', 'Title', 'Text', 'Type', ''].map((x) => h('th', {}, x)))), body)), h('button', { class: 'btn ghost sm', style: 'margin-top:8px', onclick: () => { const l = P.panels[P.panels.length - 1]; P.panels.push({ from: l ? l.to : 0, to: (l ? l.to : 0) + 5, title: 'New panel', body: 'Explain the idea in one or two sentences.' }); render(); } }, 'Add panel'));
}
function quizEditor() {
  const q = P.quiz;
  return h('div', { class: 'card' }, h('h3', {}, 'Quiz'), field('Type label', text(q.kind, (s) => (q.kind = s))), field('Question', h('textarea', { oninput: (e: any) => (q.question = e.target.value) }, q.question)),
    ...q.answers.map((a, i) => h('div', { class: 'row' }, h('input', { type: 'radio', name: 'cor', checked: q.correct === i, onchange: () => (q.correct = i) }), h('span', {}, 'ABCD'[i]), h('div', { class: 'grow' }, text(a, (s) => (q.answers[i] = s))))),
    h('div', { class: 'note' }, 'Select the radio button next to the correct answer.'), field('Timer (seconds)', num(q.timer, (n) => (q.timer = Math.max(2, n)), { min: 2, max: 30 })),
    field('Notes to light on the keyboard (e.g. D3, F3)', text(q.highlight.map(noteName).join(', '), (s) => { q.highlight = s.split(',').map(noteToMidi).filter((n) => !isNaN(n)); })), field('Explanation shown with the final answer', h('textarea', { oninput: (e: any) => (q.explanation = e.target.value) }, q.explanation)));
}
function stepEdit() {
  const capTxt = h('textarea', { style: 'min-height:120px' }, toSRT(P.captions)) as HTMLTextAreaElement;
  return h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'Lesson details'), field('Lesson title', text(P.title, (s) => (P.title = s))), field('Lesson number', num(P.lessonNo, (n) => (P.lessonNo = n), { min: 1 })), field('Hook (first seconds of a Short)', text(P.hook, (s) => (P.hook = s))), field('Next lesson (end card)', text(P.nextLesson, (s) => (P.nextLesson = s))),
    check('Show finger numbers', P.showFingers, (v) => (P.showFingers = v)), check('Show note names', P.showNames, (v) => (P.showNames = v)), check('Show mascot', P.showMascot, (v) => (P.showMascot = v)), check('Burn captions into the video', P.burnCaptions, (v) => (P.burnCaptions = v))),
    P.template === 'lesson' ? panelsEditor() : null, P.template === 'quiz' ? quizEditor() : null,
    h('div', { class: 'card' }, h('h3', {}, 'Captions (SRT text)'), capTxt, h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn sm', onclick: () => { P.captions = parseSRT(capTxt.value); alert(`${P.captions.length} captions applied`); } }, 'Apply captions'), h('button', { class: 'btn ghost sm', onclick: () => download(new Blob([toSRT(P.captions)], { type: 'text/plain' }), 'pianova-captions.srt') }, 'Download .srt'))));
}
function stepPreview() {
  const tl = timeline(P);
  return h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'Tempo and sync'), field(`Tempo: ${Math.round(P.tempo * 100)}%`, h('input', { type: 'range', min: 0.25, max: 1.5, step: 0.05, value: P.tempo, oninput: (e: any) => { P.tempo = +e.target.value; e.target.previousSibling.textContent = `Tempo: ${Math.round(P.tempo * 100)}%`; } })),
    h('div', { class: 'row' }, ...[0.5, 0.75, 1].map((v) => h('button', { class: 'btn ghost sm', onclick: () => { P.tempo = v; render(); } }, v === 1 ? 'Normal 100%' : `Slow ${v * 100}%`))),
    field(`Sync offset: ${P.offset.toFixed(2)} s (moves the notes against the footage)`, h('input', { type: 'range', min: -2, max: 2, step: 0.01, value: P.offset, oninput: (e: any) => { P.offset = +e.target.value; e.target.previousSibling.textContent = `Sync offset: ${P.offset.toFixed(2)} s (moves the notes against the footage)`; } })),
    h('div', { class: 'note' }, `Length: ${tl.total.toFixed(1)} s (${tl.intro ? 'intro ' + tl.intro + ' s · ' : ''}body ${tl.body.toFixed(1)} s · outro ${tl.outro} s)`), P.template === 'shorts' && tl.total > 60 ? msg('warn', 'This Short is longer than 60 seconds and will not qualify as a Short on YouTube.') : null,
    P.footage && P.tempo !== 1 ? msg('warn', 'Tempo changes also change the footage speed (and audio pitch). Use 100% to keep your real performance untouched.') : null));
}
function exportPanel() {
  const prog = h('div', { class: 'bar' }, h('i')) as HTMLElement; const status = h('div', { class: 'note', style: 'margin:8px 0' }, 'Ready.'); const sig = { cancelled: false };
  let quality: 'standard' | 'high' = 'high'; let audio = true; const [W, H] = sizeFor(P); const tl = timeline(P);
  const run = async (overlay: boolean) => {
    sig.cancelled = false; T.playing = false; playBtn.textContent = 'Play'; btns.forEach((b) => ((b as HTMLButtonElement).disabled = true));
    try { const r = await exportVideo(P, B, { quality, overlay, includeAudio: audio, signal: sig, onProgress: (f, m) => { ($('i', prog) as HTMLElement).style.width = f * 100 + '%'; status.textContent = m; } }); results.unshift(r); status.textContent = `Done: ${r.name} (${(r.bytes / 1e6).toFixed(2)} MB)`; render(); }
    catch (e: any) { status.textContent = 'Export failed: ' + e.message; } finally { btns.forEach((b) => ((b as HTMLButtonElement).disabled = false)); }
  };
  const b1 = h('button', { class: 'btn', onclick: () => run(false) }, `Render MP4 (${W}×${H}, ${FPS} fps)`); const b2 = h('button', { class: 'btn ghost', onclick: () => run(true) }, 'Render transparent overlay (WebM)'); const btns = [b1, b2];
  return h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'Render settings'), h('div', { class: 'note' }, `${P.template.toUpperCase()} · ${W}×${H} · ${FPS} fps · ${tl.total.toFixed(1)} s · ${Math.round(tl.total * FPS)} frames`),
    field('Quality', h('select', { onchange: (e: any) => (quality = e.target.value) }, [['high', 'High (14 Mbps)'], ['standard', 'Standard (8 Mbps)']].map(([v, l]) => h('option', { value: v }, l)))), check('Include audio from footage / audio file', audio, (v) => (audio = v)),
    msg('warn', 'Rendering runs in this tab. Keep the tab open and visible. Frame-accurate seeking makes footage renders slower than real time. Nothing is uploaded anywhere.'),
    h('div', { class: 'row' }, b1, b2, h('button', { class: 'btn ghost', onclick: () => (sig.cancelled = true) }, 'Cancel')), prog, status,
    h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', onclick: () => download(new Blob([toSRT(P.captions)], { type: 'text/plain' }), 'pianova-captions.srt') }, 'Export subtitles (.srt)'))),
    h('div', { class: 'card' }, h('h3', {}, 'Rendered files (this session)'), results.length ? results.map((r) => { const url = URL.createObjectURL(r.blob); return h('div', { style: 'margin-bottom:16px' }, h('b', {}, r.name), h('div', { class: 'note' }, `${r.width}×${r.height} · ${r.duration.toFixed(2)} s · ${(r.bytes / 1e6).toFixed(2)} MB · ${r.codec} · audio: ${r.hasAudio ? 'yes' : 'no'} · read back from the file`), r.note ? msg('warn', r.note) : null, h('div', { class: 'row' }, h('a', { class: 'btn sm', href: url, download: r.name }, 'Download')), h('video', { class: 'res', src: url, controls: true })); }) : h('div', { class: 'note' }, 'No files yet. A file is listed only after it was really rendered and read back.')));
}
function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); }
function viewCreate() {
  const pane = [stepTemplate, stepFootage, stepMidi, stepEdit, stepPreview, exportPanel][step]();
  const nav = h('div', { class: 'row', style: 'margin-top:16px' }, step > 0 ? h('button', { class: 'btn ghost', onclick: () => { step--; render(); } }, 'Back') : null, step < 5 ? h('button', { class: 'btn', onclick: () => { step++; render(); } }, 'Next: ' + STEPS[step + 1]) : null);
  const studio = h('div', { class: 'studio' }, h('div', {}, pane, nav)); attachPreview(studio);
  return h('div', {}, h('h1', {}, 'Create Video'), h('p', { class: 'sub' }, 'Template → footage → MIDI → lesson → preview → export. The preview is always live.'), stepper(), studio);
}
function galleryView(title: string, desc: string, items: { name: string; d: string; id: TemplateId; fmt: 'vertical' | 'horizontal'; t: number; extra?: Partial<Project> }[]) {
  return h('div', {}, h('h1', {}, title), h('p', { class: 'sub' }, desc), h('div', { class: 'grid g3' }, items.map((it) => h('div', { class: 'card tcard', onclick: () => { applyPreset(it.id, it.fmt, it.extra); view = 'create'; step = 3; render(); } }, thumbFor(it.id, it.fmt, it.t), h('b', {}, it.name), h('div', { class: 'note' }, it.d), h('div', { style: 'margin-top:8px' }, h('span', { class: 'tag' }, 'Use this template'))))));
}
const viewShorts = () => galleryView('Shorts Templates', 'Vertical 1080×1920, 30 fps, 15–60 seconds.', [
  { name: 'Hook + Exercise', d: 'Hook line, your footage, falling notes and finger numbers, branded end card.', id: 'shorts', fmt: 'vertical', t: 6 },
  { name: 'Quiz Short', d: 'Which finger plays this note? Timer, answers, reveal.', id: 'quiz', fmt: 'vertical', t: 12, extra: {} },
  { name: 'Play-Along Short', d: 'Slow practice with falling notes and a count-in.', id: 'playalong', fmt: 'vertical', t: 7, extra: { tempo: 0.75 } }]);
const viewLessons = () => galleryView('Full Lesson Templates', 'Horizontal 1920×1080, 30 fps, built for 5–12 minute lessons.', [
  { name: 'Full Lesson', d: 'Intro, footage, finger positioning, explanation panels, progress bar, outro.', id: 'lesson', fmt: 'horizontal', t: 9 },
  { name: 'Play-Along (wide)', d: 'Practice room layout: tempo chip, count-in, finger numbers.', id: 'playalong', fmt: 'horizontal', t: 7 },
  { name: 'Quiz (wide)', d: 'Landscape quiz for a lesson recap.', id: 'quiz', fmt: 'horizontal', t: 12 }]);
function viewVisualizer() {
  const tbody = h('tbody'); P.notes.forEach((n, i) => tbody.append(h('tr', {}, h('td', {}, i + 1), h('td', {}, noteName(n.midi)), h('td', {}, n.time.toFixed(2)), h('td', {}, n.dur.toFixed(2)), h('td', {}, h('select', { onchange: (e: any) => { const v = +e.target.value; if (v) n.finger = v; else delete n.finger; } }, ['—', 1, 2, 3, 4, 5].map((f, k) => h('option', { value: k, selected: (n.finger || 0) === k }, f)))))));
  const left = h('div', { class: 'grid' }, h('div', { class: 'card' }, h('h3', {}, 'MIDI'), upload('Upload .mid', '.mid,.midi', loadMidiFile), h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn ghost sm', onclick: loadSample }, 'Load sample'),
    h('button', { class: 'btn ghost sm', onclick: () => { P.notes.forEach((n) => delete n.finger); render(); } }, 'Clear all fingers')), P.nTracks > 1 ? field('Track', h('select', { onchange: (e: any) => { useTrack(+e.target.value); render(); } }, P.trackNames.map((n, i) => h('option', { value: i, selected: i === P.track }, n)))) : null,
    field(`Tempo ${Math.round(P.tempo * 100)}%`, h('input', { type: 'range', min: 0.25, max: 1.5, step: 0.05, value: P.tempo, oninput: (e: any) => { P.tempo = +e.target.value; e.target.parentElement.firstChild.textContent = `Tempo ${Math.round(P.tempo * 100)}%`; } })), msg('note', 'Inspect every note and set finger numbers yourself before rendering. The app never invents notes or fingerings.')),
    h('div', { class: 'card' }, h('h3', {}, `Notes (${P.notes.length})`), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['#', 'Note', 'Start s', 'Length s', 'Finger'].map((x) => h('th', {}, x)))), tbody))));
  const studio = h('div', { class: 'studio' }, left); attachPreview(studio); return h('div', {}, h('h1', {}, 'Piano Visualizer'), h('p', { class: 'sub' }, 'Inspect and correct the musical data. Template: ' + P.template.toUpperCase()), studio);
}
const ANIMS: [MascotAnim, string][] = [['welcome', 'Welcome'], ['pointing', 'Pointing'], ['explaining', 'Explaining'], ['thinking', 'Thinking'], ['celebrate', 'Correct-answer celebration'], ['encourage', 'Encouragement'], ['goodbye', 'Goodbye']];
function viewMascot() {
  const cards = ANIMS.map(([a, label]) => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; const x = c.getContext('2d')!; const t0 = performance.now() + Math.random() * 500; const f = () => { if (!c.isConnected) return; x.clearRect(0, 0, 400, 400); mascot(x, a, 200, 385, 340, (performance.now() - t0) / 1000); requestAnimationFrame(f); }; requestAnimationFrame(f);
    return h('div', { class: 'card' }, c, h('b', {}, label), h('div', { class: 'note' }, 'Pose: ' + ANIM_POSE[a])); });
  const rep = h('div', { class: 'card' }, h('h3', {}, 'Replace artwork'), h('div', { class: 'note' }, 'Upload a transparent PNG to replace a pose. Keep the same character identity.'), h('div', { class: 'grid g3', style: 'margin-top:10px' }, POSES.map((k) => h('div', {}, h('label', {}, k), upload('Replace ' + k, 'image/png', async (f) => { imgs[k] = await loadImage(URL.createObjectURL(f)); render(); })))));
  return h('div', {}, h('h1', {}, 'Mascot Library'), h('p', { class: 'sub' }, 'PIANOVA is a presenter and guide. 5 poses drive 7 animations. For SVG or new poses, add transparent PNGs here.'), h('div', { class: 'grid g4' }, cards), h('div', { style: 'height:16px' }), rep);
}
function viewBrand() {
  const col = (k: 'bg' | 'charcoal' | 'gold' | 'ivory' | 'orange', l: string) => h('div', {}, h('label', {}, l), h('div', { class: 'row' }, h('input', { type: 'color', value: B[k], oninput: (e: any) => { B[k] = e.target.value; save(); } }), h('span', { class: 'mono', style: 'text-align:left' }, B[k])));
  const save = () => store.set('pianova.brand', JSON.stringify(B));
  return h('div', {}, h('h1', {}, 'Brand Settings'), h('p', { class: 'sub' }, 'Saved in this browser. Typeface: Manrope (SIL Open Font License).'), h('div', { class: 'grid g2' }, h('div', { class: 'card' }, h('h3', {}, 'Identity'), field('Brand', text(B.name, (s) => { B.name = s; save(); })), field('Creator', text(B.creator, (s) => { B.creator = s; save(); })), field('Tagline', text(B.tagline, (s) => { B.tagline = s; save(); })), field('Promise', text(B.promise, (s) => { B.promise = s; save(); })),
    h('div', { style: 'margin-top:14px' }, upload('Upload SVG / PNG logo', '.svg,.png,image/svg+xml,image/png', async (f) => { setLogo(await loadImage(URL.createObjectURL(f))); render(); }, 'Replaces the PIANOVA wordmark icon'))),
    h('div', { class: 'card' }, h('h3', {}, 'Palette'), h('div', { class: 'grid g2' }, col('bg', 'Midnight Black'), col('charcoal', 'Charcoal'), col('gold', 'Premium Gold'), col('ivory', 'Ivory'), col('orange', 'Deep Orange')), h('button', { class: 'btn ghost sm', style: 'margin-top:14px', onclick: () => { B = { ...defaultBrand }; save(); render(); } }, 'Reset to PIANOVA defaults'))));
}
function viewExportCenter() { return h('div', {}, h('h1', {}, 'Export Center'), h('p', { class: 'sub' }, 'Render, verify and download. Preview stays live on the right.'), (() => { const s = h('div', { class: 'studio' }, exportPanel()); attachPreview(s); return s; })()); }

function render() {
  const app = $('#app'); app.innerHTML = '';
  const nav = h('nav', {}, h('div', { class: 'logo' }, h('img', { src: BASE + 'logo.svg' }), h('div', {}, h('b', {}, 'PIANOVA'), h('small', {}, 'MOTION STUDIO'))),
    ...NAV.map((n) => { const id = { 'Dashboard': 'dashboard', 'Create Video': 'create', 'Shorts Templates': 'shorts', 'Full Lesson Templates': 'lessons', 'Piano Visualizer': 'visualizer', 'Mascot Library': 'mascot', 'Brand Settings': 'brand', 'Export Center': 'export' }[n]!; return h('a', { class: view === id ? 'on' : '', 'data-nav': id, onclick: () => { view = id; render(); } }, n); }),
    h('div', { class: 'foot' }, 'By Ali Baghbani', h('br'), 'ONE HAND. ONE DREAM.'));
  const v = ({ dashboard: viewDashboard, create: viewCreate, shorts: viewShorts, lessons: viewLessons, visualizer: viewVisualizer, mascot: viewMascot, brand: viewBrand, export: viewExportCenter } as any)[view]();
  app.append(nav, h('main', {}, v)); syncMedia();
}

(async function boot() {
  await loadAssets(BASE); caps = await capabilities(); render(); requestAnimationFrame(loop);
  (window as any).__studio = { get P() { return P; }, set P(v: Project) { P = v; }, B, T, draw: (t: number) => { T.t = t; paintPreview(); }, exportVideo: (o: any) => exportVideo(P, B, o), setView: (v: string, s = 0) => { view = v; step = s; render(); }, caps, loadMidiFile, loadSample, setFootage, render, applyPreset, cv };
})();
