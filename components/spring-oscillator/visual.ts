/* The UCM visual language on the dark stage: a colour always names a physical quantity, never a body. Time, velocity,
 * acceleration, ω and angle are UCM's; force and the two energies are new here. The same quantities have text colours
 * for the light and dark page in spring-oscillator.css (--q-*). */
export const Q = {
  neutral: "var(--st-ink, #e8f1f6)",
  angle: "var(--st-angle, #9bd7dd)",
  omega: "var(--st-w, #ffd60a)",
  time: "var(--st-t, #c3a6ff)",
  velocity: "var(--st-v, #5cc2ff)",
  acceleration: "var(--st-a, #ff7fa0)",
  force: "var(--st-f, #ff9f45)",
  kinetic: "var(--st-k, #b5e655)",
  potential: "var(--st-f, #ff9f45)", // the work of the spring force; told apart from K by hatching and its letter
  guide: "var(--st-guide, #8fb3c9)",
} as const;
