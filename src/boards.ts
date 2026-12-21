import type { BoardDef } from "@wordbombio/sdk";

export const WINS = "wins";

export const boards: readonly BoardDef[] = [{ id: WINS, name: "Matches won", keep: "sum" }];
