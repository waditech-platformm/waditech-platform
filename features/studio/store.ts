import "server-only";
import { promises as fs, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { seedDB } from "./seed";
import { attachJobOutputs } from "./versioning";
import type { RenderJob, StudioDB } from "./types";

/**
 * v1 persistence: a private, file-backed store outside /public (default ./.studio-data, git-ignored).
 * Files are only served through the authenticated, short-lived signed route /api/studio/files.
 * All writes go through one in-process queue + atomic rename. The Supabase schema that replaces it
 * is in docs/studio/0011_studio.proposed.sql (not applied: staging migrations need owner approval).
 */
export const dataDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STUDIO_DATA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".studio-data"));
export const filesDir = () => path.join(dataDir(), "files");
export const jobsDir = () => path.join(dataDir(), "jobs");
const dbFile = () => path.join(dataDir(), "db.json");

export const newId = (prefix: string) => `${prefix}_${randomBytes(6).toString("hex")}`;

let queue: Promise<unknown> = Promise.resolve();

function load(): StudioDB {
  if (!existsSync(dbFile())) return seedDB();
  return JSON.parse(readFileSync(dbFile(), "utf8")) as StudioDB;
}

async function save(db: StudioDB) {
  await fs.mkdir(dataDir(), { recursive: true });
  const tmp = `${dbFile()}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 1));
  await fs.rename(tmp, dbFile());
}

export const JOB_TIMEOUT_MS = 10 * 60 * 1000;

/** Merge results written by the background render worker (jobs/<id>.result.json). */
function reconcile(db: StudioDB): boolean {
  let changed = false;
  for (const job of db.jobs) {
    if (job.status === "done" || job.status === "failed") continue;
    const f = path.join(jobsDir(), `${job.id}.result.json`);
    if (!existsSync(f)) {
      // a worker that died without writing a result must not block the item forever
      if (Date.now() - Date.parse(job.createdAt) > JOB_TIMEOUT_MS) {
        Object.assign(job, { status: "failed", error: "render timed out (worker stopped); try again", finishedAt: new Date().toISOString() });
        changed = true;
      }
      continue;
    }
    const r = JSON.parse(readFileSync(f, "utf8")) as Pick<RenderJob, "status" | "error" | "outputs" | "finishedAt">;
    Object.assign(job, r);
    changed = true;
    if (r.status === "done") attachJobOutputs(db, job, filesDir(), newId);
  }
  return changed;
}

/** Read a consistent snapshot (also folds in finished render jobs). */
export async function read(): Promise<StudioDB> {
  return mutate((db) => db);
}

/** Serialised read-modify-write. The callback may throw to abort without saving. */
export function mutate<T>(fn: (db: StudioDB) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = load();
    const before = JSON.stringify(db);
    reconcile(db);
    const out = await fn(db);
    if (JSON.stringify(db) !== before || !existsSync(dbFile())) await save(db);
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Test helper: wipe the store (only inside a STUDIO_DATA_DIR that is explicitly set). */
export async function resetStore() {
  if (!process.env.STUDIO_DATA_DIR) throw new Error("resetStore requires STUDIO_DATA_DIR");
  await fs.rm(dataDir(), { recursive: true, force: true });
}
