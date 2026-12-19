import { describe, expect, it } from "vitest";
import { pickCameras } from "./cameras";

const mac = { deviceId: "mac", label: "MacBook Air Camera" };
const phone = { deviceId: "phone", label: "Alex’s iPhone Camera" };
const desk = { deviceId: "desk", label: "Alex’s iPhone Desk View Camera" };

describe("pickCameras", () => {
  it("points the phone at the tray in any order", () => {
    expect(pickCameras([mac, phone])).toEqual({ tray: "phone", operator: "mac" });
    expect(pickCameras([phone, mac])).toEqual({ tray: "phone", operator: "mac" });
  });
  it("ignores Desk View", () => {
    expect(pickCameras([desk, mac, phone])).toEqual({ tray: "phone", operator: "mac" });
  });
  it("keeps the built-in camera on the operator when the phone has another name", () => {
    const other = { deviceId: "other", label: "Desk Camera" };
    expect(pickCameras([other, mac])).toEqual({ tray: "other", operator: "mac" });
    expect(pickCameras([mac, other])).toEqual({ tray: "other", operator: "mac" });
  });
  it("uses a single camera for the tray", () => {
    expect(pickCameras([mac])).toEqual({ tray: "mac", operator: "" });
  });
  it("handles no cameras", () => {
    expect(pickCameras([])).toEqual({ tray: "", operator: "" });
  });
});
