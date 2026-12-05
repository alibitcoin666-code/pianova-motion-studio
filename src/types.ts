export type TemplateId = 'shorts' | 'lesson' | 'playalong' | 'quiz';
export type MascotAnim = 'welcome' | 'pointing' | 'explaining' | 'thinking' | 'celebrate' | 'encourage' | 'goodbye';

export interface Note { midi: number; time: number; dur: number; finger?: number; }
export interface Cue { t0: number; t1: number; text: string; }
export interface Panel { from: number; to: number; title: string; body: string; kind?: 'info' | 'practice'; }

export interface Brand {
  name: string; creator: string; tagline: string; promise: string; channelHandle: string;
  bg: string; charcoal: string; gold: string; ivory: string; orange: string;
}

export interface Quiz {
  kind: string; question: string; answers: string[]; correct: number;
  timer: number; explanation: string; highlight: number[]; // midi notes to light on the keyboard
}

export interface Footage { video: HTMLVideoElement; url: string; name: string; start: number; fit: 'cover' | 'contain'; duration: number; file: File; }
export interface AudioSrc { name: string; file: File; buffer?: AudioBuffer; url: string; }

export interface Project {
  template: TemplateId;
  format: 'vertical' | 'horizontal';
  title: string; lessonNo: number; hook: string; hand: 'LEFT HAND' | 'RIGHT HAND';
  notes: Note[]; tempo: number; offset: number;
  showFingers: boolean; showNames: boolean; showMascot: boolean; burnCaptions: boolean;
  captions: Cue[]; panels: Panel[]; quiz: Quiz;
  nextLesson: string; footage?: Footage; audio?: AudioSrc;
  midiName: string; trackNames: string[]; track: number; nTracks: number;
}
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = (m: number) => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
