import { useId, useState } from "react";
import { BookmarkPlus } from "lucide-react";
import { audiences } from "../../model";
import type { Rule } from "../../utils/memory";

type Props = {
  rule?: Rule;
  working: boolean;
  onSave: (rule: Rule) => void;
  onCancel?: () => void;
};

export function RuleForm({ rule, working, onSave, onCancel }: Props) {
  const id = useId();
  const [error, setError] = useState("");

  return (
    <form
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const phrase = String(data.get("phrase")).trim();
        const aliases = Array.from(
          new Set(
            String(data.get("aliases"))
              .split("\n")
              .map((a) => a.trim())
              .filter(Boolean),
          ),
        );
        if (
          aliases.length > 8 ||
          [phrase, ...aliases].some((item) => item.length > 100 || !/[\p{L}\p{N}]/u.test(item))
        ) {
          setError(
            "Use up to 8 aliases. Each entry needs a letter or number and can have up to 100 characters.",
          );
          return;
        }
        onSave({
          phrase,
          aliases,
          audiences: audiences.filter((a) => a !== "Public").filter((a) => data.has(a)),
        });
      }}
    >
      <fieldset disabled={working} className="m-0 min-w-0 border-0 p-0">
        <label htmlFor={id}>Private name or phrase</label>
        <input
          className="mt-2 mb-4 w-full rounded-lg border border-[#3b3b42] bg-[#131317] p-2.5"
          id={id}
          name="phrase"
          placeholder="Project Snowfall"
          required
          maxLength={100}
          defaultValue={rule?.phrase}
          spellCheck={false}
        />
        <label htmlFor={id + "-aliases"}>
          Aliases <small>Optional, one per line</small>
        </label>
        <textarea
          id={id + "-aliases"}
          name="aliases"
          placeholder={"Snowfall\nWinter launch"}
          spellCheck={false}
          defaultValue={rule?.aliases.join("\n")}
          maxLength={807}
        />
        <fieldset className="m-0 mt-1 mb-2 flex flex-wrap gap-3 rounded-lg border border-[#414148] px-3 py-3">
          <legend className="px-1 text-[13px]">Hide for these audiences</legend>
          {audiences.map((a) => (
            <label key={a} htmlFor={id + a}>
              <input
                type="checkbox"
                className="m-0 mr-1.5 size-4 align-middle accent-[#f4564d]"
                name={a}
                id={id + a}
                disabled={a === "Public"}
                defaultChecked={a === "Public" || !rule || rule.audiences.includes(a)}
              />
              {a}
            </label>
          ))}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" type="submit">
          <BookmarkPlus size={17} />
          {rule ? "Save changes" : "Remember phrase"}
        </button>
        {onCancel && (
          <button className="textBtn" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </fieldset>
    </form>
  );
}
