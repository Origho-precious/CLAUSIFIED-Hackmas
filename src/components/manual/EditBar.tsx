import type { Playback } from "../../hooks/usePlayback";
import { FrameSteps } from "../player/FrameSteps";
import { FileClock, Redo2, Scan, Undo2, VolumeX } from "lucide-react";
import type { Review } from "../../hooks/useReview";

type Props = {
  playback: Playback;
  review: Review;
  open: (mode: "mask" | "mute" | "draft") => void;
};

export function EditBar({ review, playback, open }: Props) {
  const { clip, travel, canUndo, canRedo } = review;
  const full = clip.findings.length >= 300;
  const action =
    "min-h-9 rounded-lg border border-[#3b3b42] bg-[#222226] px-3 text-[13px] font-medium text-zinc-200 disabled:opacity-40 max-[420px]:px-2";
  return (
    <div role="group" aria-label="Manual edits" className="mt-4 flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={action}
        onClick={() => open("mask")}
        disabled={full || clip.duration < 0.25}
      >
        <Scan className="text-[#73dcbd]" />
        Add mask
      </button>
      <button
        type="button"
        className={action}
        onClick={() => open("mute")}
        disabled={full || !clip.audio || clip.duration < 0.05}
        title={!clip.audio ? "This video has no audio" : undefined}
      >
        <VolumeX className="text-[#bb9bff]" />
        Add mute
      </button>
      <button type="button" className={action} onClick={() => open("draft")}>
        <FileClock />
        Draft
      </button>
      <FrameSteps
        clip={clip}
        time={playback.time}
        seek={(time) => {
          playback.video.current?.pause();
          playback.seek(time);
        }}
      />
      {full && <span className="text-xs text-zinc-400">Edit limit reached</span>}
      <div className="ml-auto flex gap-1 text-zinc-300 [&_button]:size-9 [&_button]:rounded-lg [&_button]:hover:bg-white/5 [&_button]:disabled:opacity-35">
        <button
          type="button"
          title="Undo"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={() => travel("undo")}
        >
          <Undo2 />
        </button>
        <button
          type="button"
          title="Redo"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={() => travel("redo")}
        >
          <Redo2 />
        </button>
      </div>
    </div>
  );
}
