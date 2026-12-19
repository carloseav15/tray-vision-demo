import { TRAY_LABELS } from "@/lib/tray";

type Props = { expected: string[]; onToggle: (label: string) => void };

export function ExpectedItems({ expected, onToggle }: Props) {
  return (
    <fieldset className="border-t border-line pt-3">
      <legend className="float-left mb-1 w-full text-sm font-medium text-muted">Expected on the tray</legend>
      <div className="clear-both grid grid-cols-3 gap-x-3">
        {TRAY_LABELS.map((label) => (
          <label key={label} className="flex min-h-11 items-center gap-2 text-sm capitalize">
            <input
              type="checkbox"
              className="size-4"
              checked={expected.includes(label)}
              onChange={() => onToggle(label)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
