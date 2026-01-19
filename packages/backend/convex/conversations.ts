import { mutation, query, internalQuery } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";

// Conversation with coach info for display
export type ConversationWithCoach = Doc<"conversations"> & {
  coach: Doc<"coaches"> | null;
};

// List all conversations for a user (sorted by last message)
export const list = query({
  args: {
    userId: v.id("users"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<ConversationWithCoach[]> => {
    const limit = args.limit ?? 50;

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(limit);

    // Fetch coach details for each conversation
    const conversationsWithCoaches = await Promise.all(
      conversations.map(async (conv) => {
        const coach = await ctx.db.get(conv.coachId);
        return { ...conv, coach };
      })
    );

    // Sort by lastMessageAt (most recent first)
    return conversationsWithCoaches.sort(
      (a, b) => b.lastMessageAt - a.lastMessageAt
    );
  },
});

// Get a single conversation by ID
export const get = query({
  args: {
    id: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<ConversationWithCoach | null> => {
    const conversation = await ctx.db.get(args.id);
    if (!conversation) return null;

    const coach = await ctx.db.get(conversation.coachId);
    return { ...conversation, coach };
  },
});

// Get or create a conversation with a specific coach
export const getOrCreateWithCoach = mutation({
  args: {
    userId: v.id("users"),
    coachId: v.id("coaches"),
  },
  handler: async (ctx, args): Promise<Id<"conversations">> => {
    // Check if conversation already exists
    const existingConversation = await ctx.db
      .query("conversations")
      .withIndex("by_user_and_coach", (q) =>
        q.eq("userId", args.userId).eq("coachId", args.coachId)
      )
      .first();

    if (existingConversation) {
      return existingConversation._id;
    }

    // Get coach name for default title
    const coach = await ctx.db.get(args.coachId);
    if (!coach) {
      throw new Error("Coach not found");
    }

    const now = Date.now();

    // Create new conversation
    return await ctx.db.insert("conversations", {
      userId: args.userId,
      coachId: args.coachId,
      title: `Chat with ${coach.name}`,
      lastMessageAt: now,
      messageCount: 0,
      createdAt: now,
    });
  },
});

// Create a new conversation with a coach
export const create = mutation({
  args: {
    userId: v.id("users"),
    coachId: v.id("coaches"),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"conversations">> => {
    const coach = await ctx.db.get(args.coachId);
    if (!coach) {
      throw new Error("Coach not found");
    }

    const now = Date.now();

    return await ctx.db.insert("conversations", {
      userId: args.userId,
      coachId: args.coachId,
      title: args.title ?? `Chat with ${coach.name}`,
      lastMessageAt: now,
      messageCount: 0,
      createdAt: now,
    });
  },
});

// Update conversation (title, last message preview)
export const update = mutation({
  args: {
    id: v.id("conversations"),
    title: v.optional(v.string()),
    lastMessagePreview: v.optional(v.string()),
    lastMessageAt: v.optional(v.number()),
    incrementMessageCount: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<void> => {
    const conversation = await ctx.db.get(args.id);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const updates: Partial<Doc<"conversations">> = {};

    if (args.title !== undefined) updates.title = args.title;
    if (args.lastMessagePreview !== undefined)
      updates.lastMessagePreview = args.lastMessagePreview;
    if (args.lastMessageAt !== undefined)
      updates.lastMessageAt = args.lastMessageAt;
    if (args.incrementMessageCount) {
      updates.messageCount = conversation.messageCount + 1;
    }

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(args.id, updates);
    }
  },
});

// Delete a conversation and all its messages
export const remove = mutation({
  args: {
    id: v.id("conversations"),
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const conversation = await ctx.db.get(args.id);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Verify ownership
    if (conversation.userId !== args.userId) {
      throw new Error("Not authorized to delete this conversation");
    }

    // Delete all messages in the conversation
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", args.id))
      .collect();

    for (const message of messages) {
      await ctx.db.delete(message._id);
    }

    // Delete all insights from this conversation
    const insights = await ctx.db
      .query("insights")
      .withIndex("by_conversation", (q) => q.eq("conversationId", args.id))
      .collect();

    for (const insight of insights) {
      await ctx.db.delete(insight._id);
    }

    // Delete the conversation
    await ctx.db.delete(args.id);
  },
});

// Get conversations by coach (for stats/filtering)
export const listByCoach = query({
  args: {
    userId: v.id("users"),
    coachId: v.id("coaches"),
  },
  handler: async (ctx, args): Promise<Doc<"conversations">[]> => {
    return await ctx.db
      .query("conversations")
      .withIndex("by_user_and_coach", (q) =>
        q.eq("userId", args.userId).eq("coachId", args.coachId)
      )
      .collect();
  },
});

// Update conversation title
export const updateTitle = mutation({
  args: {
    id: v.id("conversations"),
    userId: v.id("users"),
    title: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const conversation = await ctx.db.get(args.id);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    if (conversation.userId !== args.userId) {
      throw new Error("Not authorized to update this conversation");
    }

    await ctx.db.patch(args.id, { title: args.title });
  },
});

// ============================================
// Internal functions (for use by actions)
// ============================================

// Internal: Get a single conversation by ID with coach
export const internalGet = internalQuery({
  args: {
    id: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<ConversationWithCoach | null> => {
    const conversation = await ctx.db.get(args.id);
    if (!conversation) return null;

    const coach = await ctx.db.get(conversation.coachId);
    return { ...conversation, coach };
  },
});
