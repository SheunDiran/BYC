// Rotating multi-track polyphonic Web Audio Christmas playlist.
// Enabled by default on both the intro experience and the main app,
// rotating smoothly through 6 distinct festive arrangements (Afro-December + Classic Carols)
// and ducking gracefully beneath active voice narration.

const STORAGE_KEY = 'btc_christmas_music_v2_enabled';

export interface NoteStep {
  melodyFreq: number | null;
  melodyAccent?: boolean;
  kick?: boolean;
  rim?: boolean;
  sleigh?: boolean;
  shaker?: boolean;
}

export interface BarChord {
  bass: number;
  chord: number[];
  steps: NoteStep[];
}

export type TrackInstrument = 'afro_marimba' | 'sleigh_glock' | 'warm_brass' | 'lofi_rhodes';

export interface ChristmasTrack {
  id: string;
  title: string;
  vibe: string;
  barDurationMs: number;
  loopsBeforeNext: number;
  instrument: TrackInstrument;
  bars: BarChord[];
}

export interface ChristmasTrackSummary {
  id: string;
  title: string;
  vibe: string;
  index: number;
  total: number;
}

export const CHRISTMAS_PLAYLIST: ChristmasTrack[] = [
  {
    id: 'lagos-december-carol',
    title: 'Lagos December Carol',
    vibe: 'Afro-Festive Bounce',
    barDurationMs: 2240, // ~107 BPM
    loopsBeforeNext: 2, // 16 bars (~36s)
    instrument: 'afro_marimba',
    bars: [
      {
        // Fmaj9
        bass: 174.61, // F3
        chord: [261.63, 329.63, 440.0, 523.25],
        steps: [
          { melodyFreq: 698.46, kick: true, shaker: true, sleigh: true }, // F5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 880.0, rim: true, shaker: true }, // A5
          { melodyFreq: null, kick: true, shaker: true },
          { melodyFreq: 698.46, shaker: true }, // F5
          { melodyFreq: 659.25, rim: true, sleigh: true }, // E5
          { melodyFreq: 523.25, shaker: true }, // C5
        ],
      },
      {
        // Dm9
        bass: 146.83, // D3
        chord: [261.63, 329.63, 349.23, 440.0],
        steps: [
          { melodyFreq: 587.33, kick: true, shaker: true }, // D5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 698.46, rim: true, sleigh: true }, // F5
          { melodyFreq: null, kick: true, shaker: true },
          { melodyFreq: 880.0, melodyAccent: true, shaker: true }, // A5
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: null, shaker: true },
        ],
      },
      {
        // Bbmaj7
        bass: 116.54, // Bb2
        chord: [233.08, 293.66, 349.23, 440.0],
        steps: [
          { melodyFreq: 932.33, kick: true, sleigh: true, shaker: true }, // Bb5
          { melodyFreq: 880.0, shaker: true }, // A5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 698.46, rim: true, shaker: true }, // F5
          { melodyFreq: 783.99, kick: true, shaker: true }, // G5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 698.46, rim: true, sleigh: true }, // F5
          { melodyFreq: 587.33, shaker: true }, // D5
        ],
      },
      {
        // C9sus4 -> C7
        bass: 130.81, // C3
        chord: [233.08, 293.66, 329.63, 392.0],
        steps: [
          { melodyFreq: 659.25, kick: true, shaker: true }, // E5
          { melodyFreq: 698.46, shaker: true }, // F5
          { melodyFreq: 783.99, rim: true, sleigh: true }, // G5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 1046.5, melodyAccent: true, kick: true, sleigh: true }, // C6
          { melodyFreq: 880.0, shaker: true }, // A5
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: 659.25, shaker: true }, // E5
        ],
      },
      {
        // Fmaj9
        bass: 174.61,
        chord: [261.63, 329.63, 440.0, 523.25],
        steps: [
          { melodyFreq: 880.0, kick: true, sleigh: true, shaker: true }, // A5
          { melodyFreq: 880.0, shaker: true },
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: 698.46, shaker: true }, // F5
          { melodyFreq: 783.99, kick: true, shaker: true }, // G5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 698.46, rim: true, sleigh: true }, // F5
          { melodyFreq: null, shaker: true },
        ],
      },
      {
        // Am7
        bass: 110.0,
        chord: [220.0, 261.63, 329.63, 392.0],
        steps: [
          { melodyFreq: 523.25, kick: true, shaker: true }, // C5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: 880.0, shaker: true }, // A5
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, rim: true, shaker: true }, // D5
          { melodyFreq: null, shaker: true },
        ],
      },
      {
        // Gm7
        bass: 196.0,
        chord: [233.08, 293.66, 349.23, 392.0],
        steps: [
          { melodyFreq: 698.46, kick: true, shaker: true, sleigh: true }, // F5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 587.33, shaker: true }, // D5
          { melodyFreq: 698.46, rim: true, shaker: true }, // F5
          { melodyFreq: 783.99, kick: true, shaker: true }, // G5
          { melodyFreq: 880.0, shaker: true }, // A5
          { melodyFreq: 783.99, rim: true, sleigh: true }, // G5
          { melodyFreq: null, shaker: true },
        ],
      },
      {
        // C7 -> F turnaround
        bass: 130.81,
        chord: [261.63, 329.63, 349.23, 440.0],
        steps: [
          { melodyFreq: 698.46, melodyAccent: true, kick: true, sleigh: true }, // F5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 523.25, rim: true, shaker: true }, // C5
          { melodyFreq: 587.33, shaker: true }, // D5
          { melodyFreq: 698.46, melodyAccent: true, kick: true, sleigh: true }, // F5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 880.0, rim: true, shaker: true }, // A5
          { melodyFreq: null, shaker: true },
        ],
      },
    ],
  },
  {
    id: 'jingle-bells-groove',
    title: 'Jingle Bells Groove',
    vibe: 'Festive Sleigh Bells',
    barDurationMs: 2480,
    loopsBeforeNext: 2,
    instrument: 'sleigh_glock',
    bars: [
      {
        // Cmaj7 — "Jin-gle bells, jin-gle bells"
        bass: 130.81,
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 659.25 },
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: null },
          { melodyFreq: 659.25, kick: true, sleigh: true },
          { melodyFreq: 659.25 },
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: null },
        ],
      },
      {
        // Am9 — "Jin-gle all the way!"
        bass: 110.0,
        chord: [220.0, 261.63, 329.63, 392.0],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 523.25, rim: true, sleigh: true }, // C5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 659.25, melodyAccent: true, kick: true, sleigh: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 493.88, rim: true, sleigh: true }, // B4
          { melodyFreq: null },
        ],
      },
      {
        // Fmaj7 — "Oh what fun it is to ride"
        bass: 174.61,
        chord: [261.63, 349.23, 440.0, 523.25],
        steps: [
          { melodyFreq: 698.46, kick: true, sleigh: true }, // F5
          { melodyFreq: 698.46 },
          { melodyFreq: 698.46, rim: true, sleigh: true },
          { melodyFreq: 698.46 },
          { melodyFreq: 698.46, kick: true, sleigh: true },
          { melodyFreq: 659.25 }, // E5
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: 659.25 },
        ],
      },
      {
        // G7 — "In a one-horse o-pen sleigh!"
        bass: 196.0,
        chord: [246.94, 293.66, 349.23, 392.0],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 587.33, rim: true, sleigh: true },
          { melodyFreq: 659.25 }, // E5
          { melodyFreq: 587.33, melodyAccent: true, kick: true, sleigh: true }, // D5
          { melodyFreq: null },
          { melodyFreq: 783.99, melodyAccent: true, rim: true, sleigh: true }, // G5
          { melodyFreq: null },
        ],
      },
      {
        // Cmaj7 — Repeat chorus phrase 2
        bass: 130.81,
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true },
          { melodyFreq: 659.25 },
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: null },
          { melodyFreq: 659.25, kick: true, sleigh: true },
          { melodyFreq: 659.25 },
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: null },
        ],
      },
      {
        // C/E -> A7
        bass: 164.81,
        chord: [261.63, 329.63, 392.0, 440.0],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true },
          { melodyFreq: 783.99 },
          { melodyFreq: 523.25, rim: true, sleigh: true },
          { melodyFreq: 587.33 },
          { melodyFreq: 659.25, melodyAccent: true, kick: true, sleigh: true },
          { melodyFreq: null },
          { melodyFreq: null, rim: true, sleigh: true },
          { melodyFreq: null },
        ],
      },
      {
        // Dm7
        bass: 146.83,
        chord: [261.63, 349.23, 440.0, 523.25],
        steps: [
          { melodyFreq: 698.46, kick: true, sleigh: true },
          { melodyFreq: 698.46 },
          { melodyFreq: 698.46, rim: true, sleigh: true },
          { melodyFreq: 698.46 },
          { melodyFreq: 698.46, kick: true, sleigh: true },
          { melodyFreq: 659.25 },
          { melodyFreq: 659.25, rim: true, sleigh: true },
          { melodyFreq: 659.25 },
        ],
      },
      {
        // G7 -> C resolution
        bass: 196.0,
        chord: [246.94, 293.66, 392.0, 493.88],
        steps: [
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 783.99 },
          { melodyFreq: 698.46, rim: true, sleigh: true }, // F5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 523.25, melodyAccent: true, kick: true, sleigh: true }, // C5
          { melodyFreq: null },
          { melodyFreq: 1046.5, rim: true, sleigh: true }, // C6 sparkle
          { melodyFreq: null },
        ],
      },
    ],
  },
  {
    id: 'joy-to-the-world',
    title: 'Joy to the World',
    vibe: 'Winter Uplift',
    barDurationMs: 2560,
    loopsBeforeNext: 2,
    instrument: 'warm_brass',
    bars: [
      {
        // Gmaj7 — "Joy to the world! the Lord is come"
        bass: 196.0, // G3
        chord: [246.94, 293.66, 369.99, 392.0],
        steps: [
          { melodyFreq: 783.99, melodyAccent: true, kick: true, sleigh: true }, // G5
          { melodyFreq: null },
          { melodyFreq: 739.99, rim: true }, // F#5
          { melodyFreq: 659.25 }, // E5
          { melodyFreq: 587.33, melodyAccent: true, kick: true, sleigh: true }, // D5
          { melodyFreq: null },
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: 493.88 }, // B4
        ],
      },
      {
        // D7 -> G
        bass: 146.83, // D3
        chord: [220.0, 293.66, 369.99, 440.0],
        steps: [
          { melodyFreq: 440.0, kick: true, sleigh: true }, // A4
          { melodyFreq: null },
          { melodyFreq: 392.0, melodyAccent: true, rim: true }, // G4
          { melodyFreq: null },
          { melodyFreq: 587.33, kick: true, sleigh: true }, // D5
          { melodyFreq: null },
          { melodyFreq: 659.25, rim: true }, // E5
          { melodyFreq: null },
        ],
      },
      {
        // Cmaj7 -> D
        bass: 130.81, // C3
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 659.25, melodyAccent: true, kick: true, sleigh: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 739.99, rim: true }, // F#5
          { melodyFreq: null },
          { melodyFreq: 783.99, melodyAccent: true, kick: true, sleigh: true }, // G5
          { melodyFreq: null },
          { melodyFreq: 783.99, rim: true }, // G5
          { melodyFreq: 739.99 }, // F#5
        ],
      },
      {
        // Em7 -> D
        bass: 164.81, // E3
        chord: [246.94, 293.66, 369.99, 440.0],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 587.33, rim: true },
          { melodyFreq: 493.88 }, // B4
          { melodyFreq: 440.0, melodyAccent: true, kick: true, sleigh: true }, // A4
          { melodyFreq: null },
          { melodyFreq: 783.99, rim: true }, // G5
          { melodyFreq: 739.99 }, // F#5
        ],
      },
      {
        // G/B -> C
        bass: 123.47, // B2
        chord: [246.94, 293.66, 392.0, 493.88],
        steps: [
          { melodyFreq: 659.25, kick: true, shaker: true }, // E5
          { melodyFreq: 587.33, shaker: true }, // D5
          { melodyFreq: 587.33, rim: true, sleigh: true },
          { melodyFreq: 493.88, shaker: true }, // B4
          { melodyFreq: 440.0, kick: true, shaker: true }, // A4
          { melodyFreq: 493.88, shaker: true }, // B4
          { melodyFreq: 523.25, rim: true, sleigh: true }, // C5
          { melodyFreq: 587.33, shaker: true }, // D5
        ],
      },
      {
        // Am7 -> D7
        bass: 110.0,
        chord: [220.0, 261.63, 329.63, 440.0],
        steps: [
          { melodyFreq: 493.88, kick: true, sleigh: true }, // B4
          { melodyFreq: 493.88 },
          { melodyFreq: 493.88, rim: true },
          { melodyFreq: 493.88 },
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: 493.88 }, // B4
        ],
      },
      {
        // D7sus4 -> D7
        bass: 146.83,
        chord: [220.0, 261.63, 293.66, 369.99],
        steps: [
          { melodyFreq: 440.0, kick: true, sleigh: true }, // A4
          { melodyFreq: 440.0 },
          { melodyFreq: 440.0, rim: true },
          { melodyFreq: 493.88 }, // B4
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 493.88 }, // B4
          { melodyFreq: 440.0, rim: true }, // A4
          { melodyFreq: 783.99 }, // G5
        ],
      },
      {
        // G turnaround
        bass: 196.0,
        chord: [246.94, 293.66, 369.99, 493.88],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: 493.88 }, // B4
          { melodyFreq: 440.0, kick: true, sleigh: true }, // A4
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 392.0, melodyAccent: true, rim: true, sleigh: true }, // G4
          { melodyFreq: null },
        ],
      },
    ],
  },
  {
    id: 'we-wish-you-a-merry-christmas',
    title: 'We Wish You a Merry Christmas',
    vibe: 'Festive Swing',
    barDurationMs: 2400,
    loopsBeforeNext: 2,
    instrument: 'sleigh_glock',
    bars: [
      {
        // Fmaj7
        bass: 174.61, // F3
        chord: [261.63, 349.23, 440.0, 523.25],
        steps: [
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 698.46 }, // F5
          { melodyFreq: 698.46, rim: true }, // F5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 698.46, kick: true, sleigh: true }, // F5
          { melodyFreq: 659.25 }, // E5
          { melodyFreq: 587.33, rim: true }, // D5
          { melodyFreq: 587.33 }, // D5
        ],
      },
      {
        // Gm7 -> C7
        bass: 196.0, // G3
        chord: [233.08, 293.66, 349.23, 440.0],
        steps: [
          { melodyFreq: 587.33, kick: true, sleigh: true }, // D5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 783.99, rim: true }, // G5
          { melodyFreq: 880.0 }, // A5
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 698.46 }, // F5
          { melodyFreq: 659.25, rim: true }, // E5
          { melodyFreq: 523.25 }, // C5
        ],
      },
      {
        // A7 -> Dm
        bass: 110.0, // A2
        chord: [220.0, 277.18, 329.63, 392.0],
        steps: [
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 880.0 }, // A5
          { melodyFreq: 880.0, rim: true }, // A5
          { melodyFreq: 932.33 }, // Bb5
          { melodyFreq: 880.0, kick: true, sleigh: true }, // A5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 698.46, rim: true }, // F5
          { melodyFreq: 587.33 }, // D5
        ],
      },
      {
        // Bb -> C7 -> F
        bass: 130.81, // C3
        chord: [233.08, 261.63, 329.63, 392.0],
        steps: [
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 523.25 }, // C5
          { melodyFreq: 587.33, rim: true }, // D5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 698.46, melodyAccent: true, rim: true, sleigh: true }, // F5
          { melodyFreq: null },
        ],
      },
      {
        // Fmaj7 — "Good tidings we bring"
        bass: 174.61,
        chord: [261.63, 349.23, 440.0, 523.25],
        steps: [
          { melodyFreq: 523.25, kick: true, sleigh: true }, // C5
          { melodyFreq: 698.46 }, // F5
          { melodyFreq: 698.46, rim: true }, // F5
          { melodyFreq: 698.46 }, // F5
          { melodyFreq: 659.25, melodyAccent: true, kick: true, sleigh: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 659.25, rim: true }, // E5
          { melodyFreq: 698.46 }, // F5
        ],
      },
      {
        // Dm7 -> G7
        bass: 146.83,
        chord: [261.63, 349.23, 440.0, 493.88],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: null },
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 880.0 }, // A5
          { melodyFreq: 783.99, rim: true }, // G5
          { melodyFreq: 698.46 }, // F5
        ],
      },
      {
        // C9 -> Am7
        bass: 130.81,
        chord: [220.0, 261.63, 329.63, 392.0],
        steps: [
          { melodyFreq: 1046.5, kick: true, sleigh: true }, // C6
          { melodyFreq: 523.25 }, // C5
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: 587.33 }, // D5
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 659.25 }, // E5
          { melodyFreq: 698.46, melodyAccent: true, rim: true, sleigh: true }, // F5
          { melodyFreq: null },
        ],
      },
      {
        // C7 -> F festive tag
        bass: 174.61,
        chord: [261.63, 349.23, 440.0, 523.25],
        steps: [
          { melodyFreq: 698.46, melodyAccent: true, kick: true, sleigh: true },
          { melodyFreq: null },
          { melodyFreq: 880.0, rim: true, shaker: true },
          { melodyFreq: null },
          { melodyFreq: 1046.5, kick: true, sleigh: true },
          { melodyFreq: null },
          { melodyFreq: 698.46, rim: true },
          { melodyFreq: null },
        ],
      },
    ],
  },
  {
    id: 'deck-the-halls',
    title: 'Deck the Halls',
    vibe: 'Party Cheer',
    barDurationMs: 2200,
    loopsBeforeNext: 2,
    instrument: 'afro_marimba',
    bars: [
      {
        // Dmaj7 — "Deck the halls with boughs of holly"
        bass: 146.83, // D3
        chord: [293.66, 369.99, 440.0, 554.37],
        steps: [
          { melodyFreq: 880.0, kick: true, sleigh: true, shaker: true }, // A5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 739.99, rim: true, shaker: true }, // F#5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, kick: true, sleigh: true, shaker: true }, // D5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 739.99, rim: true, shaker: true }, // F#5
          { melodyFreq: 587.33, shaker: true }, // D5
        ],
      },
      {
        // A7 -> D — "Fa la la la la, la la la la!"
        bass: 110.0, // A2
        chord: [220.0, 277.18, 329.63, 392.0],
        steps: [
          { melodyFreq: 659.25, kick: true, shaker: true }, // E5
          { melodyFreq: 739.99, shaker: true }, // F#5
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 739.99, kick: true, sleigh: true }, // F#5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, rim: true, shaker: true }, // D5
          { melodyFreq: 554.37, shaker: true }, // C#5
        ],
      },
      {
        // Dmaj7 -> G
        bass: 146.83,
        chord: [293.66, 369.99, 440.0, 587.33],
        steps: [
          { melodyFreq: 587.33, melodyAccent: true, kick: true, sleigh: true }, // D5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 880.0, rim: true, shaker: true }, // A5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 739.99, kick: true, shaker: true }, // F#5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, rim: true, sleigh: true }, // D5
          { melodyFreq: 659.25, shaker: true }, // E5
        ],
      },
      {
        // A7 -> D
        bass: 110.0,
        chord: [220.0, 277.18, 329.63, 440.0],
        steps: [
          { melodyFreq: 739.99, kick: true, shaker: true }, // F#5
          { melodyFreq: 587.33, shaker: true }, // D5
          { melodyFreq: 659.25, rim: true, shaker: true }, // E5
          { melodyFreq: 739.99, shaker: true }, // F#5
          { melodyFreq: 783.99, kick: true, sleigh: true }, // G5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 739.99, rim: true, sleigh: true }, // F#5
          { melodyFreq: 587.33, shaker: true }, // D5
        ],
      },
      {
        // A -> E7 -> A — "Don we now our gay apparel"
        bass: 110.0,
        chord: [220.0, 277.18, 329.63, 440.0],
        steps: [
          { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
          { melodyFreq: 739.99, shaker: true }, // F#5
          { melodyFreq: 783.99, rim: true, shaker: true }, // G5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 739.99, kick: true, shaker: true }, // F#5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 880.0, rim: true, sleigh: true }, // A5
          { melodyFreq: 659.25, shaker: true }, // E5
        ],
      },
      {
        // Bm7 -> E7 -> A
        bass: 123.47,
        chord: [246.94, 293.66, 369.99, 440.0],
        steps: [
          { melodyFreq: 739.99, kick: true, shaker: true }, // F#5
          { melodyFreq: 830.61, shaker: true }, // G#5
          { melodyFreq: 880.0, rim: true, sleigh: true }, // A5
          { melodyFreq: null, shaker: true },
          { melodyFreq: 987.77, kick: true, shaker: true }, // B5
          { melodyFreq: 880.0, shaker: true }, // A5
          { melodyFreq: 830.61, rim: true, shaker: true }, // G#5
          { melodyFreq: 880.0, melodyAccent: true, shaker: true }, // A5
        ],
      },
      {
        // D -> G — "Troll the ancient Yuletide carol"
        bass: 196.0, // G3
        chord: [246.94, 293.66, 392.0, 493.88],
        steps: [
          { melodyFreq: 880.0, kick: true, sleigh: true }, // A5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 739.99, rim: true, shaker: true }, // F#5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, kick: true, shaker: true }, // D5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 739.99, rim: true, sleigh: true }, // F#5
          { melodyFreq: 587.33, shaker: true }, // D5
        ],
      },
      {
        // G -> A7 -> D
        bass: 146.83,
        chord: [293.66, 369.99, 440.0, 587.33],
        steps: [
          { melodyFreq: 987.77, kick: true, sleigh: true }, // B5
          { melodyFreq: 987.77, shaker: true },
          { melodyFreq: 880.0, rim: true, shaker: true }, // A5
          { melodyFreq: 783.99, shaker: true }, // G5
          { melodyFreq: 739.99, kick: true, sleigh: true }, // F#5
          { melodyFreq: 659.25, shaker: true }, // E5
          { melodyFreq: 587.33, melodyAccent: true, rim: true, sleigh: true }, // D5
          { melodyFreq: null, shaker: true },
        ],
      },
    ],
  },
  {
    id: 'starlit-midnight-lofi',
    title: 'Starlit Midnight Carol',
    vibe: 'Cozy Rhodes Study Chill',
    barDurationMs: 2800,
    loopsBeforeNext: 2,
    instrument: 'lofi_rhodes',
    bars: [
      {
        // Cmaj9 — Gentle Silent Night opening feel
        bass: 130.81,
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 783.99, melodyAccent: true, kick: true }, // G5
          { melodyFreq: null },
          { melodyFreq: 880.0, sleigh: true }, // A5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 659.25, melodyAccent: true, kick: true }, // E5
          { melodyFreq: null },
          { melodyFreq: null, rim: true, sleigh: true },
          { melodyFreq: null },
        ],
      },
      {
        // Am9
        bass: 110.0,
        chord: [220.0, 261.63, 329.63, 392.0],
        steps: [
          { melodyFreq: 783.99, kick: true }, // G5
          { melodyFreq: null },
          { melodyFreq: 880.0, sleigh: true }, // A5
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 659.25, melodyAccent: true, kick: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 523.25, rim: true }, // C5
          { melodyFreq: null },
        ],
      },
      {
        // G7sus4
        bass: 196.0,
        chord: [246.94, 293.66, 349.23, 440.0],
        steps: [
          { melodyFreq: 1174.66, kick: true, sleigh: true }, // D6
          { melodyFreq: null },
          { melodyFreq: 1174.66 },
          { melodyFreq: null },
          { melodyFreq: 987.77, melodyAccent: true, kick: true }, // B5
          { melodyFreq: null },
          { melodyFreq: 783.99, rim: true }, // G5
          { melodyFreq: null },
        ],
      },
      {
        // Cmaj7
        bass: 130.81,
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 1046.5, kick: true, sleigh: true }, // C6
          { melodyFreq: null },
          { melodyFreq: 1046.5 },
          { melodyFreq: null },
          { melodyFreq: 783.99, melodyAccent: true, kick: true }, // G5
          { melodyFreq: null },
          { melodyFreq: null, rim: true },
          { melodyFreq: null },
        ],
      },
      {
        // Fmaj9
        bass: 174.61,
        chord: [261.63, 329.63, 440.0, 523.25],
        steps: [
          { melodyFreq: 880.0, kick: true, sleigh: true }, // A5
          { melodyFreq: null },
          { melodyFreq: 880.0 },
          { melodyFreq: null },
          { melodyFreq: 1046.5, kick: true }, // C6
          { melodyFreq: 987.77 }, // B5
          { melodyFreq: 880.0, rim: true, sleigh: true }, // A5
          { melodyFreq: null },
        ],
      },
      {
        // Em7
        bass: 164.81,
        chord: [246.94, 293.66, 392.0, 493.88],
        steps: [
          { melodyFreq: 783.99, kick: true }, // G5
          { melodyFreq: 880.0 }, // A5
          { melodyFreq: 783.99, sleigh: true }, // G5
          { melodyFreq: null },
          { melodyFreq: 659.25, melodyAccent: true, kick: true }, // E5
          { melodyFreq: null },
          { melodyFreq: 587.33, rim: true }, // D5
          { melodyFreq: null },
        ],
      },
      {
        // Dm9 -> G13
        bass: 146.83,
        chord: [261.63, 329.63, 349.23, 440.0],
        steps: [
          { melodyFreq: 1174.66, kick: true, sleigh: true }, // D6
          { melodyFreq: null },
          { melodyFreq: 1174.66 },
          { melodyFreq: null },
          { melodyFreq: 1396.91, kick: true }, // F6
          { melodyFreq: 1174.66 }, // D6
          { melodyFreq: 987.77, rim: true, sleigh: true }, // B5
          { melodyFreq: null },
        ],
      },
      {
        // Cmaj9 peaceful close
        bass: 130.81,
        chord: [261.63, 329.63, 392.0, 493.88],
        steps: [
          { melodyFreq: 1046.5, melodyAccent: true, kick: true, sleigh: true }, // C6
          { melodyFreq: null },
          { melodyFreq: 1318.51 }, // E6
          { melodyFreq: null },
          { melodyFreq: 1046.5, kick: true }, // C6
          { melodyFreq: 783.99 }, // G5
          { melodyFreq: 523.25, rim: true, sleigh: true }, // C5
          { melodyFreq: null },
        ],
      },
    ],
  },
];

class ChristmasBackgroundMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mixBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private loopTimer: number | null = null;
  private userEnabled = true;
  private seasonalActive = true;
  private playing = false;
  private unlocked = false;
  private ducked = false;
  private suppressedByOtherMusic = false;
  private trackIndex = 0;
  private barInTrack = 0;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === 'false') {
          this.userEnabled = false;
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const l of this.listeners) {
      l();
    }
  }

  getPlaylist(): ChristmasTrackSummary[] {
    return CHRISTMAS_PLAYLIST.map((track, idx) => ({
      id: track.id,
      title: track.title,
      vibe: track.vibe,
      index: idx,
      total: CHRISTMAS_PLAYLIST.length,
    }));
  }

  getCurrentTrack(): ChristmasTrackSummary {
    const track = CHRISTMAS_PLAYLIST[this.trackIndex % CHRISTMAS_PLAYLIST.length];
    return {
      id: track.id,
      title: track.title,
      vibe: track.vibe,
      index: this.trackIndex % CHRISTMAS_PLAYLIST.length,
      total: CHRISTMAS_PLAYLIST.length,
    };
  }

  nextTrack(): ChristmasTrackSummary {
    this.trackIndex = (this.trackIndex + 1) % CHRISTMAS_PLAYLIST.length;
    this.barInTrack = 0;
    if (this.playing) {
      this.rescheduleTimer();
    }
    this.emit();
    return this.getCurrentTrack();
  }

  selectTrack(index: number): ChristmasTrackSummary {
    const safeIdx =
      ((Math.floor(index) % CHRISTMAS_PLAYLIST.length) + CHRISTMAS_PLAYLIST.length) %
      CHRISTMAS_PLAYLIST.length;
    this.trackIndex = safeIdx;
    this.barInTrack = 0;
    if (!this.userEnabled) {
      this.setEnabled(true);
    } else if (this.playing) {
      this.rescheduleTimer();
    } else {
      void this.unlockAndStart();
    }
    this.emit();
    return this.getCurrentTrack();
  }

  setEnabled(enabled: boolean): boolean {
    this.userEnabled = enabled;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
    if (enabled) {
      this.unlocked = true;
      if (this.suppressedByOtherMusic) {
        this.suppressedByOtherMusic = false;
      }
      if (this.seasonalActive) {
        void this.startLoop();
      }
    } else {
      this.stopLoop();
    }
    this.syncGain();
    this.emit();
    return this.userEnabled;
  }

  private getTargetGain(): number {
    if (!this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) return 0;
    return this.ducked ? 0.08 : 0.28;
  }

  private buildContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;

      this.ctx = new Ctx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(14, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.mixBus = this.ctx.createGain();
      this.mixBus.gain.setValueAtTime(1, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.getTargetGain(), this.ctx.currentTime);

      this.mixBus.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private async ensureRunningContext(): Promise<AudioContext | null> {
    if (!this.unlocked) return null;
    const ctx = this.buildContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    return ctx.state === 'running' ? ctx : null;
  }

  isUnlockedAndRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  async unlockAndStart(): Promise<boolean> {
    const wasUnlocked = this.unlocked;
    const wasPlaying = this.playing;
    this.unlocked = true;
    // Construct & resume AudioContext synchronously inside user gesture callstack for iOS WebKit
    const ctxSync = this.buildContext();
    if (ctxSync && ctxSync.state === 'suspended') {
      void ctxSync.resume().catch(() => {});
    }
    const ctx = await this.ensureRunningContext();
    if (!ctx) return false;

    if (this.userEnabled && this.seasonalActive && !this.suppressedByOtherMusic) {
      await this.startLoop();
    }
    this.syncGain();
    if (!wasUnlocked || wasPlaying !== this.playing) {
      this.emit();
    }
    return true;
  }

  setSeasonalActive(active: boolean) {
    if (this.seasonalActive === active) return;
    this.seasonalActive = active;
    if (!active) {
      this.stopLoop();
    } else if (this.unlocked && this.userEnabled && !this.suppressedByOtherMusic) {
      void this.startLoop();
    }
    this.syncGain();
    this.emit();
  }

  setSuppressedByOtherAudio(suppressed: boolean) {
    if (this.suppressedByOtherMusic === suppressed) return;
    this.suppressedByOtherMusic = suppressed;
    this.syncGain();
    if (!suppressed && this.unlocked && this.userEnabled && this.seasonalActive && !this.playing) {
      void this.startLoop();
    }
    this.emit();
  }

  setDucked(ducked: boolean) {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    this.syncGain();
  }

  isUserEnabled(): boolean {
    return this.userEnabled;
  }

  isActivelyPlaying(): boolean {
    return (
      this.playing &&
      this.userEnabled &&
      this.seasonalActive &&
      !this.suppressedByOtherMusic &&
      this.isUnlockedAndRunning()
    );
  }

  toggle(): boolean {
    return this.setEnabled(!this.userEnabled);
  }

  private syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.14);
  }

  private getSleighBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleRate = ctx.sampleRate;
    const duration = 0.11;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.028));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    freqStart: number,
    delaySec: number,
    durationSec: number,
    peak: number,
    type: OscillatorType = 'sine',
    cutoff = 2400,
    freqEnd?: number
  ) {
    if (!this.mixBus || ctx.state !== 'running') return;
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + durationSec);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.55), start + durationSec);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.001, peak),
      start + Math.min(0.018, durationSec * 0.3)
    );
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.mixBus);
    osc.start(start);
    osc.stop(start + durationSec + 0.03);
  }

  private playSleighJingle(ctx: AudioContext, delaySec: number, bright = false) {
    if (!this.mixBus || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    src.buffer = this.getSleighBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = bright ? 7400 : 5900;
    bp.Q.value = 3.0;

    const env = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(bright ? 0.22 : 0.14, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.mixBus);
    src.start(start);
    src.stop(start + 0.13);

    this.playTone(
      ctx,
      bright ? 2637 : 2093,
      delaySec,
      0.09,
      bright ? 0.055 : 0.038,
      'sine',
      6000
    );
  }

  private playShaker(ctx: AudioContext, delaySec: number) {
    if (!this.mixBus || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    src.buffer = this.getSleighBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4600;

    const env = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.08, start + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.mixBus);
    src.start(start);
    src.stop(start + 0.08);
  }

  private playBar = () => {
    if (!this.playing || !this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) {
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const track = CHRISTMAS_PLAYLIST[this.trackIndex % CHRISTMAS_PLAYLIST.length];
    const barIdx = this.barInTrack % track.bars.length;
    const bar = track.bars[barIdx];
    const eighthSec = track.barDurationMs / 1000 / 8;

    // 1. Warm bass groove
    this.playTone(ctx, bar.bass, 0.0, eighthSec * 3.4, 0.3, 'sine', 520);
    this.playTone(ctx, bar.bass * 1.5, eighthSec * 4, eighthSec * 2.8, 0.19, 'sine', 560);

    // 2. Chord cushion tailored to track vibe
    const chordWave: OscillatorType =
      track.instrument === 'warm_brass' ? 'sawtooth' : 'triangle';
    const chordCutoff = track.instrument === 'warm_brass' ? 1100 : 1550;
    const chordPeak = track.instrument === 'warm_brass' ? 0.055 : 0.11;
    bar.chord.forEach((freq, idx) => {
      this.playTone(
        ctx,
        freq,
        idx * 0.024,
        (track.barDurationMs / 1000) * 0.92,
        chordPeak,
        chordWave,
        chordCutoff
      );
    });

    // 3. Rhythmic percussion & lead holiday melody
    bar.steps.forEach((step, idx) => {
      const offset = idx * eighthSec;

      if (step.kick) {
        this.playTone(ctx, 136, offset, 0.22, 0.38, 'sine', 340, 48);
      }
      if (step.rim) {
        this.playTone(ctx, 295, offset, 0.075, 0.14, 'triangle', 1400, 125);
      }
      if (step.shaker) {
        this.playShaker(ctx, offset);
      }
      if (step.sleigh) {
        this.playSleighJingle(ctx, offset, idx % 4 === 2);
      }
      if (step.melodyFreq) {
        const peak = step.melodyAccent ? 0.25 : 0.2;
        if (track.instrument === 'afro_marimba') {
          this.playTone(
            ctx,
            step.melodyFreq,
            offset,
            step.melodyAccent ? 0.48 : 0.28,
            peak,
            'triangle',
            2600
          );
          this.playTone(ctx, step.melodyFreq * 2, offset, 0.11, peak * 0.28, 'sine', 4200);
        } else if (track.instrument === 'warm_brass') {
          this.playTone(
            ctx,
            step.melodyFreq,
            offset,
            step.melodyAccent ? 0.62 : 0.36,
            peak * 0.72,
            'triangle',
            2200
          );
          this.playTone(ctx, step.melodyFreq * 0.5, offset, 0.42, peak * 0.35, 'sine', 1400);
        } else if (track.instrument === 'lofi_rhodes') {
          this.playTone(
            ctx,
            step.melodyFreq,
            offset,
            step.melodyAccent ? 0.75 : 0.45,
            peak * 0.85,
            'sine',
            2000
          );
        } else {
          this.playTone(
            ctx,
            step.melodyFreq,
            offset,
            step.melodyAccent ? 0.62 : 0.32,
            peak,
            'sine',
            4200
          );
          this.playTone(ctx, step.melodyFreq * 2, offset, 0.16, peak * 0.22, 'sine', 6400);
        }
      }
    });

    // Advance bar & automatically transition to the next Christmas song cleanly
    this.barInTrack += 1;
    const totalBarsForTrack = track.bars.length * track.loopsBeforeNext;
    if (this.barInTrack >= totalBarsForTrack) {
      this.barInTrack = 0;
      this.trackIndex = (this.trackIndex + 1) % CHRISTMAS_PLAYLIST.length;
      const nextTrack = CHRISTMAS_PLAYLIST[this.trackIndex];
      if (nextTrack.barDurationMs !== track.barDurationMs) {
        this.scheduleNextTick(track.barDurationMs);
        this.emit();
        return;
      }
      this.emit();
    }
    this.scheduleNextTick(track.barDurationMs);
  };

  private scheduleNextTick(delayMs: number) {
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (!this.playing) return;
    this.loopTimer = window.setTimeout(this.playBar, delayMs);
  }

  private rescheduleTimer() {
    if (!this.playing) return;
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.playBar();
  }

  private async startLoop() {
    if (this.playing) return;
    const ctx = await this.ensureRunningContext();
    if (!ctx || !this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) {
      return;
    }
    this.playing = true;
    this.syncGain();
    this.playBar();
    this.emit();
  }

  private stopLoop() {
    this.playing = false;
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.syncGain();
    this.emit();
  }
}

export const christmasMusic = new ChristmasBackgroundMusic();
