import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// TYPES
// ============================================

interface ScheduledItem {
  id: string;
  time: string;
  type: "routine" | "workout" | "meal" | "event" | "reminder";
  title: string;
  description?: string;
  routineId?: Id<"routines">;
  workoutId?: Id<"workouts">;
  completed: boolean;
  skipped: boolean;
}

interface Weather {
  temp: number;
  condition: string;
  icon: string;
  humidity?: number;
}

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

// Get today's plan
export const getToday = query({
  args: {},
  handler: async (ctx): Promise<Doc<"dailyPlans"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];

    return await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();
  },
});

// Get plan for a specific date
export const getForDate = query({
  args: { date: v.string() },
  handler: async (ctx, args): Promise<Doc<"dailyPlans"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    return await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", args.date))
      .first();
  },
});

// Get current action (the next thing to do)
export const getCurrentAction = query({
  args: {},
  handler: async (ctx): Promise<ScheduledItem | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan || plan.scheduledItems.length === 0) return null;

    // Find the next incomplete item
    const currentItem = plan.scheduledItems.find(
      (item) => !item.completed && !item.skipped
    );

    return currentItem ?? null;
  },
});

// Get progress for today
export const getTodayProgress = query({
  args: {},
  handler: async (ctx): Promise<{
    total: number;
    completed: number;
    skipped: number;
    percentage: number;
  }> => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return { total: 0, completed: 0, skipped: 0, percentage: 0 };
    }

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) {
      return { total: 0, completed: 0, skipped: 0, percentage: 0 };
    }

    const total = plan.scheduledItems.length;
    const completed = plan.scheduledItems.filter((i) => i.completed).length;
    const skipped = plan.scheduledItems.filter((i) => i.skipped).length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, skipped, percentage };
  },
});

// ============================================
// MUTATIONS
// ============================================

// Generate today's plan from routines
export const generateForToday = mutation({
  args: {
    weather: v.optional(
      v.object({
        temp: v.number(),
        condition: v.string(),
        icon: v.string(),
        humidity: v.optional(v.number()),
      })
    ),
  },
  handler: async (ctx, args): Promise<Id<"dailyPlans">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date();
    const dateString = today.toISOString().split("T")[0];
    const dayOfWeek = today.getDay();

    // Check if plan already exists
    const existing = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", dateString))
      .first();

    if (existing) {
      // Update weather if provided
      if (args.weather) {
        await ctx.db.patch(existing._id, {
          weather: args.weather,
          updatedAt: Date.now(),
        });
      }
      return existing._id;
    }

    // Get active routines for today
    const activeRoutines = await ctx.db
      .query("routines")
      .withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
      .collect();

    const todaysRoutines = activeRoutines.filter((r) =>
      r.scheduleDays.includes(dayOfWeek)
    );

    // Build scheduled items
    const scheduledItems: ScheduledItem[] = [];

    for (const routine of todaysRoutines) {
      scheduledItems.push({
        id: `routine-${routine._id}`,
        time: routine.scheduledTime,
        type: "routine",
        title: routine.name,
        description: routine.description,
        routineId: routine._id,
        completed: false,
        skipped: false,
      });
    }

    // Get user preferences for meal times
    const preferences = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    // Add default meal reminders
    const mealTimes = [
      { id: "meal-breakfast", time: "08:00", title: "Breakfast" },
      { id: "meal-lunch", time: "12:30", title: "Lunch" },
      { id: "meal-dinner", time: "19:00", title: "Dinner" },
    ];

    for (const meal of mealTimes) {
      scheduledItems.push({
        id: meal.id,
        time: meal.time,
        type: "meal",
        title: meal.title,
        completed: false,
        skipped: false,
      });
    }

    // Sort by time
    scheduledItems.sort((a, b) => a.time.localeCompare(b.time));

    // Create the plan
    const now = Date.now();
    return await ctx.db.insert("dailyPlans", {
      userId: user._id,
      date: dateString,
      briefingDelivered: false,
      weather: args.weather,
      scheduledItems,
      currentItemIndex: 0,
      itemsCompleted: 0,
      itemsSkipped: 0,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Complete an item
export const completeItem = mutation({
  args: {
    itemId: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    // Find and update the item
    const updatedItems = plan.scheduledItems.map((item) => {
      if (item.id === args.itemId) {
        return { ...item, completed: true };
      }
      return item;
    });

    // Find next incomplete item index
    const nextIndex = updatedItems.findIndex(
      (item) => !item.completed && !item.skipped
    );

    await ctx.db.patch(plan._id, {
      scheduledItems: updatedItems,
      itemsCompleted: plan.itemsCompleted + 1,
      currentItemIndex: nextIndex >= 0 ? nextIndex : updatedItems.length,
      updatedAt: Date.now(),
    });
  },
});

// Skip an item
export const skipItem = mutation({
  args: {
    itemId: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    // Find and update the item
    const updatedItems = plan.scheduledItems.map((item) => {
      if (item.id === args.itemId) {
        return { ...item, skipped: true };
      }
      return item;
    });

    // Find next incomplete item index
    const nextIndex = updatedItems.findIndex(
      (item) => !item.completed && !item.skipped
    );

    await ctx.db.patch(plan._id, {
      scheduledItems: updatedItems,
      itemsSkipped: plan.itemsSkipped + 1,
      currentItemIndex: nextIndex >= 0 ? nextIndex : updatedItems.length,
      updatedAt: Date.now(),
    });
  },
});

// Update weather for today's plan
export const updateWeather = mutation({
  args: {
    weather: v.object({
      temp: v.number(),
      condition: v.string(),
      icon: v.string(),
      humidity: v.optional(v.number()),
    }),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    await ctx.db.patch(plan._id, {
      weather: args.weather,
      updatedAt: Date.now(),
    });
  },
});

// Mark briefing as delivered
export const markBriefingDelivered = mutation({
  args: {
    message: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    await ctx.db.patch(plan._id, {
      briefingDelivered: true,
      briefingMessage: args.message,
      updatedAt: Date.now(),
    });
  },
});

// Add a custom item to today's plan
export const addItem = mutation({
  args: {
    time: v.string(),
    type: v.union(
      v.literal("routine"),
      v.literal("workout"),
      v.literal("meal"),
      v.literal("event"),
      v.literal("reminder")
    ),
    title: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    const newItem: ScheduledItem = {
      id: `custom-${Date.now()}`,
      time: args.time,
      type: args.type,
      title: args.title,
      description: args.description,
      completed: false,
      skipped: false,
    };

    // Add and re-sort
    const updatedItems = [...plan.scheduledItems, newItem].sort((a, b) =>
      a.time.localeCompare(b.time)
    );

    await ctx.db.patch(plan._id, {
      scheduledItems: updatedItems,
      updatedAt: Date.now(),
    });
  },
});

// Remove an item from today's plan
export const removeItem = mutation({
  args: {
    itemId: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date().toISOString().split("T")[0];
    const plan = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", today))
      .first();

    if (!plan) throw new Error("No plan for today");

    const updatedItems = plan.scheduledItems.filter(
      (item) => item.id !== args.itemId
    );

    await ctx.db.patch(plan._id, {
      scheduledItems: updatedItems,
      updatedAt: Date.now(),
    });
  },
});
