export type CameraChoice = { tray: string; operator: string };
type Device = Pick<MediaDeviceInfo, "deviceId" | "label">;

/** The phone looks at the tray and the computer's camera looks at the operator. */
export function pickCameras(devices: readonly Device[]): CameraChoice {
  const usable = devices.filter((d) => !/desk view/i.test(d.label));
  const phone = usable.find((d) => /iphone/i.test(d.label));
  const builtIn = usable.find((d) => d !== phone && /macbook|imac|facetime|built-?in|integrated/i.test(d.label));
  const tray = phone ?? usable.find((d) => d !== builtIn && d !== usable[0]) ?? usable.find((d) => d !== builtIn) ?? builtIn;
  const operator = usable.find((d) => d !== tray);
  return { tray: tray?.deviceId ?? "", operator: operator?.deviceId ?? "" };
}

export function cameraErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError") return "Camera access was blocked. Allow it in the browser and try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "This camera is no longer available.";
  if (name === "NotReadableError") return "Another app is using this camera.";
  return "The camera could not start.";
}
