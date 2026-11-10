import "server-only";
import path from "node:path";
import { sign, verify } from "./auth";
import { filesDir } from "./store";
import type { Asset } from "./types";

/** Short-lived signed link to a private asset (also requires a Studio session at download time). */
export function signedFileUrl(assetId: string, ttlSeconds = 600, download = false) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/api/studio/files/${assetId}?exp=${exp}&sig=${sign(`file.${assetId}.${exp}`)}${download ? "&dl=1" : ""}`;
}

export function checkFileSignature(assetId: string, exp: string | null, sig: string | null) {
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  return verify(`file.${assetId}.${exp}`, sig);
}

/** Absolute path for an asset, refusing anything that escapes the private store or /public/media. */
export function assetFilePath(a: Asset): string | null {
  if (a.path.startsWith("public:")) {
    const root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public", "media");
    const p = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public", `.${a.path.slice(7)}`);
    return p.startsWith(root + path.sep) ? p : null;
  }
  const root = filesDir();
  const p = path.resolve(root, a.path);
  return p.startsWith(root + path.sep) ? p : null;
}
