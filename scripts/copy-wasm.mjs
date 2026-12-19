// Serves the MediaPipe runtime from this app instead of a third-party CDN.
import { cp, mkdir } from "node:fs/promises";

const from = "node_modules/@mediapipe/tasks-vision/wasm";
const to = "public/wasm";
await mkdir(to, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  await cp(`${from}/${file}`, `${to}/${file}`);
}
