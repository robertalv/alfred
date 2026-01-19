import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";

// Insight categories
const insightCategories = [
  "action_item", // Something to do
  "realization", // A new understanding
  "decision", // A choice made
  "goal", // A goal set or clarified
  "reflection", // A personal reflection
] as const;

// List insights for a user
export const list = query({
  args: {
    userId: v.id("users"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"insights">[]> => {
    const limit = args.limit ?? 50;

    return await ctx.db
      .query("insights")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(limit);
  },
});

// List insights by category
export const listByCategory = query({
  args: {
    userId: v.id("users"),
    category: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"insights">[]> => {
    return await ctx.db
      .query("insights")
      .withIndex("by_user_and_category", (q) =>
        q.eq("userId", args.userId).eq("category", args.category)
      )
      .order("desc")
      .collect();
  },
});

// List insights from a specific conversation
export const listByConversation = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<Doc<"insights">[]> => {
    return await ctx.db
      .query("insights")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .collect();
  },
});

// Get a single insight
export const get = query({
  args: {
    id: v.id("insights"),
  },
  handler: async (ctx, args): Promise<Doc<"insights"> | null> => {
    return await ctx.db.get(args.id);
  },
});

// Create a new insight
export const create = mutation({
  args: {
    userId: v.id("users"),
    conversationId: v.id("conversations"),
    coachId: v.id("coaches"),
    content: v.string(),
    category: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"insights">> => {
    // Validate category
    if (
      !insightCategories.includes(
        args.category as (typeof insightCategories)[number]
      )
    ) {
      throw new Error(
        `Invalid category. Must be one of: ${insightCategories.join(", ")}`
      );
    }

    // Verify the conversation belongs to the user
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }
    if (conversation.userId !== args.userId) {
      throw new Error("Not authorized to add insights to this conversation");
    }

    return await ctx.db.insert("insights", {
      userId: args.userId,
      conversationId: args.conversationId,
      coachId: args.coachId,
      content: args.content,
      category: args.category,
      createdAt: Date.now(),
    });
  },
});

// Update an insight
export const update = mutation({
  args: {
    id: v.id("insights"),
    userId: v.id("users"),
    content: v.optional(v.string()),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const insight = await ctx.db.get(args.id);
    if (!insight) {
      throw new Error("Insight not found");
    }

    if (insight.userId !== args.userId) {
      throw new Error("Not authorized to update this insight");
    }

    if (
      args.category &&
      !insightCategories.includes(
        args.category as (typeof insightCategories)[number]
      )
    ) {
      throw new Error(
        `Invalid category. Must be one of: ${insightCategories.join(", ")}`
      );
    }

    const updates: Partial<Doc<"insights">> = {};
    if (args.content !== undefined) updates.content = args.content;
    if (args.category !== undefined) updates.category = args.category;

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.id, updates);
    }
  },
});

// Delete an insight
export const remove = mutation({
  args: {
    id: v.id("insights"),
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const insight = await ctx.db.get(args.id);
    if (!insight) {
      throw new Error("Insight not found");
    }

    if (insight.userId !== args.userId) {
      throw new Error("Not authorized to delete this insight");
    }

    await ctx.db.delete(args.id);
  },
});

// Get insight counts by category for a user (for dashboard)
export const countByCategory = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<{ category: string; count: number }[]> => {
    const allInsights = await ctx.db
      .query("insights")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    // Count by category
    const counts: Record<string, number> = {};
    for (const insight of allInsights) {
      counts[insight.category] = (counts[insight.category] || 0) + 1;
    }

    return Object.entries(counts).map(([category, count]) => ({
      category,
      count,
    }));
  },
});

// Search insights by content (simple text search)
export const search = query({
  args: {
    userId: v.id("users"),
    query: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"insights">[]> => {
    const allInsights = await ctx.db
      .query("insights")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    const queryLower = args.query.toLowerCase();

    return allInsights.filter((insight) =>
      insight.content.toLowerCase().includes(queryLower)
    );
  },
});

// Get weekly stats for Today view dashboard
export const getWeeklyStats = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    insightsThisWeek: number;
    goalsInProgress: number;
    totalInsights: number;
  }> => {
    // Get the start of this week (Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - dayOfWeek);
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfWeekTimestamp = startOfWeek.getTime();

    // Get all insights for this user
    const allInsights = await ctx.db
      .query("insights")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    // Count insights from this week
    const insightsThisWeek = allInsights.filter(
      (insight) => insight.createdAt >= startOfWeekTimestamp
    ).length;

    // Count goals in progress (insights with category "goal")
    const goalsInProgress = allInsights.filter(
      (insight) => insight.category === "goal"
    ).length;

    return {
      insightsThisWeek,
      goalsInProgress,
      totalInsights: allInsights.length,
    };
  },
});
