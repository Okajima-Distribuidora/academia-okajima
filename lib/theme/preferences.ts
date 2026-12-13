import "server-only";
import type { Kysely } from "kysely";
import type { Database } from "@/lib/db/types";
import { isAcademiaTheme } from "./contracts";

export async function updateThemePreference(
  db: Kysely<Database>,
  user: { id: string } | null,
  expectedUserId: string,
  theme: unknown,
): Promise<void> {
  // A delayed save from an old tab cannot change a newly signed-in account.
  if (!user || user.id !== expectedUserId || !isAcademiaTheme(theme)) return;

  await db
    .updateTable("users")
    .set({ theme_preference: theme })
    .where("id", "=", Number(user.id))
    .executeTakeFirst();
}
