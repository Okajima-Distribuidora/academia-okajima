"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { isAcademiaTheme } from "./contracts";
import { updateThemePreference } from "./preferences";

export async function saveThemePreference(
  expectedUserId: string,
  theme: unknown,
): Promise<void> {
  if (!isAcademiaTheme(theme)) return;
  try {
    await updateThemePreference(
      getDb(),
      await getCurrentUser(),
      expectedUserId,
      theme,
    );
  } catch {
    // Theme persistence must not interrupt navigation or the chosen appearance.
  }
}
