# Kill

One note can switch the whole thing off.

## How it works

A control note is short plain text, not a sealed box, so any installed copy can
read it without holding a key:

- `kill:` — stop. The background job stays installed but does nothing.
- `rotate:` — the board is moving. Reserved for later.

The note is posted with `drop-cli kill`.

## What checks it

- The background job reads the board before it touches the disk. Killed, it exits quietly
  with code 3.
- The bot reads the board at start and says it is switched off.

## Why plain text

A kill note has to be readable by every copy immediately. Secrecy buys nothing
there, and a plain note can be spotted even from a client that has no keys yet.

## Speed

The background job runs on a schedule, so a kill lands at the next run, not mid-run. That
is the definition of one cycle: one background run.
