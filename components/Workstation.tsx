"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { cameraErrorMessage, pickCameras, type CameraChoice } from "@/lib/cameras";
import { clearCanvas, drawBoxes, drawHand } from "@/lib/draw";
import { holdProgress, initialSession, sessionReducer, trayItems } from "@/lib/session";
import { useVisionWorker, type VisionStats, type VisionStatus } from "@/lib/useVisionWorker";
import type { TrayFrame } from "@/workers/detector.worker";
import type { HandFrame } from "@/workers/gesture.worker";
import { ExpectedItems } from "./ExpectedItems";
import { OperatorPrompt } from "./OperatorPrompt";
import { TrayChecklist } from "./TrayChecklist";
import { VideoPane } from "./VideoPane";

const createDetector = () => new Worker(new URL("../workers/detector.worker.ts", import.meta.url), { type: "module" });
const createRecognizer = () => new Worker(new URL("../workers/gesture.worker.ts", import.meta.url), { type: "module" });

function activity(status: VisionStatus, stats: VisionStats | null) {
  if (status === "error") return "AI stopped";
  return status === "loading" || !stats ? "AI loading" : `AI ${stats.perSecond}/s`;
}

export function Workstation() {
  const [devices, setDevices] = useState<MediaDeviceInfo[] | null>(null);
  const [cameras, setCameras] = useState<CameraChoice>({ tray: "", operator: "" });
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [session, dispatch] = useReducer(sessionReducer, initialSession);
  const trayVideo = useRef<HTMLVideoElement>(null);
  const operatorVideo = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const handOverlay = useRef<HTMLCanvasElement>(null);
  const [handSeen, setHandSeen] = useState(false);
  /** False once the user picks a camera, so a late device never overrides their choice. */
  const automatic = useRef(true);

  const onTrayFrame = useCallback((result: TrayFrame) => {
    if (overlay.current) drawBoxes(overlay.current, result);
    dispatch({ type: "detections", detections: result.detections, now: performance.now() });
  }, []);
  const onHandFrame = useCallback((result: HandFrame) => {
    if (handOverlay.current) drawHand(handOverlay.current, result);
    setHandSeen(result.hand !== null);
    dispatch({ type: "gesture", gesture: result.gesture, now: performance.now() });
  }, []);

  const started = devices !== null;
  const { status: detector, stats: trayStats } = useVisionWorker(createDetector, started && cameras.tray !== "", trayVideo, onTrayFrame);
  const { status: recognizer, stats: handStats } = useVisionWorker(createRecognizer, started && cameras.operator !== "", operatorVideo, onHandFrame);
  const items = useMemo(() => trayItems(session), [session]);

  useEffect(() => {
    if (!started) return;
    const refresh = async () => {
      const all = await navigator.mediaDevices.enumerateDevices();
      const found = all.filter((device) => device.kind === "videoinput");
      setDevices(found);
      // The phone often connects after the start, when the computer's camera is already on the tray.
      const next = pickCameras(found);
      if (automatic.current && !cameras.operator && next.operator) {
        setCameras(next);
        dispatch({ type: "newTray" });
      }
    };
    navigator.mediaDevices.addEventListener("devicechange", refresh);
    return () => navigator.mediaDevices.removeEventListener("devicechange", refresh);
  }, [started, cameras.operator]);

  async function start() {
    setStarting(true);
    setStartError("");
    try {
      // Browsers hide camera names until access is granted once.
      const probe = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      const all = await navigator.mediaDevices.enumerateDevices();
      probe.getTracks().forEach((track) => track.stop());
      const found = all.filter((device) => device.kind === "videoinput");
      setCameras(pickCameras(found));
      setDevices(found);
    } catch (error) {
      setStartError(cameraErrorMessage(error));
    } finally {
      setStarting(false);
    }
  }

  function changeTrayCamera(tray: string) {
    automatic.current = false;
    setCameras((current) => ({ ...current, tray }));
    dispatch({ type: "newTray" });
    clearCanvas(overlay.current);
  }

  function changeOperatorCamera(operator: string) {
    automatic.current = false;
    clearCanvas(handOverlay.current);
    setHandSeen(false);
    setCameras((current) => ({ ...current, operator }));
    dispatch({ type: "operatorChanged" });
  }

  if (!started) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-line bg-surface p-6">
        <p className="max-w-prose text-muted">
          Point one camera at a tray with everyday objects and another at yourself. Video is processed in this browser
          and is never uploaded or recorded.
        </p>
        <button
          type="button"
          onClick={start}
          disabled={starting}
          className="button button-primary disabled:opacity-60"
        >
          {starting ? "Starting…" : "Start cameras"}
        </button>
        {startError && (
          <p role="alert" className="text-missing">
            {startError}
          </p>
        )}
      </div>
    );
  }

  const promptStatus = !cameras.operator ? "noCamera" : recognizer === "error" ? "off" : recognizer;

  return (
    <div className="grid items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4">
        <VideoPane
          title="Tray"
          deviceId={cameras.tray}
          devices={devices}
          onDeviceChange={changeTrayCamera}
          videoRef={trayVideo}
          frameClassName="lg:max-h-[52vh]"
          activity={activity(detector, trayStats)}
        >
          <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        </VideoPane>
        <TrayChecklist
          items={items}
          active={session.history.length > 0 || detector === "error"}
          asking={promptStatus === "ready" ? (session.question?.label ?? null) : null}
          onOverride={(label, value) => dispatch({ type: "override", label, value })}
          onNewTray={() => dispatch({ type: "newTray" })}
        />
      </div>
      <div className="flex flex-col gap-4">
        <VideoPane
          title="Operator"
          deviceId={cameras.operator}
          devices={devices}
          onDeviceChange={changeOperatorCamera}
          videoRef={operatorVideo}
          mirrored
          activity={activity(recognizer, handStats)}
        >
          <canvas
            ref={handOverlay}
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-contain"
          />
        </VideoPane>
        <OperatorPrompt
          status={promptStatus}
          label={session.question?.label ?? null}
          gesture={session.hold?.gesture ?? null}
          visible={session.visible}
          handSeen={handSeen}
          progress={holdProgress(session)}
        />
        <ExpectedItems expected={session.expected} onToggle={(label) => dispatch({ type: "toggle", label })} />
        <p className="text-xs tabular-nums text-muted" data-testid="detector-status">
          {detector === "error"
            ? "Detection is unavailable. Use the checklist by hand."
            : detector === "loading"
              ? "Loading model…"
              : `Two models run at the same time, outside the page thread. Objects ${trayStats?.averageMs ?? 0} ms, hand ${handStats?.averageMs ?? 0} ms per frame.`}
        </p>
      </div>
    </div>
  );
}
