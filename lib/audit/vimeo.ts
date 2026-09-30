import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { recordVideoEvent } from "./content";

// External writes cannot share a SQL transaction. Keep the intent even if the
// process stops after Vimeo accepts a request but before the local result saves.
export async function auditVimeoChange<T>(
  publicId: string,
  actorId: number | null,
  action: string,
  run: () => Promise<T>,
  details: Record<string, unknown> = {},
): Promise<T> {
  const db = getDb();
  const video = await db
    .selectFrom("videos")
    .select("id")
    .where("video_id", "=", publicId)
    .executeTakeFirstOrThrow();
  const operationId = randomUUID();
  const record = (event: string, metadata: Record<string, unknown>) =>
    db.transaction().execute((tx) =>
      recordVideoEvent(tx, video.id, actorId, event, {
        operationId,
        ...details,
        ...metadata,
      }),
    );
  await record(`${action}:requested`, {});
  let externalSucceeded = false;
  try {
    const result = await run();
    externalSucceeded = true;
    await record(action, {});
    return result;
  } catch (error) {
    await record(`${action}:failed`, { externalSucceeded }).catch(
      () => undefined,
    );
    throw error;
  }
}
