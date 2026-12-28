import { Check, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import type { Review } from "../../hooks/useReview";
import type { Finding } from "../../model";
import { IconButton } from "../ui/IconButton";
import { FindingRow } from "./FindingRow";

type FindingsProps = {
  review: Review;
  onEdit: (index: number) => void;
  onJump: (finding: Finding) => void;
};

export function FindingsPanel({ review, onJump, onEdit }: FindingsProps) {
  const {
    tab,
    setTab,
    chosen,
    setChosen,
    clip: { findings },
    enabled,
    protectAll,
    toggleFinding,
  } = review;
  const count = enabled.filter(Boolean).length;
  const visible = findings
    .map((finding, index) => ({ finding, index }))
    .filter(({ finding }) => tab === "All" || tab === (finding.box ? "Visual" : "Audio"));

  function jump(index: number) {
    setChosen(index);
    onJump(findings[index]);
  }
  function step(by: number) {
    if (!findings.length) return;
    setTab("All");
    jump((chosen + by + findings.length) % findings.length);
  }
  return (
    <aside className="findings flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel max-[900px]:order-3 max-[900px]:mt-4 max-[680px]:mt-3 max-[680px]:rounded-xl">
      <div className="panelHead flex items-center justify-between px-4.75 pt-3.75 pb-1.25">
        <h2>
          Findings <span>{findings.length}</span>
        </h2>
        <div className="nav flex items-center gap-0.75">
          <IconButton name="Previous finding" click={() => step(-1)}>
            <ChevronLeft />
          </IconButton>
          <IconButton name="Next finding" click={() => step(1)}>
            <ChevronRight />
          </IconButton>
        </div>
      </div>
      <div className="tabs flex items-center gap-6 border-b border-line px-5">
        {["All", "Visual", "Audio"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <ul>
        {visible.map(({ finding, index }) => (
          <FindingRow
            key={index}
            finding={finding}
            selected={chosen === index}
            enabled={enabled[index]}
            onEdit={() => onEdit(index)}
            onJump={() => jump(index)}
            onToggle={() => toggleFinding(index)}
          />
        ))}
        {!visible.length && <li className="empty">No matching findings</li>}
      </ul>
      <footer className="flex items-center gap-2 border-t border-line px-5 py-3.5 text-[13px] font-medium text-[#c6c6cd]">
        <ShieldCheck />
        {count} of {findings.length} protected{" "}
        <button onClick={protectAll} disabled={count === findings.length}>
          {count === findings.length ? (
            <>
              <Check />
              All protected
            </>
          ) : (
            "Protect all"
          )}
        </button>
      </footer>
    </aside>
  );
}
