import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// ============================================
// SHARED VALIDATORS
// ============================================

// Personal context schema for user onboarding (legacy - kept for chat coaching)
const personalContextValidator = v.object({
  role: v.string(),
  values: v.array(v.string()),
  goals: v.array(v.string()),
  communicationStyle: v.union(
    v.literal("direct"),
    v.literal("encouraging"),
    v.literal("socratic"),
    v.literal("analytical")
  ),
});

// Coach categories
const coachCategoryValidator = v.union(
  v.literal("career"),
  v.literal("productivity"),
  v.literal("mindset"),
  v.literal("creative"),
  v.literal("fitness"),
  v.literal("custom")
);

// Subscription status
const subscriptionStatusValidator = v.union(
  v.literal("free"),
  v.literal("premium"),
  v.literal("pro")
);

// Fitness goals
const fitnessGoalValidator = v.union(
  v.literal("lose_weight"),
  v.literal("build_muscle"),
  v.literal("maintain"),
  v.literal("general_health"),
  v.literal("endurance")
);

// Routine step types
const routineStepTypeValidator = v.union(
  v.literal("checkbox"),    // Simple complete/skip
  v.literal("timer"),       // Has a duration countdown
  v.literal("workout"),     // Links to a workout
  v.literal("meal"),        // Meal reminder
  v.literal("reminder")     // Just a notification
);

// Habit types
const habitTypeValidator = v.union(
  v.literal("routine"),     // Default - existing multi-step routines
  v.literal("good"),        // Starts uncompleted, marking increases value
  v.literal("bad"),         // Starts completed, marking reduces value
  v.literal("track"),       // Just logging, no goal/notifications
  v.literal("todo")         // One-time task, archived after completion
);

// Habit categories
const habitCategoryValidator = v.union(
  v.literal("activity"),     // Steps, Run, Cycle, Swim, etc.
  v.literal("health"),       // Burn Calories, Stand, Work Out
  v.literal("body"),         // Weight, Fat %, Blood Glucose
  v.literal("sleep"),        // Sleep tracking
  v.literal("mental"),       // Meditation, Gratitude, Journaling
  v.literal("nutrition"),    // Drink Water, Vitamins
  v.literal("productivity"), // Deep Work, Plan Tomorrow
  v.literal("social"),       // Call Parents, Give Compliment
  v.literal("other")         // Miscellaneous
);

// Routine step definition
const routineStepValidator = v.object({
  id: v.string(),           // Unique ID within routine
  name: v.string(),         // "Hydrate", "Stretch", etc.
  description: v.optional(v.string()),
  icon: v.optional(v.string()),
  type: routineStepTypeValidator,
  durationMinutes: v.optional(v.number()), // For timer type
  workoutId: v.optional(v.id("workouts")), // For workout type
});

// Scheduled item for daily plan
const scheduledItemValidator = v.object({
  id: v.string(),
  time: v.string(),         // "06:30"
  type: v.union(
    v.literal("routine"),
    v.literal("workout"),
    v.literal("meal"),
    v.literal("event"),
    v.literal("reminder")
  ),
  title: v.string(),
  description: v.optional(v.string()),
  routineId: v.optional(v.id("routines")),
  workoutId: v.optional(v.id("workouts")),
  completed: v.boolean(),
  skipped: v.boolean(),
});

// Exercise definition
const exerciseValidator = v.object({
  id: v.string(),
  name: v.string(),
  sets: v.number(),
  reps: v.optional(v.number()),        // For strength
  durationSeconds: v.optional(v.number()), // For cardio/timed
  weight: v.optional(v.number()),      // In lbs or kg
  restSeconds: v.number(),
  notes: v.optional(v.string()),
});

// Completed exercise log
const completedExerciseValidator = v.object({
  exerciseId: v.string(),
  name: v.string(),
  setsCompleted: v.array(v.object({
    reps: v.number(),
    weight: v.optional(v.number()),
    completed: v.boolean(),
  })),
});

// Weather data
const weatherValidator = v.object({
  temp: v.number(),
  condition: v.string(),
  icon: v.string(),
  humidity: v.optional(v.number()),
});

// ============================================
// SCHEMA DEFINITION
// ============================================

export default defineSchema({
  // ============================================
  // USER & AUTH
  // ============================================
  
  // User profiles - extends Better-Auth users with Alfred-specific data
  users: defineTable({
    authUserId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),         // Optional - set during onboarding if not from OAuth
    image: v.optional(v.string()),        // Profile image URL from OAuth provider
    // Legacy personal context (for chat coaching)
    personalContext: v.optional(personalContextValidator),
    // Subscription management
    subscriptionStatus: subscriptionStatusValidator,
    revenueCatUserId: v.optional(v.string()),
    // Usage tracking
    messageCount: v.number(),
    messageResetDate: v.number(),
    // Coaching streak tracking
    currentStreak: v.optional(v.number()),     // Current consecutive days of coaching
    longestStreak: v.optional(v.number()),     // Longest streak ever achieved
    lastActiveDate: v.optional(v.string()),    // Last date user had a coaching session (YYYY-MM-DD)
    // Onboarding status
    onboardingCompleted: v.optional(v.boolean()),
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_auth_user_id", ["authUserId"])
    .index("by_email", ["email"]),

  // User preferences - detailed settings for Alfred Life OS
  userPreferences: defineTable({
    userId: v.id("users"),
    // Schedule
    timezone: v.string(),               // "America/New_York"
    wakeTime: v.string(),               // "06:00"
    sleepTime: v.string(),              // "22:00"
    // Goals
    fitnessGoal: fitnessGoalValidator,
    weeklyWorkoutTarget: v.number(),    // How many workouts per week
    // Notifications
    notificationsEnabled: v.boolean(),
    pushToken: v.optional(v.string()),  // Expo push token
    morningBriefingEnabled: v.boolean(),
    routineRemindersEnabled: v.boolean(),
    // Location (for weather & "time to leave")
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  // ============================================
  // COACHES & CHAT (existing)
  // ============================================

  coaches: defineTable({
    name: v.string(),
    description: v.string(),
    systemPrompt: v.string(),
    category: coachCategoryValidator,
    isDefault: v.boolean(),
    creatorId: v.optional(v.id("users")),
    isPublic: v.boolean(),
    cloneCount: v.number(),
    rating: v.optional(v.number()),
    ratingCount: v.number(),
    icon: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_category", ["category"])
    .index("by_creator", ["creatorId"])
    .index("by_is_default", ["isDefault"])
    .index("by_is_public", ["isPublic"]),

  conversations: defineTable({
    userId: v.id("users"),
    coachId: v.id("coaches"),
    title: v.string(),
    lastMessageAt: v.number(),
    lastMessagePreview: v.optional(v.string()),
    messageCount: v.number(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_coach", ["userId", "coachId"])
    .index("by_last_message", ["userId", "lastMessageAt"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    timestamp: v.number(),
  }).index("by_conversation", ["conversationId"]),

  insights: defineTable({
    userId: v.id("users"),
    conversationId: v.id("conversations"),
    coachId: v.id("coaches"),
    content: v.string(),
    category: v.string(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_conversation", ["conversationId"])
    .index("by_user_and_category", ["userId", "category"]),

  // ============================================
  // ROUTINES
  // ============================================

  // Routine templates (user's routines) - Extended for habits
  routines: defineTable({
    userId: v.id("users"),
    name: v.string(),                   // "Morning Routine"
    description: v.optional(v.string()),
    icon: v.string(),                   // Emoji or icon name
    // Schedule
    scheduleType: v.union(
      v.literal("daily"),
      v.literal("weekdays"),
      v.literal("weekends"),
      v.literal("custom")
    ),
    scheduleDays: v.array(v.number()),  // [0,1,2,3,4,5,6] for days (0=Sunday)
    scheduledTime: v.string(),          // "06:30"
    // Steps (for routine type only)
    steps: v.array(routineStepValidator),
    // Status
    isActive: v.boolean(),
    isDefault: v.boolean(),             // System-generated default
    
    // ============================================
    // HABIT-SPECIFIC FIELDS (new)
    // ============================================
    
    // Habit type - determines behavior
    habitType: v.optional(habitTypeValidator), // Default: "routine"
    
    // Category for organization
    category: v.optional(habitCategoryValidator),
    
    // Goal tracking
    goalValue: v.optional(v.number()),       // Target value (e.g., 8 glasses)
    goalUnit: v.optional(v.string()),        // "glasses", "minutes", "steps"
    trackAverage: v.optional(v.boolean()),   // Show rolling average
    
    // Appearance
    color: v.optional(v.string()),           // Hex color (e.g., "#10b981")
    
    // Reminders
    reminderEnabled: v.optional(v.boolean()),
    reminderOffset: v.optional(v.number()),  // Minutes before scheduled time
    
    // Additional settings
    urlLink: v.optional(v.string()),         // Related resource link
    groupId: v.optional(v.id("habitGroups")), // For organizing habits
    
    // Lifecycle
    startDate: v.optional(v.string()),       // When to start showing (YYYY-MM-DD)
    endDate: v.optional(v.string()),         // When to stop (for todos/temp habits)
    archivedAt: v.optional(v.number()),      // Null = active, timestamp = archived
    
    // Streak tracking (cached for performance)
    currentStreak: v.optional(v.number()),
    longestStreak: v.optional(v.number()),
    lastCompletedDate: v.optional(v.string()),
    
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_active", ["userId", "isActive"])
    .index("by_user_category", ["userId", "category"])
    .index("by_user_habit_type", ["userId", "habitType"])
    .index("by_group", ["groupId"]),

  // Routine execution logs - Extended for habit tracking
  routineLogs: defineTable({
    userId: v.id("users"),
    routineId: v.id("routines"),
    date: v.string(),                   // "2026-01-17"
    status: v.union(
      v.literal("pending"),
      v.literal("in_progress"),
      v.literal("completed"),
      v.literal("partial"),
      v.literal("skipped")
    ),
    stepsCompleted: v.array(v.string()), // Step IDs that were completed
    stepsSkipped: v.array(v.object({
      stepId: v.string(),
      reason: v.optional(v.string()),
    })),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    
    // ============================================
    // HABIT-SPECIFIC FIELDS (new)
    // ============================================
    
    // For quantitative tracking (e.g., "8 glasses of water")
    value: v.optional(v.number()),
    
    // Optional notes
    notes: v.optional(v.string()),
    
    // Whether this log counts towards streak
    countsForStreak: v.optional(v.boolean()),
    
    // Timestamps
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_date", ["userId", "date"])
    .index("by_routine", ["routineId"])
    .index("by_user_routine_date", ["userId", "routineId", "date"])
    .index("by_routine_date", ["routineId", "date"]),

  // ============================================
  // DAILY PLANS
  // ============================================

  // Generated daily plan
  dailyPlans: defineTable({
    userId: v.id("users"),
    date: v.string(),                   // "2026-01-17"
    // Morning briefing
    briefingDelivered: v.boolean(),
    briefingMessage: v.optional(v.string()),
    // Weather
    weather: v.optional(weatherValidator),
    // Scheduled items for the day
    scheduledItems: v.array(scheduledItemValidator),
    currentItemIndex: v.number(),       // Which item is "current"
    // Stats
    itemsCompleted: v.number(),
    itemsSkipped: v.number(),
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_date", ["userId", "date"]),

  // ============================================
  // WORKOUTS
  // ============================================

  // Workout templates
  workouts: defineTable({
    userId: v.id("users"),
    name: v.string(),                   // "Upper Body Strength"
    description: v.optional(v.string()),
    type: v.union(
      v.literal("strength"),
      v.literal("cardio"),
      v.literal("flexibility"),
      v.literal("hiit"),
      v.literal("mixed")
    ),
    exercises: v.array(exerciseValidator),
    estimatedDurationMinutes: v.number(),
    isDefault: v.boolean(),             // System-generated default
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"]),

  // Workout execution logs
  workoutLogs: defineTable({
    userId: v.id("users"),
    workoutId: v.id("workouts"),
    routineLogId: v.optional(v.id("routineLogs")), // If done as part of routine
    date: v.string(),
    status: v.union(
      v.literal("in_progress"),
      v.literal("completed"),
      v.literal("partial"),
      v.literal("skipped")
    ),
    exercises: v.array(completedExerciseValidator),
    durationMinutes: v.optional(v.number()),
    notes: v.optional(v.string()),
    // Timestamps
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_date", ["userId", "date"])
    .index("by_workout", ["workoutId"]),

  // ============================================
  // MEALS
  // ============================================

  meals: defineTable({
    userId: v.id("users"),
    date: v.string(),
    mealType: v.union(
      v.literal("breakfast"),
      v.literal("lunch"),
      v.literal("dinner"),
      v.literal("snack")
    ),
    scheduledTime: v.optional(v.string()), // "12:30"
    // AI recommendation
    recommendation: v.optional(v.string()),
    recommendedCalories: v.optional(v.number()),
    recommendedProtein: v.optional(v.number()),
    // Logging
    logged: v.boolean(),
    actualMeal: v.optional(v.string()),
    actualCalories: v.optional(v.number()),
    // Timestamps
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_date", ["userId", "date"]),

  // ============================================
  // BEHAVIOR & INSIGHTS
  // ============================================

  // Behavior patterns (AI-generated insights)
  behaviorPatterns: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("optimal_time"),        // Best time for certain activities
      v.literal("skip_pattern"),        // What gets skipped and when
      v.literal("completion_trend"),    // Overall completion over time
      v.literal("workout_performance"), // Workout progress
      v.literal("sleep_correlation")    // How sleep affects performance
    ),
    data: v.string(),                   // JSON string with pattern data
    confidence: v.number(),             // 0-1 confidence score
    // Timestamps
    generatedAt: v.number(),
    expiresAt: v.number(),              // When to regenerate
  })
    .index("by_user", ["userId"])
    .index("by_user_type", ["userId", "type"]),

  // ============================================
  // NOTIFICATIONS
  // ============================================

  // Scheduled notifications
  scheduledNotifications: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("morning_briefing"),
      v.literal("routine_reminder"),
      v.literal("workout_reminder"),
      v.literal("meal_reminder"),
      v.literal("transition"),          // "Time to leave"
      v.literal("daily_summary"),
      v.literal("habit_reminder"),      // Habit-specific reminder
      v.literal("streak_at_risk"),      // Warning about losing streak
      v.literal("achievement_unlocked") // Badge unlocked
    ),
    scheduledFor: v.number(),           // Timestamp
    title: v.string(),
    body: v.string(),
    data: v.optional(v.string()),       // JSON payload
    sent: v.boolean(),
    // Habit-specific (new)
    habitId: v.optional(v.id("routines")),
    // Timestamps
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_scheduled", ["scheduledFor", "sent"])
    .index("by_user_pending", ["userId", "sent"])
    .index("by_habit", ["habitId"]),

  // ============================================
  // HABITS - NEW TABLES
  // ============================================

  // Habit groups for organization
  habitGroups: defineTable({
    userId: v.id("users"),
    name: v.string(),                    // "Morning Habits", "Health Goals"
    icon: v.optional(v.string()),        // Icon name
    color: v.optional(v.string()),       // Hex color
    order: v.number(),                   // Display order
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_order", ["userId", "order"]),

  // Habit templates library (pre-built habits)
  habitTemplates: defineTable({
    name: v.string(),                    // "Drink Water"
    description: v.optional(v.string()), // "Stay hydrated throughout the day"
    icon: v.string(),                    // Icon name
    color: v.string(),                   // Hex color
    category: habitCategoryValidator,
    habitType: habitTypeValidator,
    // Suggested configuration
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
    // Metadata
    isPopular: v.boolean(),              // Show in "Most Popular" section
    relatedGoals: v.array(v.string()),   // ["lose_weight", "build_muscle"] for recommendations
    order: v.number(),                   // Display order within category
  })
    .index("by_category", ["category"])
    .index("by_is_popular", ["isPopular"])
    .index("by_category_order", ["category", "order"]),

  // User achievements/badges
  achievements: defineTable({
    userId: v.id("users"),
    type: v.string(),                    // "streak_7", "first_habit", "perfect_week"
    habitId: v.optional(v.id("routines")), // Related habit (if applicable)
    unlockedAt: v.number(),              // Timestamp when unlocked
    data: v.optional(v.string()),        // JSON metadata (e.g., streak count)
    notified: v.boolean(),               // Whether user was notified
  })
    .index("by_user", ["userId"])
    .index("by_user_type", ["userId", "type"])
    .index("by_user_habit", ["userId", "habitId"]),

  // User habit settings/preferences
  habitSettings: defineTable({
    userId: v.id("users"),
    // Vacation mode
    vacationModeEnabled: v.boolean(),
    vacationStart: v.optional(v.string()), // YYYY-MM-DD
    vacationEnd: v.optional(v.string()),   // YYYY-MM-DD
    // Display preferences
    weekStartDay: v.number(),            // 0=Sunday, 1=Monday
    dayStartTime: v.string(),            // "00:00" or "04:00" for night owls
    // Feedback preferences
    soundEnabled: v.boolean(),
    hapticEnabled: v.boolean(),
    // Logging preferences
    futureLoggingEnabled: v.boolean(),   // Allow logging future dates
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),
});
