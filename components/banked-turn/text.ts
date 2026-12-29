import type { Pick } from "@/components/circular-motion/explore/locale";
import { GRAVITY, TOLERANCE, type BankState } from "../../lib/science/bankedTurn.ts";

/** Zero by the same tolerance that the model uses to call a speed the design speed. */
export const isZeroForce = (newtons: number, weight: number) => Math.abs(newtons) <= TOLERANCE * weight;
/** A force too small for two decimals of a kilonewton is not printed as zero. */
export const kN = (newtons: number) => {
  const size = Math.abs(newtons);
  if (size < 1e-4) return "0.00 kN";
  return size < 5 ? "<0.01 kN" : `${(newtons / 1000).toFixed(2)} kN`;
};
/** v₀ = √(r g tan θ) with the numbers as printed; "≈" when rounding them changes the printed result. */
export function designSubstitution(v0: number, r: number, theta: number) {
  const rs = r.toFixed(0), ts = theta.toFixed(1);
  const printed = Math.sqrt(GRAVITY * Number(rs) * Math.tan((Number(ts) * Math.PI) / 180));
  return `${printed.toFixed(2) === v0.toFixed(2) ? "=" : "≈"} √(${rs} × ${GRAVITY} × tan ${ts}°)`;
}
export const ms = (v: number) => `${v.toFixed(2)} m/s`;
export const topSpeed = (vMax: number | null, tr: Pick) => (vMax === null ? tr("無上限（此模型）", "no upper limit (in this model)") : ms(vMax));

/** What the state means, in words. The same sentence serves the page and the screen reader. */
export function situation(state: BankState, thetaDeg: number, tr: Pick): string {
  if (!state.feasible) {
    if (state.acceleration === 0) return tr("靜摩擦力不足：停著的車停不住，會沿坡向內側下滑。圖中 N、f 是「若要停住所需」的值。", "Not enough static friction: the parked car cannot stay put and slides down the slope, towards the inside. N and f shown are the values needed to hold it.");
    if (thetaDeg === 0) return tr("無法維持此圓周運動：摩擦力不足，車會向彎道外側滑出。圖中 N、f 是「若要維持圓周所需」的值。", "This circle cannot be maintained: not enough friction, the car would slide outwards. N and f shown are the values that would be required.");
    return state.kind === "slides-down"
      ? tr("無法維持此圓周運動：摩擦力不足，車會沿坡向內側下滑。圖中 N、f 是「若要維持圓周所需」的值。", "This circle cannot be maintained: not enough friction, the car would slide down the slope, inwards. N and f shown are the values that would be required.")
      : tr("無法維持此圓周運動：摩擦力不足，車會沿坡向外側滑出。圖中 N、f 是「若要維持圓周所需」的值。", "This circle cannot be maintained: not enough friction, the car would slide up the slope, outwards. N and f shown are the values that would be required.");
  }
  if (state.atRest) return tr("靜止，不是圓周運動。", "At rest: not circular motion.");
  if (state.kind === "design") return tr("理想車速：此速率不需要摩擦力。", "Design speed: no friction is needed.");
  if (thetaDeg === 0) return tr("平面彎道：靜摩擦力水平指向圓心。", "Flat curve: static friction points horizontally to the centre.");
  return state.kind === "friction-up"
    ? tr("比理想車速慢：摩擦力沿坡向上（朝彎道外側），防止下滑。", "Slower than the design speed: friction points up the slope (outwards) and stops a slide down.")
    : tr("比理想車速快：摩擦力沿坡向下（朝彎道內側），防止外滑。", "Faster than the design speed: friction points down the slope (inwards) and stops a slide outwards.");
}
export const frictionDirection = (state: BankState, thetaDeg: number, tr: Pick) =>
  isZeroForce(state.friction, state.weight) ? tr("零", "zero")
    : thetaDeg === 0 ? (state.friction > 0 ? tr("向外", "outwards") : tr("指向圓心", "to the centre"))
    : state.friction > 0 ? tr("沿坡向上", "up the slope") : tr("沿坡向下", "down the slope");
