export type VisionRequest =
  | { type: "init"; wasmPath: string }
  | { type: "frame"; frame: ImageBitmap; timestamp: number };

export type VisionResponse<T> =
  | { type: "ready" }
  /** `fatal` means the model never loaded. Otherwise only one frame was lost. */
  | { type: "error"; message: string; fatal: boolean }
  | { type: "result"; result: T; inferenceMs: number };

/** Worker side: load once, then answer one frame at a time. */
export function serveVision<T>(load: (wasmPath: string) => Promise<(frame: ImageBitmap, timestamp: number) => T>) {
  let run: ((frame: ImageBitmap, timestamp: number) => T) | undefined;
  const send = (message: VisionResponse<T>) => self.postMessage(message);

  self.onmessage = async ({ data }: MessageEvent<VisionRequest>) => {
    try {
      if (data.type === "init") {
        run = await load(data.wasmPath);
        send({ type: "ready" });
      } else if (run) {
        const start = performance.now();
        const result = run(data.frame, data.timestamp);
        send({ type: "result", result, inferenceMs: performance.now() - start });
      }
    } catch (error) {
      send({ type: "error", message: error instanceof Error ? error.message : String(error), fatal: !run });
    } finally {
      if (data.type === "frame") data.frame.close();
    }
  };
}
