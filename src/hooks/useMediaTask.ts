import { useEffect, useRef, useState } from "react";

// Only a request owned by the currently open dialog may replace a clip or download.
export function useMediaTask() {
  const request = useRef<AbortController | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setWorking(true);
    setError("");
    try {
      await task(controller.signal);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Processing failed. Please retry.");
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setWorking(false);
      }
    }
  }
  return { working, error, run, clearError: () => setError("") };
}
