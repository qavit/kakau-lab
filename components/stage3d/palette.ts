import * as THREE from "three";

/** Scene code writes the dark canvas colours; here each one is looked up as a `--st-*` token of the current theme. */
export const TOKEN_OF: Record<string, string> = {
  "#e8f1f7": "--st-solid",
  "#c9a771": "--st-disk",
  "#dcbb89": "--st-disktop",
  "#8a6334": "--st-diskline",
  "#8fd8ee": "--st-ice",
  "#f2a33a": "--st-wood",
  "#ef6a7a": "--st-rubber",
  "#081c2c": "--st-bg",
  "#0d2b41": "--st-panel",
  "#e8f1f6": "--st-ink",
  "#9db4c4": "--st-mute",
  "#1f3d55": "--st-grid",
  "#6f8ea3": "--st-control",
  "#14324a": "--st-ground",
  "#173f55": "--st-selected",
  "#ffffff": "--st-white",
  "#9bd7dd": "--st-angle",
  "#5cc2ff": "--st-v",
  "#ff7fa0": "--st-a",
  "#ff9f45": "--st-f",
  "#c3a6ff": "--st-t",
  "#ffd60a": "--st-w",
  "#b5e655": "--st-k",
  "#4ade9f": "--st-n",
  "#cfdbe4": "--st-l",
  "#d9c38c": "--st-h",
  "#f08cf0": "--st-net",
  "#d5dee6": "--st-gravity",
  "#8fb3c9": "--st-guide",
  "#44586a": "--st-road",
  "#24415a": "--st-bank",
  "#c9d6e0": "--st-car",
};

const grey = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b).toString(16).padStart(2, "0");
  return `#${y}${y}${y}`;
};

type Painted = { color: THREE.Color; userData: { base?: string; applied?: string } };

/** Recolours materials and lights for the theme read from `style`. Safe to call every frame: a colour set by the
 *  scene since the last call becomes the new base. */
export function paint(scene: THREE.Scene, style: CSSStyleDeclaration) {
  const mono = style.getPropertyValue("--st-mono").trim() === "1";
  const themed = (base: string) => {
    const token = TOKEN_OF[base];
    return (token && style.getPropertyValue(token).trim()) || (mono ? grey(base) : base);
  };
  const apply = (target: Painted, color: THREE.Color = target.color, slot = "") => {
    const now = `#${color.getHexString()}`;
    const data = target.userData as Record<string, string | undefined>;
    if (now !== data[`applied${slot}`]) data[`base${slot}`] = now;
    color.set(themed(data[`base${slot}`]!));
    data[`applied${slot}`] = `#${color.getHexString()}`;
  };
  scene.traverse((object) => {
    const { material } = object as THREE.Mesh;
    for (const m of material ? [material].flat() : []) if ("color" in m) apply(m as unknown as Painted);
    if (mono && object instanceof THREE.HemisphereLight) { apply(object as unknown as Painted); apply(object as unknown as Painted, object.groundColor, "Ground"); }
    else if (object instanceof THREE.HemisphereLight && object.userData.base) { object.color.set(object.userData.base); object.groundColor.set(object.userData.baseGround); }
  });
}
