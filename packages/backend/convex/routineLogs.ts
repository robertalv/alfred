import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

// ============================================
// TYPES
// ============================================

type HabitStatistics = {
  totalLogs: number;
  completed: number;
  partial: number;
  skipped: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  averageValue?: number;
  last7Days: { date: string; status: string; value?: number }[];
  last30Days: { date: string; status: string; value?: number }[];
};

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

// Get log for a specific routine on a specific date
export const getForRoutineDate = query({
  args: {
    routineId: v.id("routines"),
    date: v.string(), // "2026-01-17"
  },
  handler: async (ctx, args): Promise<Doc<"routineLogs"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    return await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.routineId).eq("date", args.date)
      )
      .first();
  },
});

// Get all logs for a date
export const getForDate = query({
  args: {
    date: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"routineLogs">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("routineLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", user._id).eq("date", args.date))
      .collect();
  },
});

// Get recent logs (last 7 days)
export const getRecent = query({
  args: {},
  handler: async (ctx): Promise<Doc<"routineLogs">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    // Get last 50 logs (should cover ~7 days of multiple routines)
    return await ctx.db
      .query("routineLogs")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(50);
  },
});

// Get stats for a routine (completion rate, streak, etc.)
export const getRoutineStats = query({
  args: {
    routineId: v.id("routines"),
  },
  handler: async (ctx, args): Promise<{
    totalLogs: number;
    completed: number;
    partial: number;
    skipped: number;
    completionRate: number;
    currentStreak: number;
  }> => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return { totalLogs: 0, completed: 0, partial: 0, skipped: 0, completionRate: 0, currentStreak: 0 };
    }

    const logs = await ctx.db
      .query("routineLogs")
      .withIndex("by_routine", (q) => q.eq("routineId", args.routineId))
      .collect();

    const completed = logs.filter((l) => l.status === "completed").length;
    const partial = logs.filter((l) => l.status === "partial").length;
    const skipped = logs.filter((l) => l.status === "skipped").length;
    const totalLogs = logs.length;
    const completionRate = totalLogs > 0 ? (completed / totalLogs) * 100 : 0;

    // Calculate streak (consecutive completed days)
    let currentStreak = 0;
    const sortedLogs = logs
      .filter((l) => l.status === "completed")
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (sortedLogs.length > 0) {
      let currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);

      for (const log of sortedLogs) {
        const logDate = new Date(log.date);
        logDate.setHours(0, 0, 0, 0);

        const diffDays = Math.floor(
          (currentDate.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (diffDays <= 1) {
          currentStreak++;
          currentDate = logDate;
        } else {
          break;
        }
      }
    }

    return {
      totalLogs,
      completed,
      partial,
      skipped,
      completionRate: Math.round(completionRate),
      currentStreak,
    };
  },
});

// ============================================
// MUTATIONS
// ============================================

// Start a routine (creates log entry)
export const start = mutation({
  args: {
    routineId: v.id("routines"),
    date: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"routineLogs">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Check if log already exists
    const existing = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.routineId).eq("date", args.date)
      )
      .first();

    if (existing) {
      // Update to in_progress if pending
      if (existing.status === "pending") {
        await ctx.db.patch(existing._id, {
          status: "in_progress",
          startedAt: Date.now(),
        });
      }
      return existing._id;
    }

    // Create new log
    return await ctx.db.insert("routineLogs", {
      userId: user._id,
      routineId: args.routineId,
      date: args.date,
      status: "in_progress",
      stepsCompleted: [],
      stepsSkipped: [],
      startedAt: Date.now(),
      createdAt: Date.now(),
    });
  },
});

// Complete a step
export const completeStep = mutation({
  args: {
    logId: v.id("routineLogs"),
    stepId: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const log = await ctx.db.get(args.logId);
    if (!log || log.userId !== user._id) {
      throw new Error("Log not found");
    }

    // Add step to completed if not already there
    if (!log.stepsCompleted.includes(args.stepId)) {
      await ctx.db.patch(args.logId, {
        stepsCompleted: [...log.stepsCompleted, args.stepId],
      });
    }
  },
});

// Skip a step
export const skipStep = mutation({
  args: {
    logId: v.id("routineLogs"),
    stepId: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const log = await ctx.db.get(args.logId);
    if (!log || log.userId !== user._id) {
      throw new Error("Log not found");
    }

    // Add step to skipped if not already there
    const alreadySkipped = log.stepsSkipped.some((s) => s.stepId === args.stepId);
    if (!alreadySkipped) {
      await ctx.db.patch(args.logId, {
        stepsSkipped: [
          ...log.stepsSkipped,
          { stepId: args.stepId, reason: args.reason },
        ],
      });
    }
  },
});

// Complete the routine
export const complete = mutation({
  args: {
    logId: v.id("routineLogs"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const log = await ctx.db.get(args.logId);
    if (!log || log.userId !== user._id) {
      throw new Error("Log not found");
    }

    // Get the routine to check step count
    const routine = await ctx.db.get(log.routineId);
    if (!routine) throw new Error("Routine not found");

    const totalSteps = routine.steps.length;
    const completedSteps = log.stepsCompleted.length;
    const skippedSteps = log.stepsSkipped.length;

    // Determine status
    let status: "completed" | "partial" | "skipped";
    if (completedSteps === totalSteps) {
      status = "completed";
    } else if (completedSteps === 0 && skippedSteps === totalSteps) {
      status = "skipped";
    } else {
      status = "partial";
    }

    await ctx.db.patch(args.logId, {
      status,
      completedAt: Date.now(),
    });
  },
});

// Skip entire routine
export const skipRoutine = mutation({
  args: {
    routineId: v.id("routines"),
    date: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"routineLogs">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Check if log exists
    const existing = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.routineId).eq("date", args.date)
      )
      .first();

    if (existing) {
      // Update to skipped
      await ctx.db.patch(existing._id, {
        status: "skipped",
        stepsSkipped: existing.stepsSkipped.length > 0
          ? existing.stepsSkipped
          : [{ stepId: "all", reason: args.reason }],
        completedAt: Date.now(),
      });
      return existing._id;
    }

    // Create new log as skipped
    return await ctx.db.insert("routineLogs", {
      userId: user._id,
      routineId: args.routineId,
      date: args.date,
      status: "skipped",
      stepsCompleted: [],
      stepsSkipped: [{ stepId: "all", reason: args.reason }],
      completedAt: Date.now(),
      createdAt: Date.now(),
    });
  },
});

// Create pending log entries for today's routines
export const createPendingForToday = mutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const today = new Date();
    const dateString = today.toISOString().split("T")[0];
    const dayOfWeek = today.getDay();

    // Get active routines scheduled for today
    const activeRoutines = await ctx.db
      .query("routines")
      .withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
      .collect();

    const todaysRoutines = activeRoutines.filter((r) =>
      r.scheduleDays.includes(dayOfWeek)
    );

    // Create pending logs for routines that don't have one yet
    for (const routine of todaysRoutines) {
      const existingLog = await ctx.db
        .query("routineLogs")
        .withIndex("by_user_routine_date", (q) =>
          q.eq("userId", user._id).eq("routineId", routine._id).eq("date", dateString)
        )
        .first();

      if (!existingLog) {
        await ctx.db.insert("routineLogs", {
          userId: user._id,
          routineId: routine._id,
          date: dateString,
          status: "pending",
          stepsCompleted: [],
          stepsSkipped: [],
          createdAt: Date.now(),
        });
      }
    }
  },
});

// ============================================
// HABIT-SPECIFIC QUERIES
// ============================================

// Get habit statistics
export const getHabitStatistics = query({
  args: {
    habitId: v.id("routines"),
  },
  handler: async (ctx, args): Promise<HabitStatistics> => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return {
        totalLogs: 0,
        completed: 0,
        partial: 0,
        skipped: 0,
        completionRate: 0,
        currentStreak: 0,
        longestStreak: 0,
        last7Days: [],
        last30Days: [],
      };
    }

    const logs = await ctx.db
      .query("routineLogs")
      .withIndex("by_routine", (q) => q.eq("routineId", args.habitId))
      .collect();

    const completed = logs.filter((l) => l.status === "completed").length;
    const partial = logs.filter((l) => l.status === "partial").length;
    const skipped = logs.filter((l) => l.status === "skipped").length;
    const totalLogs = logs.length;
    const completionRate = totalLogs > 0 ? Math.round((completed / totalLogs) * 100) : 0;

    // Calculate average value if applicable
    const logsWithValue = logs.filter((l) => l.value !== undefined);
    const averageValue = logsWithValue.length > 0
      ? logsWithValue.reduce((sum, l) => sum + (l.value || 0), 0) / logsWithValue.length
      : undefined;

    // Get habit for streak calculation
    const habit = await ctx.db.get(args.habitId);
    const habitType = habit?.habitType || "good";

    // Calculate current and longest streak
    const { currentStreak, longestStreak } = calculateStreaks(logs, habitType);

    // Get last 7 and 30 days data
    const today = new Date();
    const last7Days: { date: string; status: string; value?: number }[] = [];
    const last30Days: { date: string; status: string; value?: number }[] = [];

    for (let i = 0; i < 30; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];
      
      const log = logs.find((l) => l.date === dateStr);
      const dayData = {
        date: dateStr,
        status: log?.status || "none",
        value: log?.value,
      };

      if (i < 7) {
        last7Days.push(dayData);
      }
      last30Days.push(dayData);
    }

    return {
      totalLogs,
      completed,
      partial,
      skipped,
      completionRate,
      currentStreak,
      longestStreak,
      averageValue,
      last7Days,
      last30Days,
    };
  },
});

// Get logs for date range (for calendar view)
export const getLogsForDateRange = query({
  args: {
    habitId: v.id("routines"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"routineLogs">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const logs = await ctx.db
      .query("routineLogs")
      .withIndex("by_routine", (q) => q.eq("routineId", args.habitId))
      .collect();

    return logs.filter((log) => 
      log.date >= args.startDate && log.date <= args.endDate
    );
  },
});

// Get today's status for multiple habits
export const getTodayStatus = query({
  args: {
    habitIds: v.array(v.id("routines")),
  },
  handler: async (ctx, args): Promise<Map<string, Doc<"routineLogs"> | null>> => {
    const user = await getCurrentUser(ctx);
    if (!user) return new Map();

    const today = new Date().toISOString().split("T")[0];
    const result = new Map<string, Doc<"routineLogs"> | null>();

    for (const habitId of args.habitIds) {
      const log = await ctx.db
        .query("routineLogs")
        .withIndex("by_user_routine_date", (q) =>
          q.eq("userId", user._id).eq("routineId", habitId).eq("date", today)
        )
        .first();
      
      result.set(habitId, log);
    }

    return result;
  },
});

// ============================================
// HABIT-SPECIFIC MUTATIONS
// ============================================

// Quick log a habit (for simple habits without steps)
export const logHabit = mutation({
  args: {
    habitId: v.id("routines"),
    date: v.optional(v.string()), // Defaults to today
    value: v.optional(v.number()), // For quantitative habits
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"routineLogs">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const date = args.date || new Date().toISOString().split("T")[0];
    
    // Get the habit to determine type
    const habit = await ctx.db.get(args.habitId);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    // Check if log already exists
    const existing = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.habitId).eq("date", date)
      )
      .first();

    if (existing) {
      // Update existing log
      await ctx.db.patch(existing._id, {
        status: "completed",
        value: args.value ?? existing.value,
        notes: args.notes ?? existing.notes,
        completedAt: Date.now(),
        countsForStreak: true,
      });
      
      // Update streak cache
      await updateHabitStreak(ctx, args.habitId, user._id);
      
      return existing._id;
    }

    // Create new log
    const logId = await ctx.db.insert("routineLogs", {
      userId: user._id,
      routineId: args.habitId,
      date,
      status: "completed",
      stepsCompleted: [],
      stepsSkipped: [],
      value: args.value,
      notes: args.notes,
      completedAt: Date.now(),
      countsForStreak: true,
      createdAt: Date.now(),
    });

    // Update streak cache
    await updateHabitStreak(ctx, args.habitId, user._id);

    // For todo habits, archive after completion
    if (habit.habitType === "todo") {
      await ctx.db.patch(args.habitId, {
        archivedAt: Date.now(),
        isActive: false,
        updatedAt: Date.now(),
      });
    }

    return logId;
  },
});

// Undo a habit log (remove completion for a date)
export const undoLog = mutation({
  args: {
    habitId: v.id("routines"),
    date: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const date = args.date || new Date().toISOString().split("T")[0];

    const log = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.habitId).eq("date", date)
      )
      .first();

    if (log) {
      await ctx.db.delete(log._id);
      
      // Update streak cache
      await updateHabitStreak(ctx, args.habitId, user._id);
    }
  },
});

// Log a bad habit (increment the "broke habit" counter)
export const logBadHabit = mutation({
  args: {
    habitId: v.id("routines"),
    date: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"routineLogs">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const date = args.date || new Date().toISOString().split("T")[0];

    // Check if log already exists
    const existing = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.habitId).eq("date", date)
      )
      .first();

    if (existing) {
      // Increment the value (count of times habit was broken)
      await ctx.db.patch(existing._id, {
        value: (existing.value || 0) + 1,
        notes: args.notes ?? existing.notes,
        status: "completed", // "completed" means logged, streak broken
        countsForStreak: false, // Bad habit logged = streak broken
      });
      
      // Update streak cache
      await updateHabitStreak(ctx, args.habitId, user._id);
      
      return existing._id;
    }

    // Create new log
    const logId = await ctx.db.insert("routineLogs", {
      userId: user._id,
      routineId: args.habitId,
      date,
      status: "completed",
      stepsCompleted: [],
      stepsSkipped: [],
      value: 1,
      notes: args.notes,
      completedAt: Date.now(),
      countsForStreak: false,
      createdAt: Date.now(),
    });

    // Update streak cache
    await updateHabitStreak(ctx, args.habitId, user._id);

    return logId;
  },
});

// Log a tracking habit (just record the value, no streak)
export const logTrackingValue = mutation({
  args: {
    habitId: v.id("routines"),
    value: v.number(),
    date: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"routineLogs">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const date = args.date || new Date().toISOString().split("T")[0];

    // Check if log already exists
    const existing = await ctx.db
      .query("routineLogs")
      .withIndex("by_user_routine_date", (q) =>
        q.eq("userId", user._id).eq("routineId", args.habitId).eq("date", date)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        notes: args.notes ?? existing.notes,
        status: "completed",
      });
      return existing._id;
    }

    return await ctx.db.insert("routineLogs", {
      userId: user._id,
      routineId: args.habitId,
      date,
      status: "completed",
      stepsCompleted: [],
      stepsSkipped: [],
      value: args.value,
      notes: args.notes,
      completedAt: Date.now(),
      createdAt: Date.now(),
    });
  },
});

// ============================================
// HELPER FUNCTIONS
// ============================================

function calculateStreaks(
  logs: Doc<"routineLogs">[],
  habitType: string
): { currentStreak: number; longestStreak: number } {
  // Sort logs by date descending
  const sortedLogs = [...logs].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;

  // For bad habits, streak = consecutive days without logging
  // For good habits, streak = consecutive days with completion
  const isGoodHabit = habitType === "good" || habitType === "routine";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let checkDate = new Date(today);
  let foundFirstLog = false;

  for (let i = 0; i < 365; i++) {
    const dateStr = checkDate.toISOString().split("T")[0];
    const log = sortedLogs.find((l) => l.date === dateStr);

    if (isGoodHabit) {
      // Good habit: streak continues if completed
      if (log && log.status === "completed" && log.countsForStreak !== false) {
        tempStreak++;
        if (!foundFirstLog) {
          foundFirstLog = true;
        }
      } else if (foundFirstLog) {
        // Streak broken
        if (currentStreak === 0) {
          currentStreak = tempStreak;
        }
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 0;
        break;
      }
    } else {
      // Bad habit: streak continues if NOT logged (abstinence)
      if (!log || log.countsForStreak !== false) {
        tempStreak++;
        foundFirstLog = true;
      } else if (foundFirstLog) {
        // Streak broken (they logged the bad habit)
        if (currentStreak === 0) {
          currentStreak = tempStreak;
        }
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 0;
        break;
      }
    }

    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Handle case where streak is still ongoing
  if (currentStreak === 0) {
    currentStreak = tempStreak;
  }
  longestStreak = Math.max(longestStreak, tempStreak);

  return { currentStreak, longestStreak };
}

async function updateHabitStreak(
  ctx: any,
  habitId: Id<"routines">,
  userId: Id<"users">
): Promise<void> {
  const habit = await ctx.db.get(habitId);
  if (!habit) return;

  const logs = await ctx.db
    .query("routineLogs")
    .withIndex("by_routine", (q: any) => q.eq("routineId", habitId))
    .collect();

  const { currentStreak, longestStreak } = calculateStreaks(
    logs,
    habit.habitType || "good"
  );

  // Find last completed date
  const completedLogs = logs
    .filter((l: Doc<"routineLogs">) => l.status === "completed")
    .sort((a: Doc<"routineLogs">, b: Doc<"routineLogs">) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  const lastCompletedDate = completedLogs[0]?.date;

  await ctx.db.patch(habitId, {
    currentStreak,
    longestStreak: Math.max(longestStreak, habit.longestStreak || 0),
    lastCompletedDate,
    updatedAt: Date.now(),
  });
}
