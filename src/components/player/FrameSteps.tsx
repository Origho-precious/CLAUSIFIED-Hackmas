import { StepBack, StepForward } from "lucide-react";
import type { Clip } from "../../model";
import { frameWindow, timestamps } from "../../utils/frames";

type Props = {
  clip: Clip;
  time: number;
  seek: (time: number) => void;
  range?: { start: number; end: number };
};

export function FrameSteps({ clip, time, seek, range }: Props) {
  const times = timestamps(clip);
  if (times.length < 2) return null;
  const { index, previous, next } = frameWindow(
    times,
    time,
    range?.start ?? 0,
    range?.end ?? clip.duration,
  );
  return (
    <div
      role="group"
      aria-label="Frame navigation"
      className="inline-flex min-h-9 items-center rounded-lg border border-white/10 bg-black/20 text-xs text-zinc-200 tabular-nums [&_button]:size-9 [&_button]:rounded-lg [&_button]:hover:bg-white/10 [&_button]:disabled:opacity-30"
    >
      <button
        type="button"
        aria-label="Previous frame"
        title="Previous frame"
        disabled={previous === undefined}
        onClick={() => previous !== undefined && seek(previous)}
      >
        <StepBack size={15} />
      </button>
      <span className="min-w-28 text-center">
        {index < 0 ? (
          "Before video"
        ) : (
          <>
            Frame {index + 1} <span className="text-zinc-400">· {times[index].toFixed(3)}s</span>
          </>
        )}
      </span>
      <button
        type="button"
        aria-label="Next frame"
        title="Next frame"
        disabled={next === undefined}
        onClick={() => next !== undefined && seek(next)}
      >
        <StepForward size={15} />
      </button>
    </div>
  );
}
