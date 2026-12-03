import { mutation } from "./_generated/server";
import { reservePrncCode } from "./lib/prncCodes";

export const reservePrncCodeForRegistration = mutation({
  args: {},
  handler: async (ctx) => await reservePrncCode(ctx),
});
