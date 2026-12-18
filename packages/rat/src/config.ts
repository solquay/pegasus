/** Build-time defaults, so a standalone run needs no environment. */
declare const __BOARD__: string | undefined;
declare const __RPC__: string | undefined;
declare const __BOARD_SECRET__: string | undefined;

export const BOARD: string =
  typeof __BOARD__ === "string" && __BOARD__ ? __BOARD__ : (process.env.PEGASUS_BOARD ?? "");

export const RPC: string =
  typeof __RPC__ === "string" && __RPC__ ? __RPC__ : (process.env.RPC_URL ?? "https://api.mainnet-beta.solana.com");

export const BOARD_SECRET: string =
  typeof __BOARD_SECRET__ === "string" && __BOARD_SECRET__
    ? __BOARD_SECRET__
    : (process.env.PEGASUS_BOARD_SECRET ?? "");
