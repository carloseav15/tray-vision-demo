import { describe, expect, it } from "vitest";
import { holdProgress, initialSession, sessionReducer, trayItems, type Action, type Gesture, type Session } from "./session";
import type { Detection } from "./tray";

const box = { x: 0, y: 0, width: 1, height: 1 };
const see = (scores: Record<string, number>): Detection[] =>
  Object.entries(scores).map(([label, score]) => ({ label, score, box }));
const run = (session: Session, ...actions: Action[]) => actions.reduce(sessionReducer, session);

/** Ten results, 100 ms apart, starting at `from`. */
const watch = (session: Session, scores: Record<string, number>, from = 0) =>
  run(session, ...Array.from({ length: 10 }, (_, i): Action => ({ type: "detections", detections: see(scores), now: from + i * 100 })));
const gesture = (session: Session, value: Gesture | null, from: number, to: number) => {
  for (let now = from; now <= to; now += 100) session = sessionReducer(session, { type: "gesture", gesture: value, now });
  return session;
};
const status = (session: Session, label: string) => trayItems(session).find((item) => item.label === label);

const doubtful = () => watch(initialSession, { scissors: 0.8, spoon: 0.35, cup: 0.35 });

describe("question", () => {
  it("asks only about doubtful items", () => {
    expect(doubtful().question?.label).toBe("spoon");
    expect(watch(initialSession, { scissors: 0.8, spoon: 0.8, cup: 0.8 }).question).toBeNull();
    expect(watch(initialSession, {}).question).toBeNull();
  });

  it("stays through a brief change of mind and leaves after a lasting one", () => {
    const sure = { scissors: 0.8, spoon: 0.95, cup: 0.8 };
    const once = watch(doubtful(), sure, 1000);
    expect(once.question?.label).toBe("spoon");
    expect(watch(watch(once, sure, 2000), sure, 3000).question).toBeNull();
  });
});

describe("gesture", () => {
  it("confirms with a held thumbs up", () => {
    const session = gesture(doubtful(), "Thumb_Up", 1000, 2000);
    expect(status(session, "spoon")).toMatchObject({ status: "present", reviewed: true });
  });

  it("rejects with a held thumbs down", () => {
    const session = gesture(doubtful(), "Thumb_Down", 1000, 2000);
    expect(status(session, "spoon")).toMatchObject({ status: "missing", reviewed: true });
  });

  it("ignores a short gesture", () => {
    const session = gesture(gesture(doubtful(), "Thumb_Up", 1000, 1500), null, 1600, 2500);
    expect(status(session, "spoon")?.reviewed).toBe(false);
    expect(holdProgress(session)).toBe(0);
  });

  it("survives a short recognition gap", () => {
    let session = gesture(doubtful(), "Thumb_Up", 1000, 1500);
    session = gesture(session, null, 1600, 1700);
    expect(status(gesture(session, "Thumb_Up", 1800, 2000), "spoon")?.reviewed).toBe(true);
  });

  it("restarts when the thumb flips", () => {
    let session = gesture(doubtful(), "Thumb_Up", 1000, 1800);
    session = gesture(session, "Thumb_Down", 1900, 2500);
    expect(status(session, "spoon")?.reviewed).toBe(false);
  });

  it("answers one question per gesture", () => {
    let session = gesture(doubtful(), "Thumb_Up", 1000, 2000);
    session = watch(session, { scissors: 0.8, spoon: 0.35, cup: 0.35 }, 2000);
    expect(session.question?.label).toBe("cup");
    session = gesture(session, "Thumb_Up", 2100, 4000);
    expect(status(session, "cup")?.reviewed).toBe(false);
    session = gesture(session, null, 4100, 4600);
    session = gesture(session, "Thumb_Up", 4700, 5700);
    expect(status(session, "cup")?.reviewed).toBe(true);
  });

  it("does not use a hand raised before the question appeared", () => {
    let session = gesture(initialSession, "Thumb_Up", 0, 500);
    session = watch(session, { spoon: 0.35 }, 500);
    session = gesture(session, "Thumb_Up", 600, 3000);
    expect(status(session, "spoon")?.reviewed).toBe(false);
  });
});

describe("items the model does not see", () => {
  const sure = { scissors: 0.8, cup: 0.8 };
  /** Spoon never seen, for three seconds. */
  const unseen = () => [0, 1000, 2000].reduce((s, from) => watch(s, sure, from), initialSession);

  it("asks about an item that stays missing, but not right away", () => {
    expect(watch(initialSession, sure).question).toBeNull();
    expect(unseen().question?.label).toBe("spoon");
  });

  it("accepts a thumbs up for an item the model cannot see", () => {
    const session = gesture(unseen(), "Thumb_Up", 3000, 4000);
    expect(status(session, "spoon")).toMatchObject({ status: "present", reviewed: true });
  });

  it("keeps the question while the model wavers between doubtful and missing", () => {
    let session = doubtful();
    for (let now = 1000; now < 9000; now += 1000) {
      session = watch(session, now % 2000 ? sure : { ...sure, spoon: 0.35 }, now);
      expect(session.question?.label).toBe("spoon");
    }
  });

  it("drops a missing decision once the item clearly arrives", () => {
    const rejected = gesture(unseen(), "Thumb_Down", 3000, 4000);
    expect(status(rejected, "spoon")).toMatchObject({ status: "missing", reviewed: true });
    const arrived = watch(rejected, { ...sure, spoon: 0.9 }, 4100);
    expect(status(arrived, "spoon")).toMatchObject({ status: "present", reviewed: false });
  });

  it("keeps a missing decision about something the model did see", () => {
    const rejected = gesture(doubtful(), "Thumb_Down", 1000, 2000);
    const later = watch(rejected, { ...sure, spoon: 0.9 }, 2100);
    expect(status(later, "spoon")).toMatchObject({ status: "missing", reviewed: true });
  });
});

describe("newTray", () => {
  it("clears results and decisions but keeps the expected items", () => {
    let session = sessionReducer(initialSession, { type: "toggle", label: "bottle" });
    session = run(session, { type: "override", label: "bottle", value: "present" }, { type: "newTray" });
    expect(session.expected).toContain("bottle");
    expect(session.overrides).toEqual({});
    expect(session.history).toEqual([]);
  });
});
