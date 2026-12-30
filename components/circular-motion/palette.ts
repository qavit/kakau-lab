/** Fixed data colours for the dark scientific surface. Colour is never the only code: each vector also has
 *  its own line style and a letter label. Deliberately not the repo's coordinate-system colours
 *  (equatorial red, ecliptic yellow, horizontal green), because these are vectors, not coordinates. */
export const UCM_COLORS = {
  surface: "#0d2b41",
  axis: "#6f8da3",
  circle: "#8fb3c9",
  position: "#c9d6df",
  velocity: "#59b8ff",
  acceleration: "#ff8fb1",
  dv: "#ffd36b",
  v2: "#a9d4ff",
  object: "#ffffff",
  trail: "#59b8ff",
  text: "#e8f1f6",
} as const;
