/**
 * Where to look, in plain paths, with overrides so the whole thing can be
 * tested off Windows.
 *
 * On Windows these come from the user's environment. PEGASUS_HOME exists only
 * for tests and points at a fake profile.
 */
import { homedir } from "node:os";
import { join } from "node:path";

export type Roots = { recent: string; text: string[] };

export function roots(): Roots {
  const home = process.env.PEGASUS_HOME ?? process.env.USERPROFILE ?? homedir();
  const appData = process.env.APPDATA ?? join(home, "AppData", "Roaming");
  return {
    recent: join(appData, "Microsoft", "Windows", "Recent"),
    text: [join(home, "Desktop"), join(home, "Documents"), join(home, "Downloads")],
  };
}

/** Anything older than this is unlikely to be a fresh backup. */
export const MAX_AGE_DAYS = 45;

/** Text files bigger than this are read only in part. */
export const MAX_READ_BYTES = 256 * 1024;
