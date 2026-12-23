/** Display scales shared by the 3D scene and the 2D plots. */

/** A round tick spacing in a₀ giving two to five ticks per half axis. */
export function tickStep(halfSize: number): number {
  return [0.5, 1, 2, 5, 10, 20].find((step) => halfSize / step <= 5) ?? 50;
}

/** The longest round length in a₀ that fits in `maxPixels`, for a scale bar. */
export function scaleBar(pixelsPerBohr: number, maxPixels = 110): number {
  return [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find((length) => length * pixelsPerBohr <= maxPixels) ?? 0.05;
}

/** Point diameter in CSS pixels: larger while there are few points. The same for every point on screen. */
export function sampleSize(count: number): number {
  const t = Math.log10(Math.max(count, 1) / 100) / Math.log10(200); // 0 at 100 points, 1 at 20 000
  return 6 - 4.2 * Math.min(1, Math.max(0, t));
}

/** Top of the P(r) axis: the theoretical peak with headroom, doubled until the tallest bar fits. */
export function distributionTop(peak: number, tallestBar: number): number {
  let top = peak * 1.18;
  while (tallestBar > top) top *= 2;
  return top;
}
