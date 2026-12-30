import { useRef, useState, type RefObject } from "react";
import { Pause, Play, VolumeX } from "lucide-react";
import { drawBox, pointInFrame, type Box, type Point } from "../utils/manual";
import type { Mask } from "./masks";
import { validate, type Size } from "./video";

type Props = {
  video: RefObject<HTMLVideoElement | null>;
  url?: string;
  busy: boolean;
  masks: Mask[];
  original: boolean;
  setOriginal: (original: boolean) => void;
  setError: (message: string) => void;
  onReady: (ready: boolean) => void;
  onDraw: (mask: Mask) => void;
};

export function MaskPlayer({
  video,
  url,
  busy,
  masks,
  original,
  setOriginal,
  setError,
  onReady,
  onDraw,
}: Props) {
  const origin = useRef<Point | null>(null);
  const [draft, setDraft] = useState<Box>();
  const [size, setSize] = useState<Size>();
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  function seek(t: number) {
    if (video.current) {
      video.current.pause();
      video.current.currentTime = t;
      setTime(t);
    }
  }
  return (
    <section className="min-w-0 rounded-2xl border border-white/10 bg-[#19191d]">
      <div className="flex items-center justify-between gap-2 p-3 text-sm">
        <span className="flex items-center gap-2 text-zinc-300">
          <VolumeX size={18} />
          Muted
        </span>
        <div className="flex rounded-md bg-black/30 p-1">
          {["Original", "Masked"].map((label, i) => (
            <button
              className="view"
              key={label}
              aria-pressed={original === (i === 0)}
              onClick={() => setOriginal(i === 0)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-center bg-black">
        <div className="relative w-fit max-w-full">
          <video
            ref={video}
            src={url}
            muted
            playsInline
            preload="auto"
            aria-label="Local video"
            className="block max-h-[58vh] max-w-full"
            onLoadedMetadata={({ currentTarget: v }) => {
              const meta = { width: v.videoWidth, height: v.videoHeight, duration: v.duration };
              try {
                validate(meta);
                setSize(meta);
                onReady(true);
              } catch {
                setError("Choose a video up to 60 seconds and 1080p.");
              }
            }}
            onError={() => {
              setSize(undefined);
              onReady(false);
              setError("This video cannot be read here. Try an H.264 MP4.");
            }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          {size && (
            <svg
              aria-label="Drag to draw a mask"
              className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
              viewBox={`0 0 ${size.width} ${size.height}`}
              preserveAspectRatio="none"
              onPointerDown={(e) => {
                if (busy || !e.isPrimary || e.button !== 0) return;
                video.current?.pause();
                e.currentTarget.setPointerCapture(e.pointerId);
                origin.current = pointInFrame(
                  e.clientX,
                  e.clientY,
                  e.currentTarget.getBoundingClientRect(),
                  size,
                );
                setOriginal(false);
              }}
              onPointerMove={(e) => {
                if (origin.current && e.isPrimary)
                  setDraft(
                    drawBox(
                      origin.current,
                      pointInFrame(
                        e.clientX,
                        e.clientY,
                        e.currentTarget.getBoundingClientRect(),
                        size,
                      ),
                    ),
                  );
              }}
              onPointerUp={(e) => {
                if (!origin.current || !e.isPrimary) return;
                const box = drawBox(
                  origin.current,
                  pointInFrame(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), size),
                );
                origin.current = null;
                setDraft(undefined);
                if (!busy && box[2] >= 3 && box[3] >= 3) onDraw({ kind: "Manual", box, at: time });
              }}
              onLostPointerCapture={() => {
                origin.current = null;
                setDraft(undefined);
              }}
            >
              {!original &&
                masks.map(({ box: [x, y, width, height] }, i) => (
                  <rect key={i} x={x} y={y} width={width} height={height} fill="black" />
                ))}
              {draft && (
                <rect
                  x={draft[0]}
                  y={draft[1]}
                  width={draft[2]}
                  height={draft[3]}
                  fill="black"
                  stroke="#ff8276"
                  strokeWidth={3}
                />
              )}
            </svg>
          )}
        </div>
      </div>
      {size && (
        <div className="flex items-center gap-3 p-4">
          <button
            aria-label={playing ? "Pause video" : "Play video"}
            onClick={() =>
              playing
                ? video.current?.pause()
                : void video.current?.play().catch(() => setError("Playback failed."))
            }
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <input
            aria-label="Video position"
            type="range"
            min="0"
            max={size.duration}
            step="0.01"
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            className="accent-coral min-w-0 flex-1"
          />
          <span className="font-mono text-xs">
            {time.toFixed(2)} / {size.duration.toFixed(2)}s
          </span>
        </div>
      )}
      <p className="px-4 pb-4 text-sm text-zinc-300">
        Drag on the video to add a mask. Each mask covers the same area for the entire clip.
      </p>
    </section>
  );
}
