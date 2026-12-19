"use client";

import { useEffect, useId, useState } from "react";
import { cameraErrorMessage } from "@/lib/cameras";

type Props = {
  title: string;
  deviceId: string;
  devices: MediaDeviceInfo[];
  onDeviceChange: (deviceId: string) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  mirrored?: boolean;
  /** Extra classes for the video frame. */
  frameClassName?: string;
  /** What the model is doing with this video. */
  activity: string;
  children?: React.ReactNode;
};

export function VideoPane({ title, deviceId, devices, onDeviceChange, videoRef, mirrored, frameClassName = "", activity, children }: Props) {
  const titleId = useId();
  const [problem, setProblem] = useState<{ deviceId: string; message: string } | null>(null);
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!deviceId || !video) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let callbackId = 0;
    let frames = 0;
    let since = performance.now();

    // Counts frames the browser actually painted. The timer also reports zero if the video freezes.
    const count = () => {
      frames++;
      callbackId = video.requestVideoFrameCallback(count);
    };
    const timer = setInterval(() => {
      const now = performance.now();
      if (stream) setFps(Math.round((frames * 1000) / (now - since)));
      frames = 0;
      since = now;
    }, 1000);

    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      })
      .then(async (next) => {
        if (stopped) return next.getTracks().forEach((track) => track.stop());
        stream = next;
        next.getVideoTracks()[0].addEventListener("ended", () => {
          setFps(null);
          setProblem({ deviceId, message: "The camera was disconnected." });
        });
        video.srcObject = next;
        callbackId = video.requestVideoFrameCallback(count);
        await video.play();
        if (!stopped) setProblem(null);
      })
      .catch((error) => {
        if (!stopped) setProblem({ deviceId, message: cameraErrorMessage(error) });
      });

    return () => {
      stopped = true;
      clearInterval(timer);
      video.cancelVideoFrameCallback(callbackId);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      setFps(null);
    };
  }, [deviceId, videoRef]);

  const failure = deviceId && problem?.deviceId === deviceId ? problem.message : null;
  const message = deviceId ? failure : "No camera selected.";

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="whitespace-nowrap">
          <h2 id={titleId} className="text-sm font-medium text-muted">
            {title}
          </h2>
          {!message && (
            <p data-testid="fps" className={`text-xs tabular-nums ${fps === 0 ? "text-review" : "text-muted"}`}>
              {fps === null ? "Starting…" : fps === 0 ? "Video paused" : `${fps} fps · ${activity}`}
            </p>
          )}
        </div>
        <label className="min-w-0">
          <span className="sr-only">{title} source</span>
          <select
            value={deviceId}
            onChange={(event) => onDeviceChange(event.target.value)}
            className="min-h-11 w-full max-w-56 rounded-lg border border-line bg-surface px-3 text-sm"
          >
            <option value="">None</option>
            {devices.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || `Camera ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={`relative aspect-video w-full overflow-hidden rounded-xl bg-black ${frameClassName}`}>
        <video
          ref={videoRef}
          muted
          playsInline
          className={`h-full w-full object-contain ${mirrored ? "-scale-x-100" : ""}`}
        />
        {children}
        {message && (
          <p role={failure ? "alert" : undefined} className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
