import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getUniqueRegistrationCode,
  preserveRegistrationCode,
  updateRegistrationCode,
} from "./lib/prncCodes";
import { esportsRegistrationUpdateValidator } from "./registrationValidators";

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
    const game = args.game.trim().toLowerCase();
    const settings = await ctx.db
      .query("esportsFormSettings")
      .withIndex("by_game", (q) => q.eq("game", game))
      .first();
    if (settings && !settings.isOpen) {
      throw new Error(`${args.game} registration is currently closed.`);
    }

    const codeValue = await getUniqueRegistrationCode(
      ctx,
      args.codeType,
      args.codeValue,
      args.prncReservationId,
      args.game,
      args.teamName,
      args.name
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

export const updateRegistration = mutation({
  args: {
    id: v.id("esportsRegistrations"),
    updates: esportsRegistrationUpdateValidator,
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (!registration) throw new Error("Esports registration not found.");

    const { codeType, codeValue, ...updates } = args.updates;
    const codeUpdates = await updateRegistrationCode(
      ctx,
      registration,
      codeType,
      codeValue,
      args.updates.game ?? registration.game,
      args.updates.teamName,
      args.updates.name
    );
    await ctx.db.patch(args.id, { ...updates, ...codeUpdates });
  },
});

export const updateRegistrationStatus = mutation({
  args: {
    id: v.id("esportsRegistrations"),
    status: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (!registration) {
      throw new Error("Esports registration not found. Refresh and try again.");
    }
    await ctx.db.patch(args.id, { verificationStatus: args.status });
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
        registration.codeValue,
        registration.game,
        registration.teamName,
        registration.name
      );
    }
    await ctx.db.delete(args.id);
  },
});

export const getFormStatus = query({
  args: { game: v.string() },
  handler: async (ctx, args) => {
    const settings = await ctx.db
      .query("esportsFormSettings")
      .withIndex("by_game", (q) => q.eq("game", args.game.trim().toLowerCase()))
      .first();
    return settings?.isOpen ?? true;
  },
});

export const listFormSettings = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("esportsFormSettings").collect();
  },
});

export const getFormSettings = query({
  args: { game: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("esportsFormSettings")
      .withIndex("by_game", (q) => q.eq("game", args.game.trim().toLowerCase()))
      .first();
  },
});

export const toggleFormStatus = mutation({
  args: {
    game: v.string(),
    isOpen: v.boolean(),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const game = args.game.trim().toLowerCase();
    if (!game) throw new Error("A game name is required.");

    const existingSettings = await ctx.db
      .query("esportsFormSettings")
      .withIndex("by_game", (q) => q.eq("game", game))
      .first();

    if (existingSettings) {
      await ctx.db.patch(existingSettings._id, {
        isOpen: args.isOpen,
        updatedAt: Date.now(),
        updatedBy: args.updatedBy,
      });
    } else {
      await ctx.db.insert("esportsFormSettings", {
        game,
        isOpen: args.isOpen,
        updatedAt: Date.now(),
        updatedBy: args.updatedBy,
      });
    }
  },
});
