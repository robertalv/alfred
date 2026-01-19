import { mutation, query, internalQuery, internalMutation } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// Personal context validator (matches schema)
const personalContextValidator = v.object({
  role: v.string(),
  values: v.array(v.string()),
  goals: v.array(v.string()),
  communicationStyle: v.union(
    v.literal("direct"),
    v.literal("encouraging"),
    v.literal("socratic"),
    v.literal("analytical")
  ),
});

// Free tier message limit
const FREE_MESSAGE_LIMIT = 50;

// Get the current authenticated user's Alfred profile (creates if needed)
export const getCurrentUser = query({
  args: {},
  handler: async (ctx): Promise<Doc<"users"> | null> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      return null;
    }

    // Check if Alfred user profile exists - use the string ID for consistency
    const authUserId = authUser._id as unknown as string;
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    return existingUser;
  },
});

// Get or create Alfred user profile for current authenticated user
export const getOrCreateCurrentUser = mutation({
  args: {},
  handler: async (ctx): Promise<Doc<"users"> | null> => {
    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      return null;
    }

    // Use the string ID for consistency
    const authUserId = authUser._id as unknown as string;

    // Check if Alfred user profile exists
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", authUserId))
      .first();

    if (existingUser) {
      // Sync name and image from auth user if they were updated (e.g., OAuth provided them)
      const updates: Partial<Doc<"users">> = {};
      
      // If auth user has a real name (not empty) and our user doesn't, sync it
      // Empty string from auth means "needs name from onboarding"
      if (authUser.name && authUser.name.length > 0 && !existingUser.name) {
        updates.name = authUser.name;
      }
      
      // If auth user has an image and our user doesn't, sync it
      if (authUser.image && !existingUser.image) {
        updates.image = authUser.image;
      }
      
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = Date.now();
        await ctx.db.patch(existingUser._id, updates);
        return await ctx.db.get(existingUser._id);
      }
      
      return existingUser;
    }

    // Create new Alfred user profile
    const now = Date.now();
    const resetDate = getNextMonthStart();

    // Only set name if auth user has a real name (not empty string)
    const hasRealName = authUser.name && authUser.name.length > 0;

    const userId = await ctx.db.insert("users", {
      authUserId: authUserId,
      email: authUser.email,
      name: hasRealName ? authUser.name : undefined, // Don't set if empty - onboarding will ask
      image: authUser.image || undefined,
      subscriptionStatus: "free",
      messageCount: 0,
      messageResetDate: resetDate,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(userId);
  },
});

// Get user by auth user ID
export const getByAuthUserId = query({
  args: {
    authUserId: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"users"> | null> => {
    return await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", args.authUserId))
      .first();
  },
});

// Get user by ID
export const get = query({
  args: {
    id: v.id("users"),
  },
  handler: async (ctx, args): Promise<Doc<"users"> | null> => {
    return await ctx.db.get(args.id);
  },
});

// Get or create user profile from auth user
export const getOrCreate = mutation({
  args: {
    authUserId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),
    image: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"users">> => {
    // Check if user already exists
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_auth_user_id", (q) => q.eq("authUserId", args.authUserId))
      .first();

    if (existingUser) {
      return existingUser._id;
    }

    const now = Date.now();

    // Calculate first of next month for message reset
    const resetDate = getNextMonthStart();

    // Create new user profile
    return await ctx.db.insert("users", {
      authUserId: args.authUserId,
      email: args.email,
      name: args.name,
      image: args.image,
      subscriptionStatus: "free",
      messageCount: 0,
      messageResetDate: resetDate,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update personal context (from onboarding)
export const updatePersonalContext = mutation({
  args: {
    userId: v.id("users"),
    personalContext: personalContextValidator,
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    await ctx.db.patch(args.userId, {
      personalContext: args.personalContext,
      updatedAt: Date.now(),
    });
  },
});

// Get user's personal context
export const getContext = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<Doc<"users">["personalContext"] | null> => {
    const user = await ctx.db.get(args.userId);
    return user?.personalContext ?? null;
  },
});

// Check if user can send messages (based on subscription and limits)
export const canSendMessage = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    canSend: boolean;
    remainingMessages: number;
    isLimited: boolean;
  }> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      return { canSend: false, remainingMessages: 0, isLimited: true };
    }

    // Premium/Pro users have unlimited messages
    if (user.subscriptionStatus !== "free") {
      return { canSend: true, remainingMessages: -1, isLimited: false };
    }

    // Check if we need to reset the message count
    const now = Date.now();
    if (now >= user.messageResetDate) {
      // Message count will be reset on next send
      return {
        canSend: true,
        remainingMessages: FREE_MESSAGE_LIMIT,
        isLimited: true,
      };
    }

    const remaining = FREE_MESSAGE_LIMIT - user.messageCount;
    return {
      canSend: remaining > 0,
      remainingMessages: Math.max(0, remaining),
      isLimited: true,
    };
  },
});

// Increment message count (called after sending a message)
export const incrementMessageCount = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const now = Date.now();
    let newCount = user.messageCount + 1;
    let resetDate = user.messageResetDate;

    // Reset count if past reset date
    if (now >= user.messageResetDate) {
      newCount = 1;
      resetDate = getNextMonthStart();
    }

    await ctx.db.patch(args.userId, {
      messageCount: newCount,
      messageResetDate: resetDate,
      updatedAt: now,
    });
  },
});

// Update subscription status
export const updateSubscription = mutation({
  args: {
    userId: v.id("users"),
    subscriptionStatus: v.union(
      v.literal("free"),
      v.literal("premium"),
      v.literal("pro")
    ),
    revenueCatUserId: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const updates: Partial<Doc<"users">> = {
      subscriptionStatus: args.subscriptionStatus,
      updatedAt: Date.now(),
    };

    if (args.revenueCatUserId) {
      updates.revenueCatUserId = args.revenueCatUserId;
    }

    await ctx.db.patch(args.userId, updates);
  },
});

// Update user profile (name, email)
export const updateProfile = mutation({
  args: {
    userId: v.id("users"),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const updates: Partial<Doc<"users">> = {
      updatedAt: Date.now(),
    };

    if (args.name !== undefined) updates.name = args.name;
    if (args.email !== undefined) updates.email = args.email;

    await ctx.db.patch(args.userId, updates);
  },
});

// Clear personal context (privacy feature)
export const clearContext = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    await ctx.db.patch(args.userId, {
      personalContext: undefined,
      updatedAt: Date.now(),
    });
  },
});

// Update current user's name (for onboarding)
export const updateCurrentUserName = mutation({
  args: {
    name: v.string(),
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

    await ctx.db.patch(user._id, {
      name: args.name,
      updatedAt: Date.now(),
    });
  },
});

// Mark onboarding as completed and save personal context
export const completeOnboarding = mutation({
  args: {
    role: v.optional(v.string()),
    values: v.optional(v.array(v.string())),
    goals: v.optional(v.string()), // Single text input, will be parsed into array
    communicationStyle: v.optional(
      v.union(
        v.literal("direct"),
        v.literal("encouraging"),
        v.literal("socratic"),
        v.literal("analytical")
      )
    ),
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

    // Build updates object
    const updates: Partial<Doc<"users">> = {
      onboardingCompleted: true,
      updatedAt: Date.now(),
    };

    // Save personal context if provided
    if (args.role || args.values || args.goals || args.communicationStyle) {
      // Parse goals string into array (split by newlines or commas)
      const goalsArray = args.goals
        ? args.goals
            .split(/[,\n]+/)
            .map((g) => g.trim())
            .filter((g) => g.length > 0)
        : [];

      updates.personalContext = {
        role: args.role || "",
        values: args.values || [],
        goals: goalsArray,
        communicationStyle: args.communicationStyle || "encouraging",
      };
    }

    await ctx.db.patch(user._id, updates);
  },
});

// Helper: Get timestamp for first of next month
function getNextMonthStart(): number {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return nextMonth.getTime();
}

// Helper: Get today's date string (YYYY-MM-DD) in user's context
function getTodayDateString(): string {
  const now = new Date();
  return now.toISOString().split("T")[0];
}

// Helper: Get yesterday's date string (YYYY-MM-DD)
function getYesterdayDateString(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  return now.toISOString().split("T")[0];
}

// Get user's coaching streak info
export const getStreak = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    currentStreak: number;
    longestStreak: number;
    isActiveToday: boolean;
  }> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      return { currentStreak: 0, longestStreak: 0, isActiveToday: false };
    }

    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();
    const lastActive = user.lastActiveDate;

    // Check if streak is still valid (active today or yesterday)
    let currentStreak = user.currentStreak || 0;
    const isActiveToday = lastActive === today;

    // If last active was before yesterday, streak is broken
    if (lastActive && lastActive !== today && lastActive !== yesterday) {
      currentStreak = 0;
    }

    return {
      currentStreak,
      longestStreak: user.longestStreak || 0,
      isActiveToday,
    };
  },
});

// Update user's streak (called after each coaching session)
export const updateStreak = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<{ currentStreak: number; longestStreak: number }> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();
    const lastActive = user.lastActiveDate;

    let currentStreak = user.currentStreak || 0;
    let longestStreak = user.longestStreak || 0;

    // Already active today, no need to update streak
    if (lastActive === today) {
      return { currentStreak, longestStreak };
    }

    // Calculate new streak
    if (lastActive === yesterday) {
      // Continuing streak from yesterday
      currentStreak += 1;
    } else {
      // Starting new streak
      currentStreak = 1;
    }

    // Update longest streak if current exceeds it
    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    await ctx.db.patch(args.userId, {
      currentStreak,
      longestStreak,
      lastActiveDate: today,
      updatedAt: Date.now(),
    });

    return { currentStreak, longestStreak };
  },
});

// ============================================
// Internal functions (for use by actions)
// ============================================

// Internal: Get user by ID
export const internalGet = internalQuery({
  args: {
    id: v.id("users"),
  },
  handler: async (ctx, args): Promise<Doc<"users"> | null> => {
    return await ctx.db.get(args.id);
  },
});

// Internal: Check if user can send messages
export const internalCanSendMessage = internalQuery({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    canSend: boolean;
    remainingMessages: number;
    isLimited: boolean;
  }> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      return { canSend: false, remainingMessages: 0, isLimited: true };
    }

    if (user.subscriptionStatus !== "free") {
      return { canSend: true, remainingMessages: -1, isLimited: false };
    }

    const now = Date.now();
    if (now >= user.messageResetDate) {
      return {
        canSend: true,
        remainingMessages: FREE_MESSAGE_LIMIT,
        isLimited: true,
      };
    }

    const remaining = FREE_MESSAGE_LIMIT - user.messageCount;
    return {
      canSend: remaining > 0,
      remainingMessages: Math.max(0, remaining),
      isLimited: true,
    };
  },
});

// Internal: Increment message count
export const internalIncrementMessageCount = internalMutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const now = Date.now();
    let newCount = user.messageCount + 1;
    let resetDate = user.messageResetDate;

    if (now >= user.messageResetDate) {
      newCount = 1;
      resetDate = getNextMonthStart();
    }

    await ctx.db.patch(args.userId, {
      messageCount: newCount,
      messageResetDate: resetDate,
      updatedAt: now,
    });
  },
});

// Internal: Update user's streak (called after coaching sessions)
export const internalUpdateStreak = internalMutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<{ currentStreak: number; longestStreak: number }> => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();
    const lastActive = user.lastActiveDate;

    let currentStreak = user.currentStreak || 0;
    let longestStreak = user.longestStreak || 0;

    // Already active today, no need to update streak
    if (lastActive === today) {
      return { currentStreak, longestStreak };
    }

    // Calculate new streak
    if (lastActive === yesterday) {
      // Continuing streak from yesterday
      currentStreak += 1;
    } else {
      // Starting new streak
      currentStreak = 1;
    }

    // Update longest streak if current exceeds it
    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    await ctx.db.patch(args.userId, {
      currentStreak,
      longestStreak,
      lastActiveDate: today,
      updatedAt: Date.now(),
    });

    return { currentStreak, longestStreak };
  },
});
