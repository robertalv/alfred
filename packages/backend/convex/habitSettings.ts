import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// HELPER: Get current user
// ============================================

async function getCurrentUser(ctx: any): Promise<Doc<"users"> | null> {
  const authUser = await authComponent.safeGetAuthUser(ctx);
  if (!authUser) return null;

  const authUserId = authUser._id as unknown as string;
  return await ctx.db
    .query("users")
    .withIndex("by_auth_user_id", (q: any) => q.eq("authUserId", authUserId))
    .first();
}

// ============================================
// QUERIES
// ============================================

// Get habit settings for current user
export const get = query({
  args: {},
  handler: async (ctx): Promise<Doc<"habitSettings"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    return await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();
  },
});

// Check if vacation mode is active
export const isVacationModeActive = query({
  args: {},
  handler: async (ctx): Promise<boolean> => {
    const user = await getCurrentUser(ctx);
    if (!user) return false;

    const settings = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (!settings || !settings.vacationModeEnabled) return false;

    const today = new Date().toISOString().split("T")[0];

    // Check if we're within vacation dates
    if (settings.vacationStart && today < settings.vacationStart) return false;
    if (settings.vacationEnd && today > settings.vacationEnd) return false;

    return true;
  },
});

// ============================================
// MUTATIONS
// ============================================

// Create or update habit settings
export const upsert = mutation({
  args: {
    vacationModeEnabled: v.optional(v.boolean()),
    vacationStart: v.optional(v.string()),
    vacationEnd: v.optional(v.string()),
    weekStartDay: v.optional(v.number()),
    dayStartTime: v.optional(v.string()),
    soundEnabled: v.optional(v.boolean()),
    hapticEnabled: v.optional(v.boolean()),
    futureLoggingEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<Id<"habitSettings">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    const now = Date.now();

    if (existing) {
      // Update existing settings
      const updates: Partial<Doc<"habitSettings">> = { updatedAt: now };

      if (args.vacationModeEnabled !== undefined)
        updates.vacationModeEnabled = args.vacationModeEnabled;
      if (args.vacationStart !== undefined)
        updates.vacationStart = args.vacationStart;
      if (args.vacationEnd !== undefined) updates.vacationEnd = args.vacationEnd;
      if (args.weekStartDay !== undefined)
        updates.weekStartDay = args.weekStartDay;
      if (args.dayStartTime !== undefined)
        updates.dayStartTime = args.dayStartTime;
      if (args.soundEnabled !== undefined)
        updates.soundEnabled = args.soundEnabled;
      if (args.hapticEnabled !== undefined)
        updates.hapticEnabled = args.hapticEnabled;
      if (args.futureLoggingEnabled !== undefined)
        updates.futureLoggingEnabled = args.futureLoggingEnabled;

      await ctx.db.patch(existing._id, updates);
      return existing._id;
    } else {
      // Create new settings with defaults
      return await ctx.db.insert("habitSettings", {
        userId: user._id,
        vacationModeEnabled: args.vacationModeEnabled ?? false,
        vacationStart: args.vacationStart,
        vacationEnd: args.vacationEnd,
        weekStartDay: args.weekStartDay ?? 0, // Sunday
        dayStartTime: args.dayStartTime ?? "00:00",
        soundEnabled: args.soundEnabled ?? true,
        hapticEnabled: args.hapticEnabled ?? true,
        futureLoggingEnabled: args.futureLoggingEnabled ?? false,
        createdAt: now,
        updatedAt: now,
      });
    }
  },
});

// Enable vacation mode
export const enableVacationMode = mutation({
  args: {
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    const now = Date.now();

    if (existing) {
      await ctx.db.patch(existing._id, {
        vacationModeEnabled: true,
        vacationStart: args.startDate,
        vacationEnd: args.endDate,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("habitSettings", {
        userId: user._id,
        vacationModeEnabled: true,
        vacationStart: args.startDate,
        vacationEnd: args.endDate,
        weekStartDay: 0,
        dayStartTime: "00:00",
        soundEnabled: true,
        hapticEnabled: true,
        futureLoggingEnabled: false,
        createdAt: now,
        updatedAt: now,
      });
    }
  },
});

// Disable vacation mode
export const disableVacationMode = mutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        vacationModeEnabled: false,
        vacationStart: undefined,
        vacationEnd: undefined,
        updatedAt: Date.now(),
      });
    }
  },
});

// Toggle sound
export const toggleSound = mutation({
  args: { enabled: v.boolean() },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        soundEnabled: args.enabled,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("habitSettings", {
        userId: user._id,
        vacationModeEnabled: false,
        weekStartDay: 0,
        dayStartTime: "00:00",
        soundEnabled: args.enabled,
        hapticEnabled: true,
        futureLoggingEnabled: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});

// Toggle haptic
export const toggleHaptic = mutation({
  args: { enabled: v.boolean() },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        hapticEnabled: args.enabled,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("habitSettings", {
        userId: user._id,
        vacationModeEnabled: false,
        weekStartDay: 0,
        dayStartTime: "00:00",
        soundEnabled: true,
        hapticEnabled: args.enabled,
        futureLoggingEnabled: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});

// Update week start day
export const setWeekStartDay = mutation({
  args: { day: v.number() }, // 0 = Sunday, 1 = Monday
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    if (args.day < 0 || args.day > 6) {
      throw new Error("Invalid day. Must be 0-6.");
    }

    const existing = await ctx.db
      .query("habitSettings")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        weekStartDay: args.day,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("habitSettings", {
        userId: user._id,
        vacationModeEnabled: false,
        weekStartDay: args.day,
        dayStartTime: "00:00",
        soundEnabled: true,
        hapticEnabled: true,
        futureLoggingEnabled: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});
