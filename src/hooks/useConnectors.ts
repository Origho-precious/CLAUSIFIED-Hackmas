import { useEffect, useState } from "react";

export type Connectors = {
  box: boolean;
  speech: boolean;
};

export function useConnectors() {
  const [connectors, setConnectors] = useState<Connectors>({ box: false, speech: false });
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/config", { signal: controller.signal });
      if (!response.ok) return;
      const { box, speech } = await response.json();
      setConnectors({ box: box === true, speech: speech === true });
    }
    // Keep local scanning available if the connector status is unreachable.
    load().catch(() => {});
    return () => controller.abort();
  }, []);
  return connectors;
}
