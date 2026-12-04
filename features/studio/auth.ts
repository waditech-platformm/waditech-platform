import "server-only";
import { cookies } from "next/headers";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getViewer } from "@/lib/auth/session";
import { dataDir, read } from "./store";
import { DEMO_USERS } from "./seed";
import { defaultStudioRole } from "./permissions";
import type { StudioUser } from "./types";

export const STUDIO_COOKIE = "wt_studio";

/** Local demo sign-in is a development aid only: never available when APP_ENV=production. */
export function demoLoginEnabled() {
  return process.env.APP_ENV !== "production" && process.env.STUDIO_DEMO_LOGIN !== "false";
}

let secretCache: string | null = null;
/** Server-only signing secret: STUDIO_SESSION_SECRET, or (dev) a random secret kept in the private data dir. */
export function studioSecret(): string {
  if (secretCache) return secretCache;
  const fromEnv = process.env.STUDIO_SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 32) return (secretCache = fromEnv);
  if (process.env.APP_ENV === "production") throw new Error("STUDIO_SESSION_SECRET (>=32 chars) is required in production");
  const f = path.join(dataDir(), "secret");
  if (!existsSync(f)) {
    mkdirSync(dataDir(), { recursive: true });
    writeFileSync(f, randomBytes(32).toString("hex"), { mode: 0o600 });
  }
  return (secretCache = readFileSync(f, "utf8").trim());
}

export function sign(payload: string): string {
  return createHmac("sha256", studioSecret()).update(payload).digest("base64url");
}
export function verify(payload: string, sig: string): boolean {
  const a = Buffer.from(sign(payload));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function demoSessionValue(userId: string, ttlSeconds = 60 * 60 * 8): string {
  const payload = `${userId}.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
  return `${payload}.${sign(payload)}`;
}

function parseDemoSession(v: string | undefined): string | null {
  if (!v) return null;
  const parts = v.split(".");
  if (parts.length !== 3) return null;
  const [uid, exp, sig] = parts as [string, string, string];
  if (!verify(`${uid}.${exp}`, sig) || Number(exp) < Date.now() / 1000) return null;
  return uid;
}

/** The signed-in studio user, or null. Platform (Supabase) sessions are mapped through studio memberships. */
export async function getStudioUser(): Promise<StudioUser | null> {
  const jar = await cookies();
  if (demoLoginEnabled()) {
    const uid = parseDemoSession(jar.get(STUDIO_COOKIE)?.value);
    const u = uid ? DEMO_USERS.find((d) => d.id === uid) : null;
    if (u) return { ...u, source: "demo" };
  }
  let viewer = null;
  try {
    viewer = await getViewer();
  } catch {
    viewer = null; // platform auth unreachable: studio still works with demo sign-in in development
  }
  if (!viewer || viewer.profile.account_status !== "active") return null;
  const db = await read();
  const member = db.memberships.find((m) => m.email.toLowerCase() === viewer.email.toLowerCase());
  const role = member?.role ?? defaultStudioRole(viewer.roles);
  if (!role) return null;
  return { id: viewer.id, email: viewer.email, name: viewer.profile.full_name, role, source: "platform" };
}
