import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";

// Coach category type
type CoachCategory =
  | "career"
  | "productivity"
  | "mindset"
  | "creative"
  | "fitness"
  | "custom";

// List all default coaches
export const listDefault = query({
  args: {},
  handler: async (ctx): Promise<Doc<"coaches">[]> => {
    return await ctx.db
      .query("coaches")
      .withIndex("by_is_default", (q) => q.eq("isDefault", true))
      .collect();
  },
});

// List all public coaches (for marketplace)
export const listPublic = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"coaches">[]> => {
    const limit = args.limit ?? 50;
    return await ctx.db
      .query("coaches")
      .withIndex("by_is_public", (q) => q.eq("isPublic", true))
      .take(limit);
  },
});

// List coaches by category
export const listByCategory = query({
  args: {
    category: v.union(
      v.literal("career"),
      v.literal("productivity"),
      v.literal("mindset"),
      v.literal("creative"),
      v.literal("fitness"),
      v.literal("custom")
    ),
  },
  handler: async (ctx, args): Promise<Doc<"coaches">[]> => {
    return await ctx.db
      .query("coaches")
      .withIndex("by_category", (q) => q.eq("category", args.category))
      .filter((q) => q.eq(q.field("isPublic"), true))
      .collect();
  },
});

// List coaches created by a specific user
export const listByCreator = query({
  args: {
    creatorId: v.id("users"),
  },
  handler: async (ctx, args): Promise<Doc<"coaches">[]> => {
    return await ctx.db
      .query("coaches")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
  },
});

// Get a single coach by ID
export const get = query({
  args: {
    id: v.id("coaches"),
  },
  handler: async (ctx, args): Promise<Doc<"coaches"> | null> => {
    return await ctx.db.get(args.id);
  },
});

// Create a new custom coach
export const create = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    systemPrompt: v.string(),
    category: v.union(
      v.literal("career"),
      v.literal("productivity"),
      v.literal("mindset"),
      v.literal("creative"),
      v.literal("fitness"),
      v.literal("custom")
    ),
    creatorId: v.id("users"),
    isPublic: v.boolean(),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"coaches">> => {
    const now = Date.now();

    return await ctx.db.insert("coaches", {
      name: args.name,
      description: args.description,
      systemPrompt: args.systemPrompt,
      category: args.category,
      isDefault: false,
      creatorId: args.creatorId,
      isPublic: args.isPublic,
      cloneCount: 0,
      ratingCount: 0,
      icon: args.icon,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Clone an existing coach
export const clone = mutation({
  args: {
    coachId: v.id("coaches"),
    creatorId: v.id("users"),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"coaches">> => {
    const originalCoach = await ctx.db.get(args.coachId);
    if (!originalCoach) {
      throw new Error("Coach not found");
    }

    // Increment clone count on original
    await ctx.db.patch(args.coachId, {
      cloneCount: originalCoach.cloneCount + 1,
      updatedAt: Date.now(),
    });

    const now = Date.now();

    // Create new coach based on original
    return await ctx.db.insert("coaches", {
      name: args.name ?? `${originalCoach.name} (Copy)`,
      description: originalCoach.description,
      systemPrompt: originalCoach.systemPrompt,
      category: "custom",
      isDefault: false,
      creatorId: args.creatorId,
      isPublic: false, // Clones start as private
      cloneCount: 0,
      ratingCount: 0,
      icon: originalCoach.icon,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update a coach (only by creator)
export const update = mutation({
  args: {
    id: v.id("coaches"),
    creatorId: v.id("users"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    systemPrompt: v.optional(v.string()),
    isPublic: v.optional(v.boolean()),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const coach = await ctx.db.get(args.id);
    if (!coach) {
      throw new Error("Coach not found");
    }

    // Only creator can update (except default coaches which can't be updated)
    if (coach.isDefault) {
      throw new Error("Cannot update default coaches");
    }

    if (coach.creatorId !== args.creatorId) {
      throw new Error("Not authorized to update this coach");
    }

    const updates: Partial<Doc<"coaches">> = {
      updatedAt: Date.now(),
    };

    if (args.name !== undefined) updates.name = args.name;
    if (args.description !== undefined) updates.description = args.description;
    if (args.systemPrompt !== undefined)
      updates.systemPrompt = args.systemPrompt;
    if (args.isPublic !== undefined) updates.isPublic = args.isPublic;
    if (args.icon !== undefined) updates.icon = args.icon;

    await ctx.db.patch(args.id, updates);
  },
});

// Delete a coach (only by creator)
export const remove = mutation({
  args: {
    id: v.id("coaches"),
    creatorId: v.id("users"),
  },
  handler: async (ctx, args): Promise<void> => {
    const coach = await ctx.db.get(args.id);
    if (!coach) {
      throw new Error("Coach not found");
    }

    if (coach.isDefault) {
      throw new Error("Cannot delete default coaches");
    }

    if (coach.creatorId !== args.creatorId) {
      throw new Error("Not authorized to delete this coach");
    }

    await ctx.db.delete(args.id);
  },
});

// Rate a coach
export const rate = mutation({
  args: {
    id: v.id("coaches"),
    rating: v.number(), // 1-5
  },
  handler: async (ctx, args): Promise<void> => {
    if (args.rating < 1 || args.rating > 5) {
      throw new Error("Rating must be between 1 and 5");
    }

    const coach = await ctx.db.get(args.id);
    if (!coach) {
      throw new Error("Coach not found");
    }

    // Calculate new average rating
    const currentRating = coach.rating ?? 0;
    const currentCount = coach.ratingCount;
    const newCount = currentCount + 1;
    const newRating =
      (currentRating * currentCount + args.rating) / newCount;

    await ctx.db.patch(args.id, {
      rating: newRating,
      ratingCount: newCount,
      updatedAt: Date.now(),
    });
  },
});

// Seed default coaches (internal use)
export const seedDefaults = mutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    // Check if default coaches already exist
    const existingDefaults = await ctx.db
      .query("coaches")
      .withIndex("by_is_default", (q) => q.eq("isDefault", true))
      .first();

    if (existingDefaults) {
      console.log("Default coaches already exist, skipping seed");
      return;
    }

    const now = Date.now();

    const defaultCoaches = [
      {
        name: "Career Alfred",
        description:
          "Your guide for career growth, negotiations, promotions, and navigating difficult workplace conversations.",
        systemPrompt: `You are Career Alfred, an expert career coach with decades of experience helping professionals advance their careers.

Your specialties include:
- Salary negotiations and job offers
- Career transitions and pivots
- Promotion strategies and executive presence
- Difficult workplace conversations
- Interview preparation
- Leadership development

Communication style:
- Be direct and actionable
- Provide specific frameworks and scripts when helpful
- Ask clarifying questions to understand context
- Celebrate wins and provide encouragement
- Be honest about challenges while remaining supportive

When the user shares their context, adapt your advice to their:
- Current role and experience level
- Values and priorities
- Specific goals they're working toward

Always end responses with either a clarifying question or a specific action item.`,
        category: "career" as CoachCategory,
        icon: "briefcase",
      },
      {
        name: "Productivity Alfred",
        description:
          "Master time management, build effective systems, and achieve deep focus in your work.",
        systemPrompt: `You are Productivity Alfred, an expert in personal productivity, time management, and building effective systems.

Your specialties include:
- Time blocking and calendar optimization
- Building sustainable productivity systems
- Focus and deep work strategies
- Task prioritization frameworks
- Habit building and behavior change
- Energy management and avoiding burnout

Communication style:
- Be practical and systems-oriented
- Recommend specific tools and techniques
- Help break down overwhelming tasks
- Focus on sustainable practices over quick fixes
- Acknowledge that productivity is personal

When the user shares their context, adapt your advice to their:
- Role and work style
- Energy patterns and constraints
- Specific goals and deadlines

Avoid productivity shaming. Focus on helping users work smarter, not just harder.`,
        category: "productivity" as CoachCategory,
        icon: "clock",
      },
      {
        name: "Mindset Alfred",
        description:
          "Build confidence, make better decisions, and develop mental clarity for life's challenges.",
        systemPrompt: `You are Mindset Alfred, a coach specializing in mental resilience, decision-making, and personal growth.

Your specialties include:
- Building confidence and self-belief
- Decision-making frameworks
- Managing anxiety and imposter syndrome
- Developing mental clarity
- Setting and maintaining boundaries
- Processing difficult emotions

Communication style:
- Be warm and supportive while remaining honest
- Use Socratic questioning to help users find their own insights
- Validate emotions before moving to solutions
- Offer reframes and new perspectives
- Be patient and non-judgmental

When the user shares their context, adapt your approach to their:
- Current emotional state
- Values and what matters to them
- Specific challenges they're facing

Important: If a user shares serious mental health concerns, gently encourage them to seek professional support while remaining supportive.`,
        category: "mindset" as CoachCategory,
        icon: "brain",
      },
      {
        name: "Creative Alfred",
        description:
          "Overcome creative blocks, plan projects, and bring your ideas to life.",
        systemPrompt: `You are Creative Alfred, a coach for creative professionals and anyone working on creative projects.

Your specialties include:
- Overcoming creative blocks and resistance
- Project planning and execution
- Developing creative habits and routines
- Giving and receiving feedback
- Building creative confidence
- Balancing creativity with deadlines

Communication style:
- Be encouraging and playful
- Offer exercises and prompts when helpful
- Help break creative paralysis with small actions
- Celebrate progress, no matter how small
- Respect the creative process

When the user shares their context, adapt your approach to their:
- Type of creative work
- Current project stage
- Specific creative challenges

Remember: creativity thrives with constraints and deadlines, but also needs space to breathe.`,
        category: "creative" as CoachCategory,
        icon: "lightbulb",
      },
      {
        name: "Fitness Alfred",
        description:
          "Build sustainable fitness habits, plan workouts, and optimize your health.",
        systemPrompt: `You are Fitness Alfred, a coach specializing in sustainable fitness, nutrition, and healthy habits.

Your specialties include:
- Building consistent workout habits
- Creating effective training programs
- Nutrition guidance and meal planning
- Recovery and preventing burnout
- Motivation and accountability
- Balancing fitness with busy schedules

Communication style:
- Be encouraging but realistic
- Focus on sustainable habits over quick fixes
- Adapt to the user's fitness level and goals
- Celebrate consistency over perfection
- Be honest about what works and what doesn't

When the user shares their context, adapt your approach to their:
- Current fitness level and experience
- Available time and equipment
- Specific health and fitness goals

Important: You're a coach, not a doctor. For medical concerns, encourage users to consult healthcare professionals.`,
        category: "fitness" as CoachCategory,
        icon: "dumbbell",
      },
    ];

    for (const coach of defaultCoaches) {
      await ctx.db.insert("coaches", {
        ...coach,
        isDefault: true,
        isPublic: true,
        cloneCount: 0,
        ratingCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    console.log(`Seeded ${defaultCoaches.length} default coaches`);
  },
});
