import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

import type { Doc, Id } from "./_generated/dataModel";

// ============================================
// VALIDATORS
// ============================================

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
// QUERIES
// ============================================

// Get all templates
export const list = query({
  args: {
    category: v.optional(habitCategoryValidator),
    searchQuery: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Doc<"habitTemplates">[]> => {
    let templates: Doc<"habitTemplates">[];

    if (args.category) {
      templates = await ctx.db
        .query("habitTemplates")
        .withIndex("by_category", (q) => q.eq("category", args.category!))
        .collect();
    } else {
      templates = await ctx.db.query("habitTemplates").collect();
    }

    // Filter by search query if provided
    if (args.searchQuery) {
      const query = args.searchQuery.toLowerCase();
      templates = templates.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          t.description?.toLowerCase().includes(query)
      );
    }

    // Sort by order within category
    return templates.sort((a, b) => a.order - b.order);
  },
});

// Get popular templates
export const getPopular = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Doc<"habitTemplates">[]> => {
    const templates = await ctx.db
      .query("habitTemplates")
      .withIndex("by_is_popular", (q) => q.eq("isPopular", true))
      .collect();

    return templates.slice(0, args.limit || 10);
  },
});

// Get templates recommended for a specific goal
export const getRecommendedForGoal = query({
  args: {
    fitnessGoal: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"habitTemplates">[]> => {
    const templates = await ctx.db.query("habitTemplates").collect();

    return templates.filter((t) =>
      t.relatedGoals.includes(args.fitnessGoal)
    );
  },
});

// Get templates by category with counts
export const getByCategory = query({
  args: {},
  handler: async (
    ctx
  ): Promise<{ category: string; count: number; templates: Doc<"habitTemplates">[] }[]> => {
    const templates = await ctx.db.query("habitTemplates").collect();

    const categories = new Map<string, Doc<"habitTemplates">[]>();
    for (const template of templates) {
      const cat = template.category;
      if (!categories.has(cat)) {
        categories.set(cat, []);
      }
      categories.get(cat)!.push(template);
    }

    const categoryOrder = [
      "activity",
      "health",
      "body",
      "sleep",
      "mental",
      "nutrition",
      "productivity",
      "social",
      "other",
    ];

    return categoryOrder
      .filter((cat) => categories.has(cat))
      .map((category) => ({
        category,
        count: categories.get(category)!.length,
        templates: categories.get(category)!.sort((a, b) => a.order - b.order),
      }));
  },
});

// ============================================
// MUTATIONS
// ============================================

// Seed default templates (run once to populate)
export const seedDefaults = internalMutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    // Check if templates already exist
    const existing = await ctx.db.query("habitTemplates").first();
    if (existing) {
      return; // Already seeded
    }

    const templates: Omit<Doc<"habitTemplates">, "_id" | "_creationTime">[] = [
      // ============================================
      // ACTIVITY
      // ============================================
      {
        name: "Walk 10,000 Steps",
        description: "Hit your daily step goal for better health",
        icon: "footsteps",
        color: "#10b981",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 10000,
        suggestedGoalUnit: "steps",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "18:00",
        isPopular: true,
        relatedGoals: ["lose_weight", "general_health", "endurance"],
        order: 1,
      },
      {
        name: "Run",
        description: "Go for a run to build endurance",
        icon: "walk",
        color: "#f97316",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 30,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "custom",
        suggestedScheduleDays: [1, 3, 5],
        suggestedTime: "07:00",
        isPopular: true,
        relatedGoals: ["lose_weight", "endurance", "general_health"],
        order: 2,
      },
      {
        name: "Cycle",
        description: "Bike ride for cardio fitness",
        icon: "bicycle",
        color: "#3b82f6",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 30,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "custom",
        suggestedScheduleDays: [2, 4, 6],
        suggestedTime: "07:00",
        isPopular: false,
        relatedGoals: ["lose_weight", "endurance"],
        order: 3,
      },
      {
        name: "Swim",
        description: "Swimming for full-body workout",
        icon: "water",
        color: "#06b6d4",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 30,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "custom",
        suggestedScheduleDays: [1, 3, 5],
        suggestedTime: "06:00",
        isPopular: false,
        relatedGoals: ["lose_weight", "build_muscle", "endurance"],
        order: 4,
      },
      {
        name: "Yoga",
        description: "Practice yoga for flexibility and mindfulness",
        icon: "body",
        color: "#8b5cf6",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 20,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "06:30",
        isPopular: true,
        relatedGoals: ["general_health", "maintain"],
        order: 5,
      },
      {
        name: "Strength Training",
        description: "Build muscle with weight training",
        icon: "barbell",
        color: "#ef4444",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 45,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "custom",
        suggestedScheduleDays: [1, 2, 4, 5],
        suggestedTime: "17:00",
        isPopular: true,
        relatedGoals: ["build_muscle", "maintain"],
        order: 6,
      },
      {
        name: "Stretching",
        description: "Daily stretching for flexibility",
        icon: "fitness",
        color: "#ec4899",
        category: "activity",
        habitType: "good",
        suggestedGoalValue: 10,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 7,
      },

      // ============================================
      // HEALTH
      // ============================================
      {
        name: "Climb Flights of Stairs",
        description: "Take the stairs instead of elevator",
        icon: "trending-up",
        color: "#10b981",
        category: "health",
        habitType: "good",
        suggestedGoalValue: 10,
        suggestedGoalUnit: "floors",
        suggestedScheduleType: "weekdays",
        suggestedScheduleDays: [1, 2, 3, 4, 5],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["lose_weight", "general_health"],
        order: 1,
      },
      {
        name: "Burn Calories",
        description: "Track your daily calorie burn",
        icon: "flame",
        color: "#f97316",
        category: "health",
        habitType: "track",
        suggestedGoalValue: 500,
        suggestedGoalUnit: "calories",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: true,
        relatedGoals: ["lose_weight"],
        order: 2,
      },
      {
        name: "Stand Hourly",
        description: "Stand up and move every hour",
        icon: "man",
        color: "#3b82f6",
        category: "health",
        habitType: "good",
        suggestedGoalValue: 12,
        suggestedGoalUnit: "hours",
        suggestedScheduleType: "weekdays",
        suggestedScheduleDays: [1, 2, 3, 4, 5],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Work Out",
        description: "Complete a workout session",
        icon: "fitness",
        color: "#ef4444",
        category: "health",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "custom",
        suggestedScheduleDays: [1, 3, 5],
        suggestedTime: "17:00",
        isPopular: true,
        relatedGoals: ["build_muscle", "lose_weight", "endurance"],
        order: 4,
      },

      // ============================================
      // BODY MEASUREMENTS
      // ============================================
      {
        name: "Log Weight",
        description: "Track your weight daily",
        icon: "scale",
        color: "#6366f1",
        category: "body",
        habitType: "track",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: "lbs",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: true,
        relatedGoals: ["lose_weight", "build_muscle", "maintain"],
        order: 1,
      },
      {
        name: "Log Body Fat %",
        description: "Track your body fat percentage",
        icon: "analytics",
        color: "#8b5cf6",
        category: "body",
        habitType: "track",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: "%",
        suggestedScheduleType: "weekends",
        suggestedScheduleDays: [0],
        suggestedTime: "08:00",
        isPopular: false,
        relatedGoals: ["lose_weight", "build_muscle"],
        order: 2,
      },
      {
        name: "Log Blood Pressure",
        description: "Monitor your blood pressure",
        icon: "heart",
        color: "#ef4444",
        category: "body",
        habitType: "track",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: "mmHg",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "08:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Log Blood Glucose",
        description: "Track your blood sugar levels",
        icon: "water",
        color: "#06b6d4",
        category: "body",
        habitType: "track",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: "mg/dL",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:30",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 4,
      },

      // ============================================
      // SLEEP
      // ============================================
      {
        name: "Sleep 8 Hours",
        description: "Get enough rest for recovery",
        icon: "moon",
        color: "#6366f1",
        category: "sleep",
        habitType: "good",
        suggestedGoalValue: 8,
        suggestedGoalUnit: "hours",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "22:00",
        isPopular: true,
        relatedGoals: ["general_health", "build_muscle"],
        order: 1,
      },
      {
        name: "Wake Up Early",
        description: "Start your day early and productive",
        icon: "sunny",
        color: "#f59e0b",
        category: "sleep",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "06:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "No Screens Before Bed",
        description: "Avoid screens 1 hour before sleeping",
        icon: "phone-portrait",
        color: "#8b5cf6",
        category: "sleep",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Consistent Bedtime",
        description: "Go to bed at the same time daily",
        icon: "time",
        color: "#3b82f6",
        category: "sleep",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "22:30",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 4,
      },

      // ============================================
      // MENTAL WELLBEING
      // ============================================
      {
        name: "Meditate",
        description: "Practice mindfulness meditation",
        icon: "leaf",
        color: "#10b981",
        category: "mental",
        habitType: "good",
        suggestedGoalValue: 10,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 1,
      },
      {
        name: "Journal",
        description: "Write in your journal daily",
        icon: "book",
        color: "#f59e0b",
        category: "mental",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "Practice Gratitude",
        description: "Write 3 things you're grateful for",
        icon: "heart",
        color: "#ec4899",
        category: "mental",
        habitType: "good",
        suggestedGoalValue: 3,
        suggestedGoalUnit: "things",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Read",
        description: "Read books for personal growth",
        icon: "book",
        color: "#6366f1",
        category: "mental",
        habitType: "good",
        suggestedGoalValue: 30,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 4,
      },
      {
        name: "Prayer",
        description: "Daily spiritual practice",
        icon: "sparkles",
        color: "#8b5cf6",
        category: "mental",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "06:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 5,
      },

      // ============================================
      // NUTRITION
      // ============================================
      {
        name: "Drink Water",
        description: "Stay hydrated throughout the day",
        icon: "water",
        color: "#06b6d4",
        category: "nutrition",
        habitType: "good",
        suggestedGoalValue: 8,
        suggestedGoalUnit: "glasses",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: true,
        relatedGoals: ["general_health", "lose_weight"],
        order: 1,
      },
      {
        name: "Take Vitamins",
        description: "Don't forget your daily supplements",
        icon: "medical",
        color: "#f97316",
        category: "nutrition",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "08:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "Limit Coffee",
        description: "Keep caffeine intake in check",
        icon: "cafe",
        color: "#78350f",
        category: "nutrition",
        habitType: "bad",
        suggestedGoalValue: 2,
        suggestedGoalUnit: "cups max",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "No Alcohol",
        description: "Avoid alcoholic drinks",
        icon: "wine",
        color: "#dc2626",
        category: "nutrition",
        habitType: "bad",
        suggestedGoalValue: 0,
        suggestedGoalUnit: "drinks",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health", "lose_weight"],
        order: 4,
      },
      {
        name: "Eat Vegetables",
        description: "Include veggies in every meal",
        icon: "nutrition",
        color: "#22c55e",
        category: "nutrition",
        habitType: "good",
        suggestedGoalValue: 5,
        suggestedGoalUnit: "servings",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health", "lose_weight"],
        order: 5,
      },
      {
        name: "No Junk Food",
        description: "Avoid processed and fast food",
        icon: "fast-food",
        color: "#ef4444",
        category: "nutrition",
        habitType: "bad",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["lose_weight", "general_health"],
        order: 6,
      },

      // ============================================
      // PRODUCTIVITY
      // ============================================
      {
        name: "Plan Tomorrow",
        description: "Plan your next day the night before",
        icon: "calendar",
        color: "#3b82f6",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 1,
      },
      {
        name: "Deep Work",
        description: "Focused work without distractions",
        icon: "flash",
        color: "#8b5cf6",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: 2,
        suggestedGoalUnit: "hours",
        suggestedScheduleType: "weekdays",
        suggestedScheduleDays: [1, 2, 3, 4, 5],
        suggestedTime: "09:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "Clean Up Email",
        description: "Process and organize your inbox",
        icon: "mail",
        color: "#06b6d4",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "weekdays",
        suggestedScheduleDays: [1, 2, 3, 4, 5],
        suggestedTime: "17:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Make Bed",
        description: "Start the day with a small win",
        icon: "bed",
        color: "#f59e0b",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 4,
      },
      {
        name: "Take Breaks",
        description: "Regular breaks for better focus",
        icon: "pause",
        color: "#10b981",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: 4,
        suggestedGoalUnit: "breaks",
        suggestedScheduleType: "weekdays",
        suggestedScheduleDays: [1, 2, 3, 4, 5],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 5,
      },
      {
        name: "Set Daily Goals",
        description: "Define 3 must-do tasks for today",
        icon: "checkmark-circle",
        color: "#22c55e",
        category: "productivity",
        habitType: "good",
        suggestedGoalValue: 3,
        suggestedGoalUnit: "goals",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 6,
      },

      // ============================================
      // SOCIAL
      // ============================================
      {
        name: "Call Parents",
        description: "Stay connected with family",
        icon: "call",
        color: "#ec4899",
        category: "social",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "weekends",
        suggestedScheduleDays: [0, 6],
        suggestedTime: "10:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 1,
      },
      {
        name: "Give Compliment",
        description: "Brighten someone's day",
        icon: "heart",
        color: "#f43f5e",
        category: "social",
        habitType: "good",
        suggestedGoalValue: 1,
        suggestedGoalUnit: "person",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "Help Someone",
        description: "Do a good deed daily",
        icon: "hand-left",
        color: "#10b981",
        category: "social",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Smile at Strangers",
        description: "Spread positivity",
        icon: "happy",
        color: "#f59e0b",
        category: "social",
        habitType: "good",
        suggestedGoalValue: 3,
        suggestedGoalUnit: "people",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 4,
      },
      {
        name: "Start Conversation",
        description: "Connect with someone new",
        icon: "chatbubbles",
        color: "#3b82f6",
        category: "social",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 5,
      },

      // ============================================
      // OTHER
      // ============================================
      {
        name: "Brush Teeth",
        description: "Maintain oral hygiene twice daily",
        icon: "sparkles",
        color: "#06b6d4",
        category: "other",
        habitType: "good",
        suggestedGoalValue: 2,
        suggestedGoalUnit: "times",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "07:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 1,
      },
      {
        name: "Wash Hands",
        description: "Keep hands clean throughout day",
        icon: "hand-right",
        color: "#3b82f6",
        category: "other",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: undefined,
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 2,
      },
      {
        name: "Get Sunlight",
        description: "Spend time outdoors in daylight",
        icon: "sunny",
        color: "#f59e0b",
        category: "other",
        habitType: "good",
        suggestedGoalValue: 30,
        suggestedGoalUnit: "minutes",
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "12:00",
        isPopular: true,
        relatedGoals: ["general_health"],
        order: 3,
      },
      {
        name: "Skincare Routine",
        description: "Take care of your skin",
        icon: "sparkles",
        color: "#ec4899",
        category: "other",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:30",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 4,
      },
      {
        name: "Floss",
        description: "Floss your teeth daily",
        icon: "sparkles",
        color: "#10b981",
        category: "other",
        habitType: "good",
        suggestedGoalValue: undefined,
        suggestedGoalUnit: undefined,
        suggestedScheduleType: "daily",
        suggestedScheduleDays: [0, 1, 2, 3, 4, 5, 6],
        suggestedTime: "21:00",
        isPopular: false,
        relatedGoals: ["general_health"],
        order: 5,
      },
    ];

    // Insert all templates
    for (const template of templates) {
      await ctx.db.insert("habitTemplates", template);
    }
  },
});

// Public mutation to seed templates (can be called from frontend)
// This is idempotent - safe to call multiple times
export const ensureTemplatesSeeded = mutation({
  args: {},
  handler: async (ctx): Promise<{ seeded: boolean; count: number }> => {
    // Check if templates already exist
    const existing = await ctx.db.query("habitTemplates").first();
    if (existing) {
      // Count existing templates
      const allTemplates = await ctx.db.query("habitTemplates").collect();
      return { seeded: false, count: allTemplates.length };
    }

    // Trigger the internal seed mutation
    await ctx.scheduler.runAfter(0, internal.habitTemplates.seedDefaults, {});
    
    return { seeded: true, count: 40 }; // Approximate count
  },
});

// Manually add a template (admin function)
export const addTemplate = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.string(),
    color: v.string(),
    category: habitCategoryValidator,
    habitType: v.union(
      v.literal("routine"),
      v.literal("good"),
      v.literal("bad"),
      v.literal("track"),
      v.literal("todo")
    ),
    suggestedGoalValue: v.optional(v.number()),
    suggestedGoalUnit: v.optional(v.string()),
    suggestedScheduleType: v.union(
      v.literal("daily"),
      v.literal("weekdays"),
      v.literal("weekends"),
      v.literal("custom")
    ),
    suggestedScheduleDays: v.array(v.number()),
    suggestedTime: v.optional(v.string()),
    isPopular: v.boolean(),
    relatedGoals: v.array(v.string()),
    order: v.number(),
  },
  handler: async (ctx, args): Promise<Id<"habitTemplates">> => {
    return await ctx.db.insert("habitTemplates", args);
  },
});
