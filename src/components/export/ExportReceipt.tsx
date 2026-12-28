import { FileDown, ScanLine, VolumeX } from "lucide-react";
import type { Review } from "../../hooks/useReview";
import type { ExportChecks } from "../../utils/media";

export function ExportReceipt({ review, checks }: { review: Review; checks: ExportChecks }) {
  const { clip, enabled, audience } = review;
  const report = {
    audience,
    ...checks,
    visualScan: clip.visualScan,
    scope:
      "Mask interiors on every covered frame, counting overlapping frames once. Audio checked during each mute interval. Missed content and tracking drift still require human review.",
    findings: clip.findings.map(({ kind, start, end, box, keyframes, seenAt }, i) => ({
      kind,
      seenAt,
      start,
      end,
      ...(keyframes?.length ? { positions: keyframes.length + 1 } : {}),
      action: enabled[i] ? (box ? "mask" : "mute") : "exposed",
    })),
  };
  const exposed = enabled.filter((value) => !value).length;
  return (
    <section
      className="mb-4 rounded-xl border border-white/10 bg-black/20 p-3.5 text-[13px]"
      aria-label="Export checks"
    >
      <div className="flex items-center justify-between gap-2">
        <strong role="status">
          {checks.masks + checks.mutes ? "MP4 checks passed" : "No edits to check"}
        </strong>
        <a
          className="text-[12px] text-zinc-300 underline underline-offset-4"
          download="clausified-report.json"
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(report, null, 2))
          }
        >
          <FileDown size={15} />
          Save report
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-emerald-200">
        <span className="flex items-center gap-1.5">
          <ScanLine size={16} />
          {checks.masks} {checks.masks === 1 ? "mask" : "masks"}
        </span>
        <span className="flex items-center gap-1.5">
          <VolumeX size={16} />
          {checks.mutes} {checks.mutes === 1 ? "mute" : "mutes"}
        </span>
        <span className={exposed ? "text-orange-300" : "text-zinc-400"}>{exposed} exposed</span>
      </div>
      <div className="mt-2.5 text-[12px] leading-relaxed text-zinc-400">
        {checks.maskedFrames > 0 && (
          <>
            Checked mask interiors on all{" "}
            <strong className="text-zinc-200">{checks.maskedFrames.toLocaleString()}</strong>{" "}
            covered {checks.maskedFrames === 1 ? "frame" : "frames"}.{" "}
          </>
        )}
        {checks.mutes > 0 && "Checked audio during each mute. "}
        Watch the full MP4 for missed content before sharing.
      </div>
    </section>
  );
}
