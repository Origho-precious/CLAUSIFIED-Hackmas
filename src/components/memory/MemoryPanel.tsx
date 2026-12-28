import { useEffect, useState } from "react";
import { Plus, BookmarkCheck } from "lucide-react";
import { useMediaTask } from "../../hooks/useMediaTask";
import { requestMemory, type Memory, type Rule } from "../../utils/memory";
import { RuleForm } from "./RuleForm";

export function MemoryPanel() {
  const [memory, setMemory] = useState<Memory>();
  const [editing, setEditing] = useState<number>();
  const [notice, setNotice] = useState("");
  const { working, error, run } = useMediaTask();

  useEffect(() => {
    const controller = new AbortController();
    requestMemory(controller.signal)
      .then(setMemory)
      .catch(() => {
        if (!controller.signal.aborted)
          setNotice("Could not load your rules. Check browser storage and reopen memory.");
      });
    return () => controller.abort();
  }, []);

  function save(rules: Rule[], message: string) {
    if (!memory) return;
    setNotice("");
    void run(async (signal) => {
      const updated = await requestMemory(signal, { revision: memory.revision, rules });
      setMemory(updated);
      setEditing(undefined);
      setNotice(message);
    });
  }

  if (!memory) return <p role="status">{notice || "Loading privacy rules…"}</p>;
  const { rules } = memory;
  const index = editing ?? rules.length;
  const showForm = !rules.length || editing !== undefined;
  return (
    <>
      <p>
        Save names to hide in future scans from this browser. Rescan to apply changes to a video.
      </p>
      {notice && (
        <div role="status" className="mb-4 flex items-center gap-2 text-[13px] text-[#72e2b2]">
          <BookmarkCheck size={16} />
          {notice}
        </div>
      )}
      {showForm ? (
        <RuleForm
          rule={rules[index]}
          working={working}
          onSave={(rule) => {
            const next = [...rules];
            next[index] = rule;
            save(next, "Rule saved for future scans.");
          }}
          onCancel={rules.length ? () => setEditing(undefined) : undefined}
        />
      ) : (
        <>
          <ul className="m-0 mb-2 grid max-h-[44vh] list-none gap-2 overflow-y-auto p-0">
            {rules.map((r, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#3b3b42] bg-[#18181c] px-3.5 py-3"
              >
                <div className="grid min-w-0 gap-1 text-[13px] wrap-anywhere">
                  <strong>{r.phrase}</strong>
                  {!!r.aliases.length && (
                    <span className="text-[#b6b6bc]">{r.aliases.join(" · ")}</span>
                  )}
                  <span className="text-[12px] text-[#72e2b2]">
                    {["Public", ...r.audiences].join(" · ")}
                  </span>
                </div>
                <div className="flex flex-none gap-3 text-[13px]">
                  <button
                    type="button"
                    disabled={working}
                    aria-label={"Edit " + r.phrase}
                    onClick={() => {
                      setEditing(i);
                      setNotice("");
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={working}
                    aria-label={"Forget " + r.phrase}
                    className="text-[#ff938b]"
                    onClick={() =>
                      save(
                        rules.filter((_, n) => n !== i),
                        "Rule forgotten.",
                      )
                    }
                  >
                    Forget
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button
            className="btn"
            type="button"
            disabled={working || rules.length >= 50}
            onClick={() => {
              setNotice("");
              setEditing(rules.length);
            }}
          >
            <Plus size={16} />
            Add rule
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="mt-4 text-[12px] leading-relaxed text-[#b6b6bc]">
        Rules are stored on this server. Anyone using this browser profile can view them. Forget
        rules before clearing site data.
      </div>
    </>
  );
}
