/**
 * The end-of-timer chime, synthesised with Web Audio (no sound file): two soft bell strikes,
 * each a sine with a quieter octave above it, fading out over about a second.
 */

/** Notes of the chime: [frequency in Hz, start in s]. A falling fifth, then the octave. */
const STRIKES: readonly (readonly [number, number])[] = [
  [1174.66, 0], // D6
  [783.99, 0.22], // G5
  [1567.98, 0.5], // G6
];
const ATTACK_S = 0.012;
const DECAY_S = 1.1;
const OVERTONE_GAIN = 0.28;
const PEAK_GAIN = 0.32;

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") return null;
  context ??= new window.AudioContext();
  return context;
}

function strike(ctx: AudioContext, frequency: number, at: number, volume: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, PEAK_GAIN * volume), at + ATTACK_S);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + DECAY_S);
  gain.connect(ctx.destination);
  [
    [frequency, 1],
    [frequency * 2, OVERTONE_GAIN],
  ].forEach(([hz, level]) => {
    const tone = ctx.createOscillator();
    const toneGain = ctx.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(hz, at);
    toneGain.gain.setValueAtTime(level, at);
    tone.connect(toneGain).connect(gain);
    tone.start(at);
    tone.stop(at + DECAY_S + 0.05);
  });
}

/** Plays the chime at `volume` (0-1). Silent where Web Audio is missing. */
export function playChime(volume: number): void {
  const ctx = audio();
  if (!ctx) return;
  const play = () => {
    const start = ctx.currentTime + 0.02;
    STRIKES.forEach(([hz, offset]) => strike(ctx, hz, start + offset, volume));
  };
  if (ctx.state === "suspended") {
    ctx.resume().then(play).catch((e) => console.error("[timers] cannot play the chime", e));
  } else {
    play();
  }
}
