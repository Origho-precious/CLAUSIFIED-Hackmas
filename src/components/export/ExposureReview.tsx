import { useId } from "react";
import { ArrowUpRight, ShieldAlert, ShieldCheck } from "lucide-react";
import type { Review } from "../../hooks/useReview";
import { findingRange, protect } from "../../model";

type Props = {
  review: Review;
  onInspect: (index: number) => void;
  acknowledged: boolean;
  acknowledge: (value: boolean) => void;
  working: boolean;
};

export function ExposureReview({ review, onInspect, working, acknowledged, acknowledge }: Props) {
  const id = useId();
  const { clip, enabled, audience, protectAll } = review;
  const exposed = clip.findings
    .map((finding, index) => ({ finding, index }))
    .filter(({ index }) => !enabled[index]);
  if (!clip.findings.length)
    return <p className="warning">No findings. This MP4 will have no redactions.</p>;
  if (!exposed.length)
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-3 text-[13px] text-emerald-200">
        <ShieldCheck size={18} />
        All detected edits are enabled.
      </div>
    );
  return (
    <section
      aria-label="Exposure review"
      className="rounded-xl border border-orange-300/25 bg-orange-300/5 p-3.5"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <strong className="flex items-center gap-2 text-[14px] text-[#ffbc99]">
          <ShieldAlert size={18} />
          {exposed.length} left exposed
        </strong>
        <button
          className="text-[13px] font-medium underline underline-offset-4"
          type="button"
          disabled={working}
          onClick={protectAll}
        >
          Protect all
        </button>
      </div>
      <div className="max-h-44 overflow-y-auto">
        {exposed.map(({ finding, index }) => (
          <button
            type="button"
            key={index}
            disabled={working}
            onClick={() => onInspect(index)}
            className="flex w-full justify-between gap-2 border-b border-white/10 py-2.5 text-left text-[13px] hover:bg-white/5"
          >
            <span className="grid gap-1">
              {finding.kind}
              <small className="text-[12px] text-zinc-400">
                {findingRange(finding)} ·{" "}
                {protect(finding, audience) ? "Switched off" : audience + " preset"}
              </small>
            </span>
            <span className="flex items-center gap-1">
              Review <ArrowUpRight size={14} />
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-start gap-2">
        <input
          id={id}
          className="m-0 size-4 shrink-0 accent-red-400"
          type="checkbox"
          disabled={working}
          checked={acknowledged}
          onChange={(e) => acknowledge(e.target.checked)}
        />
        <label htmlFor={id}>
          I intend to leave {exposed.length === 1 ? "this finding" : "these findings"} exposed.
        </label>
      </div>
    </section>
  );
}
