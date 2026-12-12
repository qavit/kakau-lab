import { initialUcmState, type UcmState } from "./circular-motion.ts";

/**
 * One complete activity: predict → observe → explain → complete. Until the prediction is committed the
 * acceleration vector and the two-instant comparison are withheld, so the interface cannot give the answer away.
 */
export type UcmPhase = "predict" | "observe" | "explain" | "complete";
export type AccelerationChoice = "along-velocity" | "against-velocity" | "toward-centre" | "away-from-centre" | "zero";
export type ExplanationChoice = "direction-changes" | "speed-changes" | "no-acceleration";

export const CORRECT_PREDICTION: AccelerationChoice = "toward-centre";
export const CORRECT_EXPLANATION: ExplanationChoice = "direction-changes";
export const PREDICTION_CHOICES: readonly AccelerationChoice[] = ["along-velocity", "against-velocity", "toward-centre", "away-from-centre", "zero"];
export const EXPLANATION_CHOICES: readonly ExplanationChoice[] = ["direction-changes", "speed-changes", "no-acceleration"];
/** Observation is complete once the learner has shrunk Δt to at most this value while comparing. */
export const OBSERVE_DT_TARGET = 0.1;

export interface UcmSession {
  phase: UcmPhase;
  prediction: AccelerationChoice | null;
  explanation: ExplanationChoice | null;
  /** Smallest Δt the learner has compared in the observe phase. */
  smallestDt: number | null;
  attempts: number;
}

export function newSession(): UcmSession { return { phase: "predict", prediction: null, explanation: null, smallestDt: null, attempts: 0 }; }

/** The activity's teaching state: complete and independent of whatever free exploration left behind. */
export function activityState(): UcmState {
  return { ...initialUcmState(), radius: 2, omega: 2, theta0: 0, driveMode: "fixed-omega", time: 0, playing: false, t1: 0.5, dt: 1.5 };
}

export interface Evidence { showAcceleration: boolean; allowComparison: boolean; allowShare: boolean }
export function evidencePolicy(session: UcmSession | null): Evidence {
  if (!session) return { showAcceleration: true, allowComparison: true, allowShare: true };
  const revealed = session.phase === "complete";
  return { showAcceleration: revealed, allowComparison: session.phase !== "predict", allowShare: false };
}

export function commitPrediction(session: UcmSession, choice: AccelerationChoice): UcmSession {
  return session.phase === "predict" ? { ...session, prediction: choice, phase: "observe" } : session;
}
export function observeCompare(session: UcmSession, dt: number): UcmSession {
  if (session.phase !== "observe") return session;
  return { ...session, smallestDt: session.smallestDt === null ? dt : Math.min(session.smallestDt, dt) };
}
export function canLeaveObserve(session: UcmSession) { return session.phase === "observe" && session.smallestDt !== null && session.smallestDt <= OBSERVE_DT_TARGET; }
export function toExplain(session: UcmSession): UcmSession { return canLeaveObserve(session) ? { ...session, phase: "explain" } : session; }
export function backToPredict(session: UcmSession): UcmSession { return { ...newSession(), attempts: session.attempts + 1 }; }
/** Wrong explanations stay in the explain phase; the correct one completes the activity. */
export function chooseExplanation(session: UcmSession, choice: ExplanationChoice): UcmSession {
  if (session.phase !== "explain") return session;
  return { ...session, explanation: choice, phase: choice === CORRECT_EXPLANATION ? "complete" : "explain" };
}
export function predictionWasCorrect(session: UcmSession) { return session.prediction === CORRECT_PREDICTION; }
