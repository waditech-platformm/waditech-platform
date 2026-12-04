import type { NextRequest } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { getStudioUser } from "@/features/studio/auth";
import { checkFileSignature, assetFilePath } from "@/features/studio/files";
import { read } from "@/features/studio/store";
import { can } from "@/features/studio/permissions";

/** Private asset delivery: valid short-lived signature AND a Studio session with view access. Supports Range for video. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  if (!checkFileSignature(id, sp.get("exp"), sp.get("sig"))) return new Response("link expired", { status: 403 });
  const user = await getStudioUser();
  if (!can(user?.role, "view")) return new Response("forbidden", { status: 403 });
  const db = await read();
  const a = db.assets.find((x) => x.id === id);
  const p = a ? assetFilePath(a) : null;
  if (!a || !p) return new Response("not found", { status: 404 });
  const st = await stat(p).catch(() => null);
  if (!st) return new Response("not found", { status: 404 });
  const headers: Record<string, string> = {
    "content-type": a.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "accept-ranges": "bytes",
    "content-disposition": `${sp.get("dl") ? "attachment" : "inline"}; filename="${path.basename(p).replace(/[^\w.\-]/g, "_")}"`,
  };
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (start > end || start >= st.size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${st.size}` } });
    return new Response(Readable.toWeb(createReadStream(p, { start, end })) as ReadableStream, { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${st.size}`, "content-length": String(end - start + 1) } });
  }
  return new Response(Readable.toWeb(createReadStream(p)) as ReadableStream, { headers: { ...headers, "content-length": String(st.size) } });
}
