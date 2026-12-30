import type { PointerEvent } from "react";

export type Marks = [number, number];

/** Drag whichever time line is nearer to the pressed instant. */
export function dragMarks(event: PointerEvent, marks: Marks, timeAt: (e: PointerEvent) => number, onMarks: (m: Marks) => void) {
  const at = timeAt(event);
  if (event.type === "pointerdown") {
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  } else if (!(event.currentTarget as Element).hasPointerCapture(event.pointerId)) return;
  const nearer = Math.abs(marks[0] - at) <= Math.abs(marks[1] - at) ? 0 : 1;
  const next: Marks = [marks[0], marks[1]];
  next[nearer] = Math.max(0, Math.round(at * 100) / 100);
  onMarks(next);
}
