"use client";

import { useEffect, useState } from "react";

/** Drawings are sized in real CSS pixels, so paper speed and vector scales mean what they say. */
export function useWidth<T extends Element>() {
  // a state ref: the measured element is replaced when a secondary view opens or closes
  const [element, ref] = useState<T | null>(null);
  const [width, setWidth] = useState(960);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [ref, width] as const;
}

export const BLOCK = 56;
const PAD = 32;
export const pxPerMetre = (width: number) => (width - 2 * PAD) / 0.4;
export const xToPx = (width: number, x: number) => width / 2 + x * pxPerMetre(width);

export const DASH = [undefined, "10 6", "2 5"] as const; // line style per identity

/** Body identity is shape, name and line style; colour is left to physical quantities. */
export function Glyph({ id, x, y, size = 7 }: { id: number; x: number; y: number; size?: number }) {
  if (id === 0) return <circle className="spring-glyph" cx={x} cy={y} r={size} />;
  if (id === 1) return <rect className="spring-glyph" x={x - size} y={y - size} width={2 * size} height={2 * size} />;
  return <path className="spring-glyph" d={`M${x} ${y - size}l${size} ${1.8 * size}h${-2 * size}z`} />;
}
