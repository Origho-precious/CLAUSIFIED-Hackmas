import { DraftPanel } from "./DraftPanel";
import type { Draft } from "../../utils/drafts";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Connectors } from "../../hooks/useConnectors";
import type { Review } from "../../hooks/useReview";
import { MemoryPanel } from "../memory/MemoryPanel";
import { ManualEditor } from "../manual/ManualEditor";
import type { Clip, Finding } from "../../model";
import { HelpPanel } from "./HelpPanel";
import { ExportPanel } from "./ExportPanel";
import { UploadPanel } from "./UploadPanel";

const titles = {
  draft: "Review draft",
  mask: "Add mask",
  mute: "Add mute",
  edit: "Edit redaction",
  memory: "Privacy memory",
  help: "About the studio",
  upload: "New video",
  scanSample: "New video",
  export: "Export video",
};

export type DialogName = keyof typeof titles;

type DialogProps = {
  mode: DialogName | null;
  onClose: () => void;
  onLoad: (clip: Clip, edit?: boolean, draft?: Draft) => void;
  connectors: Connectors;
  sample: Clip;
  review: Review;
  playhead: number;
  onJump: (finding: Finding) => void;
  onInspect: (index: number) => void;
};

export function StudioDialog({
  mode,
  onClose,
  onLoad,
  connectors,
  sample,
  review,
  playhead,
  onJump,
  onInspect,
}: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (mode) dialog.current?.showModal();
  }, [mode]);

  function load(next: Clip, edit = false, draft?: Draft) {
    if (!dialog.current?.open) {
      if (next.file) URL.revokeObjectURL(next.url);
      return;
    }
    onLoad(next, edit, draft);
    if (!edit) dialog.current.close();
  }

  const manual = mode === "mask" || mode === "mute" || mode === "edit";
  return (
    <dialog
      style={
        manual ? { width: "min(680px, 94%)", padding: "clamp(14px, 2.5dvh, 24px)" } : undefined
      }
      ref={dialog}
      aria-labelledby="title"
      onClose={onClose}
    >
      <div
        className={
          manual
            ? "mb-3 flex items-center justify-between"
            : "mb-5.5 flex items-center justify-between"
        }
      >
        <h1 id="title">{mode && titles[mode]}</h1>
        <form method="dialog">
          <button className="size-7.5" aria-label="Close" autoFocus>
            <X />
          </button>
        </form>
      </div>
      {manual && (
        <ManualEditor
          review={review}
          mode={mode}
          playhead={playhead}
          onFinish={(edit) => {
            review.updateManual(mode === "edit" ? review.chosen : undefined, edit);
            dialog.current?.close();
            if (edit) onJump(edit);
          }}
        />
      )}
      {mode === "draft" && (
        <DraftPanel
          review={review}
          sample={sample}
          box={connectors.box}
          playhead={playhead}
          onResume={(next, draft) => load(next, false, draft)}
        />
      )}
      {mode === "memory" && <MemoryPanel />}
      {mode === "help" && <HelpPanel {...connectors} />}
      {(mode === "upload" || mode === "scanSample") && (
        <UploadPanel
          connectors={connectors}
          sample={sample}
          scanSample={mode === "scanSample"}
          onLoad={load}
        />
      )}
      {mode === "export" && (
        <ExportPanel
          box={connectors.box}
          review={review}
          onInspect={(index) => {
            dialog.current?.close();
            onInspect(index);
          }}
        />
      )}
    </dialog>
  );
}
