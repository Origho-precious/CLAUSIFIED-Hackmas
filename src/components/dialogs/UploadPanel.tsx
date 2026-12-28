import { useEffect, useEffectEvent, useState } from "react";
import { UploadCloud, RotateCcw, LoaderCircle } from "lucide-react";
import type { Connectors } from "../../hooks/useConnectors";
import { useMediaTask } from "../../hooks/useMediaTask";
import { BoxImport, SpeechOption } from "../../integrations";
import type { Clip } from "../../model";
import { loadDemoFile, scanVideo, sourceBlob } from "../../utils/media";

type UploadProps = {
  connectors: Connectors;
  sample: Clip;
  scanSample: boolean;
  onLoad: (clip: Clip, edit?: boolean) => void;
};

export function UploadPanel({ connectors, sample, scanSample, onLoad }: UploadProps) {
  const { box, speech: configured } = connectors;
  const [phrases, setPhrases] = useState("");
  const [file, setFile] = useState<File>();
  const [speech, allowSpeech] = useState(false);
  const { working, error, run } = useMediaTask();

  function trackingDemo() {
    void run(async (signal) => {
      const file = await loadDemoFile("tracking", signal);
      if (signal.aborted) return;
      onLoad(
        {
          file,
          name: file.name,
          url: URL.createObjectURL(file),
          width: 1280,
          demo: "tracking",
          height: 720,
          duration: 6,
          audio: false,
          findings: [
            { kind: "Manual mask", manual: true, start: 0, end: 6, box: [730, 322, 132, 32] },
          ],
        },
        true,
      );
    });
  }

  function flashDemo() {
    void run(async (signal) => {
      const source = await loadDemoFile("flash", signal);
      const data = await scanVideo(source, "", false, signal);
      if (!signal.aborted)
        onLoad({
          ...data,
          file: source,
          name: source.name,
          url: URL.createObjectURL(source),
          demo: "flash",
        });
    });
  }

  function useDemoFile() {
    void run(async (signal) => {
      const blob = await sourceBlob(sample, signal);
      if (signal.aborted) return;
      setFile(new File([blob], sample.name, { type: "video/mp4" }));
      setPhrases("Snowfall");
    });
  }

  function scan(useSample = false) {
    void run(async (signal) => {
      const source = useSample
        ? new File([await sourceBlob(sample, signal)], sample.name, { type: "video/mp4" })
        : file;
      if (!source || signal.aborted) return;
      setFile(source);
      const data = await scanVideo(source, useSample ? "" : phrases, !useSample && speech, signal);
      if (!signal.aborted) {
        onLoad({ ...data, name: source.name, url: URL.createObjectURL(source), file: source });
      }
    });
  }

  const scanOnOpen = useEffectEvent(() => scan(true));
  useEffect(() => {
    if (scanSample) scanOnOpen();
  }, [scanSample]);

  return (
    <>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!working) setFile(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        {file?.name || "Choose a video or drop it here"}
        <small>MP4, MOV or WebM · 64 MiB · 90s · 1080p</small>
        <input
          type="file"
          accept=".mp4,.mov,.webm"
          aria-label="Choose a video"
          onChange={(e) => setFile(e.target.files?.[0])}
          disabled={working}
        />
      </label>
      {configured && (
        <button
          className="mb-4 text-[13px] underline underline-offset-4"
          type="button"
          disabled={working}
          onClick={useDemoFile}
        >
          Use demo file and “Snowfall” as a private phrase
        </button>
      )}
      <BoxImport enabled={box} disabled={working} onSelect={setFile} />
      <label htmlFor="terms">
        One-time phrases <small>One per line, optional</small>
      </label>
      <textarea
        id="terms"
        autoComplete="off"
        spellCheck={false}
        value={phrases}
        onChange={(e) => setPhrases(e.target.value)}
        maxLength={1500}
        placeholder="Project Snowfall"
        disabled={working}
      />
      <SpeechOption
        enabled={configured}
        checked={speech}
        disabled={working}
        onChange={allowSpeech}
      />
      <p>
        Scans use saved rules and check one frame per second plus up to 24 extra frames for brief
        changes.{" "}
        {speech
          ? "Speech scans also look for project names."
          : "Unscanned audio is muted by default."}{" "}
        Review every edit.
      </p>
      <button className="btn primary" disabled={!file || working} onClick={() => scan()}>
        {working ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" />
            Scanning video…
          </>
        ) : (
          "Scan video"
        )}
      </button>
      <button className="textBtn" disabled={working} onClick={() => onLoad(sample)}>
        <RotateCcw />
        Load sample video
      </button>
      <button className="textBtn" disabled={working} onClick={trackingDemo}>
        Try tracking a moving PIN
      </button>
      <button className="textBtn" disabled={working} onClick={flashDemo}>
        Scan a one-frame email
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
