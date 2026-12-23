import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";

export type ViewportOptions = {
  host: HTMLDivElement;
  /** Initial camera placement, in model units. */
  position: readonly [number, number, number];
  /** Initial orbit target. Defaults to the origin. */
  target?: readonly [number, number, number];
  /** Which axis points up on screen. Kakau Lab models are z-up. */
  up?: readonly [number, number, number];
  fov?: number;
  /**
   * Uses an orthographic camera instead, whose view spans this many model units along the host's shorter
   * side: no foreshortening, so lengths compare directly. `fov` is then ignored.
   */
  orthographicSpan?: number;
  near?: number;
  far?: number;
  /** Required when the viewport is captured to PNG after the frame has been presented. */
  preserveDrawingBuffer?: boolean;
  /**
   * Screen-space thick lines (`makeWideLine`) whose materials must know the viewport size to
   * hold their intended width. Read fresh on every resize, so rebuilt line sets stay correct.
   */
  lineMaterials?: () => LineMaterial[];
  /**
   * Called after the drawing buffer changed size, which clears it. A scene that draws on demand should draw
   * here, or one empty frame is shown.
   */
  onResize?: () => void;
};

/**
 * One host element, scene, camera, renderer, and orbit control set, kept in sync with the
 * host's size. Owns no model knowledge — every model builds its own scene contents.
 */
export type Viewport<C extends THREE.PerspectiveCamera | THREE.OrthographicCamera = THREE.PerspectiveCamera> = {
  readonly host: HTMLDivElement;
  readonly scene: THREE.Scene;
  readonly camera: C;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly canvas: HTMLCanvasElement;
  /** Distance from the camera to its orbit target, for distance-adaptive labelling. */
  cameraDistance: () => number;
  /**
   * Pushes the current viewport size into the tracked line materials. Call after rebuilding
   * them; resizing does it automatically.
   */
  syncLineMaterials: () => void;
  /** Advances the damped controls and draws one frame. */
  tick: () => void;
  /** Draws one frame without advancing the controls. */
  render: () => void;
  /** Returns the camera to the position and target it was created with. */
  resetCamera: () => void;
  dispose: () => void;
};

export function createViewport(options: ViewportOptions & { orthographicSpan: number }): Viewport<THREE.OrthographicCamera>;
export function createViewport(options: ViewportOptions & { orthographicSpan?: undefined }): Viewport;
export function createViewport(options: ViewportOptions): Viewport<THREE.PerspectiveCamera | THREE.OrthographicCamera> {
  const {
    host,
    position,
    target = [0, 0, 0],
    up = [0, 0, 1],
    fov = 40,
    orthographicSpan,
    near = 0.01,
    far = 100,
    preserveDrawingBuffer = false,
    lineMaterials,
    onResize,
  } = options;

  const scene = new THREE.Scene();
  const camera = orthographicSpan === undefined
    ? new THREE.PerspectiveCamera(fov, 1, near, far)
    : new THREE.OrthographicCamera(-1, 1, 1, -1, near, far);
  camera.up.set(up[0], up[1], up[2]);
  camera.position.set(position[0], position[1], position[2]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(target[0], target[1], target[2]);
  controls.update();

  // LineMaterial widths are expressed in the same units passed to setSize, i.e. CSS pixels.
  let size = { width: 0, height: 0 };
  const syncLineMaterials = () => {
    if (!size.width || !size.height) return;
    lineMaterials?.().forEach((material) => material.resolution.set(size.width, size.height));
  };
  const resize = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    size = { width, height };
    renderer.setSize(width, height, false);
    if (camera instanceof THREE.PerspectiveCamera) camera.aspect = width / height;
    else {
      const unitsPerPixel = (orthographicSpan ?? 1) / Math.min(width, height);
      camera.right = (width * unitsPerPixel) / 2;
      camera.top = (height * unitsPerPixel) / 2;
      camera.left = -camera.right;
      camera.bottom = -camera.top;
    }
    camera.updateProjectionMatrix();
    syncLineMaterials();
    onResize?.();
  };
  let resizeFrame = 0;
  const resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  });
  resizeObserver.observe(host);
  resize();

  return {
    host,
    scene,
    camera,
    renderer,
    controls,
    canvas: renderer.domElement,
    cameraDistance: () => camera.position.distanceTo(controls.target),
    syncLineMaterials,
    tick() {
      controls.update();
      renderer.render(scene, camera);
    },
    render() {
      renderer.render(scene, camera);
    },
    resetCamera() {
      camera.position.set(position[0], position[1], position[2]);
      controls.target.set(target[0], target[1], target[2]);
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = 1;
        camera.updateProjectionMatrix();
      }
      controls.update();
    },
    dispose() {
      cancelAnimationFrame(resizeFrame);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Drives `step` immediately and then on every animation frame. Returns a function that stops the loop. */
export function createRenderLoop(step: () => void) {
  let frame = 0;
  const run = () => {
    frame = requestAnimationFrame(run);
    step();
  };
  run();
  return () => cancelAnimationFrame(frame);
}
