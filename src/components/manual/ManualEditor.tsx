import { TrackingCorrection } from "./TrackingCorrection";
import { FrameSteps } from "../player/FrameSteps";
import { useRef, useState } from "react";
import { useTracking } from "../../hooks/useTracking";
import { Crosshair, Trash2, Scan, VolumeX } from "lucide-react";
import type { Review } from "../../hooks/useReview";
import { useMaskPath } from "../../hooks/useMaskPath";
import { usePathPreview } from "../../hooks/usePathPreview";
import type { Finding } from "../../model";
import { initialRange } from "../../utils/manual";
import { previewBox } from "../../utils/motion";
import { RedactionMask } from "../player/VideoPlayer";
import { MaskFields } from "./MaskFields";
import { MaskSurface } from "./MaskSurface";
import { MotionControls } from "./MotionControls";
import { TimeFields, type Span } from "./TimeFields";

type Props = {
  review: Review;
  mode: "mask" | "mute" | "edit";
  playhead: number;
  onFinish: (edit?: Finding) => void;
};

export function ManualEditor({ review, mode, playhead, onFinish }: Props) {
  const { clip, chosen, enabled } = review;
  const { duration } = clip;
  const current = mode === "edit" ? clip.findings[chosen] : undefined;
  const visual = current ? !!current.box : mode === "mask";
  const [span, setSpan] = useState<Span>(() =>
    current ? { start: current.start, end: current.end } : initialRange(playhead, duration),
  );
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const preview = usePathPreview(video, span.start, span.end);
  const { time, seek, playing } = preview;
  const path = useMaskPath(clip, current, span, time);
  const tracking = useTracking(clip, span, path, preview);
  const { recovery } = tracking;
  const validSpan = span.start >= 0 && span.end <= duration && span.start < span.end;
  const error = !validSpan
    ? "Choose a start before the end, within the video."
    : visual && span.end - span.start < 0.25 - 1e-8
      ? "Use at least 0.25 seconds for a visual mask."
      : !visual && span.end - span.start < 0.05 - 1e-8
        ? "Use at least 0.05 seconds for a mute."
        : visual
          ? path.error
          : "";
  const editable = !playing && (!path.moving || path.index >= 0 || path.canAdd);
  const Icon = visual ? Scan : VolumeX;
  const kind = visual ? (path.moving ? "Moving mask" : "Manual mask") : "Manual mute";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (error || failed || playing || tracking.working || recovery) return;
        onFinish({ manual: true, kind, ...span, ...(visual ? path.geometry : {}) });
      }}
    >
      <fieldset
        className="m-0 min-w-0 border-0 p-0"
        disabled={tracking.working}
        inert={tracking.working}
      >
        {recovery ? (
          <div
            role="status"
            className="mb-3 rounded-lg border border-orange-200/20 bg-orange-200/5 px-3 py-2 text-[13px] leading-relaxed text-orange-100"
          >
            <strong>
              Lost subject at {recovery.time.toFixed(3)}s · Correction {recovery.earlier.length + 1}{" "}
              of 4
            </strong>
            <br />
            Draw around the same detail here. If it's hidden, keep the original path and shorten the
            interval.
          </div>
        ) : visual ? (
          <div className="mb-3 flex flex-wrap items-center gap-2.5 text-[12px] leading-relaxed text-zinc-300">
            <div className="flex rounded-lg border border-white/10 bg-black/25 p-0.75 [&_button]:rounded-md [&_button]:px-3 [&_button]:py-1.5 [&_button[aria-pressed=true]]:bg-white/15 [&_button[aria-pressed=true]]:text-white">
              {["Fixed", "Moving"].map((label, i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={path.moving === !!i}
                  disabled={i === 1 && (!validSpan || path.limit < 2)}
                  onClick={() => {
                    if (path.moving === !!i) return;
                    seek(i === 1 ? span.end : validSpan ? span.start : 0);
                    path.toggle();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {tracking.samples ? (
              <button
                className="text-[#ff9a92] underline underline-offset-4"
                type="button"
                onClick={() => {
                  seek(span.start);
                  tracking.restore();
                }}
              >
                Restore previous path
              </button>
            ) : (
              <button
                type="button"
                className="rounded-lg border border-[#73dcbd]/30 bg-[#73dcbd]/10 px-3 py-2 font-medium text-[#91ebd1] disabled:opacity-40"
                disabled={
                  !!error || failed || playing || path.limit < 2 || span.end - span.start > 12
                }
                onClick={() => {
                  seek(span.start);
                  tracking.start();
                }}
              >
                <Crosshair /> Track subject
              </button>
            )}
            <span className="min-w-48 flex-1">
              {tracking.samples ? (
                <>
                  Tracked {tracking.samples} samples. Review every turn. Select a diamond to adjust.
                </>
              ) : path.limit < 2 ? (
                "Remove a position from another mask to enable tracking."
              ) : span.end - span.start > 12 ? (
                "Shorten to 12 seconds to track, or place positions manually."
              ) : path.moving ? (
                "Drag to add a turn. Tracking replaces the path using the start box."
              ) : (
                <>
                  Draw around a detail at{" "}
                  <button
                    className="text-[#ff9a92] underline underline-offset-2"
                    type="button"
                    disabled={!validSpan}
                    onClick={() => seek(span.start)}
                  >
                    the start
                  </button>{" "}
                  to follow it for up to 12s.
                </>
              )}
            </span>
          </div>
        ) : (
          <div className="mb-3 text-[13px] text-zinc-300">
            Choose a time range, then play the clip in the studio to hear the edit.
          </div>
        )}
        <div className="mx-auto overflow-hidden rounded-lg bg-black">
          <div
            className="relative mx-auto"
            style={{
              aspectRatio: clip.width + "/" + clip.height,
              width: `min(100%, ${clip.width / clip.height} * clamp(150px, 100dvh - ${path.moving ? 551 : 499}px, 44dvh))`,
            }}
          >
            <video
              ref={video}
              className="pointer-events-none absolute inset-0 h-full"
              src={clip.url}
              muted
              playsInline
              preload="auto"
              onError={() => setFailed(true)}
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = preview.frameTime;
              }}
            />
            {clip.findings.map((f, i) => {
              if (
                f === current ||
                !enabled[i] ||
                preview.frameTime < f.start ||
                preview.frameTime > f.end
              )
                return null;
              const box = previewBox(f, preview.frameTime);
              return box && <RedactionMask key={i} clip={clip} box={box} />;
            })}
            {recovery ? (
              <MaskSurface
                key={recovery.frame}
                clip={clip}
                box={recovery.box}
                onChange={tracking.correct}
              />
            ) : (
              visual &&
              (editable ? (
                <MaskSurface clip={clip} box={path.box} onChange={path.change} />
              ) : (
                <RedactionMask clip={clip} box={path.box} />
              ))
            )}
          </div>
        </div>
        {recovery ? (
          <TrackingCorrection clip={clip} tracking={tracking} failed={failed} />
        ) : (
          <>
            {visual && (
              <div className="mt-2 flex justify-center">
                <FrameSteps
                  clip={clip}
                  time={time}
                  seek={seek}
                  range={path.moving && validSpan ? span : undefined}
                />
              </div>
            )}
            <TimeFields
              span={span}
              duration={duration}
              time={time}
              setTime={seek}
              onChange={(next) => {
                if (playing) seek(time);
                setSpan(next);
              }}
            >
              {path.moving && validSpan ? (
                <MotionControls
                  points={path.points}
                  span={span}
                  time={time}
                  index={path.index}
                  seek={seek}
                  playing={playing}
                  togglePreview={preview.togglePreview}
                  add={() => path.change(path.box)}
                  remove={path.remove}
                  canAdd={path.canAdd}
                />
              ) : undefined}
            </TimeFields>
            {visual && (
              <fieldset
                disabled={!editable}
                className="m-0 min-w-0 border-0 p-0 disabled:opacity-60"
              >
                <MaskFields clip={clip} box={path.box} onChange={path.change} />
              </fieldset>
            )}
            {!editable && !playing && (
              <div role="status" className="mt-2 text-[12px] text-orange-200">
                {path.points.length >= path.limit
                  ? "Position limit reached. Select or remove a keyframe."
                  : "Move the playhead farther from the nearest keyframe."}
              </div>
            )}
            {error && <p role="alert">{error}</p>}

            {preview.failed && <p role="alert">Playback unavailable. Scrub to inspect the path.</p>}
            <div className="mt-2 flex items-baseline gap-4">
              {current && (
                <button
                  className="text-[13px] text-[#ff9a92]"
                  type="button"
                  onClick={() => onFinish()}
                >
                  <Trash2 />
                  Remove
                </button>
              )}
              <button type="submit" className="btn primary" disabled={!!error || failed || playing}>
                <Icon />
                {current ? "Save changes" : visual ? "Apply mask" : "Apply mute"}
              </button>
            </div>
          </>
        )}
        {failed && <p role="alert">This browser could not load the frame.</p>}
      </fieldset>
      {tracking.working && (
        <div className="mt-2 text-sm text-[#91ebd1]" role="status">
          Following the starting selection… Close to cancel.
        </div>
      )}
      {tracking.error && <p role="alert">{tracking.error}</p>}
    </form>
  );
}
