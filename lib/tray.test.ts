import { describe, expect, it } from "vitest";
import { evaluateTray, HISTORY_SIZE, pushFrame, type Detection } from "./tray";

const seen = (label: string, score: number): Detection => ({
  label,
  score,
  box: { x: 0, y: 0, width: 10, height: 10 },
});
const frames = (count: number, frame: Detection[]) => Array.from({ length: count }, () => frame);

describe("evaluateTray", () => {
  it("reports everything missing before any frame arrives", () => {
    expect(evaluateTray(["cup"], [])).toEqual([
      { label: "cup", status: "missing", confidence: 0, reviewed: false },
    ]);
  });

  it("accepts an item seen steadily with a good score", () => {
    expect(evaluateTray(["cup"], frames(10, [seen("cup", 0.8)]))[0].status).toBe("present");
  });

  it("sends a low score to review", () => {
    expect(evaluateTray(["cup"], frames(10, [seen("cup", 0.3)]))[0].status).toBe("review");
  });

  it("sends a flickering item to review even when its score is high", () => {
    const history = [...frames(7, []), ...frames(3, [seen("cup", 0.9)])];
    expect(evaluateTray(["cup"], history)[0].status).toBe("review");
  });

  it("ignores a one-frame false positive", () => {
    const history = [...frames(9, []), [seen("cup", 0.9)]];
    expect(evaluateTray(["cup"], history)[0].status).toBe("missing");
  });

  it("does not count other objects", () => {
    expect(evaluateTray(["cup"], frames(10, [seen("fork", 0.9)]))[0].status).toBe("missing");
  });

  it("lets a person's decision win over the model", () => {
    const [item] = evaluateTray(["cup"], frames(10, [seen("cup", 0.9)]), { cup: "missing" });
    expect(item).toMatchObject({ status: "missing", reviewed: true });
  });
});

describe("pushFrame", () => {
  it("keeps only the most recent frames", () => {
    let history: Detection[][] = [];
    for (let i = 0; i < HISTORY_SIZE + 5; i++) history = pushFrame(history, [seen("cup", i)]);
    expect(history).toHaveLength(HISTORY_SIZE);
    expect(history.at(-1)?.[0].score).toBe(HISTORY_SIZE + 4);
  });
});
