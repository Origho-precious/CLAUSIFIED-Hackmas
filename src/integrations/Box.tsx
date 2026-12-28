import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  FolderClosed,
  FileVideo,
  LoaderCircle,
  CloudUpload,
  CloudDownload,
} from "lucide-react";
import { root, list, readFile, saveFile, type BoxItem } from "./boxApi";

type ImportProps = { enabled: boolean; disabled: boolean; onSelect: (file: File) => void };
type ExportProps = { enabled: boolean; url: string; name: string };

export function BoxImport({ enabled, disabled, onSelect }: ImportProps) {
  return enabled ? <Picker mode="import" disabled={disabled} onSelect={onSelect} /> : null;
}
export function BoxExport({ enabled, url, name }: ExportProps) {
  if (!enabled || !url) return null;
  const filename =
    name
      .replace(/\.[^.]+$/, "")
      .replace(/[\\/\u{007f}]/gu, "-")
      .slice(0, 100)
      .trim() || "video";
  return <Picker key={url} mode="export" name={filename + "-protected.mp4"} url={url} />;
}
type Mode =
  | ({ mode: "import" } & Omit<ImportProps, "enabled">)
  | ({ mode: "export" } & Omit<ExportProps, "enabled">);
function Picker(props: Mode) {
  const [path, setPath] = useState<BoxItem[]>([]);
  const [items, setItems] = useState<BoxItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const folder = path.at(-1);
  const locked = busy || (props.mode === "import" && props.disabled);
  async function request(action: (signal: AbortSignal) => Promise<void>) {
    if (locked) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      await action(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Could not access Box.");
    } finally {
      setBusy(false);
    }
  }
  function browse(target: BoxItem[], cursor = "") {
    void request(async (signal) => {
      const page = await list(target.at(-1)!.id, cursor, signal);
      setItems(cursor ? [...items, ...page.items] : page.items);
      setPath(target);
      setNext(page.next);
    });
  }
  function choose(item: BoxItem) {
    if (item.type === "folder") browse([...path, item]);
    else if (props.mode === "import")
      void request(async (signal) => {
        const file = await readFile(item, signal);
        props.onSelect(file);
        setPath([]);
      });
  }
  if (saved)
    return (
      <div
        role="status"
        className="mt-4 flex items-center gap-2 text-[13px] wrap-anywhere text-emerald-300"
      >
        <Check />
        Saved {saved} in {folder?.name}
      </div>
    );
  const visible = items.filter((item) => item.type === "folder" || props.mode === "import");
  return (
    <div className="my-4">
      {!folder ? (
        <button
          type="button"
          disabled={locked}
          className="btn w-full disabled:opacity-60"
          onClick={() => browse([root])}
        >
          {busy ? (
            <LoaderCircle className="motion-safe:animate-spin" />
          ) : props.mode === "import" ? (
            <CloudDownload />
          ) : (
            <CloudUpload />
          )}
          {props.mode === "import" ? "Import from Box" : "Save to Box"}
        </button>
      ) : (
        <div className="rounded-lg border border-line bg-black/20 p-3 text-[13px]">
          <div className="mb-2 flex items-center gap-2">
            {path.length > 1 && (
              <button
                type="button"
                disabled={locked}
                aria-label="Parent folder"
                onClick={() => browse(path.slice(0, -1))}
              >
                <ChevronLeft />
              </button>
            )}
            <strong className="truncate">Box / {folder.name}</strong>
            {busy && <LoaderCircle className="motion-safe:animate-spin" />}
            <button
              type="button"
              disabled={locked}
              className="ml-auto text-zinc-400"
              onClick={() => {
                setPath([]);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto">
            {visible.map((item) => (
              <button
                type="button"
                key={item.type + item.id}
                className="flex w-full justify-start rounded-md p-2 hover:bg-white/10"
                disabled={locked}
                onClick={() => choose(item)}
              >
                {item.type === "folder" ? <FolderClosed /> : <FileVideo />}
                <span className="truncate">{item.name}</span>
              </button>
            ))}
            {!visible.length && (
              <div className="py-2 text-zinc-400">
                {props.mode === "import"
                  ? "No supported videos or folders here."
                  : "No subfolders here."}
              </div>
            )}
            {next && (
              <button
                type="button"
                className="p-2 underline"
                disabled={locked}
                onClick={() => browse(path, next)}
              >
                Load more
              </button>
            )}
          </div>
          {props.mode === "export" && (
            <>
              <div className="mt-2 text-[12px] wrap-anywhere text-zinc-300">
                Save {props.name} in {folder.name}. Anyone with access to this folder may see the
                video.
              </div>
              <button
                className="btn mt-2 w-full"
                type="button"
                disabled={locked}
                onClick={() =>
                  void request(async () =>
                    setSaved(await saveFile(props.url, folder.id, props.name)),
                  )
                }
              >
                Confirm save to Box
              </button>
            </>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
