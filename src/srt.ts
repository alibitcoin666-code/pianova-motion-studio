import type { Cue } from './types';
const ts = (s: string) => { const m = s.trim().replace(',', '.').split(':'); return (+m[0]) * 3600 + (+m[1]) * 60 + parseFloat(m[2]); };
export function parseSRT(txt: string): Cue[] {
  return txt.replace(/\r/g, '').split(/\n\n+/).map((b) => {
    const l = b.split('\n').filter(Boolean); const i = l.findIndex((x) => x.includes('-->')); if (i < 0) return null;
    const [a, c] = l[i].split('-->'); return { t0: ts(a), t1: ts(c), text: l.slice(i + 1).join('\n') } as Cue;
  }).filter(Boolean) as Cue[];
}
const f = (t: number) => `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')},${String(Math.round(t % 1 * 1000)).padStart(3, '0')}`;
export const toSRT = (c: Cue[]) => c.map((q, i) => `${i + 1}\n${f(q.t0)} --> ${f(q.t1)}\n${q.text}\n`).join('\n');
