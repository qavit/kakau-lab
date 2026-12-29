// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/typeset.tsx. Keep behaviour in step; see docs/audits.
import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/* Physical quantities in running text and figures: variables italic, the operator Δ and the constant π upright, units
 * left in the page font. A letter is a unit when it follows a number or "/", or stands alone in "（m）". An "a"/"A"
 * followed by a word is the English article. */
const SYMBOL = /([Δπ]|[θωφ]|(?<![A-Za-z/'’]|\d\s|單位\s|unit\s|（(?=m）)|\((?=m\)))(?:[TtvfkxEKUF](?![A-Za-z])|[aA](?![A-Za-z]| [A-Za-z])|m(?![A-Za-z²/])))/;
const PASSED = ["children", "top", "bottom", "title", "defs", "relations"] as const;

function split(text: string, svg: boolean): ReactNode {
  const parts = text.split(SYMBOL);
  if (parts.length === 1) return text;
  const Tag = svg ? "tspan" : "var";
  return parts.map((part, i) => (i % 2 ? <Tag key={i} className={/[Δπ]/.test(part) ? "sx-sym up" : "sx-sym"}>{part}</Tag> : part));
}

export function typeset(node: ReactNode, svg = false): ReactNode {
  if (typeof node === "string") return split(node, svg);
  if (Array.isArray(node)) {
    // "{value} s" arrives as two pieces: join them, so that the unit is seen next to its number.
    const joined: ReactNode[] = [];
    for (const item of Children.toArray(node)) {
      const last = joined[joined.length - 1];
      if ((typeof item === "string" || typeof item === "number") && (typeof last === "string" || typeof last === "number")) joined[joined.length - 1] = `${last}${item}`;
      else joined.push(item);
    }
    return joined.map((item, i) => (typeof item === "string" ? <Fragment key={`t${i}`}>{split(item, svg)}</Fragment> : typeset(item, svg)));
  }
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Record<string, unknown>>;
  const { type, props } = element;
  if (type === "var" || type === "tspan" || type === "option" || String(props.className ?? "").includes("sx-unit")) return element;
  // A component's root may already be inside a figure (<g>, <text>): an HTML <var> there would not be drawn.
  const inSvg = svg || type === "svg" || type === "g" || type === "text";
  const next: Record<string, unknown> = {};
  for (const key of PASSED) {
    // A string `title` on a DOM element is a tooltip attribute, not content.
    if (props[key] === undefined || (key === "title" && typeof type === "string")) continue;
    next[key] = typeset(props[key] as ReactNode, inSvg);
  }
  return Object.keys(next).length ? cloneElement(element, next) : element;
}

/** A component whose rendered text is typeset. */
export function typed<P>(render: (props: P) => ReactNode) {
  return function Typed(props: P) {
    return typeset(render(props));
  };
}
