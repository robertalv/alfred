"use node";

import { anthropic } from "@ai-sdk/anthropic";
import { generateText, streamText } from "ai";
import { action, internalAction, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

import type { Doc, Id } from "./_generated/dataModel";

// Message format for AI context
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

// Generate AI coaching response
export const generateResponse = internalAction({
  args: {
    messages: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
      })
    ),
    coachSystemPrompt: v.string(),
    userContext: v.optional(
      v.object({
        role: v.string(),
        values: v.array(v.string()),
        goals: v.array(v.string()),
        communicationStyle: v.union(
          v.literal("direct"),
          v.literal("encouraging"),
          v.literal("socratic"),
          v.literal("analytical")
        ),
      })
    ),
  },
  handler: async (ctx, args): Promise<string> => {
    // Build the full system prompt with user context
    let systemPrompt = args.coachSystemPrompt;

    if (args.userContext) {
      const contextSection = `

---
USER CONTEXT (use this to personalize your coaching):
- Role/Situation: ${args.userContext.role}
- Core Values: ${args.userContext.values.join(", ")}
- Current Goals: ${args.userContext.goals.join("; ")}
- Preferred Communication Style: ${args.userContext.communicationStyle}

Adapt your responses to align with the user's values and goals. Use their preferred communication style.
---`;

      systemPrompt += contextSection;
    }

    // Add safety guidelines
    systemPrompt += `

---
IMPORTANT GUIDELINES:
1. Be helpful, supportive, and actionable
2. If the user shares serious mental health concerns or mentions self-harm, gently encourage them to seek professional support and provide crisis resources
3. Stay in character as a coach - don't pretend to be anyone else or roleplay as other people
4. Don't share personal opinions on controversial political or religious topics
5. Focus on coaching and guidance, not giving medical, legal, or financial advice
---`;

    try {
      const result = await generateText({
        model: anthropic("claude-sonnet-4-20250514"),
        system: systemPrompt,
        messages: args.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        maxOutputTokens: 1024,
        temperature: 0.7,
      });

      return result.text;
    } catch (error) {
      console.error("AI generation error:", error);
      throw new Error(
        "I apologize, but I'm having trouble responding right now. Please try again in a moment."
      );
    }
  },
});

// Send message and get AI response (called from client)
export const chat = action({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<string> => {
    // 1. Get user and check message limits
    const user = await ctx.runQuery(internal.users.internalGet, { id: args.userId });
    if (!user) {
      throw new Error("User not found");
    }

    const canSend = await ctx.runQuery(internal.users.internalCanSendMessage, {
      userId: args.userId,
    });

    if (!canSend.canSend) {
      throw new Error(
        "You've reached your message limit for this month. Upgrade to Premium for unlimited messages!"
      );
    }

    // 2. Get conversation and coach
    const conversation = await ctx.runQuery(internal.conversations.internalGet, {
      id: args.conversationId,
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    if (!conversation.coach) {
      throw new Error("Coach not found");
    }

    // 3. Save user message
    await ctx.runMutation(internal.messages.internalSend, {
      conversationId: args.conversationId,
      content: args.content,
    });

    // 4. Increment message count
    await ctx.runMutation(internal.users.internalIncrementMessageCount, {
      userId: args.userId,
    });

    // 5. Get recent messages for context
    const recentMessages = await ctx.runQuery(internal.messages.internalGetRecent, {
      conversationId: args.conversationId,
      limit: 10,
    });

    // 6. Generate AI response
    const aiResponse = await ctx.runAction(internal.ai.generateResponse, {
      messages: recentMessages.map((m: { role: "user" | "assistant"; content: string }) => ({
        role: m.role,
        content: m.content,
      })),
      coachSystemPrompt: conversation.coach.systemPrompt,
      userContext: user.personalContext,
    });

    // 7. Save AI response
    await ctx.runMutation(internal.messages.internalStoreAssistantMessage, {
      conversationId: args.conversationId,
      content: aiResponse,
    });

    // 8. Update user's coaching streak
    await ctx.runMutation(internal.users.internalUpdateStreak, {
      userId: args.userId,
    });

    return aiResponse;
  },
});

// Streaming chat - creates placeholder message and streams content
// Returns the message ID so client can subscribe to updates
export const streamingChat = action({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<{ messageId: Id<"messages">; success: boolean }> => {
    // 1. Get user and check message limits
    const user = await ctx.runQuery(internal.users.internalGet, { id: args.userId });
    if (!user) {
      throw new Error("User not found");
    }

    const canSend = await ctx.runQuery(internal.users.internalCanSendMessage, {
      userId: args.userId,
    });

    if (!canSend.canSend) {
      throw new Error(
        "You've reached your message limit for this month. Upgrade to Premium for unlimited messages!"
      );
    }

    // 2. Get conversation and coach
    const conversation = await ctx.runQuery(internal.conversations.internalGet, {
      id: args.conversationId,
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    if (!conversation.coach) {
      throw new Error("Coach not found");
    }

    // 3. Save user message
    await ctx.runMutation(internal.messages.internalSend, {
      conversationId: args.conversationId,
      content: args.content,
    });

    // 4. Increment message count
    await ctx.runMutation(internal.users.internalIncrementMessageCount, {
      userId: args.userId,
    });

    // 5. Get recent messages for context
    const recentMessages = await ctx.runQuery(internal.messages.internalGetRecent, {
      conversationId: args.conversationId,
      limit: 10,
    });

    // 6. Create placeholder message for streaming
    const messageId = await ctx.runMutation(internal.messages.internalCreateStreamingMessage, {
      conversationId: args.conversationId,
    });

    // 7. Build system prompt
    let systemPrompt = conversation.coach.systemPrompt;

    if (user.personalContext) {
      const contextSection = `

---
USER CONTEXT (use this to personalize your coaching):
- Role/Situation: ${user.personalContext.role}
- Core Values: ${user.personalContext.values.join(", ")}
- Current Goals: ${user.personalContext.goals.join("; ")}
- Preferred Communication Style: ${user.personalContext.communicationStyle}

Adapt your responses to align with the user's values and goals. Use their preferred communication style.
---`;

      systemPrompt += contextSection;
    }

    // Add safety guidelines
    systemPrompt += `

---
IMPORTANT GUIDELINES:
1. Be helpful, supportive, and actionable
2. If the user shares serious mental health concerns or mentions self-harm, gently encourage them to seek professional support and provide crisis resources
3. Stay in character as a coach - don't pretend to be anyone else or roleplay as other people
4. Don't share personal opinions on controversial political or religious topics
5. Focus on coaching and guidance, not giving medical, legal, or financial advice
---`;

    // 8. Stream AI response with incremental updates
    try {
      const result = streamText({
        model: anthropic("claude-sonnet-4-20250514"),
        system: systemPrompt,
        messages: recentMessages.map((m: { role: "user" | "assistant"; content: string }) => ({
          role: m.role,
          content: m.content,
        })),
        maxOutputTokens: 1024,
        temperature: 0.7,
      });

      let fullContent = "";
      let updateCounter = 0;

      // Process stream and update message periodically
      for await (const chunk of result.textStream) {
        fullContent += chunk;
        updateCounter++;

        // Update every 5 chunks to avoid too many DB writes
        if (updateCounter >= 5) {
          await ctx.runMutation(internal.messages.internalUpdateStreamingMessage, {
            messageId,
            content: fullContent,
            isComplete: false,
          });
          updateCounter = 0;
        }
      }

      // Final update with complete content
      await ctx.runMutation(internal.messages.internalUpdateStreamingMessage, {
        messageId,
        content: fullContent,
        isComplete: true,
      });

      // 9. Update conversation metadata
      await ctx.runMutation(internal.messages.internalUpdateConversationAfterStream, {
        conversationId: args.conversationId,
        content: fullContent,
      });

      // 10. Update user's coaching streak
      await ctx.runMutation(internal.users.internalUpdateStreak, {
        userId: args.userId,
      });

      return { messageId, success: true };
    } catch (error) {
      console.error("Streaming AI generation error:", error);
      
      // Update message with error
      await ctx.runMutation(internal.messages.internalUpdateStreamingMessage, {
        messageId,
        content: "I apologize, but I'm having trouble responding right now. Please try again in a moment.",
        isComplete: true,
      });

      return { messageId, success: false };
    }
  },
});

// Simpler version for testing without auth
export const generateTestResponse = action({
  args: {
    messages: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
      })
    ),
    coachName: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<string> => {
    const defaultPrompt = `You are Alfred, a helpful AI coaching assistant. Be warm, supportive, and provide actionable guidance. Keep responses concise but helpful.`;

    const result = await generateText({
      model: anthropic("claude-sonnet-4-20250514"),
      system: defaultPrompt,
      messages: args.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      maxOutputTokens: 1024,
      temperature: 0.7,
    });

    return result.text;
  },
});
