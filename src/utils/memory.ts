import type { Audience } from "../model";

export type Rule = {
  phrase: string;
  aliases: string[];
  audiences: Exclude<Audience, "Public">[];
};

export type Memory = { revision: number; rules: Rule[] };

const key = "clausified.profile.v1";

export function profileHeaders(create = false): Record<string, string> {
  try {
    let token = localStorage.getItem(key);
    if (!token && create) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      localStorage.setItem(key, token);
    }
    return token ? { "X-Clausified-Profile": token } : {};
  } catch {
    throw new Error("Enable browser storage to access privacy memory.");
  }
}

export async function requestMemory(signal: AbortSignal, update?: Memory): Promise<Memory> {
  const headers = profileHeaders(!!update);
  if (!headers["X-Clausified-Profile"]) return { revision: 0, rules: [] };
  const response = await fetch("/api/memory", {
    method: update ? "PUT" : "GET",
    headers: { ...headers, "X-Clausified": "studio", "Content-Type": "application/json" },
    body: JSON.stringify(update),
    signal,
  });
  if (response.status === 409)
    throw new Error("Rules changed in another tab. Reopen memory to refresh.");
  if (response.status === 422)
    throw new Error(
      "Use up to 50 rules and 8 aliases per rule. Each phrase needs a letter or number and can have up to 100 characters.",
    );
  if (!response.ok)
    throw new Error("Cannot access privacy memory. Check your connection and try again.");
  return response.json();
}
