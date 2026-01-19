import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// VALIDATORS
// ============================================

const routineStepValidator = v.object({
  id: v.string(),
  name: v.string(),
  description: v.optional(v.string()),
  icon: v.optional(v.string()),
  type: v.union(
    v.literal("checkbox"),
    v.literal("timer"),
    v.literal("workout"),
    v.literal("meal"),
    v.literal("reminder")
  ),
  durationMinutes: v.optional(v.number()),
  workoutId: v.optional(v.id("workouts")),
});

const scheduleTypeValidator = v.union(
  v.literal("daily"),
  v.literal("weekdays"),
  v.literal("weekends"),
  v.literal("custom")
);

const habitTypeValidator = v.union(
  v.literal("routine"),
  v.literal("good"),
  v.literal("bad"),
  v.literal("track"),
  v.literal("todo")
);

const habitCategoryValidator = v.union(
  v.literal("activity"),
  v.literal("health"),
  v.literal("body"),
  v.literal("sleep"),
  v.literal("mental"),
  v.literal("nutrition"),
  v.literal("productivity"),
  v.literal("social"),
  v.literal("other")
);

// ============================================
// HELPER: Get or create current user
// ============================================

async function getOrCreateCurrentUser(ctx: any): Promise<Doc<"users"> | null> {
  const authUser = await authComponent.safeGetAuthUser(ctx);
  if (!authUser) return null;

  const authUserId = authUser._id as unknown as string;
  
  // Check if user exists
  const existingUser = await ctx.db
    .query("users")
    .withIndex("by_auth_user_id", (q: any) => q.eq("authUserId", authUserId))
    .first();

  if (existingUser) {
    return existingUser;
  }

  // Create user if doesn't exist
  const now = Date.now();
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1, 1);
  nextMonth.setHours(0, 0, 0, 0);
  const resetDate = nextMonth.getTime();

  const hasRealName = authUser.name && authUser.name.length > 0;

  const userId = await ctx.db.insert("users", {
    authUserId: authUserId,
    email: authUser.email,
    name: hasRealName ? authUser.name : undefined,
    image: authUser.image || undefined,
    subscriptionStatus: "free",
    messageCount: 0,
    messageResetDate: resetDate,
    createdAt: now,
    updatedAt: now,
  });

  return await ctx.db.get(userId);
}

// Read-only helper (doesn't create user)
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

// Get all routines for current user
export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
  },
});

// Get active routines for current user
export const listActive = query({
  args: {},
  handler: async (ctx): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("routines")
      .withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
      .collect();
  },
});

// Get routines scheduled for today
export const getForToday = query({
  args: {},
  handler: async (ctx): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const today = new Date().getDay(); // 0 = Sunday

    const activeRoutines = await ctx.db
      .query("routines")
      .withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
      .collect();

    return activeRoutines.filter((routine) => 
      routine.scheduleDays.includes(today)
    );
  },
});

// Get single routine by ID
export const get = query({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<Doc<"routines"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const routine = await ctx.db.get(args.id);
    if (!routine || routine.userId !== user._id) return null;

    return routine;
  },
});

// ============================================
// MUTATIONS
// ============================================

// Create a new routine
export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.string(),
    scheduleType: scheduleTypeValidator,
    scheduleDays: v.array(v.number()),
    scheduledTime: v.string(),
    steps: v.array(routineStepValidator),
  },
  handler: async (ctx, args): Promise<Id<"routines">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const now = Date.now();
    return await ctx.db.insert("routines", {
      userId: user._id,
      name: args.name,
      description: args.description,
      icon: args.icon,
      scheduleType: args.scheduleType,
      scheduleDays: args.scheduleDays,
      scheduledTime: args.scheduledTime,
      steps: args.steps,
      isActive: true,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update a routine
export const update = mutation({
  args: {
    id: v.id("routines"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    scheduleType: v.optional(scheduleTypeValidator),
    scheduleDays: v.optional(v.array(v.number())),
    scheduledTime: v.optional(v.string()),
    steps: v.optional(v.array(routineStepValidator)),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const routine = await ctx.db.get(args.id);
    if (!routine || routine.userId !== user._id) {
      throw new Error("Routine not found");
    }

    const updates: Partial<Doc<"routines">> = { updatedAt: Date.now() };

    if (args.name !== undefined) updates.name = args.name;
    if (args.description !== undefined) updates.description = args.description;
    if (args.icon !== undefined) updates.icon = args.icon;
    if (args.scheduleType !== undefined) updates.scheduleType = args.scheduleType;
    if (args.scheduleDays !== undefined) updates.scheduleDays = args.scheduleDays;
    if (args.scheduledTime !== undefined) updates.scheduledTime = args.scheduledTime;
    if (args.steps !== undefined) updates.steps = args.steps;
    if (args.isActive !== undefined) updates.isActive = args.isActive;

    await ctx.db.patch(args.id, updates);
  },
});

// Delete a routine
export const remove = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const routine = await ctx.db.get(args.id);
    if (!routine || routine.userId !== user._id) {
      throw new Error("Routine not found");
    }

    await ctx.db.delete(args.id);
  },
});

// Toggle routine active status
export const toggleActive = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const routine = await ctx.db.get(args.id);
    if (!routine || routine.userId !== user._id) {
      throw new Error("Routine not found");
    }

    await ctx.db.patch(args.id, {
      isActive: !routine.isActive,
      updatedAt: Date.now(),
    });
  },
});

// ============================================
// SEED DEFAULT ROUTINES
// ============================================

// Seed default routines for a new user (called after onboarding)
export const seedDefaults = mutation({
  args: {
    wakeTime: v.optional(v.string()),
    workoutTime: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    // Use getOrCreate to ensure user exists (handles race condition with auth)
    const user = await getOrCreateCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Check if user already has routines
    const existingRoutines = await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existingRoutines) {
      return; // Already has routines, don't seed
    }

    const now = Date.now();
    const wakeTime = args.wakeTime ?? "06:00";

    // Calculate workout time (2 hours after wake)
    const workoutTime = args.workoutTime ?? calculateTimeOffset(wakeTime, 2);
    
    // Calculate evening time (14 hours after wake, or 8pm)
    const eveningTime = calculateTimeOffset(wakeTime, 14);

    // 1. Morning Routine
    await ctx.db.insert("routines", {
      userId: user._id,
      name: "Morning Routine",
      description: "Start your day right",
      icon: "sunrise",
      scheduleType: "daily",
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      scheduledTime: wakeTime,
      steps: [
        {
          id: "morning-1",
          name: "Hydrate",
          description: "Drink a full glass of water",
          icon: "droplet",
          type: "checkbox",
        },
        {
          id: "morning-2",
          name: "Stretch",
          description: "5 minutes of light stretching",
          icon: "activity",
          type: "timer",
          durationMinutes: 5,
        },
        {
          id: "morning-3",
          name: "Meditate",
          description: "10 minutes of mindfulness",
          icon: "wind",
          type: "timer",
          durationMinutes: 10,
        },
        {
          id: "morning-4",
          name: "Review Today",
          description: "Check your plan for today",
          icon: "calendar",
          type: "checkbox",
        },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });

    // 2. Workout Routine (weekdays)
    await ctx.db.insert("routines", {
      userId: user._id,
      name: "Workout",
      description: "Daily exercise",
      icon: "dumbbell",
      scheduleType: "weekdays",
      scheduleDays: [1, 2, 3, 4, 5], // Mon-Fri
      scheduledTime: workoutTime,
      steps: [
        {
          id: "workout-1",
          name: "Warm Up",
          description: "5 minutes of light cardio",
          icon: "flame",
          type: "timer",
          durationMinutes: 5,
        },
        {
          id: "workout-2",
          name: "Main Workout",
          description: "Complete your workout",
          icon: "target",
          type: "workout",
        },
        {
          id: "workout-3",
          name: "Cool Down",
          description: "5 minutes of stretching",
          icon: "wind",
          type: "timer",
          durationMinutes: 5,
        },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });

    // 3. Evening Routine
    await ctx.db.insert("routines", {
      userId: user._id,
      name: "Evening Routine",
      description: "Wind down for sleep",
      icon: "moon",
      scheduleType: "daily",
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      scheduledTime: eveningTime,
      steps: [
        {
          id: "evening-1",
          name: "Review Day",
          description: "What went well? What could improve?",
          icon: "book",
          type: "checkbox",
        },
        {
          id: "evening-2",
          name: "Plan Tomorrow",
          description: "Set your top 3 priorities",
          icon: "list",
          type: "checkbox",
        },
        {
          id: "evening-3",
          name: "No Screens",
          description: "Put devices away 30min before bed",
          icon: "smartphone",
          type: "reminder",
        },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Internal: Seed routines for a specific user (used by onboarding)
export const internalSeedDefaults = internalMutation({
  args: {
    userId: v.id("users"),
    wakeTime: v.optional(v.string()),
    workoutTime: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    // Check if user already has routines
    const existingRoutines = await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (existingRoutines) {
      return;
    }

    const now = Date.now();
    const wakeTime = args.wakeTime ?? "06:00";
    const workoutTime = args.workoutTime ?? calculateTimeOffset(wakeTime, 2);
    const eveningTime = calculateTimeOffset(wakeTime, 14);

    // Same default routines as above
    await ctx.db.insert("routines", {
      userId: args.userId,
      name: "Morning Routine",
      description: "Start your day right",
      icon: "sunrise",
      scheduleType: "daily",
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      scheduledTime: wakeTime,
      steps: [
        { id: "morning-1", name: "Hydrate", description: "Drink a full glass of water", icon: "droplet", type: "checkbox" },
        { id: "morning-2", name: "Stretch", description: "5 minutes of light stretching", icon: "activity", type: "timer", durationMinutes: 5 },
        { id: "morning-3", name: "Meditate", description: "10 minutes of mindfulness", icon: "wind", type: "timer", durationMinutes: 10 },
        { id: "morning-4", name: "Review Today", description: "Check your plan for today", icon: "calendar", type: "checkbox" },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("routines", {
      userId: args.userId,
      name: "Workout",
      description: "Daily exercise",
      icon: "dumbbell",
      scheduleType: "weekdays",
      scheduleDays: [1, 2, 3, 4, 5],
      scheduledTime: workoutTime,
      steps: [
        { id: "workout-1", name: "Warm Up", description: "5 minutes of light cardio", icon: "flame", type: "timer", durationMinutes: 5 },
        { id: "workout-2", name: "Main Workout", description: "Complete your workout", icon: "target", type: "workout" },
        { id: "workout-3", name: "Cool Down", description: "5 minutes of stretching", icon: "wind", type: "timer", durationMinutes: 5 },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("routines", {
      userId: args.userId,
      name: "Evening Routine",
      description: "Wind down for sleep",
      icon: "moon",
      scheduleType: "daily",
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      scheduledTime: eveningTime,
      steps: [
        { id: "evening-1", name: "Review Day", description: "What went well? What could improve?", icon: "book", type: "checkbox" },
        { id: "evening-2", name: "Plan Tomorrow", description: "Set your top 3 priorities", icon: "list", type: "checkbox" },
        { id: "evening-3", name: "No Screens", description: "Put devices away 30min before bed", icon: "smartphone", type: "reminder" },
      ],
      isActive: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// ============================================
// HELPERS
// ============================================

function calculateTimeOffset(baseTime: string, hoursToAdd: number): string {
  const [hours, minutes] = baseTime.split(":").map(Number);
  const newHours = (hours + hoursToAdd) % 24;
  return `${newHours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

// ============================================
// HABIT-SPECIFIC QUERIES
// ============================================

// Get all habits (non-routine items) for current user
export const listHabits = query({
  args: {
    includeArchived: v.optional(v.boolean()),
    category: v.optional(habitCategoryValidator),
    habitType: v.optional(habitTypeValidator),
  },
  handler: async (ctx, args): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    let habits = await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    // Filter out traditional routines (those without habitType or habitType === "routine")
    habits = habits.filter((h) => h.habitType && h.habitType !== "routine");

    // Filter by archived status
    if (!args.includeArchived) {
      habits = habits.filter((h) => !h.archivedAt);
    }

    // Filter by category
    if (args.category) {
      habits = habits.filter((h) => h.category === args.category);
    }

    // Filter by habit type
    if (args.habitType) {
      habits = habits.filter((h) => h.habitType === args.habitType);
    }

    return habits;
  },
});

// Get habits scheduled for today
export const getHabitsForToday = query({
  args: {},
  handler: async (ctx): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const today = new Date().getDay();
    const todayStr = new Date().toISOString().split("T")[0];

    const habits = await ctx.db
      .query("routines")
      .withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
      .collect();

    return habits.filter((habit) => {
      // Skip archived
      if (habit.archivedAt) return false;

      // Check if scheduled for today
      if (!habit.scheduleDays.includes(today)) return false;

      // Check start/end dates
      if (habit.startDate && todayStr < habit.startDate) return false;
      if (habit.endDate && todayStr > habit.endDate) return false;

      return true;
    });
  },
});

// Get habits by category with counts
export const getHabitsByCategory = query({
  args: {},
  handler: async (ctx): Promise<{ category: string; count: number; habits: Doc<"routines">[] }[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const habits = await ctx.db
      .query("routines")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    // Filter to only habits (not routines) and active
    const activeHabits = habits.filter((h) => 
      h.habitType && h.habitType !== "routine" && !h.archivedAt
    );

    // Group by category
    const categories = new Map<string, Doc<"routines">[]>();
    for (const habit of activeHabits) {
      const cat = habit.category || "other";
      if (!categories.has(cat)) {
        categories.set(cat, []);
      }
      categories.get(cat)!.push(habit);
    }

    return Array.from(categories.entries()).map(([category, habits]) => ({
      category,
      count: habits.length,
      habits,
    }));
  },
});

// ============================================
// HABIT-SPECIFIC MUTATIONS
// ============================================

// Create a new habit
export const createHabit = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.string(),
    color: v.optional(v.string()),
    habitType: habitTypeValidator,
    category: v.optional(habitCategoryValidator),
    // Schedule
    scheduleType: scheduleTypeValidator,
    scheduleDays: v.array(v.number()),
    scheduledTime: v.optional(v.string()),
    // Goals
    goalValue: v.optional(v.number()),
    goalUnit: v.optional(v.string()),
    trackAverage: v.optional(v.boolean()),
    // Settings
    reminderEnabled: v.optional(v.boolean()),
    reminderOffset: v.optional(v.number()),
    urlLink: v.optional(v.string()),
    groupId: v.optional(v.id("habitGroups")),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"routines">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const now = Date.now();
    return await ctx.db.insert("routines", {
      userId: user._id,
      name: args.name,
      description: args.description,
      icon: args.icon,
      color: args.color,
      habitType: args.habitType,
      category: args.category || "other",
      scheduleType: args.scheduleType,
      scheduleDays: args.scheduleDays,
      scheduledTime: args.scheduledTime || "09:00",
      steps: [], // Habits don't have steps
      isActive: true,
      isDefault: false,
      goalValue: args.goalValue,
      goalUnit: args.goalUnit,
      trackAverage: args.trackAverage,
      reminderEnabled: args.reminderEnabled ?? true,
      reminderOffset: args.reminderOffset ?? 0,
      urlLink: args.urlLink,
      groupId: args.groupId,
      startDate: args.startDate,
      endDate: args.endDate,
      currentStreak: 0,
      longestStreak: 0,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Create habit from template
export const createFromTemplate = mutation({
  args: {
    templateId: v.id("habitTemplates"),
    // Overrides (optional)
    name: v.optional(v.string()),
    scheduledTime: v.optional(v.string()),
    goalValue: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Id<"routines">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const template = await ctx.db.get(args.templateId);
    if (!template) throw new Error("Template not found");

    const now = Date.now();
    return await ctx.db.insert("routines", {
      userId: user._id,
      name: args.name || template.name,
      description: template.description,
      icon: template.icon,
      color: template.color,
      habitType: template.habitType,
      category: template.category,
      scheduleType: template.suggestedScheduleType,
      scheduleDays: template.suggestedScheduleDays,
      scheduledTime: args.scheduledTime || template.suggestedTime || "09:00",
      steps: [],
      isActive: true,
      isDefault: false,
      goalValue: args.goalValue ?? template.suggestedGoalValue,
      goalUnit: template.suggestedGoalUnit,
      reminderEnabled: true,
      currentStreak: 0,
      longestStreak: 0,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update habit
export const updateHabit = mutation({
  args: {
    id: v.id("routines"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    category: v.optional(habitCategoryValidator),
    scheduleType: v.optional(scheduleTypeValidator),
    scheduleDays: v.optional(v.array(v.number())),
    scheduledTime: v.optional(v.string()),
    goalValue: v.optional(v.number()),
    goalUnit: v.optional(v.string()),
    trackAverage: v.optional(v.boolean()),
    reminderEnabled: v.optional(v.boolean()),
    reminderOffset: v.optional(v.number()),
    urlLink: v.optional(v.string()),
    groupId: v.optional(v.id("habitGroups")),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.id);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    const updates: Partial<Doc<"routines">> = { updatedAt: Date.now() };

    if (args.name !== undefined) updates.name = args.name;
    if (args.description !== undefined) updates.description = args.description;
    if (args.icon !== undefined) updates.icon = args.icon;
    if (args.color !== undefined) updates.color = args.color;
    if (args.category !== undefined) updates.category = args.category;
    if (args.scheduleType !== undefined) updates.scheduleType = args.scheduleType;
    if (args.scheduleDays !== undefined) updates.scheduleDays = args.scheduleDays;
    if (args.scheduledTime !== undefined) updates.scheduledTime = args.scheduledTime;
    if (args.goalValue !== undefined) updates.goalValue = args.goalValue;
    if (args.goalUnit !== undefined) updates.goalUnit = args.goalUnit;
    if (args.trackAverage !== undefined) updates.trackAverage = args.trackAverage;
    if (args.reminderEnabled !== undefined) updates.reminderEnabled = args.reminderEnabled;
    if (args.reminderOffset !== undefined) updates.reminderOffset = args.reminderOffset;
    if (args.urlLink !== undefined) updates.urlLink = args.urlLink;
    if (args.groupId !== undefined) updates.groupId = args.groupId;
    if (args.startDate !== undefined) updates.startDate = args.startDate;
    if (args.endDate !== undefined) updates.endDate = args.endDate;
    if (args.isActive !== undefined) updates.isActive = args.isActive;

    await ctx.db.patch(args.id, updates);
  },
});

// Archive a habit (soft delete)
export const archiveHabit = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.id);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    await ctx.db.patch(args.id, {
      archivedAt: Date.now(),
      isActive: false,
      updatedAt: Date.now(),
    });
  },
});

// Unarchive a habit
export const unarchiveHabit = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.id);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    await ctx.db.patch(args.id, {
      archivedAt: undefined,
      isActive: true,
      updatedAt: Date.now(),
    });
  },
});

// Fresh start - reset all streak data for a habit
export const freshStart = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.id);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    // Reset streak data on the habit
    await ctx.db.patch(args.id, {
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: undefined,
      updatedAt: Date.now(),
    });

    // Delete all logs for this habit
    const logs = await ctx.db
      .query("routineLogs")
      .withIndex("by_routine", (q) => q.eq("routineId", args.id))
      .collect();

    for (const log of logs) {
      await ctx.db.delete(log._id);
    }
  },
});

// Update streak cache (called after logging)
export const updateStreakCache = mutation({
  args: {
    habitId: v.id("routines"),
    currentStreak: v.number(),
    longestStreak: v.number(),
    lastCompletedDate: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.habitId);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    await ctx.db.patch(args.habitId, {
      currentStreak: args.currentStreak,
      longestStreak: Math.max(args.longestStreak, habit.longestStreak || 0),
      lastCompletedDate: args.lastCompletedDate,
      updatedAt: Date.now(),
    });
  },
});
