// Original exercise, written for PIANOVA. Left-hand C position, then a broken C chord. 90 BPM quarter notes.
import pkg from '@tonejs/midi'; import fs from 'fs'; const { Midi } = pkg;
const seq = [[48,5],[50,4],[52,3],[53,2],[55,1],[53,2],[52,3],[50,4],[48,5],[48,5],[52,3],[55,1],[52,3],[48,5],[55,1],[52,3],[48,5]];
const m = new Midi(); m.header.setTempo(90); m.header.name = 'PIANOVA C Position Warm-Up';
const t = m.addTrack(); t.name = 'Left hand'; t.instrument.number = 0;
const q = 60 / 90; seq.forEach(([n], i) => t.addNote({ midi: n, time: i * q, duration: q * 0.9, velocity: 0.8 }));
fs.mkdirSync('public/samples', { recursive: true });
fs.writeFileSync('public/samples/pianova-c-position-left-hand.mid', Buffer.from(m.toArray()));
fs.writeFileSync('public/samples/pianova-c-position-left-hand.fingering.json', JSON.stringify({ description: 'Left-hand fingering written by the teacher, one entry per note', fingers: seq.map((s) => s[1]) }, null, 1));
fs.writeFileSync('public/samples/demo-captions.srt', `1\n00:00:00,200 --> 00:00:03,200\nLeft hand in C position.\n\n2\n00:00:03,400 --> 00:00:06,500\nFive fingers, five notes: 5-4-3-2-1.\n`);
console.log('ok');
