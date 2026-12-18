# Swaps

The tool swaps through Jupiter, the standard Solana router. Jupiter picks the
best pool for the size, which is normally an Orca or Meteora pool for SOL/USDC.

## Quoting

`quote` and `buy` fetch a route first and print three things: what you give,
what you get, and the price impact. Nothing is sent by `quote`.

## Sending

`buy` and `sell` ask for a `y` before anything leaves the machine. In `--dry`
mode the same flow runs and stops before signing.

## Stop-loss and take-profit

`sl` and `tp` arm a rule against the last buy. A timer checks every fifteen
seconds by asking what the position would sell for. Cross the line and the tool
sells once, then marks the rule as fired.

## Slip

Slippage defaults to 0.5%. Rules use 1% so they do not chase a moving price.

## Failure

A failed quote is reported and nothing happens. A failed send prints the error;
check the explorer link before retrying, because a slow send may still land.
