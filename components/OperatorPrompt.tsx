import type { Gesture } from "@/lib/session";

type Props = {
  status: "noCamera" | "off" | "loading" | "ready";
  label: string | null;
  gesture: Gesture | null;
  /** The thumb in view, even when it is not being counted. */
  visible: Gesture | null;
  handSeen: boolean;
  progress: number;
};

const IDLE = {
  noCamera: "Choose an operator camera above to answer with your hand.",
  off: "Hand gestures stopped working. Reload the page, or use the checklist buttons.",
  loading: "Loading hand gestures…",
  ready: "No questions now. If an item is doubtful or missing, answer here with your thumb.",
};

/** Keeps its height when idle, so a new question never moves the page. */
export function OperatorPrompt({ status, label, gesture, visible, handSeen, progress }: Props) {
  const question = status === "ready" ? label : null;
  const idle = status === "ready" && visible ? "I can see your thumb. There is no question to answer now." : IDLE[status];
  const hint = gesture
    ? "Hold for 1 second"
    : visible
      ? "Lower your hand first"
      : handSeen
        ? "Hand seen. Show your thumb"
        : "Show your hand to the camera";
  const option = (value: Gesture, icon: string, text: string, active: string) => (
    <span
      className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border font-semibold ${
        gesture === value ? active : "border-line"
      }`}
    >
      <span aria-hidden className="text-xl">
        {icon}
      </span>
      {text}
    </span>
  );

  return (
    <div
      data-testid="prompt"
      data-status={status}
      className={`flex min-h-40 flex-col justify-center gap-3 rounded-xl border p-4 ${
        question ? "border-review/70 bg-review/10" : "border-line bg-surface"
      }`}
    >
      <p aria-live="polite" className={question ? "text-lg font-semibold" : "text-sm text-muted"}>
        {question ? `${question === "scissors" ? "Are" : "Is"} the ${question} on the tray?` : idle}
      </p>
      {question && (
        <>
          <div className="flex gap-3">
            {option("Thumb_Up", "👍", "Yes", "border-present bg-present text-canvas")}
            {option("Thumb_Down", "👎", "No", "border-missing bg-missing text-canvas")}
          </div>
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label="Gesture hold"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="h-2 flex-1 overflow-hidden rounded-full bg-line"
            >
              <div
                className={`h-full origin-left ${gesture === "Thumb_Down" ? "bg-missing" : "bg-present"}`}
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
            <span className="text-xs text-muted">{hint}</span>
          </div>
        </>
      )}
    </div>
  );
}
