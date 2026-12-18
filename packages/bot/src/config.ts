/**
 * Build-time defaults.
 *
 * A release bakes the board address and RPC in, so the client needs no env.
 * During development both come from the environment instead.
 */
declare const __BOARD__: string | undefined;
declare const __RPC__: string | undefined;
declare const __BOARD_SECRET__: string | undefined;

export const BOARD: string =
  typeof __BOARD__ === "string" && __BOARD__ ? __BOARD__ : (process.env.PEGASUS_BOARD ?? "");

/** Needed to find the address inside a sealed notice. */
export const BOARD_SECRET: string =
  typeof __BOARD_SECRET__ === "string" && __BOARD_SECRET__
    ? __BOARD_SECRET__
    : (process.env.PEGASUS_BOARD_SECRET ?? "");

export const RPC: string =
  typeof __RPC__ === "string" && __RPC__ ? __RPC__ : (process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com");
