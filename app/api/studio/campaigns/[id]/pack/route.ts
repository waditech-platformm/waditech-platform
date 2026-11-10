import type { NextRequest } from "next/server";
import { getStudioUser } from "@/features/studio/auth";
import { buildPack } from "@/features/studio/pack";
import { StudioForbidden } from "@/features/studio/permissions";
import { StudioError } from "@/features/studio/service";

/** Builds the manual publishing pack on demand. Server-side checks: publish permission + valid approvals only. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getStudioUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  try {
    const { filename, zip, included, excluded } = await buildPack(user, id);
    return new Response(new Uint8Array(zip), {
      headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${filename}"`, "cache-control": "private, no-store", "x-pack-included": String(included), "x-pack-excluded": String(excluded) },
    });
  } catch (e) {
    if (e instanceof StudioForbidden) return new Response("forbidden", { status: 403 });
    if (e instanceof StudioError) return new Response(e.code, { status: e.code === "not_found" ? 404 : 409 });
    throw e;
  }
}
