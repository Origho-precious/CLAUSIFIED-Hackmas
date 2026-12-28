import { previewBox } from "../../utils/motion";
import { Eye, ShieldCheck, VolumeX, LockKeyhole } from "lucide-react";
import type { Playback } from "../../hooks/usePlayback";
import type { Clip, Finding } from "../../model";
import { PlayerControls } from "./PlayerControls";

export function RedactionMask({ clip, box }: { clip: Clip; box: NonNullable<Finding["box"]> }) {
  const [x, y, w, h] = box;
  return (
    <div
      className="mask pointer-events-none absolute grid place-items-center overflow-hidden rounded-sm bg-[#07070a]"
      style={{
        left: (x / clip.width) * 100 + "%",
        top: (y / clip.height) * 100 + "%",
        width: (w / clip.width) * 100 + "%",
        height: (h / clip.height) * 100 + "%",
      }}
    >
      {w > clip.width * 0.08 && h > clip.height * 0.028 && <LockKeyhole />}
    </div>
  );
}

type PlayerProps = {
  playback: Playback;
  clip: Clip;
  enabled: boolean[];
  original: boolean;
  showOriginal: (show: boolean) => void;
};

export function VideoPlayer({ playback, clip, enabled, original, showOriginal }: PlayerProps) {
  const { video, player, silent, time, videoEvents } = playback;
  const active = original
    ? []
    : clip.findings.filter(
        (finding, index) =>
          enabled[index] &&
          time >= finding.start &&
          (time < finding.end || (time === clip.duration && time === finding.end)),
      );
  const mute = active.some((f) => !f.box);
  return (
    <div
      className="player relative isolate grid aspect-video place-items-center overflow-hidden rounded-2xl bg-black max-[680px]:rounded-xl"
      ref={player}
    >
      <div
        className="picture @container relative"
        style={{
          aspectRatio: clip.width + "/" + clip.height,
          width: "min(100%, " + (((100 * clip.width) / clip.height) * 9) / 16 + "%)",
        }}
      >
        <video
          playsInline
          key={clip.url}
          src={clip.url}
          ref={video}
          muted={silent || mute}
          {...videoEvents}
        />
        {active.map((finding, index) => {
          const box = previewBox(finding, time);
          return box && <RedactionMask key={index} clip={clip} box={box} />;
        })}
      </div>
      <div className="compare absolute top-4.5 left-4.5 z-1 flex items-center gap-0.75 rounded-[10px] border border-white/15 bg-[#13121ccc] p-1 backdrop-blur-md">
        <button aria-pressed={original} onClick={() => showOriginal(true)}>
          <Eye />
          Original
        </button>
        <button aria-pressed={!original} onClick={() => showOriginal(false)}>
          <ShieldCheck />
          Protected
        </button>
      </div>
      {mute && (
        <span className="absolute bottom-[23%] flex items-center gap-2 rounded-lg bg-[#100c20ee] px-3 py-2 text-[12px]">
          <VolumeX />
          Audio masked
        </span>
      )}
      <PlayerControls playback={playback} duration={clip.duration} mute={mute} />
    </div>
  );
}
