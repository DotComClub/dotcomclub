import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getUniqueRegistrationCode,
  preserveRegistrationCode,
} from "./lib/prncCodes";

export const createRegistration = mutation({
  args: {
    game: v.string(),
    codeType: v.string(), // "PRNC" | "CC"
    codeValue: v.string(),
    prncReservationId: v.optional(v.id("registrationCodeClaims")),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    ign: v.optional(v.string()),
    collegeId: v.optional(v.string()),
    collegeIdUrl: v.optional(v.string()),
    govtIdUrl: v.optional(v.string()),
    collegeName: v.optional(v.string()),
    playerTag: v.optional(v.string()),
    teamName: v.optional(v.string()),
    players: v.optional(v.array(v.object({
      name: v.string(),
      email: v.string(),
      ign: v.string(),
      collegeId: v.optional(v.string()),
      collegeIdUrl: v.optional(v.string()),
      govtIdUrl: v.optional(v.string()),
      number: v.string(),
      collegeName: v.string(),
    }))),
    paymentMethod: v.optional(v.string()),
    registrationFee: v.optional(v.string()),
    upiTransactionId: v.optional(v.string()),
    paymentScreenshotUrl: v.optional(v.string()),
    additionalPaymentInfo: v.optional(v.string()),
    declarationAccepted: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const codeValue = await getUniqueRegistrationCode(
      ctx,
      args.codeType,
      args.codeValue,
      args.prncReservationId
    );
    const registrationArgs = { ...args };
    delete registrationArgs.prncReservationId;
    const id = await ctx.db.insert("esportsRegistrations", {
      ...registrationArgs,
      codeValue,
      submittedAt: Date.now(),
      verificationStatus: "pending",
    });
    return { id, codeValue };
  },
});

export const listRegistrations = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("esportsRegistrations")
      .withIndex("by_submitted")
      .order("desc")
      .collect();
  },
});

export const deleteRegistration = mutation({
  args: { id: v.id("esportsRegistrations") },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (registration) {
      await preserveRegistrationCode(
        ctx,
        registration.codeType,
        registration.codeValue
      );
    }
    await ctx.db.delete(args.id);
  },
});
