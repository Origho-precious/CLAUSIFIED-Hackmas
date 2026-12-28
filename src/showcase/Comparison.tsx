import { useRef, useState } from "react";
import { ExportChecks } from "./ExportChecks";
import { Eye, Globe2, Play, ShieldCheck, Users } from "lucide-react";
import { comparisonFor, type Example } from "./examples";

export function Comparison({ example }: { example: Example }) {
  const player = useRef<HTMLVideoElement>(null);
  const closeUp = useRef<HTMLCanvasElement>(null);
  const [alternate, setAlternate] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [position, setPosition] = useState<number>(example.start);
  const sentence = useRef(false);
  const target = useRef<number>(example.start);
  const { clip, source, labels } = comparisonFor(example, alternate);
  const memory = example.id === "memory";
  const FirstIcon = memory ? Globe2 : Eye;
  const SecondIcon = memory ? Users : ShieldCheck;

  function compare(next: boolean) {
    if (next === alternate) return;
    const video = player.current;
    video?.pause();
    sentence.current = false;
    target.current =
      example.id === "speech" || memory
        ? example.start
        : video?.readyState
          ? video.currentTime
          : target.current;
    setReady(false);
    setError(false);
    setAlternate(next);
  }
  function seek(to: number, play = false) {
    const video = player.current;
    target.current = to;
    if (!video || !video.readyState) return;
    video.pause();
    sentence.current = play && example.id === "speech";
    video.currentTime = to;
    setPosition(to);
    if (play)
      void video.play().catch((reason: DOMException) => {
        if (reason.name !== "AbortError") setError(true);
      });
  }
  return (
    <section
      aria-label="Compare recordings"
      className="min-w-0 rounded-2xl border border-white/10 bg-[#19191d] shadow-xl"
    >
      <div className="flex min-h-15 flex-wrap items-center justify-between gap-2 px-4 py-2">
        <h2 className="text-sm font-semibold max-sm:sr-only">{example.label}</h2>
        {labels ? (
          <div className="flex rounded-lg border border-white/10 bg-black/30 p-1 max-sm:mx-auto">
            <button className="view" aria-pressed={!alternate} onClick={() => compare(false)}>
              <FirstIcon size={16} />
              {labels[0]}
            </button>
            <button className="view" aria-pressed={alternate} onClick={() => compare(true)}>
              <SecondIcon size={16} />
              {labels[1]}
            </button>
          </div>
        ) : (
          <span className="text-mint mx-auto text-sm font-medium sm:mr-0">Side by side</span>
        )}
      </div>
      <video
        key={source}
        ref={player}
        className="aspect-video w-full bg-black"
        controls
        playsInline
        preload="auto"
        src={source}
        aria-label={example.label + " " + (labels ? labels[Number(alternate)] : "comparison")}
        onLoadedMetadata={() => {
          seek(target.current);
          setReady(true);
        }}
        onSeeked={({ currentTarget: video }) => {
          if (!memory || Math.abs(video.currentTime - example.start) > 0.02) return;
          // Crop the saved phrase from the decoded export, including the margin around its mask.
          closeUp.current?.getContext("2d")?.drawImage(video, 236, 321, 420, 72, 0, 0, 420, 72);
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setPosition(v.currentTime);
          if (sentence.current && v.currentTime >= 13.35) {
            sentence.current = false;
            if (v.currentTime < 13.95) v.pause();
          }
        }}
        onError={() => setError(true)}
      />
      {memory && !error && (
        <figure className="mx-4 mt-4 sm:hidden">
          <figcaption className="mb-1.5 text-xs font-medium text-zinc-300">
            {labels?.[Number(alternate)]} · Close-up at 0:11
          </figcaption>
          <canvas
            key={source}
            ref={closeUp}
            width={420}
            height={72}
            aria-label={alternate ? "Preview environment is visible" : "The saved phrase is masked"}
            className="w-full rounded-lg border border-white/10"
          />
        </figure>
      )}
      {error && (
        <p role="alert" className="text-coral p-4">
          Playback failed.{" "}
          <a className="underline" href={source}>
            Open this MP4 directly
          </a>
          .
        </p>
      )}
      <div className="space-y-3 p-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold tracking-tight">{example.title}</h3>
          {example.id === "email" ? (
            <div className="flex items-center gap-1 text-sm text-zinc-300">
              Frame{" "}
              {[36, 37, 38].map((frame) => (
                <button
                  key={frame}
                  className="view"
                  aria-pressed={Math.floor(position * 24) + 1 === frame}
                  onClick={() => seek((frame - 0.5) / 24)}
                >
                  {frame}
                </button>
              ))}
            </div>
          ) : (
            <button
              disabled={!ready}
              className="text-coral flex items-center gap-2 py-1 text-sm font-semibold whitespace-nowrap hover:underline disabled:opacity-50"
              onClick={() => seek(example.start, true)}
            >
              <Play size={14} fill="currentColor" />
              {example.id === "speech" ? "Play sentence" : "Play clip"}
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-zinc-300">{example.hint}</p>
        <ExportChecks example={example} clip={clip} />
      </div>
    </section>
  );
}
