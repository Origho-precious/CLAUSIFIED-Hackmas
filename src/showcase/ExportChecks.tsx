import { BadgeCheck, ChevronDown, Download } from "lucide-react";
import checks from "../../demo/exports/checks.json";
import { exportsByName, type Example } from "./examples";

export function ExportChecks({ example, clip }: { example: Example; clip: keyof typeof checks }) {
  const receipt = checks[clip];
  return (
    <details className="group border-t border-white/10 text-sm text-zinc-300">
      <summary className="text-mint flex cursor-pointer items-center gap-2 pt-3 font-medium">
        <BadgeCheck size={17} /> Export checks{" "}
        <span className="ml-auto text-xs text-zinc-300">{receipt.maskedFrames} masked frames</span>
        <ChevronDown size={16} className="group-open:rotate-180" />
      </summary>
      <div className="mt-3 space-y-3 leading-relaxed">
        <p>{example.proof}</p>
        <p>
          CLAUSIFIED decoded this MP4 and checked each requested mask
          {receipt.mutes > 0 ? " and mute" : ""}. It can still miss sensitive details outside those
          edits.
        </p>
        <p className="font-mono text-xs break-all text-zinc-400">SHA-256 · {receipt.sha256}</p>
        <a
          className="inline-flex items-center gap-2 text-white underline underline-offset-4"
          href={exportsByName[clip]}
          download={"clausified-" + clip + ".mp4"}
        >
          <Download size={15} />
          Download this export
        </a>
      </div>
    </details>
  );
}
