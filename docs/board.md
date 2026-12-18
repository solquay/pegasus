# The board

The board is the public noticeboard on Solana. It holds one small note at a time.

## What a note is

A scrambled box containing two things: a web link and a password. Only our tool can open the box.

## Who writes notes

Only the tool's maintainer. Everyone else just reads. A note is cheap, so
the destination can be changed whenever it has to move.

## How a note is posted

One transaction, three parts, in this order:

1. The hub wallet sends the board wallet a few cents so the board never runs dry.
2. A small real swap on Orca, so the transaction looks like ordinary trading.
3. The note, written with Solana's built-in Memo program.

## How a note is read

The tool asks the network for the board's recent transactions, keeps the newest note it can open, downloads from the link, and checks the result.

## Why the Memo program

It ships with Solana. No contract to write or deploy, nothing to watch or upgrade, and anyone can filter for it by program id:

`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`
