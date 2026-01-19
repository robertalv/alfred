import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// QUERIES
// ============================================

// Get user preferences
export const get = query({
  args: {},
  handler: async (ctx): Promise<Doc<"userPreferences"> | null> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) return null;

    const authUserId = authUser._id as unknown as string;
    const user = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    if (!user) return null;

    return await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();
  },
});

// Get preferences by user ID (internal)
export const getByUserId = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args): Promise<Doc<"userPreferences"> | null> => {
    return await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
  },
});

// ============================================
// MUTATIONS
// ============================================

// Create or update user preferences
export const upsert = mutation({
  args: {
    timezone: v.optional(v.string()),
    wakeTime: v.optional(v.string()),
    sleepTime: v.optional(v.string()),
    fitnessGoal: v.optional(v.union(
      v.literal("lose_weight"),
      v.literal("build_muscle"),
      v.literal("maintain"),
      v.literal("general_health"),
      v.literal("endurance")
    )),
    weeklyWorkoutTarget: v.optional(v.number()),
    notificationsEnabled: v.optional(v.boolean()),
    pushToken: v.optional(v.string()),
    morningBriefingEnabled: v.optional(v.boolean()),
    routineRemindersEnabled: v.optional(v.boolean()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Id<"userPreferences">> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      throw new Error("Not authenticated");
    }

    const authUserId = authUser._id as unknown as string;
    const user = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    const now = Date.now();

    if (existing) {
      // Update existing preferences
      const updates: Partial<Doc<"userPreferences">> = { updatedAt: now };
      
      if (args.timezone !== undefined) updates.timezone = args.timezone;
      if (args.wakeTime !== undefined) updates.wakeTime = args.wakeTime;
      if (args.sleepTime !== undefined) updates.sleepTime = args.sleepTime;
      if (args.fitnessGoal !== undefined) updates.fitnessGoal = args.fitnessGoal;
      if (args.weeklyWorkoutTarget !== undefined) updates.weeklyWorkoutTarget = args.weeklyWorkoutTarget;
      if (args.notificationsEnabled !== undefined) updates.notificationsEnabled = args.notificationsEnabled;
      if (args.pushToken !== undefined) updates.pushToken = args.pushToken;
      if (args.morningBriefingEnabled !== undefined) updates.morningBriefingEnabled = args.morningBriefingEnabled;
      if (args.routineRemindersEnabled !== undefined) updates.routineRemindersEnabled = args.routineRemindersEnabled;
      if (args.latitude !== undefined) updates.latitude = args.latitude;
      if (args.longitude !== undefined) updates.longitude = args.longitude;

      await ctx.db.patch(existing._id, updates);
      return existing._id;
    } else {
      // Create new preferences with defaults
      return await ctx.db.insert("userPreferences", {
        userId: user._id,
        timezone: args.timezone ?? "America/New_York",
        wakeTime: args.wakeTime ?? "06:00",
        sleepTime: args.sleepTime ?? "22:00",
        fitnessGoal: args.fitnessGoal ?? "general_health",
        weeklyWorkoutTarget: args.weeklyWorkoutTarget ?? 3,
        notificationsEnabled: args.notificationsEnabled ?? true,
        pushToken: args.pushToken,
        morningBriefingEnabled: args.morningBriefingEnabled ?? true,
        routineRemindersEnabled: args.routineRemindersEnabled ?? true,
        latitude: args.latitude,
        longitude: args.longitude,
        createdAt: now,
        updatedAt: now,
      });
    }
  },
});

// Update push token
export const updatePushToken = mutation({
  args: {
    pushToken: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      throw new Error("Not authenticated");
    }

    const authUserId = authUser._id as unknown as string;
    const user = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        pushToken: args.pushToken,
        updatedAt: Date.now(),
      });
    } else {
      // Create with defaults if doesn't exist
      await ctx.db.insert("userPreferences", {
        userId: user._id,
        timezone: "America/New_York",
        wakeTime: "06:00",
        sleepTime: "22:00",
        fitnessGoal: "general_health",
        weeklyWorkoutTarget: 3,
        notificationsEnabled: true,
        pushToken: args.pushToken,
        morningBriefingEnabled: true,
        routineRemindersEnabled: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  },
});

// Toggle notifications
export const toggleNotifications = mutation({
  args: {
    enabled: v.boolean(),
  },
  handler: async (ctx, args): Promise<void> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      throw new Error("Not authenticated");
    }

    const authUserId = authUser._id as unknown as string;
    const user = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        notificationsEnabled: args.enabled,
        updatedAt: Date.now(),
      });
    }
  },
});
