export interface BoxItem {
  id: string;
  name: string;
  type: "file" | "folder";
}
export type BoxPage = { items: BoxItem[]; next: string | null };
export const root: BoxItem = { id: "0", name: "All files", type: "folder" };

async function box(path: string, body: FormData, signal?: AbortSignal) {
  const response = await fetch("/api/box/" + path, {
    method: "POST",
    body,
    headers: { "X-Clausified": "studio" },
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      typeof error?.detail === "string" ? error.detail : "Unable to reach Box. Please try again.",
    );
  }
  return response;
}
export async function list(folder: string, cursor: string, signal: AbortSignal): Promise<BoxPage> {
  const form = new FormData();
  form.set("folder", folder);
  form.set("cursor", cursor);
  return (await box("list", form, signal)).json();
}
export async function readFile(item: BoxItem, signal: AbortSignal) {
  const form = new FormData();
  form.set("file_id", item.id);
  const blob = await (await box("download", form, signal)).blob();
  const extension = item.name.split(".").pop()?.toLowerCase();
  const type =
    extension === "webm" ? "video/webm" : extension === "mov" ? "video/quicktime" : "video/mp4";
  return new File([blob], item.name, { type });
}
export async function saveFile(url: string, folder: string, name: string): Promise<string> {
  const file = await (await fetch(url)).blob();
  const form = new FormData();
  form.set("folder", folder);
  form.set("video", file, name);
  const result = await (await box("upload", form)).json();
  return result.name;
}
