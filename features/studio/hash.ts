import { createHash } from "node:crypto";
import type { VersionContent } from "./types";

/** Stable JSON (sorted keys) so the same content always yields the same hash. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(",")}}`;
}

/** Approvals bind to this hash: any change to copy, slides, scenes or rendered outputs changes it. */
export function versionHash(content: VersionContent, outputs: string[]): string {
  return createHash("sha256").update(stableStringify({ content, outputs: [...outputs].sort() })).digest("hex");
}
