"use client";

import { useEffect, useRef, useState } from "react";
import type { VisionRequest, VisionResponse } from "./visionProtocol";

export type VisionStatus = "loading" | "ready" | "error";
/** Work done in the last second, so the screen shows what each model is really doing. */
export type VisionStats = { perSecond: number; averageMs: number };

/** Upper limit. The worker also sets the pace: a new frame goes out only when it is free. */
const MIN_INTERVAL_MS = 100;
/** One bad frame is skipped. This many in a row means the model stopped working. */
const MAX_FAILURES = 10;

/**
 * Runs a model in a worker so slow inference never blocks video or clicks.
 * Frames that arrive while it is busy are skipped, so results do not fall behind.
 * `createWorker` must keep the same identity between renders.
 */
export function useVisionWorker<T>(
  createWorker: () => Worker,
  enabled: boolean,
  video: React.RefObject<HTMLVideoElement | null>,
  onResult: (result: T) => void,
): { status: VisionStatus; stats: VisionStats | null } {
  const [status, setStatus] = useState<VisionStatus>("loading");
  const [stats, setStats] = useState<VisionStats | null>(null);
  const callback = useRef(onResult);
  useEffect(() => {
    callback.current = onResult;
  }, [onResult]);

  useEffect(() => {
    if (!enabled) return;
    const worker = createWorker();
    const post = (message: VisionRequest, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    let stopped = false;
    let idle = false;
    let failures = 0;
    let lastSent = 0;
    let raf = 0;
    let results = 0;
    let busyMs = 0;
    let since = performance.now();

    const tick = async (now: number) => {
      raf = requestAnimationFrame(tick);
      const source = video.current;
      if (!idle || now - lastSent < MIN_INTERVAL_MS || !source || source.readyState < 2 || !source.videoWidth) return;
      idle = false;
      lastSent = now;
      try {
        const frame = await createImageBitmap(source);
        if (stopped) frame.close();
        else post({ type: "frame", frame, timestamp: now }, [frame]);
      } catch {
        idle = true; // The camera changed between the check and the copy.
      }
    };

    worker.onmessage = ({ data }: MessageEvent<VisionResponse<T>>) => {
      if (stopped) return;
      if (data.type === "error") {
        failures++;
        if (data.fatal || failures >= MAX_FAILURES) {
          console.error("Vision worker:", data.message);
          setStatus("error");
        } else {
          console.warn("Vision worker skipped a frame:", data.message);
          idle = true;
        }
        return;
      }
      idle = true;
      failures = 0;
      if (data.type === "ready") setStatus("ready");
      else {
        results++;
        busyMs += data.inferenceMs;
        callback.current(data.result);
      }
    };
    worker.onerror = () => setStatus("error");
    post({ type: "init", wasmPath: new URL("/wasm", location.origin).href });
    raf = requestAnimationFrame(tick);
    const timer = setInterval(() => {
      const now = performance.now();
      setStats({
        perSecond: Math.round((results * 1000) / (now - since)),
        averageMs: results ? Math.round(busyMs / results) : 0,
      });
      results = 0;
      busyMs = 0;
      since = now;
    }, 1000);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearInterval(timer);
      worker.terminate();
      setStatus("loading");
      setStats(null);
    };
  }, [createWorker, enabled, video]);

  return { status, stats };
}
