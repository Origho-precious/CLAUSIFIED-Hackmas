import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import type { Playback } from "../../hooks/usePlayback";
import { clock } from "../../model";
import { IconButton } from "../ui/IconButton";

type ControlProps = { playback: Playback; duration: number; mute: boolean };

export function PlayerControls({ playback, duration, mute }: ControlProps) {
  const {
    paused,
    play,
    silent,
    toggleSound,
    time,
    speed,
    cycleSpeed,
    full,
    toggleFullscreen,
    seek,
  } = playback;
  return (
    <>
      <div className="controls absolute right-4.5 bottom-6.75 left-4.5 z-1 flex items-center gap-2.75">
        <IconButton name={paused ? "Play" : "Pause"} click={play}>
          {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
        </IconButton>
        <IconButton name={silent ? "Unmute" : "Mute"} click={toggleSound}>
          {silent || mute ? <VolumeX /> : <Volume2 />}
        </IconButton>
        <span className="timer">
          {clock(time)} <em>/</em> <span>{clock(duration)}</span>
        </span>
        <button className="rate" title="Playback speed" onClick={cycleSpeed}>
          {speed}×
        </button>
        {document.fullscreenEnabled && (
          <IconButton name={full ? "Exit full screen" : "Full screen"} click={toggleFullscreen}>
            {full ? <Minimize /> : <Maximize />}
          </IconButton>
        )}
      </div>
      <input
        className="scrub"
        type="range"
        aria-label="Video position"
        value={time}
        min={0}
        max={duration}
        step="any"
        onChange={(e) => seek(e.target.valueAsNumber)}
        style={{ backgroundSize: (time / duration) * 100 + "% 3px, 100% 3px" }}
      />
    </>
  );
}
