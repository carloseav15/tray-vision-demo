import type { ItemStatus, Override, TrayItem } from "@/lib/tray";

const STATUS: Record<ItemStatus, { text: string; icon: string; color: string }> = {
  present: { text: "Present", icon: "✓", color: "text-present" },
  review: { text: "Needs review", icon: "?", color: "text-review" },
  missing: { text: "Missing", icon: "✕", color: "text-missing" },
};

function summarize(items: TrayItem[], active: boolean) {
  const count = (status: ItemStatus) => items.filter((item) => item.status === status).length;
  const missing = count("missing");
  const review = count("review");
  const neutral = "border-line bg-surface";
  if (!items.length) return { text: "Choose at least one item", tone: neutral };
  if (!active) return { text: "Waiting for the tray camera", tone: neutral };
  if (!missing && !review) return { text: "Tray complete", tone: "border-present/60 bg-present/10 text-present" };
  const text = [missing && `${missing} missing`, review && `${review} to review`].filter(Boolean).join(", ");
  return missing
    ? { text, tone: "border-missing/60 bg-missing/10 text-missing" }
    : { text, tone: "border-review/60 bg-review/10 text-review" };
}

function detail(item: TrayItem) {
  if (item.reviewed) return "Decided by operator";
  return item.confidence ? `Model confidence ${Math.round(item.confidence * 100)}%` : "Not seen by the model";
}

type Props = {
  items: TrayItem[];
  active: boolean;
  /** The item the operator is being asked about. */
  asking: string | null;
  onOverride: (label: string, value: Override | null) => void;
  onNewTray: () => void;
};

export function TrayChecklist({ items, active, asking, onOverride, onNewTray }: Props) {
  const summary = summarize(items, active);

  function actions({ label, status, reviewed }: TrayItem) {
    if (reviewed) {
      return (
        <button type="button" className="button" aria-label={`Undo decision on ${label}`} onClick={() => onOverride(label, null)}>
          Undo
        </button>
      );
    }
    return (
      <>
        {status !== "present" && (
          <button
            type="button"
            className={`button ${status === "review" ? "button-primary" : ""}`}
            aria-label={`Confirm ${label} is present`}
            onClick={() => onOverride(label, "present")}
          >
            {status === "review" ? "Confirm" : "It’s here"}
          </button>
        )}
        {status !== "missing" && (
          <button
            type="button"
            className="button"
            aria-label={`Mark ${label} as missing`}
            onClick={() => onOverride(label, "missing")}
          >
            Not here
          </button>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="checklist-title" className="flex flex-col gap-3">
      <div className={`flex items-center justify-between gap-3 rounded-xl border py-2 pl-4 pr-2 ${summary.tone}`}>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 id="checklist-title" className="text-sm font-medium text-muted">
            Tray checklist
          </h2>
          <p aria-live="polite" className="text-lg font-semibold">
            {summary.text}
          </p>
        </div>
        <button type="button" className="button text-ink" onClick={onNewTray}>
          New tray
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const status = STATUS[item.status];
          const highlighted = active && item.label === asking;
          return (
            <li
              key={item.label}
              className={`flex flex-col gap-3 rounded-xl border p-3 ${
                highlighted ? "border-review/70 bg-review/10" : "border-line bg-surface"
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold capitalize">{item.label}</span>
                  {active && (
                    <span className={`whitespace-nowrap text-sm font-semibold ${status.color}`}>
                      <span aria-hidden>{status.icon}</span> {status.text}
                    </span>
                  )}
                </div>
                {active && <p className="text-xs tabular-nums text-muted">{detail(item)}</p>}
              </div>
              {active && <div className="flex gap-2.5">{actions(item)}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
