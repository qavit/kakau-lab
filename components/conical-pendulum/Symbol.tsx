import { INFO, type Q } from "./quantities";

/** A quantity's symbol in its colour, subscript upright: F_T, F_net. */
export function S({ id }: { id: Q }) {
  const { sym, sub, q } = INFO[id];
  return <span className={`q q-${q}`} data-q={q}><var className="sx-sym">{sym}</var>{sub && <sub>{sub}</sub>}</span>;
}
