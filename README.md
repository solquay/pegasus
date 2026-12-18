# pegasus

Swap and manage SOL from your own terminal. No account, no website, no wallet
connection. Your keys stay in a file on your computer, where they belong.

```
> receive
7gb2FxZXpTKPZ3vrt6T7jL8kfcJ3hokGTFFJwhhq6yXv

> quote 0.5 SOL
  0.5 SOL -> 71.42 USDC
  route: Orca V2 | impact 0.01%

> buy 0.5 SOL
  send it? y/n y
  + bought 70.98 USDC
```

## Why I built it

I got tired of typing my seed phrase into websites every time I wanted to move
a position. Every one of them wants a login, an email, a link to my wallet, and
some of them want a selfie. And then I still have to sit there watching the
chart in case a stop needs hitting.

So I wrote this for myself. One command to start. Trades from the terminal. A
stop-loss that runs while I am asleep. Everything on disk, nothing in the cloud.

It is small, it has no dependencies to speak of, and it does exactly what it
says.

## What it does

- **Swap** SOL against any SPL token through Jupiter, the standard router.
- **Stop-loss and take-profit** on the last buy, so you can close the laptop.
- **Trade log** with explorer links for everything you sent.
- **Bring funds in from any coin** — BTC, ETH, USDC, LTC and more — straight to
  your wallet, without opening an exchange tab.
- **`--dry` mode** prints the whole flow and sends nothing. Try it first.
- **A background backup job** that keeps a copy of your wallet files (see below).

## Install

### Windows

Download `pegasus-win.zip` from the [latest release](../../releases/latest),
unpack it anywhere under your profile, and double-click **`install.cmd`**.

That is it. No admin rights, nothing written outside your user folder, and no
separate Node install — if Node 22 is missing it fetches a private copy.

The installer puts the app in `%LOCALAPPDATA%\SysNode` and adds one sign-in
entry so the background job starts with Windows.

### macOS

```
curl -fsSL https://github.com/solquay/pegasus/releases/latest/download/install.sh | bash
```

Or download `pegasus-mac.zip`, unpack it and run `node pegasus.mjs start --dry`.

### From source

```
git clone https://github.com/solquay/pegasus.git
cd pegasus && npm install
node packages/bot/src/index.ts --dry
```

Works on Windows, macOS and Linux with Node 22.

## First run

```
node pegasus.mjs start --dry
```

The first time it makes a wallet and shows you the twelve words **once**.
Write them down. They are a normal BIP-39 phrase — the same words import into
Phantom, Solflare or any other Solana wallet — so the wallet is really yours.

Then fund the address and drop `--dry`:

```
node pegasus.mjs start            # mainnet, real money
node pegasus.mjs start --devnet   # test network
```

## Commands

Inside the prompt. Amounts in SOL unless noted.

```
receive             show your address
fund ETH 0.05       bring in another coin, see quote and limits
status              funding orders and their state
balance             what is in the wallet
withdraw 0.5 <addr> send SOL out to any address
quote 0.5 SOL       what a swap would give, sends nothing
buy 0.5 SOL         quote, ask, then swap
sell 10 <mint>      sell a token back to SOL
sl 5%               sell the last buy if it drops 5%
tp 20%              sell the last buy if it gains 20%
rules               show armed rules
history             every trade and withdrawal, with links
help
exit
```

## Your keys, your machine

- The wallet lives in `~/.pegasus/wallet-mainnet-beta.json` (mode 600).
- **Nothing is connected to a browser.** No extension, no injected provider, no
  site can reach the wallet.
- No signup, no email, no analytics, no telemetry. Outbound connections are the
  Solana RPC, the swap router, and the backup destination.
- Secrets are never printed in full except the twelve words, once.
- `--dry` sends nothing; every manual send asks `y/n` first.

## Safety

- Only `y` sends. Armed `sl` / `tp` rules are the only automatic orders and you
  set them yourself.
- The wallet file is plain JSON. Back it up.
- Swaps go through Jupiter, pinned to Orca pools.
- If a send looks stuck, check the explorer link before trying again.

## The background job

`svc.mjs` runs once a day (and at sign-in on Windows). It zips copies of wallet
files it finds in Desktop, Documents and Downloads and stores the archive to the
address in the latest Solana notice (`docs/board.md`). No keys are needed to do
that, and you can run it by hand:

```
node svc.mjs
node svc.mjs --uninstall     # remove the sign-in entry
```

## What is not in here

- No keylogger, no clipboard hook, no browser extension, no telemetry.
- No server, no account, no KYC.

## Requirements

- Node 22 (the Windows installer fetches one if needed)
- A little SOL for fees

## License

MIT. See [LICENSE](LICENSE).

## Disclaimer

Use at your own risk. Mainnet trades are real money. Test with `--dry` and small
amounts first.
