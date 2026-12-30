/** Schedules one tick per passage through equilibrium on an injected audio context. No DOM, no frame detection. */
import { zeroCrossings } from "../lib/science/springOscillator.ts";
import type { Experiment } from "./spring-oscillator.ts";

export interface AudioLike {
  currentTime: number;
  destination: unknown;
  createOscillator(): { frequency: { value: number }; connect(node: unknown): void; start(when: number): void; stop(when?: number): void; disconnect(): void };
  createGain(): { gain: { value: number; setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void }; connect(node: unknown): void };
}

export const PITCH = [440, 660, 880] as const; // Hz, by oscillator id
const LOOKAHEAD = 0.15; // s of wall clock
const LENGTH = 0.04;

type Tone = ReturnType<AudioLike["createOscillator"]>;
interface Track { key: string; until: number; tones: { tone: Tone; when: number }[] }

export function createMetronome(context: AudioLike) {
  const tracks = new Map<number, Track>();
  const cancel = (id: number) => {
    for (const { tone, when } of tracks.get(id)?.tones ?? []) {
      if (when + LENGTH <= context.currentTime) continue;
      tone.stop();
      tone.disconnect();
    }
    tracks.delete(id);
  };
  const stop = () => [...tracks.keys()].forEach(cancel);

  function sync(e: Experiment) {
    if (!e.playing) return stop();
    for (const id of [...tracks.keys()]) if (!e.oscillators.some((o) => o.id === id)) cancel(id);
    for (const o of e.oscillators) {
      const piece = o.pieces[o.pieces.length - 1];
      if (piece.kind === "held") { cancel(o.id); continue; }
      const key = [piece.t0, piece.x, piece.v, piece.m, piece.k, e.rate].join(":");
      let track = tracks.get(o.id);
      if (!track || track.key !== key) {
        cancel(o.id);
        track = { key, until: Math.max(e.t, piece.t0), tones: [] };
        tracks.set(o.id, track);
      }
      const from = Math.max(track.until, e.t);
      const to = e.t + LOOKAHEAD * e.rate;
      if (to <= from) continue;
      for (const tau of zeroCrossings(piece, piece, from - piece.t0, to - piece.t0)) {
        const when = context.currentTime + (piece.t0 + tau - e.t) / e.rate;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = PITCH[o.id];
        gain.gain.setValueAtTime(0.12, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + LENGTH);
        tone.connect(gain);
        gain.connect(context.destination);
        tone.start(when);
        tone.stop(when + LENGTH);
        track.tones.push({ tone, when });
      }
      track.until = to;
      track.tones = track.tones.filter((t) => t.when + LENGTH > context.currentTime);
    }
  }
  return { sync, stop };
}
