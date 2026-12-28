import { Diamond, Pause, Play, Plus, Trash2 } from "lucide-react";
import type { MaskKeyframe } from "../../model";
import { timeAt } from "../../utils/motion";
import type { Span } from "./TimeFields";

type Props = {
  points: MaskKeyframe[];
  span: Span;
  time: number;
  index: number;
  seek: (value: number) => void;
  playing: boolean;
  togglePreview: () => void;
  add: () => void;
  remove: () => void;
  canAdd: boolean;
};

export function MotionControls({
  points,
  span,
  time,
  index,
  seek,
  playing,
  togglePreview,
  add,
  remove,
  canAdd,
}: Props) {
  const atEnd = index === points.length - 1;
  const canRemove = index > 0 && !atEnd;
  return (
    <div className="my-2 rounded-xl border border-[#3b3b42] bg-[#17171b] px-3 py-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="size-8 shrink-0 rounded-lg bg-white/10 text-emerald-200"
          aria-label={playing ? "Pause path" : "Preview path"}
          title={playing ? "Pause path" : "Preview path"}
          onClick={togglePreview}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            type="range"
            className="m-0 h-7 w-full cursor-pointer accent-[#ff8077]"
            min={span.start}
            max={span.end}
            step="any"
            value={time}
            aria-label="Mask path"
            aria-valuetext={time.toFixed(2) + " seconds"}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
          <div className="pointer-events-none absolute inset-x-2 bottom-0">
            {points.map((p) => (
              <span
                key={p.offset}
                className="absolute size-1.5 -translate-x-1/2 rotate-45 bg-[#72e2b2]"
                style={{ left: p.offset * 100 + "%" }}
              />
            ))}
          </div>
        </div>
        <span className="min-w-13 text-right text-[12px] text-zinc-200 tabular-nums">
          {time.toFixed(2)}s
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
        {points.map((p, i) => {
          const seconds = timeAt(span, p.offset);
          const label =
            i === 0 ? "Start" : i === points.length - 1 ? "End" : seconds.toFixed(2) + "s";
          return (
            <button
              key={p.offset}
              type="button"
              className="h-7 gap-1 rounded-md bg-white/5 px-2 text-zinc-300 aria-pressed:bg-emerald-300/15 aria-pressed:text-emerald-200"
              aria-pressed={i === index}
              title={"Go to " + seconds.toFixed(2) + " seconds"}
              onClick={() => seek(seconds)}
            >
              <Diamond className="size-3!" fill={i === index ? "currentColor" : "none"} />
              {label}
            </button>
          );
        })}
        {canRemove ? (
          <button type="button" className="ml-auto h-7 text-[#ffaaa2]" onClick={remove}>
            <Trash2 className="size-3.5!" />
            Remove point
          </button>
        ) : (
          <button
            type="button"
            className="ml-auto h-7 text-[#ffaaa2] disabled:text-zinc-400"
            disabled={!canAdd || playing}
            onClick={add}
          >
            <Plus className="size-3.5!" />
            Add keyframe
          </button>
        )}
      </div>
    </div>
  );
}
