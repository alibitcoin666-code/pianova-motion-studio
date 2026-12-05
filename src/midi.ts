import { Midi } from '@tonejs/midi';
import type { Note } from './types';
export interface ParsedMidi { name: string; tracks: { name: string; notes: Note[] }[]; }
export async function parseMidi(buf: ArrayBuffer, name: string): Promise<ParsedMidi> {
  const m = new Midi(buf);
  const tracks = m.tracks.filter((t) => t.notes.length).map((t, i) => ({
    name: `${t.name || 'Track ' + (i + 1)}${t.instrument?.name ? ' · ' + t.instrument.name : ''} (${t.notes.length} notes)`,
    notes: t.notes.map((n) => ({ midi: n.midi, time: n.time, dur: Math.max(0.05, n.duration) })).sort((a, b) => a.time - b.time || a.midi - b.midi),
  }));
  if (!tracks.length) throw new Error('This MIDI file has no notes.');
  return { name, tracks };
}
/** Shift so the first note starts at 0. Never adds, removes or changes pitches. */
export function normalize(notes: Note[]): Note[] {
  const t0 = notes.length ? notes[0].time : 0;
  return notes.map((n) => ({ ...n, time: n.time - t0 }));
}
/** Optional fingering sidecar: {"fingers":[5,4,3,...]} one entry per note (0/null = unset). Written by a human, never guessed. */
export function applyFingering(notes: Note[], json: any): number {
  const arr: (number | null)[] = json.fingers || []; let c = 0;
  notes.forEach((n, i) => { const f = arr[i]; if (f && f >= 1 && f <= 5) { n.finger = f; c++; } else delete n.finger; });
  return c;
}
