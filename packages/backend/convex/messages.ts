import { mutation, query, internalQuery, internalMutation } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";

// List messages in a conversation (paginated)
export const list = query({
  args: {
    conversationId: v.id("conversations"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"messages">[]> => {
    const limit = args.limit ?? 100;

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc") // Oldest first for chat display
      .take(limit);

    return messages;
  },
});

// Get recent messages (for AI context)
export const getRecent = query({
  args: {
    conversationId: v.id("conversations"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"messages">[]> => {
    const limit = args.limit ?? 10;

    // Get all messages and take the last N
    const allMessages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    // Return last N messages in chronological order
    return allMessages.slice(-limit);
  },
});

// Send a user message (AI response handled separately via action)
export const send = mutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"messages">> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const now = Date.now();

    // Insert user message
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "user",
      content: args.content,
      timestamp: now,
    });

    // Update conversation metadata
    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
      lastMessagePreview: args.content.slice(0, 100),
      messageCount: conversation.messageCount + 1,
    });

    return messageId;
  },
});

// Store AI assistant response
export const storeAssistantMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"messages">> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const now = Date.now();

    // Insert assistant message
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "assistant",
      content: args.content,
      timestamp: now,
    });

    // Update conversation metadata
    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
      lastMessagePreview: args.content.slice(0, 100),
      messageCount: conversation.messageCount + 1,
    });

    return messageId;
  },
});

// Get message by ID
export const get = query({
  args: {
    id: v.id("messages"),
  },
  handler: async (ctx, args): Promise<Doc<"messages"> | null> => {
    return await ctx.db.get(args.id);
  },
});

// Delete a message (usually for moderation)
export const remove = mutation({
  args: {
    id: v.id("messages"),
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<void> => {
    const message = await ctx.db.get(args.id);
    if (!message) {
      throw new Error("Message not found");
    }

    if (message.conversationId !== args.conversationId) {
      throw new Error("Message does not belong to this conversation");
    }

    await ctx.db.delete(args.id);

    // Update conversation message count
    const conversation = await ctx.db.get(args.conversationId);
    if (conversation) {
      await ctx.db.patch(args.conversationId, {
        messageCount: Math.max(0, conversation.messageCount - 1),
      });
    }
  },
});

// Get message count for a conversation
export const count = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<number> => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    return messages.length;
  },
});

// Get the last message in a conversation
export const getLast = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<Doc<"messages"> | null> => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .first();

    return messages;
  },
});

// ============================================
// Internal functions (for use by actions)
// ============================================

// Internal: Get recent messages (for AI context)
export const internalGetRecent = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"messages">[]> => {
    const limit = args.limit ?? 10;

    const allMessages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    return allMessages.slice(-limit);
  },
});

// Internal: Send a user message
export const internalSend = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"messages">> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const now = Date.now();

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "user",
      content: args.content,
      timestamp: now,
    });

    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
      lastMessagePreview: args.content.slice(0, 100),
      messageCount: conversation.messageCount + 1,
    });

    return messageId;
  },
});

// Internal: Store AI assistant response
export const internalStoreAssistantMessage = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args): Promise<Id<"messages">> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const now = Date.now();

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "assistant",
      content: args.content,
      timestamp: now,
    });

    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
      lastMessagePreview: args.content.slice(0, 100),
      messageCount: conversation.messageCount + 1,
    });

    return messageId;
  },
});

// Internal: Create a streaming message placeholder (for incremental updates)
export const internalCreateStreamingMessage = internalMutation({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<Id<"messages">> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const now = Date.now();

    // Create message with empty content - will be updated as stream progresses
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "assistant",
      content: "",
      timestamp: now,
    });

    return messageId;
  },
});

// Internal: Update a streaming message with new content
export const internalUpdateStreamingMessage = internalMutation({
  args: {
    messageId: v.id("messages"),
    content: v.string(),
    isComplete: v.boolean(),
  },
  handler: async (ctx, args): Promise<void> => {
    const message = await ctx.db.get(args.messageId);
    if (!message) {
      throw new Error("Message not found");
    }

    await ctx.db.patch(args.messageId, {
      content: args.content,
    });
  },
});

// Internal: Update conversation metadata after streaming is complete
export const internalUpdateConversationAfterStream = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args): Promise<void> => {
    const conversation = await ctx.db.get(args.conversationId);
    if (!conversation) {
      throw new Error("Conversation not found");
    }

    await ctx.db.patch(args.conversationId, {
      lastMessageAt: Date.now(),
      lastMessagePreview: args.content.slice(0, 100),
      messageCount: conversation.messageCount + 1,
    });
  },
});
