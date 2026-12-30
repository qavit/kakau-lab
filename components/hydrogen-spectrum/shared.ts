/** What the two drawings share: element size, colours, number formats, label placement and gestures. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { visibleRgb } from "@/lib/science/hydrogen";
import type { Region } from "@/lib/science/hydrogen";
import { fromFraction, pan, selectUpper, showWholeSeries, zoomAt, zoomStep, type SpectrumState } from "@/models/hydrogen-spectrum";

export type Update = (change: (state: SpectrumState) => SpectrumState) => void;
export type Tr = <T>(zh: T, en: T) => T;

export function useSize<T extends Element>(): [RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Display colour of a line; null where there is nothing for the eye to see. The usual fading towards
 * both ends of the visible band is left out: a darker line would read as a weaker one.
 */
export function lineColor(wavelength: number): string | null {
  const rgb = visibleRgb(wavelength) && visibleRgb(Math.min(700, Math.max(420, wavelength)));
  return rgb ? `rgb(${rgb.join(" ")})` : null;
}

/** Colour words, so that hue is never the only way to tell a visible line. Boundaries are conventional, not sharp. */
export const HUES = [
  { from: 380, to: 430, zh: "紫", en: "violet" },
  { from: 430, to: 480, zh: "藍", en: "blue" },
  { from: 480, to: 500, zh: "藍綠", en: "blue-green" },
  { from: 500, to: 565, zh: "綠", en: "green" },
  { from: 565, to: 590, zh: "黃", en: "yellow" },
  { from: 590, to: 625, zh: "橙", en: "orange" },
  { from: 625, to: 750, zh: "紅", en: "red" },
] as const;

export const regionName = (region: Region, tr: Tr) => ({ ultraviolet: tr("紫外線", "ultraviolet"), visible: tr("可見光", "visible"), infrared: tr("紅外線", "infrared") })[region];

export function regionText({ region, wavelength }: { region: Region; wavelength: number }, tr: Tr): string {
  const hue = HUES.find(({ from, to }) => wavelength >= from && wavelength < to);
  return region === "visible" && hue ? tr(`可見光（${hue.zh}）`, `visible (${hue.en})`) : regionName(region, tr);
}

export const signed = (value: number, digits: number) => value.toFixed(digits).replace("-", "−");

/** Indices whose labels fit, taken in the given order of importance. Dropping one is preferred to an overlap. */
export function placeLabels(positions: readonly number[], gap: number): Set<number> {
  const kept: number[] = [];
  const result = new Set<number>();
  positions.forEach((x, i) => {
    if (kept.every((other) => Math.abs(other - x) >= gap)) { kept.push(x); result.add(i); }
  });
  return result;
}

/**
 * Left (or up) is always the high-energy side, so the arrow keys follow what is on screen in both views.
 * Shift with left and right slides the spectrum; +, − and 0 zoom, as in the other labs' figures.
 */
export function levelKeys(event: KeyboardEvent, state: SpectrumState, update: Update) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const view: Record<string, (s: SpectrumState) => SpectrumState> = {
    "+": (s) => zoomStep(s, 2), "=": (s) => zoomStep(s, 2), "-": (s) => zoomStep(s, 0.5), "0": showWholeSeries,
    ...(event.shiftKey && { ArrowLeft: (s: SpectrumState) => pan(s, -0.2), ArrowRight: (s: SpectrumState) => pan(s, 0.2) }),
  };
  if (view[event.key]) { event.preventDefault(); update(view[event.key]); return; }
  const steps: Record<string, number> = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
  const target = event.key === "Home" ? state.lower + 1 : event.key === "End" ? Infinity : steps[event.key] ? state.upper + steps[event.key] : null;
  if (target === null) return;
  event.preventDefault();
  update((s) => selectUpper(s, target));
}

/** Pinch on a trackpad (or Ctrl/⌘ + wheel) zooms, sideways scrolling pans, plain scrolling is left to the page. */
export function useWheel<T extends Element>(ref: RefObject<T | null>, update: Update, energyAt: (x: number, y: number, state: SpectrumState) => number) {
  const at = useRef(energyAt);
  useEffect(() => { at.current = energyAt; });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onWheel = (raw: Event) => {
      const event = raw as WheelEvent;
      const box = element.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const factor = Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.012);
        update((s) => zoomAt(s, factor, at.current(event.clientX - box.left, event.clientY - box.top, s)));
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        event.preventDefault();
        update((s) => pan(s, event.deltaX / box.width));
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [ref, update]);
}

/** One finger picks (`pick` gets the point and whether the pointer has moved), two fingers pinch and slide the spectrum. */
export function usePointers(state: SpectrumState, update: Update, pick: (x: number, y: number, moved: boolean) => void, pinch: boolean) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; moved: boolean; state: SpectrumState } | null>(null);
  const point = (event: PointerEvent<Element>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top, width: box.width };
  };
  const end = (event: PointerEvent<Element>) => { pointers.current.delete(event.pointerId); if (pointers.current.size === 0) start.current = null; };
  return {
    onPointerDown: (event: PointerEvent<Element>) => {
      if (event.button !== 0) return;
      const { x, y } = point(event);
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, { x, y });
      if (pointers.current.size === 1) { start.current = { x, y, moved: false, state }; pick(x, y, false); } else if (start.current) {
        // It was the first finger of a pinch, not a choice of line.
        const before = start.current.state;
        start.current = null;
        update(() => before);
      }
    },
    onPointerMove: (event: PointerEvent<Element>) => {
      const before = pointers.current.get(event.pointerId);
      if (!before) return;
      const { x, y, width } = point(event);
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      pointers.current.set(event.pointerId, { x, y });
      if (other) {
        if (!pinch) return;
        const spread = (p: { x: number }) => Math.max(24, Math.abs(p.x - other.x));
        const centre = (x + other.x) / 2, factor = spread({ x }) / spread(before), slide = (before.x - x) / 2 / width;
        update((s) => pan(zoomAt(s, factor, fromFraction(centre / width, s.window, s.axis)), slide));
      } else if (start.current) {
        start.current.moved ||= Math.hypot(x - start.current.x, y - start.current.y) > 4;
        if (start.current.moved) pick(x, y, true);
      }
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}
