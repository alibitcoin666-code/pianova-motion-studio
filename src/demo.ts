import type { Brand, Note, Project, Panel, Cue, Quiz } from './types';
export const defaultBrand: Brand = {
  name: 'PIANOVA', creator: 'Ali Baghbani', tagline: 'ONE HAND. ONE DREAM.', promise: 'Learn Piano With One Hand.', channelHandle: '@Pianovali',
  bg: '#090B0E', charcoal: '#252A30', gold: '#D8B66A', ivory: '#F3EEE3', orange: '#DF7844',
};
/** Original exercise authored for this project: left-hand C position (fingers 5-4-3-2-1 on C D E F G), then a broken triad. */
export function demoNotes(): Note[] {
  const q = 0.6667; // 90 bpm quarter
  const seq: [number, number][] = [ // [midi, finger]
    [48, 5], [50, 4], [52, 3], [53, 2], [55, 1], [53, 2], [52, 3], [50, 4], [48, 5],
    [48, 5], [52, 3], [55, 1], [52, 3], [48, 5], [55, 1], [52, 3], [48, 5],
  ];
  return seq.map(([m, f], i) => ({ midi: m, finger: f, time: i * q, dur: q * 0.9 }));
}
export const demoCaptions = (): Cue[] => [
  { t0: 0.2, t1: 3.2, text: 'Left hand in C position.' },
  { t0: 3.4, t1: 6.5, text: 'Five fingers, five notes: 5-4-3-2-1.' },
  { t0: 6.8, t1: 10.5, text: 'Now come back down, slowly and evenly.' },
  { t0: 11, t1: 15, text: 'Finish with the broken C chord: 5-3-1-3-5.' },
];
export const demoPanels = (): Panel[] => [
  { from: 0.2, to: 4, title: 'Hand position', body: 'Rest your left hand on C. Pinky on C, thumb on G. Keep the wrist level and relaxed.' },
  { from: 4, to: 9, title: 'Fingers 5 - 4 - 3 - 2 - 1', body: 'Play one note per finger. Press down, then release before the next note.' },
  { from: 9, to: 16, title: 'Practice', body: 'Repeat at 50% tempo first. When it feels easy, raise the tempo.', kind: 'practice' },
];
export const demoQuiz = (): Quiz => ({
  kind: 'finger', question: 'Left hand on C position. Which finger plays the note D?', answers: ['Finger 5', 'Finger 4', 'Finger 3', 'Finger 1'], correct: 1,
  timer: 8, explanation: 'In the left-hand C position the fingers go 5-4-3-2-1 on C-D-E-F-G, so D is played by finger 4.', highlight: [50],
});
export function demoProject(): Project {
  return {
    template: 'shorts', format: 'vertical', title: 'C Position Warm-Up', lessonNo: 1, hook: 'Play this with ONE hand', hand: 'LEFT HAND',
    notes: demoNotes(), tempo: 1, offset: 0, showFingers: true, showNames: true, showMascot: true, burnCaptions: true,
    captions: demoCaptions(), panels: demoPanels(), quiz: demoQuiz(), nextLesson: 'Lesson 2: Moving to G position',
    midiName: 'Built-in demo exercise', trackNames: ['Demo exercise (17 notes)'], track: 0, nTracks: 1,
  };
}
