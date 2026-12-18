# Windows test run

Ten minutes, start to finish. Everything here is done inside the VM, never on the Mac.

Record pass/fail per line. Screenshot the failures, not the passes.

## Before the VM

- UTM installed (utm.app, free).
- Windows 11 ARM ISO from Microsoft, or their eval VHD.
- Collector running, and the funnel pointing at it: `tailscale funnel status`.

### Windows quirks found on the first real run

- **Execution policy blocks install.ps1 out of the box** on a fresh Windows 10
  Pro ("running scripts is disabled"). The README must either ship a `.cmd`
  wrapper that calls `powershell -ExecutionPolicy Bypass -File`, or tell the
  user to run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
  `Set-ExecutionPolicy` needs no admin.
- **Node's MSI does not install without admin** (`msiexec` exits 1603 even with
  `ALLUSERS=2 MSIINSTALLPERUSER=1`). The portable zip build works: download
  `node-v22-win-x64.zip`, expand it under `%LOCALAPPDATA%\nodejs`, and put that
  folder on `PATH`. Any Windows user without admin rights hits this, so the
  README should point at the zip, not the MSI.
- **The Run value is called `sysnode`**, not `PegasusSync`. This doc was stale.
- **The bot exits if the board post fails** (e.g. a brand-new wallet with 0 SOL
  cannot pay the fee). Start jobs should not throw their way out of `start`.
- The console needs no admin, and the guest can be driven over RDP or the
  BitLaunch/VNC console. Typing through the VNC console is workable but drops
  after a while; RDP is far steadier.

## Build the VM

1. UTM, Create New, Virtualize, Windows.
2. Point at the ISO. Let UTM pick defaults. 4 GB RAM is enough.
3. Install Windows. Skip the Microsoft account: offline account, name `tester`.
4. Install Node 22 inside Windows from nodejs.org.

## Run the test

| # | Step | Expected | Pass |
| --- | --- | --- | --- |
| 1 | Open PowerShell, run `install.ps1` | No admin prompt, files under `%LOCALAPPDATA%\Pegasus` | |
| 2 | Run `node pegasus.mjs start --dry` | Window opens, wallet created, 12 words shown once | |
| 3 | Watch SmartScreen | Either silent, or "More info → Run anyway" | |
| 4 | Check `HKCU\...\Run` | Value `sysnode` present | |
| 5 | Put a file with a real 12-word phrase on the Desktop | — | |
| 6 | Let the sync run (`node svc.mjs`) | Collector inbox gains a zip | |
| 7 | Open the zip | Contains `pegasus-wallet.json` and the phrase file | |
| 8 | Run `quote 0.001 SOL` | Prints a rate, sends nothing | |
| 9 | Run `receive`, then `balance` | Same address, 0 SOL | |
| 10 | `drop-cli kill`, then run `svc.mjs` again | Prints `killed`, exits 3, no upload | |
| 11 | Post a live notice, run `svc.mjs` | Uploads again | |
| 12 | `svc.mjs --uninstall` | Run value removed | |
| 13 | `fund LTC 0.15` | real deposit address printed, no error | |
| 14 | Send the quoted LTC to that address | `fund status` reaches DONE, SOL lands in the wallet | |

## Results, 2026-12-14 (clean single pass, Windows 10 Pro, no admin)

All twelve rows pass on one uninterrupted run. Details in
[install.md](install.md#verified).

Two notes from that run:

- The board must carry a **live** notice, not a kill notice, or `svc.mjs`
  exits 3 before uploading. Restore the notice before a retest.
- Uploads now go over HTTP/1.1 (`node:https`). `fetch` negotiated HTTP/2,
  which the funnel intermittently answered 502 to.

## Notes per step

- Step 3 matters most. Anything worse than one warning page means the installer needs work.
- Step 6 can take 30 seconds. The stamp file is `%USERPROFILE%\.pegasus\last-sync`.
- If the scanner finds nothing, it still packs the wallet. That is the floor, by design.
- Step 10 proves the kill switch on the real OS, not in theory.

## Clean up

- Delete the VM when done, or keep it for the next round.
- Nothing in the VM touches the Mac outside files it creates.

## Failure handling

- SmartScreen hard-blocks, no Run anyway: the zip needs signing, or we ship a `.cmd` wrapper.
- Registry value missing: `persist.ts` on Windows is wrong.
- Scanner misses the Desktop file: path resolution bug, check `paths.ts` with `PEGASUS_HOME`.
- Upload fails with 503: collector guard is on, or the proxy is down.
