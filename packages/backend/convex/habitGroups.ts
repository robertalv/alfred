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

// Get all groups for current user
export const list = query({
  args: {},
  handler: async (ctx): Promise<Doc<"habitGroups">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("habitGroups")
      .withIndex("by_user_order", (q) => q.eq("userId", user._id))
      .collect();
  },
});

// Get a single group
export const get = query({
  args: { id: v.id("habitGroups") },
  handler: async (ctx, args): Promise<Doc<"habitGroups"> | null> => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const group = await ctx.db.get(args.id);
    if (!group || group.userId !== user._id) return null;

    return group;
  },
});

// Get habits in a group
export const getHabitsInGroup = query({
  args: { groupId: v.id("habitGroups") },
  handler: async (ctx, args): Promise<Doc<"routines">[]> => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    return await ctx.db
      .query("routines")
      .withIndex("by_group", (q) => q.eq("groupId", args.groupId))
      .collect();
  },
});

// ============================================
// MUTATIONS
// ============================================

// Create a new group
export const create = mutation({
  args: {
    name: v.string(),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"habitGroups">> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Get the highest order value
    const existingGroups = await ctx.db
      .query("habitGroups")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const maxOrder = existingGroups.reduce(
      (max, g) => Math.max(max, g.order),
      0
    );

    const now = Date.now();
    return await ctx.db.insert("habitGroups", {
      userId: user._id,
      name: args.name,
      icon: args.icon,
      color: args.color,
      order: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update a group
export const update = mutation({
  args: {
    id: v.id("habitGroups"),
    name: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const group = await ctx.db.get(args.id);
    if (!group || group.userId !== user._id) {
      throw new Error("Group not found");
    }

    const updates: Partial<Doc<"habitGroups">> = { updatedAt: Date.now() };

    if (args.name !== undefined) updates.name = args.name;
    if (args.icon !== undefined) updates.icon = args.icon;
    if (args.color !== undefined) updates.color = args.color;

    await ctx.db.patch(args.id, updates);
  },
});

// Delete a group
export const remove = mutation({
  args: { id: v.id("habitGroups") },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const group = await ctx.db.get(args.id);
    if (!group || group.userId !== user._id) {
      throw new Error("Group not found");
    }

    // Remove group reference from all habits in this group
    const habitsInGroup = await ctx.db
      .query("routines")
      .withIndex("by_group", (q) => q.eq("groupId", args.id))
      .collect();

    for (const habit of habitsInGroup) {
      await ctx.db.patch(habit._id, { groupId: undefined });
    }

    await ctx.db.delete(args.id);
  },
});

// Reorder groups
export const reorder = mutation({
  args: {
    groupIds: v.array(v.id("habitGroups")),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    for (let i = 0; i < args.groupIds.length; i++) {
      const group = await ctx.db.get(args.groupIds[i]);
      if (group && group.userId === user._id) {
        await ctx.db.patch(args.groupIds[i], {
          order: i + 1,
          updatedAt: Date.now(),
        });
      }
    }
  },
});

// Add habit to group
export const addHabit = mutation({
  args: {
    groupId: v.id("habitGroups"),
    habitId: v.id("routines"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const group = await ctx.db.get(args.groupId);
    if (!group || group.userId !== user._id) {
      throw new Error("Group not found");
    }

    const habit = await ctx.db.get(args.habitId);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    await ctx.db.patch(args.habitId, {
      groupId: args.groupId,
      updatedAt: Date.now(),
    });
  },
});

// Remove habit from group
export const removeHabit = mutation({
  args: {
    habitId: v.id("routines"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Not authenticated");

    const habit = await ctx.db.get(args.habitId);
    if (!habit || habit.userId !== user._id) {
      throw new Error("Habit not found");
    }

    await ctx.db.patch(args.habitId, {
      groupId: undefined,
      updatedAt: Date.now(),
    });
  },
});
