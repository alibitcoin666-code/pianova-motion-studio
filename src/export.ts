import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, AudioBufferSource, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec, Input, BlobSource, ALL_FORMATS } from 'mediabunny';
import type { Project, Brand } from './types';
import { draw, sizeFor, timeline, footageTime, FPS } from './render';

export interface ExportOpts { quality: 'standard' | 'high'; overlay: boolean; includeAudio: boolean; onProgress: (f: number, msg: string) => void; signal?: { cancelled: boolean }; }
export interface ExportResult { blob: Blob; name: string; bytes: number; width: number; height: number; duration: number; codec: string; hasAudio: boolean; fps: number; note: string; }

export async function capabilities() {
  const webcodecs = typeof (globalThis as any).VideoEncoder !== 'undefined';
  let h264 = false, vp9 = false, aac = false;
  if (webcodecs) {
    try { h264 = (await getFirstEncodableVideoCodec(['avc'], { width: 1920, height: 1080 })) === 'avc'; } catch { /* */ }
    try { vp9 = (await getFirstEncodableVideoCodec(['vp9'], { width: 1920, height: 1080 })) === 'vp9'; } catch { /* */ }
    aac = typeof (globalThis as any).AudioEncoder !== 'undefined';
  }
  return { webcodecs, h264, vp9, aac };
}

async function buildAudio(p: Project, total: number, tl = timeline(p)): Promise<AudioBuffer | null> {
  const src = p.audio?.file ?? p.footage?.file; if (!src) return null;
  const ctx = new AudioContext(); let buf: AudioBuffer;
  try { buf = await ctx.decodeAudioData(await src.arrayBuffer()); } catch { await ctx.close(); return null; } await ctx.close();
  const sr = 48000; const off = new OfflineAudioContext(2, Math.ceil(total * sr), sr); const s = off.createBufferSource(); s.buffer = buf; s.playbackRate.value = p.tempo;
  if (p.audio) { const when = Math.max(0, tl.intro + tl.lead + p.offset); s.connect(off.destination); s.start(when, 0); }
  else { s.connect(off.destination); s.start(tl.intro, Math.min(p.footage!.start, buf.duration - 0.01)); }
  return off.startRendering();
}

function seek(v: HTMLVideoElement, time: number) {
  return new Promise<void>((res) => { if (Math.abs(v.currentTime - time) < 0.001) return res(); const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = Math.min(time, Math.max(0, v.duration - 0.01)); });
}

export async function exportVideo(p: Project, b: Brand, o: ExportOpts): Promise<ExportResult> {
  const [W, H] = sizeFor(p); const tl = timeline(p); const frames = Math.round(tl.total * FPS);
  const caps = await capabilities(); if (!caps.webcodecs) throw new Error('This browser has no WebCodecs. Use desktop Chrome or Edge.');
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d', { alpha: true })!;
  let codec: 'avc' | 'vp9'; let note = '';
  if (o.overlay) { if (!caps.vp9) throw new Error('Transparent overlay needs VP9 encoding, which this browser does not offer.'); codec = 'vp9'; }
  else if (caps.h264) codec = 'avc'; else if (caps.vp9) { codec = 'vp9'; note = 'H.264 encoding is not available in this browser, so the MP4 uses VP9. YouTube accepts it; for H.264 use desktop Chrome or Edge.'; } else throw new Error('No supported video encoder found. Use desktop Chrome or Edge.');
  const out = new Output({ format: o.overlay ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const bitrate = (o.quality === 'high' ? 14e6 : 8e6) * (W * H > 2.5e6 ? 1 : 0.8);
  const vs = new CanvasSource(canvas, { codec, bitrate, ...(o.overlay ? { alpha: 'keep' as const } : {}) } as any); out.addVideoTrack(vs, { frameRate: FPS });
  let as: AudioBufferSource | null = null; let abuf: AudioBuffer | null = null;
  if (o.includeAudio && !o.overlay && (p.audio || p.footage)) {
    o.onProgress(0, 'Preparing audio…'); abuf = await buildAudio(p, tl.total);
    if (abuf) { let ac: string | null = null; try { ac = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 }); } catch { /* */ } if (!ac) note += ' No audio encoder available in this browser: exported without audio.'; else { if (ac !== 'aac') note += ' AAC is not available here, so the audio uses Opus (valid in MP4, but not every editor or uploader accepts it; if needed convert with: ffmpeg -i in.mp4 -c:v copy -c:a aac out.mp4).'; as = new AudioBufferSource({ codec: ac as any, bitrate: 192e3 }); out.addAudioTrack(as); } }
    else note += ' Audio could not be decoded from the uploaded file; exported without audio (use WAV or MP3).';
  }
  await out.start(); if (as && abuf) await as.add(abuf);
  const v = p.footage?.video; if (v) { v.pause(); }
  for (let i = 0; i < frames; i++) {
    if (o.signal?.cancelled) { await out.cancel(); throw new Error('Cancelled'); }
    const t = i / FPS; if (v && !o.overlay) await seek(v, footageTime(p, t));
    draw(ctx, p, b, t, { overlay: o.overlay }); await vs.add(t, 1 / FPS);
    if (i % 6 === 0) { o.onProgress(i / frames, `Rendering frame ${i + 1} / ${frames}`); await new Promise((r) => setTimeout(r, 0)); }
  }
  vs.close(); as?.close(); await out.finalize(); o.onProgress(1, 'Verifying file…');
  const buf = (out.target as BufferTarget).buffer!; const blob = new Blob([buf], { type: o.overlay ? 'video/webm' : 'video/mp4' });
  // verify by reading the file back
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }); const vt = await input.getPrimaryVideoTrack(); const at = await input.getPrimaryAudioTrack(); const dur = await input.computeDuration();
  const slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lesson';
  return { blob, name: `pianova-${p.template}-${slug}${o.overlay ? '-overlay.webm' : '.mp4'}`, bytes: blob.size, width: vt?.displayWidth ?? 0, height: vt?.displayHeight ?? 0, duration: dur, codec: String(await vt?.getCodecParameterString?.() ?? codec), hasAudio: !!at, fps: FPS, note: note.trim() };
}
