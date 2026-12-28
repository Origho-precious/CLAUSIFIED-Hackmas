import type { Clip } from "../../model";

export function ScanSummary({ clip }: { clip: Clip }) {
  const scan = clip.visualScan;
  if (clip.demo === "tracking")
    return <>Fictional tracking demo. Only the right-hand PIN is selected.</>;
  if (!clip.file) return <>Sample video with preset findings.</>;
  if (!scan || scan.mode === "regular")
    return <>One frame scanned per second. Brief details can be missed.</>;
  return (
    <>
      Scanned once per second plus {scan.extra} extra {scan.extra === 1 ? "frame" : "frames"}.{" "}
      {scan.skipped > 0 && (
        <span className="text-orange-200">
          {scan.skipped} more {scan.skipped === 1 ? "change was" : "changes were"} skipped.{" "}
        </span>
      )}
      Review the entire clip before sharing.
    </>
  );
}
