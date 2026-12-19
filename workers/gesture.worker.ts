import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";
import type { Gesture } from "../lib/session";
import { serveVision } from "../lib/visionProtocol";

export type HandFrame = {
  gesture: Gesture | null;
  /** The 21 hand points, from 0 to 1, or null when no hand is in view. */
  hand: { x: number; y: number }[] | null;
  width: number;
  height: number;
};

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

serveVision<HandFrame>(async (wasmPath) => {
  const recognizer = await GestureRecognizer.createFromOptions(await FilesetResolver.forVisionTasks(wasmPath), {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    runningMode: "VIDEO",
    numHands: 1,
    cannedGesturesClassifierOptions: { scoreThreshold: 0.5, categoryAllowlist: ["Thumb_Up", "Thumb_Down"] },
  });

  return (frame, timestamp) => {
    const { gestures, landmarks } = recognizer.recognizeForVideo(frame, timestamp);
    const name = gestures[0]?.[0]?.categoryName;
    return {
      gesture: name === "Thumb_Up" || name === "Thumb_Down" ? name : null,
      hand: landmarks[0]?.map(({ x, y }) => ({ x, y })) ?? null,
      width: frame.width,
      height: frame.height,
    };
  };
});
