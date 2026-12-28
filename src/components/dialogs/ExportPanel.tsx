import { useEffect, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { useMediaTask } from "../../hooks/useMediaTask";
import type { Review } from "../../hooks/useReview";
import { BoxExport } from "../../integrations";
import { renderVideo, type ExportChecks } from "../../utils/media";
import { ExposureReview } from "../export/ExposureReview";
import { ExportReceipt } from "../export/ExportReceipt";

type ExportProps = {
  box: boolean;
  review: Review;
  onInspect: (index: number) => void;
};

export function ExportPanel({ box, review, onInspect }: ExportProps) {
  const { clip, audience, enabled } = review;
  const edits = clip.findings.filter((_, i) => enabled[i]);
  const [result, setResult] = useState<{ url: string; checks: ExportChecks }>();
  const [acknowledged, acknowledge] = useState(false);
  const { working, error, run } = useMediaTask();
  const ready = edits.length === clip.findings.length || acknowledged;
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  function render() {
    void run(async (signal) => {
      const { blob, checks } = await renderVideo(clip, edits, signal);
      if (!signal.aborted) setResult({ url: URL.createObjectURL(blob), checks });
    });
  }
  return (
    <>
      <p className="wrap-anywhere">
        {clip.name} · {audience} · {edits.length} of {clip.findings.length} findings protected
      </p>
      {result ? (
        <>
          <ExportReceipt review={review} checks={result.checks} />
          <video controls playsInline src={result.url} />
          <a
            className="btn primary"
            download={clip.name.replace(/\.[^.]+$/, "") + "-protected.mp4"}
            href={result.url}
          >
            <Download />
            Download MP4
          </a>
          <BoxExport enabled={box} url={result.url} name={clip.name} />
        </>
      ) : (
        <>
          <ExposureReview
            review={review}
            onInspect={onInspect}
            working={working}
            acknowledged={acknowledged}
            acknowledge={acknowledge}
          />
          <p>Only enabled edits are applied. CLAUSIFIED checks the rendered MP4 before download.</p>
          <button className="btn primary" disabled={working || !ready} onClick={render}>
            {working ? (
              <>
                <LoaderCircle className="motion-safe:animate-spin" />
                Rendering and checking…
              </>
            ) : (
              "Render MP4"
            )}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
