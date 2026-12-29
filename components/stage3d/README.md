# stage3d — shared real-time 3D stage (React + plain three.js)

The model owns the physics and its state. The stage owns camera, gestures, picking, labels and disposal, and only reads.
World coordinates are **z-up**; the ground/disk plane is xy. No render loop: a frame is drawn when React re-renders the
stage (new `state`), when the camera changes, on resize, or on `invalidate()`. So drive animation by changing state
(`usePlayLoop` in `components/periodic/TimeBar.tsx`).

The page must be inside `.sx` (PeriodicShell does it) and its route must import `app/lab-c2.css` and
`app/spring-oscillator.css`.

```tsx
"use client";
import * as THREE from "three";
import { Stage3D, createArrow, standardViews, type BuildContext, type Vec3 } from "@/components/stage3d";

interface Scene { puck: Vec3; v: Vec3 }

// Called once per mount. Keep it outside the component (or give the Stage a `key` to rebuild).
function build({ scene, addDraggable, color }: BuildContext) {
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#d9e4ea" }));
  const v = createArrow({ color: color("--q-velocity"), radius: 0.015 });
  scene.add(puck, v.object);
  addDraggable("puck", puck, { priority: 1 });
  return { update(s: Scene) { puck.position.set(...s.puck); v.set(s.puck, s.v); } };
}

<Stage3D id="disk" label={tr("旋轉圓盤，可拖曳圓片", "Rotating disk; pucks can be dragged")}
  state={scene} build={build}
  views={[...standardViews(1.3), { id: "follow", label: ["隨盤", "With disk"], azimuth: -90, elevation: 40, span: 1.3,
    follow: () => ({ azimuth: angleRef.current * 180 / Math.PI - 90 }) }]}
  labels={[{ id: "v", at: tip, text: "v", q: "velocity" }]}
  drag={{ onStart: () => true, onMove: (i) => move(i.world), onEnd: (i) => fling(i.velocity) }}
  onTap={(t) => { const p = t.onPlane(); if (p) place(p); }}
  bar={timeBar} />
```

## API

`<Stage3D>` props: `id`, `label`, `views`, `state`, `build`, `labels?`, `drag?`, `onTap?`, `bar?` (shown in full screen —
pass the same time bar you render under the stage), `initialProjection?`, `className?`, `children?` (overlay).

- **build(ctx)** — `ctx.scene` (lights already added: hemisphere + one directional), `ctx.invalidate()`,
  `ctx.color("--q-velocity")`, `ctx.addDraggable(id, object, options)`, `ctx.track(id, object)` (test hook only). Both
  return a remover. Returns `{ update(state, frame), dispose? }`. Geometries, materials and textures left in the scene
  are disposed for you; `dispose` is for anything else.
- **frame** — `camera`, `width`, `height` (CSS px; use for `LineMaterial.resolution`), `view`, `projection`, `pixel`
  (world units per CSS px at the target, for constant-size markers), `reducedMotion`, `color()`.
- **views** — `{ id, label: [zh, en], azimuth, elevation, span, target?, follow? }`. Angles in **degrees**; `span` is the
  half-size that must fit the shorter side. `standardViews(span, target?)` gives `oblique`, `top` (x right, y up) and
  `side` (from −y). `follow()` is read every frame and overrides those fields; the reader's own orbit/zoom/pan stays
  added on top. The first view is the default. Camera state is remembered per `id` while the page lives.
- **drag** — `onStart(info)` (return `false` to give the gesture to the camera), `onMove`, `onEnd`. `info`: `id`,
  `world`/`start` (on the drag plane), `ray`, `point` (stage px), `velocity` (world units per **wall** second, last
  100 ms; zero if the pointer had stopped), `samples`, `cancelled`, `pointerType`. A second finger within the first 10 px
  turns a touch drag into a pinch: `onEnd` then has `cancelled: true` (undo anything `onStart` did). Options: `plane` (default horizontal
  through the object; `"view"`; `{point, normal}`; or a function), `priority`, `radius` (extra hit radius in px,
  default 22; use `0` for a large surface such as a disk). Dragging does **not** need the object to move — update state.
  Every drag needs a keyboard equivalent in your controls; the stage does not provide one.
- **labels** — `{ id, at: Vec3 | () => Vec3 | null, text, q?, offset?, priority? }`, HTML, projected each frame, kept
  inside the stage and nudged off each other and the buttons. Use `offset` to sit beside an object. They are not
  clickable.
- **createArrow({ color, radius, headLength, headRadius, min, opacity })** → `{ object, set(origin, vector), setColor }`.
  World units; shrinks as a whole when short, hidden below `min`.
- **useReducedMotion()** — do not auto-play when true. The stage itself never animates the camera.

## Gestures

Mouse: drag = orbit, right/middle or Shift+drag = pan, Ctrl/⌘+wheel (any wheel in full screen) = zoom. Touch: one finger
orbit, two fingers pinch zoom and pan; the canvas takes all touches (`touch-action: none`), the page scrolls from
outside the stage (height is capped at 62dvh). Keyboard, canvas focused: arrows orbit, Shift+arrows pan, `+`/`-` zoom,
`0` reset. Buttons: views, projection, zoom, reset view, full screen.
Views and projection share one sideways-scrolling row; zoom/reset sit in a row on narrow screens. Lines and points are
ignored by picking (give a draggable a mesh or a `radius`).

Stage quantity colours (dark surface, both themes): `--q-velocity --q-acceleration --q-time --q-omega --q-angle
--q-theta --q-force --q-kinetic --q-potential --q-arc --q-s`. Define others on `.your-lab .s3`.

## Without WebGL

A message (`data-testid="stage3d-problem"`, `data-problem="unavailable" | "lost"`, `role="alert"`); never a 2D
substitute. Add `?nowebgl=1` to force it.

## Test hook

Root `[data-stage3d="<id>"]` has `data-view`, `data-projection`, `data-azimuth`, `data-elevation` (degrees),
`data-span`, `data-target`, `data-frames`, and `data-dragging` during a drag. Also:

```ts
const at = await page.locator('[data-stage3d="disk"]').evaluate((el: any) => el.__stage3d.project("puck")); // client px
// el.__stage3d.ids(), .projectPoint([x, y, z]), .loseContext()
```

## Page shell and time bar (`components/periodic/`)

- `PeriodicShell` — `locale`, `path`, `className?`, `title`, `mode`/`onMode` (`"concepts" | "explore"`), `encode()` (the
  `s` parameter; used by share and the language link), `badShare?`, `onReset`, `glossary`
  (`{ "zh-TW": { key: {name, symbol?, unit?, plain, eq?, note?} }, en: {…} }`), `settings?`, `theory`
  (`{ paragraphs, version, references: [name, url][] }`), `children`. Provides `LocaleCtx`, explanation mode, linked
  highlight (`data-q`) and operation trends. Remount your views on reset (`key`).
- `periodic/explain` — `Term k="…"`, `Note`. Use these, not the spring ported ones (their glossary is fixed).
- `periodic/TimeBar` — `playing`, `onPlay`, `t`, `onStep(±1)`, `stepSize?`, `canStepBack?`, `onRestart?`, `rate`,
  `rates`, `onRate`, `scrub?`, `children?`; `usePlayLoop(playing, tick(elapsedWallSeconds), pause)` — advance your
  model with a fixed step there and cap long gaps.
- Import directly: `spring-oscillator/ported/{parts (ParamSlider, Sym, fmt), operation (useTrend), secondary,
  typeset}`. Do not call `useOperationListeners`/`useLinkedHighlight` again. `ported/viewer` is SVG only.
