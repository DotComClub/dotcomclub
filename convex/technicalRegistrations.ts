import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  TECHNICAL_EVENT_TITLES,
  TECHNICAL_EVENT_TITLE_SET,
} from "./technicalEventNames";
import {
  getUniqueRegistrationCode,
  preserveRegistrationCode,
  updateRegistrationCode,
} from "./lib/prncCodes";
import { eventRegistrationUpdateValidator } from "./registrationValidators";

const participantValidator = v.object({
  role: v.string(),
  name: v.string(),
  phone: v.string(),
  email: v.string(),
  classYear: v.string(),
  collegeIdUrl: v.optional(v.string()),
  govtIdUrl: v.optional(v.string()),
});

const registrationFields = {
  event: v.string(),
  collegeName: v.string(),
  codeType: v.string(),
  codeValue: v.string(),
  prncReservationId: v.optional(v.id("registrationCodeClaims")),
  teamName: v.optional(v.string()),
  entryFormat: v.optional(v.string()),
  teamSize: v.optional(v.string()),
  name: v.string(),
  email: v.string(),
  phone: v.string(),
  classYear: v.optional(v.string()),
  collegeIdUrl: v.optional(v.string()),
  govtIdUrl: v.optional(v.string()),
  participants: v.optional(v.array(participantValidator)),
  registrationFee: v.string(),
  paymentMethod: v.string(),
  upiTransactionId: v.optional(v.string()),
  paymentScreenshotUrl: v.optional(v.string()),
  additionalPaymentInfo: v.optional(v.string()),
  declarationAccepted: v.boolean(),
};

export const createTechnicalRegistration = mutation({
  args: registrationFields,
  handler: async (ctx, args) => {
    if (!TECHNICAL_EVENT_TITLE_SET.has(args.event)) {
      throw new Error("Unknown technical event.");
    }

    const formSettings = await ctx.db
      .query("eventFormSettings")
      .withIndex("by_category_event", (q) =>
        q
          .eq("category", "technical")
          .eq("event", args.event.trim().toLowerCase())
      )
      .first();
    if (formSettings && !formSettings.isOpen) {
      throw new Error(`${args.event} registration is currently closed.`);
    }

    const codeValue = await getUniqueRegistrationCode(
      ctx,
      args.codeType,
      args.codeValue,
      args.prncReservationId,
      args.event,
      args.teamName,
      args.name
    );
    const registrationArgs = { ...args };
    delete registrationArgs.prncReservationId;
    const id = await ctx.db.insert("technicalRegistrations", {
      ...registrationArgs,
      codeValue,
      submittedAt: Date.now(),
      verificationStatus: "pending",
    });
    return { id, codeValue };
  },
});

export const listTechnicalRegistrations = query({
  args: {},
  handler: async (ctx) => {
    const registrations = await ctx.db
      .query("technicalRegistrations")
      .withIndex("by_submitted")
      .order("desc")
      .collect();

    const legacyRegistrations = (
      await Promise.all(
        TECHNICAL_EVENT_TITLES.map((event) =>
          ctx.db
            .query("culturalRegistrations")
            .withIndex("by_event", (q) => q.eq("event", event))
            .order("desc")
            .collect()
        )
      )
    ).flat();

    return [
      ...registrations.map((registration) => ({
        ...registration,
        source: "technical" as const,
      })),
      ...legacyRegistrations.map((registration) => ({
        ...registration,
        source: "legacy" as const,
      })),
    ].sort((a, b) => b.submittedAt - a.submittedAt);
  },
});

export const updateTechnicalRegistration = mutation({
  args: {
    id: v.id("technicalRegistrations"),
    updates: eventRegistrationUpdateValidator,
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (!registration) throw new Error("Technical registration not found.");
    if (
      args.updates.event !== undefined &&
      !TECHNICAL_EVENT_TITLE_SET.has(args.updates.event)
    ) {
      throw new Error("This is not a technical event.");
    }

    const { codeType, codeValue, ...updates } = args.updates;
    const codeUpdates = await updateRegistrationCode(
      ctx,
      registration,
      codeType,
      codeValue,
      args.updates.event ?? registration.event,
      args.updates.teamName,
      args.updates.name
    );
    await ctx.db.patch(args.id, { ...updates, ...codeUpdates });
  },
});

export const updateTechnicalRegistrationStatus = mutation({
  args: {
    id: v.id("technicalRegistrations"),
    status: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { verificationStatus: args.status });
  },
});

export const deleteTechnicalRegistration = mutation({
  args: {
    id: v.id("technicalRegistrations"),
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (registration) {
      await preserveRegistrationCode(
        ctx,
        registration.codeType,
        registration.codeValue,
        registration.event,
        registration.teamName,
        registration.name
      );
    }
    await ctx.db.delete(args.id);
  },
});

export const updateLegacyTechnicalRegistration = mutation({
  args: {
    id: v.id("culturalRegistrations"),
    updates: eventRegistrationUpdateValidator,
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (
      !registration ||
      !TECHNICAL_EVENT_TITLE_SET.has(registration.event)
    ) {
      throw new Error("This is not a legacy technical registration.");
    }
    if (
      args.updates.event !== undefined &&
      !TECHNICAL_EVENT_TITLE_SET.has(args.updates.event)
    ) {
      throw new Error("This is not a technical event.");
    }

    const { codeType, codeValue, ...updates } = args.updates;
    const codeUpdates = await updateRegistrationCode(
      ctx,
      registration,
      codeType,
      codeValue,
      args.updates.event ?? registration.event,
      args.updates.teamName,
      args.updates.name
    );
    await ctx.db.patch(args.id, { ...updates, ...codeUpdates });
  },
});

export const updateLegacyTechnicalRegistrationStatus = mutation({
  args: {
    id: v.id("culturalRegistrations"),
    status: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (
      !registration ||
      !TECHNICAL_EVENT_TITLE_SET.has(registration.event)
    ) {
      throw new Error("This is not a legacy technical registration.");
    }
    await ctx.db.patch(args.id, { verificationStatus: args.status });
  },
});

export const deleteLegacyTechnicalRegistration = mutation({
  args: {
    id: v.id("culturalRegistrations"),
  },
  handler: async (ctx, args) => {
    const registration = await ctx.db.get(args.id);
    if (
      !registration ||
      !TECHNICAL_EVENT_TITLE_SET.has(registration.event)
    ) {
      throw new Error("This is not a legacy technical registration.");
    }
    await preserveRegistrationCode(
      ctx,
      registration.codeType,
      registration.codeValue,
      registration.event,
      registration.teamName,
      registration.name
    );
    await ctx.db.delete(args.id);
  },
});

export const migrateLegacyBatch = internalMutation({
  args: {
    eventIndex: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const eventIndex = args.eventIndex ?? 0;
    if (eventIndex >= TECHNICAL_EVENT_TITLES.length) {
      return { complete: true, migrated: 0 };
    }

    const event = TECHNICAL_EVENT_TITLES[eventIndex];
    const page = await ctx.db
      .query("culturalRegistrations")
      .withIndex("by_event", (q) => q.eq("event", event))
      .order("desc")
      .paginate({ numItems: 50, cursor: args.cursor ?? null });

    for (const registration of page.page) {
      await ctx.db.insert("technicalRegistrations", {
        event: registration.event,
        collegeName: registration.collegeName,
        codeType: registration.codeType,
        codeValue: registration.codeValue,
        ...(registration.teamName !== undefined
          ? { teamName: registration.teamName }
          : {}),
        ...(registration.entryFormat !== undefined
          ? { entryFormat: registration.entryFormat }
          : {}),
        ...(registration.teamSize !== undefined
          ? { teamSize: registration.teamSize }
          : {}),
        name: registration.name,
        email: registration.email,
        phone: registration.phone,
        ...(registration.classYear !== undefined
          ? { classYear: registration.classYear }
          : {}),
        ...(registration.collegeIdUrl !== undefined
          ? { collegeIdUrl: registration.collegeIdUrl }
          : {}),
        ...(registration.govtIdUrl !== undefined
          ? { govtIdUrl: registration.govtIdUrl }
          : {}),
        ...(registration.participants !== undefined
          ? { participants: registration.participants }
          : {}),
        registrationFee: registration.registrationFee,
        paymentMethod: registration.paymentMethod,
        ...(registration.upiTransactionId !== undefined
          ? { upiTransactionId: registration.upiTransactionId }
          : {}),
        ...(registration.paymentScreenshotUrl !== undefined
          ? { paymentScreenshotUrl: registration.paymentScreenshotUrl }
          : {}),
        ...(registration.additionalPaymentInfo !== undefined
          ? { additionalPaymentInfo: registration.additionalPaymentInfo }
          : {}),
        declarationAccepted: registration.declarationAccepted,
        submittedAt: registration.submittedAt,
        verificationStatus: registration.verificationStatus,
      });
      await ctx.db.delete(registration._id);
    }

    const nextEventIndex = page.isDone ? eventIndex + 1 : eventIndex;
    if (nextEventIndex < TECHNICAL_EVENT_TITLES.length) {
      await ctx.scheduler.runAfter(
        0,
        internal.technicalRegistrations.migrateLegacyBatch,
        page.isDone
          ? { eventIndex: nextEventIndex }
          : { eventIndex, cursor: page.continueCursor }
      );
    }

    return {
      complete: nextEventIndex >= TECHNICAL_EVENT_TITLES.length,
      migrated: page.page.length,
    };
  },
});
