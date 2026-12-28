import { Pencil } from "lucide-react";
import { useEffect, useRef } from "react";
import { clock, findingRange, style, type Finding } from "../../model";
import { Switch } from "../ui/Switch";

type RowProps = {
  finding: Finding;
  selected: boolean;
  enabled: boolean;
  onJump: () => void;
  onEdit: () => void;
  onToggle: () => void;
};

export function FindingRow({ finding, selected, enabled, onJump, onEdit, onToggle }: RowProps) {
  const { Icon, color } = style(finding);
  const start =
    finding.seenAt !== undefined
      ? finding.seenAt.toFixed(3) + "s"
      : finding.manual
        ? finding.start.toFixed(2) + "s"
        : clock(finding.start);
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = row.current;
    const list = el?.parentElement;
    if (!selected || !el || !list) return;
    if (
      el.offsetTop < list.scrollTop ||
      el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight
    ) {
      list.scrollTop = el.offsetTop;
    }
  }, [selected]);
  return (
    <li ref={row} className={selected ? "selected" : ""}>
      <button
        className="row flex h-full min-w-0 flex-1 items-center justify-start gap-3 text-left"
        onClick={onJump}
        aria-current={selected}
        title={
          finding.kind.toLowerCase().includes("project name")
            ? "Name inferred from speech in this clip"
            : finding.protectFor
              ? "Saved rule · " + finding.protectFor.join(", ")
              : undefined
        }
      >
        <span
          className="badge grid size-8.75 flex-none place-items-center rounded-[9px]"
          style={{ color, backgroundColor: color + "1c" }}
        >
          <Icon />
        </span>
        <span className="desc grid min-w-0 gap-1.25">
          <strong>{finding.kind}</strong>
          <small>
            {findingRange(finding)}
            {!finding.manual && finding.seenAt === undefined && (
              <>
                {" "}
                <b>·</b> {finding.box ? "Visual" : "Audio"}
              </>
            )}
          </small>
        </span>
      </button>
      {finding.manual && (
        <button
          type="button"
          className="size-8 shrink-0 rounded-lg text-zinc-300 hover:bg-white/10"
          aria-label={"Edit " + finding.kind + " at " + start}
          title="Edit or remove"
          onClick={onEdit}
        >
          <Pencil />
        </button>
      )}
      <Switch label={"Protect " + finding.kind + " at " + start} on={enabled} toggle={onToggle} />
    </li>
  );
}
