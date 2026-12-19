export type Detection = {
  label: string;
  score: number;
  /** Pixels in the source video frame. */
  box: { x: number; y: number; width: number; height: number };
};

export type ItemStatus = "present" | "review" | "missing";
export type Override = "present" | "missing";

export type TrayItem = {
  label: string;
  status: ItemStatus;
  /** Average score over the recent frames where the item was seen. */
  confidence: number;
  reviewed: boolean;
};

/** Labels must match the COCO class names the model was trained on. */
export const TRAY_LABELS = ["scissors", "spoon", "fork", "knife", "cup", "bottle"] as const;
export const DEFAULT_EXPECTED: string[] = ["scissors", "spoon", "cup"];

export const HISTORY_SIZE = 10;
/** Detections below this are never sent by the worker. */
export const MIN_SCORE = 0.25;
export const CONFIDENT_SCORE = 0.5;

export function pushFrame(history: Detection[][], frame: Detection[]): Detection[][] {
  return [...history, frame].slice(-HISTORY_SIZE);
}

/**
 * Decides each item from several frames, because a single frame flickers.
 * Anything seen only sometimes, or with a low score, goes to a person.
 */
export function evaluateTray(
  expected: readonly string[],
  history: readonly Detection[][],
  overrides: Readonly<Record<string, Override>> = {},
): TrayItem[] {
  return expected.map((label) => {
    const scores = history
      .map((frame) => Math.max(0, ...frame.filter((d) => d.label === label).map((d) => d.score)))
      .filter((score) => score > 0);
    const confidence = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const seenRatio = history.length ? scores.length / history.length : 0;

    const override = overrides[label];
    if (override) return { label, status: override, confidence, reviewed: true };

    let status: ItemStatus = "missing";
    if (seenRatio >= 0.6 && confidence >= CONFIDENT_SCORE) status = "present";
    else if (seenRatio >= 0.2) status = "review";
    return { label, status, confidence, reviewed: false };
  });
}
