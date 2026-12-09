import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const categoryValidator = v.union(
  v.literal("cultural"),
  v.literal("technical")
);

const normalizeEvent = (event: string) => event.trim().toLowerCase();

export const listFormSettings = query({
  args: { category: categoryValidator },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("eventFormSettings")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .collect();
  },
});

export const getFormStatus = query({
  args: {
    category: categoryValidator,
    event: v.string(),
  },
  handler: async (ctx, args) => {
    const settings = await ctx.db
      .query("eventFormSettings")
      .withIndex("by_category_event", (q) =>
        q.eq("category", args.category).eq("event", normalizeEvent(args.event))
      )
      .first();
    return settings?.isOpen ?? true;
  },
});

export const toggleFormStatus = mutation({
  args: {
    category: categoryValidator,
    event: v.string(),
    isOpen: v.boolean(),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const event = normalizeEvent(args.event);
    if (!event) throw new Error("An event name is required.");

    const existingSettings = await ctx.db
      .query("eventFormSettings")
      .withIndex("by_category_event", (q) =>
        q.eq("category", args.category).eq("event", event)
      )
      .first();

    if (existingSettings) {
      await ctx.db.patch(existingSettings._id, {
        isOpen: args.isOpen,
        updatedAt: Date.now(),
        updatedBy: args.updatedBy,
      });
    } else {
      await ctx.db.insert("eventFormSettings", {
        category: args.category,
        event,
        isOpen: args.isOpen,
        updatedAt: Date.now(),
        updatedBy: args.updatedBy,
      });
    }
  },
});
