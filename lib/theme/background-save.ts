import type { Theme } from "./contracts";

/** Coalesce rapid toggles and serialize writes without blocking the control. */
export function createBackgroundThemeSaver(
  save: (theme: Theme) => Promise<unknown>,
) {
  let pending: Theme | undefined;
  let running = false;

  async function flush() {
    running = true;
    try {
      while (pending !== undefined) {
        const theme = pending;
        pending = undefined;
        try {
          await save(theme);
        } catch {
          // Best effort: keep the chosen appearance even if persistence fails.
        }
      }
    } finally {
      running = false;
    }
  }

  return (theme: Theme) => {
    pending = theme;
    if (!running) void flush();
  };
}
