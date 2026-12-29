import type { BankState } from "@/lib/science/bankedTurn";
import type { Pick } from "@/components/circular-motion/explore/locale";

export const kN = (newtons: number) => `${(Math.abs(newtons) < 5 ? 0 : newtons / 1000).toFixed(2)} kN`;
export const ms = (v: number) => `${v.toFixed(2)} m/s`;
export const topSpeed = (vMax: number | null, tr: Pick) => (vMax === null ? tr("無上限（此模型）", "no upper limit (in this model)") : ms(vMax));

/** What the state means, in words. The same sentence serves the page and the screen reader. */
export function situation(state: BankState, thetaDeg: number, tr: Pick): string {
  if (!state.feasible) {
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
  Math.abs(state.friction) < 5 ? tr("零", "zero")
    : state.friction > 0 ? tr("沿坡向上", "up the slope")
    : thetaDeg === 0 ? tr("指向圓心", "to the centre") : tr("沿坡向下", "down the slope");
