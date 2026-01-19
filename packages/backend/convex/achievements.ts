import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// ACHIEVEMENT DEFINITIONS
// ============================================

export const ACHIEVEMENT_TYPES = {
  // First actions
  first_habit: {
    name: "First Step",
    description: "Created your first habit",
    icon: "star",
    color: "#f59e0b",
  },
  first_completion: {
    name: "Getting Started",
    description: "Completed a habit for the first time",
    icon: "checkmark-circle",
    color: "#10b981",
  },

  // Streak milestones
  streak_3: {
    name: "Hat Trick",
    description: "Achieved a 3-day streak",
    icon: "flame",
    color: "#f97316",
  },
  streak_7: {
    name: "Week Warrior",
    description: "Achieved a 7-day streak",
    icon: "flame",
    color: "#ef4444",
  },
  streak_14: {
    name: "Fortnight Fighter",
    description: "Achieved a 14-day streak",
    icon: "flame",
    color: "#dc2626",
  },
  streak_30: {
    name: "Monthly Master",
    description: "Achieved a 30-day streak",
    icon: "flame",
    color: "#b91c1c",
  },
  streak_60: {
    name: "Two Month Titan",
    description: "Achieved a 60-day streak",
    icon: "flame",
    color: "#991b1b",
  },
  streak_100: {
    name: "Century Champion",
    description: "Achieved a 100-day streak",
    icon: "trophy",
    color: "#fbbf24",
  },
  streak_365: {
    name: "Year of Dedication",
    description: "Achieved a 365-day streak",
    icon: "trophy",
    color: "#f59e0b",
  },

  // Perfect days
  perfect_day: {
    name: "Perfect Day",
    description: "Completed all habits in a single day",
    icon: "sunny",
    color: "#facc15",
  },
  perfect_week: {
    name: "Perfect Week",
    description: "Completed all habits for 7 consecutive days",
    icon: "ribbon",
    color: "#8b5cf6",
  },
  perfect_month: {
    name: "Perfect Month",
    description: "Completed all habits for 30 consecutive days",
    icon: "medal",
    color: "#ec4899",
  },

  // Quantity achievements
  habits_5: {
    name: "Getting Serious",
    description: "Created 5 active habits",
    icon: "list",
    color: "#3b82f6",
  },
  habits_10: {
    name: "Habit Builder",
    description: "Created 10 active habits",
    icon: "list",
    color: "#6366f1",
  },
  habits_25: {
    name: "Habit Master",
    description: "Created 25 active habits",
    icon: "list",
    color: "#8b5cf6",
  },

  // Category achievements
  category_master_activity: {
    name: "Active Lifestyle",
    description: "Have 5 activity habits",
    icon: "fitness",
    color: "#10b981",
  },
  category_master_health: {
    name: "Health Conscious",
    description: "Have 5 health habits",
    icon: "heart",
    color: "#ef4444",
  },
  category_master_mental: {
    name: "Mind Master",
    description: "Have 5 mental wellbeing habits",
    icon: "leaf",
    color: "#8b5cf6",
  },
  category_master_productivity: {
    name: "Productivity Pro",
    description: "Have 5 productivity habits",
    icon: "flash",
    color: "#3b82f6",
  },

  // Time-based
  early_bird: {
    name: "Early Bird",
    description: "Completed a habit before 6 AM",
    icon: "sunny",
    color: "#f97316",
  },
  night_owl: {
    name: "Night Owl",
    description: "Completed all daily habits after 10 PM",
    icon: "moon",
    color: "#6366f1",
  },

  // Bad habit breaking
  clean_week: {
    name: "Clean Week",
    description: "Avoided a bad habit for 7 days",
    icon: "shield-checkmark",
    color: "#10b981",
  },
  clean_month: {
    name: "Clean Month",
    description: "Avoided a bad habit for 30 days",
    icon: "shield",
    color: "#059669",
  },

  // Comeback
  comeback: {
    name: "Comeback Kid",
    description: "Resumed habits after missing 7+ days",
    icon: "refresh",
    color: "#06b6d4",
  },
} as const;

export type AchievementType = keyof typeof ACHIEVEMENT_TYPES;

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

// Get all achievements for current user
export const list = query({
  args: {},
  handler: async (ctx): Promise<(Doc<"achievements"> & { details: typeof ACHIEVEMENT_TYPES[AchievementType] })[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const achievements = await ctx.db
      .query("achievements")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    return achievements.map((a) => ({
      ...a,
      details: ACHIEVEMENT_TYPES[a.type as AchievementType] || {
        name: a.type,
        description: "Achievement unlocked",
        icon: "star",
        color: "#f59e0b",
      },
    }));
  },
});

// Get achievements for a specific habit
export const getForHabit = query({
  args: { habitId: v.id("routines") },
  handler: async (ctx, args): Promise<Doc<"achievements">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("achievements")
      .withIndex("by_user_habit", (q) =>
        q.eq("userId", user._id).eq("habitId", args.habitId)
      )
      .collect();
  },
});

// Check if user has a specific achievement
export const hasAchievement = query({
  args: { type: v.string() },
  handler: async (ctx, args): Promise<boolean> => {
    const user = await getCurrentUser(ctx);
    if (!user) return false;

    const existing = await ctx.db
      .query("achievements")
      .withIndex("by_user_type", (q) =>
        q.eq("userId", user._id).eq("type", args.type)
      )
      .first();

    return !!existing;
  },
});

// Get unnotified achievements
export const getUnnotified = query({
  args: {},
  handler: async (ctx): Promise<Doc<"achievements">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const achievements = await ctx.db
      .query("achievements")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    return achievements.filter((a) => !a.notified);
  },
});

// Get all available achievements (for display)
export const getAllTypes = query({
  args: {},
  handler: async (): Promise<{ type: string; details: typeof ACHIEVEMENT_TYPES[AchievementType] }[]> => {
    return Object.entries(ACHIEVEMENT_TYPES).map(([type, details]) => ({
      type,
      details,
    }));
  },
});

// ============================================
// MUTATIONS
// ============================================

// Unlock an achievement
export const unlock = mutation({
  args: {
    type: v.string(),
    habitId: v.optional(v.id("routines")),
    data: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"achievements"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Check if already unlocked
    const existing = await ctx.db
      .query("achievements")
      .withIndex("by_user_type", (q) =>
        q.eq("userId", user._id).eq("type", args.type)
      )
      .first();

    if (existing) {
      return null; // Already have this achievement
    }

    return await ctx.db.insert("achievements", {
      userId: user._id,
      type: args.type,
      habitId: args.habitId,
      unlockedAt: Date.now(),
      data: args.data,
      notified: false,
    });
  },
});

// Mark achievements as notified
export const markNotified = mutation({
  args: {
    achievementIds: v.array(v.id("achievements")),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    for (const id of args.achievementIds) {
      const achievement = await ctx.db.get(id);
      if (achievement && achievement.userId === user._id) {
        await ctx.db.patch(id, { notified: true });
      }
    }
  },
});

// Check and unlock achievements based on current state
export const checkAndUnlock = mutation({
  args: {},
  handler: async (ctx): Promise<string[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const unlockedAchievements: string[] = [];

    // Get user's habits and logs
    const habits = await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const activeHabits = habits.filter((h) => !h.archivedAt && h.isActive);
    const nonRoutineHabits = activeHabits.filter(
      (h) => h.habitType && h.habitType !== "routine"
    );

    // Helper to check and unlock
    const tryUnlock = async (type: string, habitId?: Id<"routines">) => {
      const existing = await ctx.db
        .query("achievements")
        .withIndex("by_user_type", (q) =>
          q.eq("userId", user._id).eq("type", type)
        )
        .first();

      if (!existing) {
        await ctx.db.insert("achievements", {
          userId: user._id,
          type,
          habitId,
          unlockedAt: Date.now(),
          notified: false,
        });
        unlockedAchievements.push(type);
      }
    };

    // Check first_habit
    if (nonRoutineHabits.length >= 1) {
      await tryUnlock("first_habit");
    }

    // Check habits_5, habits_10, habits_25
    if (nonRoutineHabits.length >= 5) {
      await tryUnlock("habits_5");
    }
    if (nonRoutineHabits.length >= 10) {
      await tryUnlock("habits_10");
    }
    if (nonRoutineHabits.length >= 25) {
      await tryUnlock("habits_25");
    }

    // Check streak achievements for each habit
    for (const habit of nonRoutineHabits) {
      const streak = habit.currentStreak || 0;

      if (streak >= 3) await tryUnlock("streak_3", habit._id);
      if (streak >= 7) await tryUnlock("streak_7", habit._id);
      if (streak >= 14) await tryUnlock("streak_14", habit._id);
      if (streak >= 30) await tryUnlock("streak_30", habit._id);
      if (streak >= 60) await tryUnlock("streak_60", habit._id);
      if (streak >= 100) await tryUnlock("streak_100", habit._id);
      if (streak >= 365) await tryUnlock("streak_365", habit._id);

      // Check bad habit achievements
      if (habit.habitType === "bad") {
        if (streak >= 7) await tryUnlock("clean_week", habit._id);
        if (streak >= 30) await tryUnlock("clean_month", habit._id);
      }
    }

    // Check category achievements
    const categoryCounts = new Map<string, number>();
    for (const habit of nonRoutineHabits) {
      const cat = habit.category || "other";
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    }

    if ((categoryCounts.get("activity") || 0) >= 5) {
      await tryUnlock("category_master_activity");
    }
    if ((categoryCounts.get("health") || 0) >= 5) {
      await tryUnlock("category_master_health");
    }
    if ((categoryCounts.get("mental") || 0) >= 5) {
      await tryUnlock("category_master_mental");
    }
    if ((categoryCounts.get("productivity") || 0) >= 5) {
      await tryUnlock("category_master_productivity");
    }

    return unlockedAchievements;
  },
});

// Internal: Check achievements after habit completion
export const internalCheckAfterCompletion = internalMutation({
  args: {
    userId: v.id("users"),
    habitId: v.id("routines"),
  },
  handler: async (ctx, args): Promise<void> => {
    const habit = await ctx.db.get(args.habitId);
    if (!habit) return;

    // Check first completion
    const existingFirstCompletion = await ctx.db
      .query("achievements")
      .withIndex("by_user_type", (q) =>
        q.eq("userId", args.userId).eq("type", "first_completion")
      )
      .first();

    if (!existingFirstCompletion) {
      await ctx.db.insert("achievements", {
        userId: args.userId,
        type: "first_completion",
        habitId: args.habitId,
        unlockedAt: Date.now(),
        notified: false,
      });
    }

    // Check streak milestones
    const streak = habit.currentStreak || 0;
    const streakMilestones = [3, 7, 14, 30, 60, 100, 365];

    for (const milestone of streakMilestones) {
      if (streak >= milestone) {
        const type = `streak_${milestone}`;
        const existing = await ctx.db
          .query("achievements")
          .withIndex("by_user_type", (q) =>
            q.eq("userId", args.userId).eq("type", type)
          )
          .first();

        if (!existing) {
          await ctx.db.insert("achievements", {
            userId: args.userId,
            type,
            habitId: args.habitId,
            unlockedAt: Date.now(),
            notified: false,
          });
        }
      }
    }

    // Check early bird (before 6 AM)
    const now = new Date();
    if (now.getHours() < 6) {
      const existing = await ctx.db
        .query("achievements")
        .withIndex("by_user_type", (q) =>
          q.eq("userId", args.userId).eq("type", "early_bird")
        )
        .first();

      if (!existing) {
        await ctx.db.insert("achievements", {
          userId: args.userId,
          type: "early_bird",
          habitId: args.habitId,
          unlockedAt: Date.now(),
          notified: false,
        });
      }
    }
  },
});
