/** Quantities set as in the periodic labs: variables in Kakau Math italic, indices that are numbers or names upright. */
import { Fragment, type ReactNode } from "react";

const MARK = /(\{[^}]+\}|_\{[^}]+\}|_\[[^\]]+\]|\|[^|]+\|)/;

/** `{E}` is a variable, `_{n}` a variable subscript, `_[3]` an upright one: "{E}_{n} = −13.6 eV / {n}²". `|m⁻¹|` is kept as a unit. */
export function rich(text: string): ReactNode {
  return text.split(MARK).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    if (part.startsWith("_[")) return <sub key={i}>{part.slice(2, -1)}</sub>;
    if (part.startsWith("|")) return <span key={i} className="sx-unit">{part.slice(1, -1)}</span>;
    if (part.startsWith("_{")) return <sub key={i}><var className="sx-sym">{part.slice(2, -1)}</var></sub>;
    return <var key={i} className="sx-sym">{part.slice(1, -1)}</var>;
  });
}

/** "n = 5" inside a drawing. */
export const Level = ({ n }: { n: number }) => <><tspan className="sx-sym">n</tspan>{` = ${n}`}</>;
