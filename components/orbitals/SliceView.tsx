"use client";

import { useEffect, useRef } from "react";
import type { OrbitalSlice } from "@/lib/science/orbitals/slice";
import { DENSITY_DECADES, css, densityColor, signedColor, strength } from "./palette";
import { tickStep } from "./scene";
import styles from "./OrbitalExplorerPoc.module.css";

type Props = {
  slice: OrbitalSlice;
  quantity: "density" | "psi";
  scale: "linear" | "log";
  /** Density level of the 3D surface, drawn as a contour; undefined while the point cloud is shown. */
  contour?: number;
  name: string;
};

export default function SliceView({ slice, quantity, scale, contour, name }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { plane, size, halfSize, psi, peak, nodal } = slice;
  const logarithmic = scale === "log";
  const decades = quantity === "density" ? DENSITY_DECADES : DENSITY_DECADES / 2;

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const image = context.createImageData(size, size);
    for (let i = 0; i < psi.length; i += 1) {
      // Rounding noise on a nodal plane is zero, not a faint pattern.
      const relative = nodal ? 0 : Math.abs(psi[i]) / peak;
      let color = quantity === "density"
        ? densityColor(strength(relative * relative, logarithmic, decades))
        : signedColor(strength(relative, logarithmic, decades), psi[i]);
      if (contour !== undefined && !nodal) {
        const inside = psi[i] ** 2 >= contour;
        const right = (i + 1) % size ? psi[i + 1] ** 2 >= contour : inside;
        const below = i + size < psi.length ? psi[i + size] ** 2 >= contour : inside;
        if (inside !== right || inside !== below) color = [255, 255, 255];
      }
      image.data.set([...color, 255], 4 * i);
    }
    context.putImageData(image, 0, 0);
  }, [psi, size, peak, nodal, quantity, logarithmic, decades, contour]);

  const [horizontal, vertical] = plane;
  const quantityName = quantity === "density" ? "機率密度 |ψ|²" : "波函數 ψ";
  const step = tickStep(halfSize);
  const ticks: number[] = [];
  for (let value = -Math.floor(halfSize / step) * step; value <= halfSize; value += step) ticks.push(value);
  const percent = (value: number) => `${50 + (value / halfSize) * 50}%`;
  const samples = Array.from({ length: 21 }, (_, i) => i / 20);
  const gradient = quantity === "density"
    ? samples.map((t) => css(densityColor(t)))
    : samples.map((t) => css(signedColor(Math.abs(2 * t - 1), 2 * t - 1)));
  const zero = logarithmic ? `≤10⁻${decades === 6 ? "⁶" : "³"}` : "0";

  return (
    <figure className={styles.slice}>
      <div className={styles.sliceFrame}>
        <canvas ref={canvasRef} width={size} height={size} role="img"
          aria-label={`${name} 在 ${plane} 平面的${quantityName}${nodal ? "：此平面是節面，數值處處為零" : ""}`} />
        {nodal && <p className={styles.nodal}>{plane} 平面是 {name} 的節面：ψ 處處為 0，不是沒有資料。</p>}
        {ticks.map((value) => <span key={`h${value}`} className={styles.tickX} style={{ left: percent(value) }}>{value}</span>)}
        {ticks.map((value) => <span key={`v${value}`} className={styles.tickY} style={{ bottom: percent(value) }}>{value}</span>)}
      </div>
      <figcaption>
        <span>橫軸 {horizontal}、縱軸 {vertical}（單位 a₀）{contour !== undefined && !nodal ? "；白線＝與 3D 等值面相同的密度" : ""}</span>
        <span className={styles.colorbar}>
          <span>{quantity === "density" ? zero : "−最大"}</span>
          <i style={{ background: `linear-gradient(90deg, ${gradient.join(",")})` }} />
          <span>{quantity === "density" ? "最大" : "+最大"}</span>
        </span>
        <span>{logarithmic ? `對數色階：跨 ${decades} 個數量級，更小的值與 0 同色` : "線性色階"}（以全空間最大值為 1）</span>
      </figcaption>
    </figure>
  );
}
