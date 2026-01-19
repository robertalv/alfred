// Design tokens for habits UI
export const COLORS = {
  background: "#050505",
  card: "#121212",
  cardHover: "#1a1a1a",
  border: "rgba(255, 255, 255, 0.05)",
  accent: "#3b82f6",
  success: "#10b981",
  warning: "#f97316",
  error: "#ef4444",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  text: "#ffffff",
  textSecondary: "#a1a1aa",
};

// Category colors and icons
export const CATEGORY_CONFIG: Record<string, { color: string; icon: string; label: string }> = {
  activity: { color: "#10b981", icon: "walk-outline", label: "Activity" },
  health: { color: "#ef4444", icon: "heart-outline", label: "Health" },
  body: { color: "#8b5cf6", icon: "body-outline", label: "Body" },
  sleep: { color: "#6366f1", icon: "moon-outline", label: "Sleep" },
  mental: { color: "#06b6d4", icon: "leaf-outline", label: "Mental" },
  nutrition: { color: "#f97316", icon: "nutrition-outline", label: "Nutrition" },
  productivity: { color: "#eab308", icon: "flash-outline", label: "Productivity" },
  social: { color: "#ec4899", icon: "people-outline", label: "Social" },
  other: { color: "#71717a", icon: "ellipsis-horizontal-outline", label: "Other" },
};

// Habit type configurations
export const HABIT_TYPE_CONFIG: Record<string, { label: string; description: string; icon: string }> = {
  good: { 
    label: "Good Habit", 
    description: "Build a positive habit - complete daily to grow your streak",
    icon: "checkmark-circle-outline" 
  },
  bad: { 
    label: "Bad Habit", 
    description: "Break a bad habit - track abstinence days",
    icon: "close-circle-outline" 
  },
  track: { 
    label: "Tracking", 
    description: "Just track values without goals or notifications",
    icon: "analytics-outline" 
  },
  todo: { 
    label: "One-Time Task", 
    description: "Complete once and it's done",
    icon: "checkbox-outline" 
  },
};

// Icon mapping for common habits
export const HABIT_ICONS: Record<string, string> = {
  // Activity
  walk: "walk-outline",
  run: "speedometer-outline",
  cycle: "bicycle-outline",
  swim: "water-outline",
  workout: "barbell-outline",
  yoga: "body-outline",
  // Health
  heart: "heart-outline",
  pulse: "pulse-outline",
  medical: "medkit-outline",
  // Body
  scale: "scale-outline",
  body: "body-outline",
  // Sleep
  moon: "moon-outline",
  bed: "bed-outline",
  alarm: "alarm-outline",
  // Mental
  meditation: "leaf-outline",
  journal: "book-outline",
  gratitude: "happy-outline",
  brain: "bulb-outline",
  // Nutrition
  water: "water-outline",
  food: "restaurant-outline",
  apple: "nutrition-outline",
  coffee: "cafe-outline",
  vitamins: "fitness-outline",
  // Productivity
  focus: "flash-outline",
  code: "code-slash-outline",
  read: "book-outline",
  write: "create-outline",
  plan: "calendar-outline",
  // Social
  call: "call-outline",
  people: "people-outline",
  chat: "chatbubble-outline",
  // Other
  default: "checkbox-outline",
  star: "star-outline",
  flag: "flag-outline",
  checkmark: "checkmark-circle-outline",
};

// Schedule type labels
export const SCHEDULE_LABELS: Record<string, string> = {
  daily: "Every day",
  weekdays: "Weekdays",
  weekends: "Weekends",
  custom: "Custom",
};
