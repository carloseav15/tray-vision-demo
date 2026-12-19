import { DEFAULT_EXPECTED, evaluateTray, pushFrame, type Detection, type Override, type TrayItem } from "./tray";

export type Gesture = "Thumb_Up" | "Thumb_Down";

/** How long a gesture must be held, so a passing hand does not answer. */
export const HOLD_MS = 1000;
/** Short gaps in recognition do not restart the hold. */
export const GAP_MS = 300;
/** A question stays up briefly after the model makes up its mind, so it does not flicker. */
export const SETTLE_MS = 1500;
/** An item must stay missing this long before the operator is asked about it. */
export const MISSING_MS = 2000;

type Question = { label: string; settledAt: number | null };
type Hold = { gesture: Gesture; since: number; lastSeen: number };

export type Session = {
  expected: string[];
  history: Detection[][];
  overrides: Record<string, Override>;
  /** When each undecided item was first reported missing. */
  missingSince: Record<string, number>;
  /** Items marked missing while the model did not see them. Seeing them later clears the decision. */
  rejectedUnseen: string[];
  question: Question | null;
  hold: Hold | null;
  /** True until the operator lowers their hand, so one gesture answers one question. */
  needsRelease: boolean;
  /** The thumb in view right now, whether or not it counts as an answer. */
  visible: Gesture | null;
  lastGestureAt: number;
};

export type Action =
  | { type: "detections"; detections: Detection[]; now: number }
  | { type: "gesture"; gesture: Gesture | null; now: number }
  | { type: "override"; label: string; value: Override | null }
  | { type: "toggle"; label: string }
  | { type: "operatorChanged" }
  | { type: "newTray" };

export const initialSession: Session = {
  expected: DEFAULT_EXPECTED,
  history: [],
  overrides: {},
  missingSince: {},
  rejectedUnseen: [],
  question: null,
  hold: null,
  needsRelease: false,
  visible: null,
  lastGestureAt: -Infinity,
};

export const trayItems = (s: Session): TrayItem[] => evaluateTray(s.expected, s.history, s.overrides);

export function holdProgress({ hold }: Session): number {
  return hold ? Math.min(1, (hold.lastSeen - hold.since) / HOLD_MS) : 0;
}

/** Changes the question. A hand that is already up belongs to the previous one. */
function ask(session: Session, question: Question | null): Session {
  if (question?.label === session.question?.label) return { ...session, question };
  return { ...session, question, hold: null, needsRelease: session.needsRelease || session.hold !== null };
}

/** A "not here" answer is about that moment, so it ends when the item clearly arrives. */
function releaseArrivals(session: Session): Session {
  if (!session.rejectedUnseen.length) return session;
  const arrived = evaluateTray(session.rejectedUnseen, session.history)
    .filter(({ status }) => status === "present")
    .map(({ label }) => label);
  return arrived.reduce((current, label) => applyOverride(current, label, null), session);
}

function trackMissing(session: Session, now: number): Session {
  const missingSince: Record<string, number> = {};
  for (const { label, status, reviewed } of trayItems(session)) {
    if (status === "missing" && !reviewed) missingSince[label] = session.missingSince[label] ?? now;
  }
  return { ...session, missingSince };
}

function updateQuestion(session: Session, now: number): Session {
  const items = trayItems(session);
  const current = session.question;
  const item = items.find(({ label }) => label === current?.label);
  if (current && item && !item.reviewed) {
    if (item.status !== "present") return ask(session, { ...current, settledAt: null });
    const settledAt = current.settledAt ?? now;
    if (now - settledAt < SETTLE_MS) return ask(session, { ...current, settledAt });
  }
  const next =
    items.find(({ status, reviewed }) => status === "review" && !reviewed) ??
    items.find(({ label }) => now - (session.missingSince[label] ?? now) >= MISSING_MS);
  return ask(session, next ? { label: next.label, settledAt: null } : null);
}

function applyOverride(session: Session, label: string, value: Override | null): Session {
  const overrides = { ...session.overrides };
  if (value) overrides[label] = value;
  else delete overrides[label];
  const rejectedUnseen = session.rejectedUnseen.filter((other) => other !== label);
  if (value === "missing" && evaluateTray([label], session.history)[0].status === "missing") rejectedUnseen.push(label);
  const missingSince = { ...session.missingSince };
  delete missingSince[label];
  const next = { ...session, overrides, rejectedUnseen, missingSince };
  return session.question?.label === label ? ask(next, null) : next;
}

function updateGesture(session: Session, gesture: Gesture | null, now: number): Session {
  if (!gesture) {
    if (now - session.lastGestureAt < GAP_MS) return session;
    return session.visible ? { ...session, hold: null, needsRelease: false, visible: null } : session;
  }
  const seen = { ...session, lastGestureAt: now, visible: gesture };
  if (!session.question) return { ...seen, hold: null, needsRelease: true };
  if (session.needsRelease) return seen;
  const hold =
    session.hold?.gesture === gesture
      ? { ...session.hold, lastSeen: now }
      : { gesture, since: now, lastSeen: now };
  if (now - hold.since < HOLD_MS) return { ...seen, hold };
  return applyOverride({ ...seen, hold }, session.question.label, gesture === "Thumb_Up" ? "present" : "missing");
}

export function sessionReducer(session: Session, action: Action): Session {
  switch (action.type) {
    case "detections":
      return updateQuestion(
        trackMissing(releaseArrivals({ ...session, history: pushFrame(session.history, action.detections) }), action.now),
        action.now,
      );
    case "gesture":
      return updateGesture(session, action.gesture, action.now);
    case "override":
      return applyOverride(session, action.label, action.value);
    case "toggle": {
      const { expected, question } = session;
      const on = expected.includes(action.label);
      const next = { ...session, expected: on ? expected.filter((l) => l !== action.label) : [...expected, action.label] };
      return on && question?.label === action.label ? ask(next, null) : next;
    }
    case "operatorChanged":
      return { ...session, hold: null, needsRelease: false, visible: null, lastGestureAt: -Infinity };
    case "newTray":
      return {
        ...initialSession,
        expected: session.expected,
        needsRelease: session.visible !== null,
        visible: session.visible,
        lastGestureAt: session.lastGestureAt,
      };
  }
}
