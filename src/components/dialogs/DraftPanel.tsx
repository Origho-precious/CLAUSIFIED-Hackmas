import { useState } from "react";
import { FileClock, Save, Trash2 } from "lucide-react";
import { useMediaTask } from "../../hooks/useMediaTask";
import type { Review } from "../../hooks/useReview";
import { BoxImport } from "../../integrations";
import type { Clip } from "../../model";
import {
  readDraft,
  saveDraft,
  resumeDraft,
  fingerprint,
  deleteDraft,
  type Draft,
} from "../../utils/drafts";
import { loadDemoFile, sourceBlob } from "../../utils/media";

type Props = {
  review: Review;
  playhead: number;
  sample: Clip;
  box: boolean;
  onResume: (clip: Clip, draft: Draft) => void;
};

export function DraftPanel({ review, playhead, sample, box, onResume }: Props) {
  const [slot, setSlot] = useState(readDraft);
  const [source, setSource] = useState<File>();
  const [confirm, setConfirm] = useState<"replace" | "delete" | null>(null);
  const [notice, setNotice] = useState("");
  const { working, error, run } = useMediaTask();
  const { clip } = review;
  const draft = typeof slot === "object" ? slot : null;
  if (slot === "unavailable")
    return <p role="alert">Browser storage is blocked. Allow site storage to use drafts.</p>;

  function requireUnchanged() {
    const current = readDraft();
    if (JSON.stringify(current) !== JSON.stringify(slot)) {
      setSlot(current);
      setConfirm(null);
      throw new Error("The saved draft changed. Check the latest version and try again.");
    }
  }
  function save() {
    setNotice("");
    void run(async (signal) => {
      const digest = await fingerprint(await sourceBlob(clip, signal));
      if (signal.aborted) return;
      requireUnchanged();
      setSlot(saveDraft(clip, review, playhead, digest));
      setSource(undefined);
      setConfirm(null);
      setNotice("Saved in this browser.");
    });
  }
  function forget() {
    void run(async () => {
      requireUnchanged();
      deleteDraft();
      setSource(undefined);
      setSlot(null);
      setConfirm(null);
      setNotice("Draft deleted. Your open review is unchanged.");
    });
  }
  function resume(saved: Draft) {
    setNotice("");
    void run(async (signal) => {
      let file = source ?? clip.file;
      if (saved.source === "sample") {
        file = new File([await sourceBlob(sample, signal)], sample.name, { type: "video/mp4" });
      } else if (saved.source !== "file") {
        file = await loadDemoFile(saved.source, signal);
      }
      if (!file) throw new Error("Select the original video first.");
      const next = await resumeDraft(saved, file);
      if (signal.aborted || saved.source === "sample") URL.revokeObjectURL(next.url);
      if (!signal.aborted)
        onResume(saved.source === "sample" ? { ...sample, findings: saved.findings } : next, saved);
    });
  }
  return (
    <>
      <p>
        Keep one draft in this browser. It stores a file fingerprint, edit locations, categories,
        switches and playback position. The video, filename and private phrases stay out of the
        draft.
      </p>
      {draft && (
        <section
          aria-label="Saved review"
          className="mb-5 rounded-xl border border-white/10 bg-black/20 p-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#91ebd1]">
            <FileClock />
            {draft.source === "sample"
              ? "Sample video"
              : draft.source === "tracking"
                ? "Tracking demo"
                : draft.source === "flash"
                  ? "One-frame email"
                  : "Original video"}{" "}
            · {draft.duration.toFixed(2)}s
          </div>
          <p>
            {new Date(draft.saved).toLocaleString()}
            <br />
            {draft.audience} · {draft.enabled.filter(Boolean).length} of {draft.findings.length}{" "}
            protected · {draft.playhead.toFixed(2)}s
          </p>
          {draft.source === "file" && (
            <>
              <label htmlFor="draft-file">Original video</label>
              <input
                id="draft-file"
                type="file"
                accept=".mp4,.webm,.mov"
                className="my-2 block w-full text-sm file:mr-3 file:rounded-md file:bg-white/10 file:px-2 file:py-1"
                disabled={working}
                onChange={(e) => setSource(e.target.files?.[0])}
              />
              <BoxImport enabled={box} disabled={working} onSelect={setSource} />
              <p className="wrap-anywhere">
                {source?.name ??
                  (clip.file
                    ? "Using the open video unless you select another."
                    : "Select the exact file you reviewed.")}
              </p>
            </>
          )}
          <p>
            Resuming replaces the open review and clears undo history. It skips scanning and keeps
            the saved protections.
          </p>
          <button
            className="btn primary"
            disabled={working || !!confirm || (draft.source === "file" && !source && !clip.file)}
            onClick={() => resume(draft)}
          >
            Resume draft
          </button>
        </section>
      )}
      {slot === "invalid" && (
        <p role="alert">This draft is damaged or from another version. Replace it or delete it.</p>
      )}
      {confirm ? (
        <>
          <p>
            {confirm === "replace"
              ? "Replace the saved draft with the open review?"
              : "Delete the saved draft from this browser?"}{" "}
            This cannot be undone.
          </p>
          <button
            className="btn"
            disabled={working}
            onClick={confirm === "replace" ? save : forget}
          >
            {confirm === "replace" ? "Confirm replacement" : "Confirm deletion"}
          </button>
          <button className="textBtn" disabled={working} onClick={() => setConfirm(null)}>
            Cancel
          </button>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            className="btn"
            disabled={working}
            onClick={() => (slot ? setConfirm("replace") : save())}
          >
            <Save />
            {slot ? "Replace draft" : "Save draft"}
          </button>
          {slot && (
            <button
              className="text-sm text-[#ff9a92]"
              disabled={working}
              onClick={() => setConfirm("delete")}
            >
              <Trash2 />
              Delete draft
            </button>
          )}
        </div>
      )}
      <div className="mt-3 text-sm text-[#91ebd1]" role="status">
        {working ? "Checking the original…" : notice}
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
