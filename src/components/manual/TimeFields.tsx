import { useId, type ReactNode } from "react";
import { numericStyle } from "./MaskFields";

export type Span = { start: number; end: number };
type Props = {
  children?: ReactNode;
  span: Span;
  duration: number;
  time: number;
  setTime: (t: number) => void;
  onChange: (next: Span) => void;
};

export function TimeFields({ span, duration, time, setTime, onChange, children }: Props) {
  const id = useId();
  return (
    <>
      {children ?? (
        <div className="mt-3 mb-4 flex items-center gap-3">
          <input
            type="range"
            aria-label="Inspect frame"
            min={0}
            max={duration}
            step="any"
            value={time}
            onChange={(e) => setTime(e.target.valueAsNumber)}
            className="m-0 h-6 min-w-0 flex-1 cursor-pointer accent-[#ff7369]"
          />
          <span className="text-[12px] text-zinc-300 tabular-nums">
            {time.toFixed(2)} / {duration.toFixed(2)}s
          </span>
        </div>
      )}
      <div className="mb-4 grid grid-cols-2 gap-3">
        {(["start", "end"] as const).map((key) => (
          <div key={key}>
            <div className="flex flex-wrap justify-between gap-1">
              <label htmlFor={id + key}>{key === "start" ? "Start" : "End"} (s)</label>
              <button
                type="button"
                className="text-[12px] text-[#ff9a92]"
                aria-label={"Set " + key + " to playhead"}
                onClick={() =>
                  onChange({ ...span, [key]: Math.min(duration, Number(time.toFixed(6))) })
                }
              >
                Use playhead
              </button>
            </div>
            <input
              className={numericStyle}
              type="number"
              required
              id={id + key}
              min={0}
              step="any"
              max={duration}
              value={Number.isFinite(span[key]) ? span[key] : ""}
              onChange={(e) => {
                const value = e.target.valueAsNumber;
                onChange({ ...span, [key]: value });
                if (Number.isFinite(value) && value >= 0 && value <= duration) setTime(value);
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
