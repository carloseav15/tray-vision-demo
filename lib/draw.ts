import type { HandFrame } from "@/workers/gesture.worker";
import type { TrayFrame } from "@/workers/detector.worker";
import { CONFIDENT_SCORE } from "./tray";

const PRESENT = "#34d399";
const REVIEW = "#fbbf24";
const MISSING = "#fb7185";
const INK = "#f8fafc";

/** Pairs of MediaPipe hand landmarks: the palm, then each finger from base to tip. */
const HAND_LINES = [
  [0, 5, 9, 13, 17, 0],
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

/** Matches the canvas to the frame, so drawings line up with the video. */
function prepare(canvas: HTMLCanvasElement, width: number, height: number) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  context?.clearRect(0, 0, width, height);
  return context;
}

export function clearCanvas(canvas: HTMLCanvasElement | null) {
  canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
}

export function drawBoxes(canvas: HTMLCanvasElement, { detections, width, height }: TrayFrame) {
  const context = prepare(canvas, width, height);
  if (!context) return;
  const unit = width / 640;
  context.font = `600 ${14 * unit}px system-ui, sans-serif`;
  context.textBaseline = "top";
  for (const { label, score, box } of detections) {
    const sure = score >= CONFIDENT_SCORE;
    const color = sure ? PRESENT : REVIEW;
    context.strokeStyle = color;
    context.lineWidth = 3 * unit;
    context.setLineDash(sure ? [] : [8 * unit, 6 * unit]);
    context.strokeRect(box.x, box.y, box.width, box.height);
    const text = `${label} ${Math.round(score * 100)}%`;
    const top = Math.max(0, box.y - 20 * unit);
    context.fillStyle = color;
    context.fillRect(box.x, top, context.measureText(text).width + 10 * unit, 20 * unit);
    context.fillStyle = "#020617";
    context.fillText(text, box.x + 5 * unit, top + 3 * unit);
  }
}

/** Shows the operator that their hand is seen: white for a hand, colored for an answer. */
export function drawHand(canvas: HTMLCanvasElement, { gesture, hand, width, height }: HandFrame) {
  const context = prepare(canvas, width, height);
  if (!context || !hand) return;
  context.strokeStyle = gesture === "Thumb_Up" ? PRESENT : gesture === "Thumb_Down" ? MISSING : INK;
  context.lineWidth = width / 110;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  for (const line of HAND_LINES) {
    line.forEach((index, step) => {
      const { x, y } = hand[index];
      if (step) context.lineTo(x * width, y * height);
      else context.moveTo(x * width, y * height);
    });
  }
  context.stroke();
}
