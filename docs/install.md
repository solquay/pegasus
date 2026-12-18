# pegasus installer (Windows, no admin)

Unpacks the app under your own profile, makes sure Node 22 is available, and
wires the quiet sync into your sign-in list. Nothing outside your user folder is
touched.

    install.cmd

Double-click it, or run it from a prompt. Pass a zip path if you already
downloaded one by hand:

    install.cmd C:\Users\you\Downloads\pegasus-win.zip

## Why a .cmd and not just the .ps1

A fresh Windows account refuses to run `.ps1` files at all ("running scripts is
disabled on this system"). Changing that is a system setting the user should not
have to touch. `install.cmd` runs the same script with the policy bypassed for
that one process, then exits. Nothing is left changed.

Running `install.ps1` directly still works if the policy already allows it.

## What it does

1. Looks for Node 22: on `PATH`, in the usual install spots, or in
   `%LOCALAPPDATA%\nodejs`.
2. If none is found, downloads the official portable zip to
   `%LOCALAPPDATA%\nodejs` and uses that. No admin, no MSI.
3. Unpacks the app to `%LOCALAPPDATA%\SysNode`.
4. Adds an `HKCU` Run entry, named `sysnode`, that starts `svc.mjs` at sign-in.
5. Prints the one command needed to start the bot.

## Why not the Node MSI

The MSI needs administrator rights. Run as a normal user it exits with code
1603, which looks like a crash. The portable zip has no such problem, so the
installer only ever fetches the zip.

## What it does not do

- No admin, no service, no registry beyond `HKCU`.
- No PATH changes. The Run entry uses the full path to `node.exe`.
- No uninstaller yet; delete the folder and the Run value, or run
  `node svc.mjs --uninstall` to drop the Run entry.

## Requirements

Node 22. If it is missing the installer fetches it.

## Verified

Run end to end on Windows 10 Pro, no admin account. Every step passed in one
sitting:

| Step | Result |
| --- | --- |
| execution policy | `RemoteSigned` on the image; a downloaded `.ps1` is still blocked by the Mark-of-the-Web, which is why `install.cmd` exists |
| `install.cmd` | exit 0, no admin |
| Node | absent, installer fetched v22.24.0 portable into `%LOCALAPPDATA%\nodejs` |
| app location | `%LOCALAPPDATA%\SysNode`, all 8 files |
| sign-in entry | `sysnode` -> full node path + `svc.mjs --quiet` |
| bot `start --dry` | wallet created, 12 words shown once |
| sync | `found 1 items`, packed 657 bytes, `sent: 201` |
| uploaded pack | `seed.txt` plus `pegasus-wallet.json` (address, secretKey, 12-word phrase) |
| `--uninstall` | `removed`, Run value gone |

### What the box taught us

- The launch script runs **twice** on first boot, as `SYSTEM` and as the
  template account. Guard on `USERNAME` and it stops doing the work twice.
- `SYSTEM` has no `LOCALAPPDATA`, and `Join-Path` on null throws an
  unreadable error. The installer now says so plainly instead.
- `install.cmd` ending in `pause` hangs any unattended run; `PEGASUS_NO_PAUSE`
  skips it.
- `node-v22-win-x64.zip` does not exist. The real name carries the full
  version, so the installer reads `SHASUMS256.txt` rather than guessing.
- The web console and RDP fight over the single Windows session. Use one.

