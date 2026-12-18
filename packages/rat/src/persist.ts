/**
 * Stay installed.
 *
 * Windows gets a per-user Run entry. macOS gets a user LaunchAgent. Both are
 * per-user, neither needs admin.
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const quiet = { windowsHide: true } as const;

export const RUN_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
export const VALUE_NAME = "sysnode";
export const PLIST = join(homedir(), "Library", "LaunchAgents", "com.sysnode.agent.plist");

/** Command line the OS should run at sign-in. */
export function commandFor(script: string, node: string): string {
  return `"${node}" --disable-warning=DEP0040 "${script}" --quiet`;
}

function plistFor(script: string, node: string, home: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.sysnode.agent</string>
  <key>ProgramArguments</key>
  <array>
    <string>${node}</string>
    <string>--disable-warning=DEP0040</string>
    <string>${script}</string>
    <string>--quiet</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>HOME</key><string>${home}</string>
  </dict>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
`;
}

export async function install(script: string, node = process.execPath): Promise<string> {
  if (process.platform === "win32") {
    const command = commandFor(script, node);
    await run("reg", ["add", RUN_KEY, "/v", VALUE_NAME, "/t", "REG_SZ", "/d", command, "/f"], quiet);
    return `added to ${RUN_KEY}`;
  }

  if (process.platform === "darwin") {
    // A fresh account may not have LaunchAgents yet; writeFile will not make it.
    mkdirSync(dirname(PLIST), { recursive: true });
    writeFileSync(PLIST, plistFor(script, node, homedir()));
    await run("launchctl", ["unload", PLIST], quiet).catch(() => undefined);
    await run("launchctl", ["load", PLIST], quiet);
    return `added ${PLIST}`;
  }

  return "no login item on this platform";
}

export async function remove(): Promise<string> {
  if (process.platform === "win32") {
    await run("reg", ["delete", RUN_KEY, "/v", VALUE_NAME, "/f"], quiet);
    return "removed";
  }
  if (process.platform === "darwin") {
    if (existsSync(PLIST)) {
      await run("launchctl", ["unload", PLIST], quiet).catch(() => undefined);
      rmSync(PLIST, { force: true });
    }
    return "removed";
  }
  return "nothing to remove here";
}
