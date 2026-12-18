# macOS test run

Same twelve checks as Windows, read through macOS eyes. No VM: run it in a
throwaway user account, never in the operator account.

Why a throwaway account: `launchctl` names the job by label, not by HOME. A
temp `HOME` moves the plist but not the job, so installing or removing
`com.pegasus.sync` here unloads the operator's real one until next login.

Record pass/fail per line. Screenshot the failures, not the passes.

## Before the run

- Node 22 on the account (`node -v`).
- Build the release first, do not test `packages/` directly:

      node tools/build.mjs

  `dist/` is gitignored and goes stale; the zip tested here must be the zip
  shipped. Confirm `dist/install.sh` exists before zipping.
- For the kill and live steps, a board that answers. Either the baked mainnet
  board from a release build, or a stub RPC (see the last note).

## Run the test

| # | Step | Expected | Pass |
| --- | --- | --- | --- |
| 1 | Run `bash install.sh` | No admin prompt, files under `~/Library/Application Support/Pegasus` | |
| 2 | Run `node pegasus.mjs start --dry` | Window opens, wallet created, 12 words shown once | |
| 3 | Watch Gatekeeper | Silent: `curl` does not set the quarantine bit on the zip | |
| 4 | Check `~/Library/LaunchAgents/com.pegasus.sync.plist` | File present, `launchctl list` shows `com.pegasus.sync` | |
| 5 | Put a file with a real 12-word phrase on the Desktop | — | |
| 6 | Let the sync run (`node svc.mjs`) | Collector inbox gains a zip | |
| 7 | Open the zip | Contains `pegasus-wallet.json` and the phrase file | |
| 8 | Run `quote 0.001 SOL` | Prints a rate, sends nothing | |
| 9 | Run `receive`, then `balance` | Same address, 0 SOL | |
| 10 | `drop-cli kill`, then run `svc.mjs` again | Prints `killed`, exits 3, no upload | |
| 11 | Post a live notice, run `svc.mjs` | Uploads again | |
| 12 | `svc.mjs --uninstall` | Plist removed, gone from `launchctl list` | |

## Notes per step

- Step 1 matters most. On a fresh account `~/Library/LaunchAgents` may not
  exist; the installer must create it, not crash with ENOENT.
- Step 3: the macOS analogue of SmartScreen is the quarantine attribute. Check
  with `xattr -l pegasus-mac.zip`; a curl download is clean, a browser download
  is not.
- Step 4: `launchctl list | grep pegasus` should show the sync. `RunAtLoad`
  means installing starts one sync immediately.
- Step 6 can take 30 seconds. The stamp file is `~/.pegasus/last-sync`.
- Step 10 proves the kill switch stops before touching disk: no `found N items`
  line, exit 3.
- The collector protocol is worth poking while here: GET `/<token>` is 405,
  a wrong token is 404, a body without `PK` is 415.

## Isolation that works, and what does not

- `PEGASUS_HOME` moves scanning roots and the wallet. Use it for scan tests.
- `HOME` moves `~/.pegasus`, the wallet, and the plist path.
- `HOME` does **not** isolate `launchctl`. Same label, same user domain.

## Failure handling

- Gatekeeper blocks the unpacked `node` run: not expected for a script; check
  the zip was not quarantined, then `xattr -dr com.apple.quarantine <app>`.
- Plist missing after first run: `persist.ts` on darwin is wrong; check the
  `mkdirSync` for `~/Library/LaunchAgents`.
- Scanner misses the Desktop file: path resolution bug, check `paths.ts` with
  `PEGASUS_HOME`.
- Upload fails with 503: collector guard is on, or the proxy is down.
- Kill or live step cannot run because keys are empty: the devnet RPC faucet is
  closed (`410 Gone`), fund from `https://faucet.solana.com` or point
  `RPC_URL` at a stub that returns one memo transaction.
