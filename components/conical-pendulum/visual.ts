import { TOKEN_OF } from "@/components/stage3d/palette";
/** Colours on the dark stage (3D scene and diagrams). The page colours of the same quantities are in the CSS. */
export const STAGE = {
  L: "#cfdbe4", theta: "#9bd7dd", m: "#e8f1f6", w: "#ffd60a", T: "#c3a6ff", R: "#ffffff", h: "#d9c38c",
  v: "#5cc2ff", a: "#ff7fa0", FT: "#ff9f45", mg: "#b5e655", Fnet: "#f08cf0",
  support: "#6f8ea3", ground: "#14324a", grid: "#1f3d55", bob: "#e8f1f7", cone: "#9bd7dd", orbit: "#9db4c4", label: "#e8f1f6", back: "#081c2c",
} as const;

/** The same colours for inline SVG, where they follow the canvas theme. */
export const STAGE_SVG = Object.fromEntries(Object.entries(STAGE).map(([key, hex]) => [key, `var(${TOKEN_OF[hex]}, ${hex})`])) as Record<keyof typeof STAGE, string>;
