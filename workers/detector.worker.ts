import { FilesetResolver, ObjectDetector } from "@mediapipe/tasks-vision";
import { MIN_SCORE, TRAY_LABELS, type Detection } from "../lib/tray";
import { serveVision } from "../lib/visionProtocol";

export type TrayFrame = { detections: Detection[]; width: number; height: number };

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

serveVision<TrayFrame>(async (wasmPath) => {
  // Next.js bundles this as a classic worker, so it needs the non-module runtime.
  const detector = await ObjectDetector.createFromOptions(await FilesetResolver.forVisionTasks(wasmPath), {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    runningMode: "VIDEO",
    scoreThreshold: MIN_SCORE,
    categoryAllowlist: [...TRAY_LABELS],
    maxResults: 12,
  });

  return (frame, timestamp) => ({
    width: frame.width,
    height: frame.height,
    detections: detector.detectForVideo(frame, timestamp).detections.flatMap((d): Detection[] => {
      const category = d.categories[0];
      if (!category || !d.boundingBox) return [];
      const { originX: x, originY: y, width, height } = d.boundingBox;
      return [{ label: category.categoryName, score: category.score, box: { x, y, width, height } }];
    }),
  });
});
