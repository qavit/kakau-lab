import { MATERIALS, type Material } from "@/models/rotating-disk";
import type { Layer, Tab } from "@/models/rotating-disk-serialization";
import type { PuckState } from "@/lib/science/rotatingDisk";
import type { Pick } from "@/components/circular-motion/explore/locale";

export const materialName = (m: Material, tr: Pick) => ({ ice: tr("滑面圓片", "Slick puck"), wood: tr("一般圓片", "Plain puck"), rubber: tr("橡膠圓片", "Rubber puck") })[m];
export const materialOf = (mu: number) => (Object.keys(MATERIALS) as Material[]).find((m) => MATERIALS[m] === mu);
export const stateName = (s: PuckState | "critical" | "over", tr: Pick) => ({
  stuck: tr("相對盤面靜止", "At rest on the disk"), over: tr("超過靜摩擦上限（播放即起滑）", "Over the static limit (slides on play)"), critical: tr("臨界", "At the limit"), slide: tr("滑動中", "Sliding"), held: tr("手持（未接觸盤面）", "In the hand (no contact)"), gone: tr("已滑出盤面", "Left the disk"),
})[s];
export const layerName = (l: Layer, tr: Pick) => ({
  friction: tr("摩擦力", "Friction force"), ring: tr("臨界半徑", "Critical radius"), trail: tr("盤面痕跡", "Mark on the disk"), path: tr("地面路徑", "Path over the ground"),
  velocity: tr("速度（地面系）", "Velocity (ground)"), relative: tr("相對盤面速度", "Velocity relative to disk"), acceleration: tr("加速度（地面系）", "Acceleration (ground)"),
})[l];
export const tabName = (t: Tab, tr: Pick) => ({
  speed: tr("角速度與速度", "ω and speed"), centripetal: tr("向心加速度", "Centripetal"), friction: tr("靜摩擦力", "Static friction"),
  tangential: tr("切向加速度", "Tangential"), frames: tr("兩個參考系", "Two frames"),
})[t];
export const tabText = (t: Tab, tr: Pick) => ({
  speed: [tr("同一個盤上每一點的角速度 ω 相同，離轉軸越遠，速率 v = ωr 越大。速度沿切線。", "Every point of the disk has the same angular velocity ω; farther from the axle the speed v = ωr is larger. Velocity is tangent.")],
  centripetal: [tr("圓片跟著盤等速轉動時，速度方向一直改變，需要指向轉軸的加速度 a = ω²r。", "A puck turning steadily with the disk keeps changing direction, so it needs an acceleration a = ω²r towards the axle.")],
  friction: [tr("唯一能讓圓片轉彎的水平力是盤面給的靜摩擦力。它等於需要的量，不是永遠等於最大值 μs·mg。需要超過最大值時就起滑。", "The only horizontal force turning the puck is static friction from the disk. It equals what is needed, not always the maximum μs·mg. Slipping starts when the need exceeds the maximum.")],
  tangential: [tr("盤在加速或煞車時，圓片還需要切向加速度 αr。靜摩擦力要同時提供兩者：m·r·√(ω⁴+α²)。所以加速越猛，越早起滑。", "While the disk speeds up or brakes the puck also needs a tangential acceleration αr. Static friction supplies both: m·r·√(ω⁴+α²), so a harder push starts slipping sooner.")],
  frames: [tr("地面看到的是慣性系路徑；跟著盤轉看到的是盤面痕跡。兩者是同一段運動。起滑瞬間：地面看速度沿切線，盤面看從靜止開始沿半徑向外。", "From the ground you see the inertial path; riding the disk you see the mark on its surface. Both are the same motion. At onset: the ground sees a tangential velocity, the disk sees motion starting outward along the radius.")],
})[t];
