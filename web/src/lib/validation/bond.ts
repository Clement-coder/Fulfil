import { z } from "zod";
import { tusd8AmountSchema } from "./common";

/** Stake: > 0 and no more than the wallet can spend. */
export const stakeSchema = (balance: bigint) =>
  z.object({ amount: tusd8AmountSchema({ max: balance, maxMessage: "That’s more tUSD8 than you have free" }) });

/** Withdraw: only bond that is not reserved for active jobs. */
export const withdrawSchema = (availableBond: bigint) =>
  z.object({
    amount: tusd8AmountSchema({
      max: availableBond,
      maxMessage: "You can only withdraw the free part of your deposit",
    }),
  });

export type BondFormInput = z.input<ReturnType<typeof stakeSchema>>;
