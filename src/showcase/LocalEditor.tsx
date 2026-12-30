import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  FolderOpen,
  LockKeyhole,
  ScanLine,
  Trash2,
  VolumeX,
} from "lucide-react";
import type { Mask } from "./masks";
import { MaskPlayer } from "./MaskPlayer";
import { render } from "./video";

function useFileUrl(blob: Blob | null) {
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) {
      setSource(undefined);
      return;
    }
    const next = URL.createObjectURL(blob);
    setSource({ blob, url: next });
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return source?.blob === blob ? source.url : undefined;
}

export default function LocalEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  function choose(next?: File) {
    if (!next) return;
    if (!next.size || next.size > 64 * 1024 * 1024) {
      setError("Choose a non-empty video up to 64 MB.");
      return;
    }
    setError("");
    setFile(next);
  }
  return (
    <main className="wrap pb-12">
      <a
        href="#"
        className="mt-5 mb-6 inline-flex items-center gap-2 text-sm text-zinc-300 hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to examples
      </a>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Redact your own video</h1>
      <p className="text-mint mt-4 mb-2 flex items-start gap-2 text-sm">
        <LockKeyhole size={17} className="shrink-0" />
        Your video stays in this tab. No upload to a server, no account required.
      </p>
      <p id="audio-notice" className="mb-5 flex items-start gap-2 text-sm text-zinc-300">
        <VolumeX size={17} className="text-coral shrink-0" />
        <span>
          <strong className="font-semibold text-white">
            This demo removes all audio from exports.
          </strong>{" "}
          Only the private studio can import from Box or scan speech with Deepgram.
        </span>
      </p>
      {file ? (
        <Editor file={file} reset={() => setFile(null)} />
      ) : (
        <>
          <label
            className="group hover:border-coral focus-within:outline-mint flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-white/25 bg-[#19191d] p-6 text-center focus-within:outline-2"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choose(e.dataTransfer.files[0]);
            }}
          >
            <input
              className="sr-only"
              type="file"
              aria-label="Choose video"
              aria-describedby="audio-notice"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <FolderOpen size={36} className="text-coral" />
            <span className="primary">Choose video</span>
            <span className="text-sm leading-6 text-zinc-300">
              or drop an MP4, MOV or WebM here
              <br />
              Up to 60 seconds · 64 MB · 1080p
            </span>
          </label>
          {error && (
            <p role="alert" className="text-coral mt-4">
              {error}
            </p>
          )}
          <p className="mx-auto mt-5 max-w-2xl text-center text-sm leading-6 text-zinc-300">
            Scan English text or draw a mask to cover an area throughout the clip. Use a recent
            browser with WebCodecs support.
          </p>
        </>
      )}
    </main>
  );
}

function Editor({ file, reset }: { file: File; reset: () => void }) {
  const video = useRef<HTMLVideoElement>(null);

  const task = useRef<AbortController | null>(null);
  const [ready, setReady] = useState(false);

  const [phrase, setPhrase] = useState("");
  const [masks, setMasks] = useState<Mask[]>([]);

  const [original, setOriginal] = useState(false);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [output, setOutput] = useState<Blob | null>(null);
  const url = useFileUrl(file);
  const result = useFileUrl(output);
  const extension = output?.type === "video/mp4" ? "mp4" : "webm";
  const busy = !!progress;

  useEffect(() => () => task.current?.abort(), []);

  function seek(t: number) {
    if (video.current) {
      video.current.pause();
      video.current.currentTime = t;
    }
  }
  function change(next: Mask[]) {
    setMasks(next);
    setOutput(null);
    setOriginal(false);
    setMessage("");
    setError("");
  }
  function cancel() {
    task.current?.abort();
    setProgress("");
    setMessage("Cancelled.");
  }
  async function run(action: "scan" | "export") {
    video.current?.pause();
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    const job = {
      signal,
      update: (s: string) => {
        if (!signal.aborted) setProgress(s);
      },
    };
    setProgress(action === "scan" ? "Loading text scanner…" : "Preparing export…");
    setError("");
    setMessage("");
    setOriginal(false);
    setOutput(null);
    try {
      if (action === "scan") {
        const { scan } = await import("./scan");
        const found = await scan(file, phrase, job);
        signal.throwIfAborted();
        change([...masks.filter((m) => m.kind === "Manual"), ...found]);
        if (found.length) seek(found[0].at);
        setMessage(
          found.length
            ? "Review the suggested masks below."
            : "No matching text detected. Drag over the video to cover anything the scan missed.",
        );
      } else {
        const blob = await render(file, masks, job);
        signal.throwIfAborted();
        setOutput(blob);
      }
    } catch {
      if (!signal.aborted)
        setError(
          action === "scan"
            ? "Scan failed. Try an H.264 MP4 in a recent browser, or draw masks manually."
            : "Couldn’t encode this clip. Try a shorter H.264 MP4 in a recent browser.",
        );
    } finally {
      if (!signal.aborted) setProgress("");
    }
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 text-sm">
        <span className="truncate">{file.name}</span>
        <button className="text-coral shrink-0" onClick={reset}>
          Remove video
        </button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <MaskPlayer
          video={video}
          busy={busy}
          url={url}
          masks={masks}
          original={original}
          setOriginal={setOriginal}
          setError={setError}
          onReady={setReady}
          onDraw={(mask) => change([...masks, mask])}
        />
        <section className="min-w-0 space-y-4 rounded-2xl border border-white/10 bg-[#19191d] p-4 text-sm">
          <h2 className="text-lg font-semibold">Find sensitive text</h2>
          <p className="leading-relaxed text-zinc-300">
            Scan for emails, keys, amounts and phone numbers. Two frames per second are sampled.
            Brief flashes and moving details can slip through.
          </p>
          <input
            aria-label="Private phrase"
            placeholder="Extra phrase to hide (optional)"
            autoComplete="off"
            spellCheck={false}
            autoCorrect="off"
            maxLength={128}
            disabled={busy}
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            className="w-full rounded-lg border border-white/20 bg-black/25 p-3"
          />
          <button
            className="primary w-full"
            disabled={!ready || busy}
            onClick={() => void run("scan")}
          >
            <ScanLine size={18} />
            Scan video
          </button>
          {busy && (
            <div className="flex justify-between gap-2">
              <span role="status">{progress}</span>
              <button onClick={cancel} className="text-coral">
                Cancel
              </button>
            </div>
          )}
          {message && (
            <p role="status" className="text-mint">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="text-coral">
              {error}
            </p>
          )}
          <h3 className="border-t border-white/10 pt-4 font-semibold">Masks ({masks.length})</h3>
          {masks.length > 0 && (
            <div className="max-h-56 overflow-y-auto">
              {masks.map(({ kind, at }, i) => (
                <div key={i} className="flex items-center gap-2 border-b border-white/5">
                  <button
                    className="hover:text-mint flex flex-1 items-center justify-between py-3 text-left"
                    onClick={() => seek(at)}
                  >
                    {kind}
                    <span className="font-mono text-xs text-zinc-400">{at.toFixed(2)}s</span>
                  </button>
                  <button
                    disabled={busy}
                    aria-label={"Remove " + kind + " mask " + (i + 1)}
                    onClick={() => change(masks.filter((_, j) => i !== j))}
                    className="hover:text-coral p-2 text-zinc-400"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            disabled={busy || !ready || !masks.length}
            aria-describedby="audio-notice"
            onClick={() => void run("export")}
            className="primary w-full"
          >
            Export silent video
          </button>
          {result && (
            <div className="space-y-3">
              <p className="text-mint">Review the exported video before sharing.</p>
              <video
                aria-label="Export preview"
                src={result}
                controls
                playsInline
                className="max-h-64 w-full bg-black"
              />
              <a
                href={result}
                download={"clausified-redacted." + extension}
                className="primary w-full"
              >
                <Download size={17} />
                Download {extension.toUpperCase()}
              </a>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
