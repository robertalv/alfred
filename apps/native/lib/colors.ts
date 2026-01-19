// Alfred Design System Colors
// Centralized color tokens for consistent theming across the app

export const COLORS = {
  // Base backgrounds
  background: "#111",
  backgroundSecondary: "#333",
  card: "#121212",
  cardHover: "#1a1a1a",
  
  // Borders
  border: "rgba(255, 255, 255, 0.05)",
  borderLight: "rgba(255, 255, 255, 0.1)",
  
  // Accent colors
  accent: "#3b82f6",      // Primary blue
  accentLight: "#60a5fa",
  accentDark: "#2563eb",
  
  // Voice mode (gold theme)
  gold: "#d4af37",
  goldLight: "#e6c64a",
  goldDark: "#b8962e",
  
  // Status colors
  success: "#10b981",
  successLight: "#34d399",
  warning: "#f97316",
  warningLight: "#fb923c",
  error: "#ef4444",
  errorLight: "#f87171",
  
  // Text
  text: "#ffffff",
  textSecondary: "#a1a1aa",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  
  // Transparent overlays
  overlay: "rgba(0, 0, 0, 0.5)",
  overlayDark: "rgba(0, 0, 0, 0.8)",
} as const;

// Category colors for coaches
export const CATEGORY_COLORS: Record<string, string> = {
  career: "#3b82f6",      // Blue
  productivity: "#f97316", // Orange
  mindset: "#8b5cf6",     // Purple
  creative: "#ec4899",    // Pink
  fitness: "#10b981",     // Green
  finance: "#eab308",     // Yellow
  custom: "#6366f1",      // Indigo
};

// Category emojis for coaches
export const CATEGORY_EMOJIS: Record<string, string> = {
  career: "💼",
  productivity: "⚡",
  mindset: "🧠",
  creative: "🎨",
  fitness: "💪",
  finance: "💰",
  custom: "✨",
};

// Time-based greeting suggestions
export const getContextualPrompts = (): { icon: string; text: string; coachCategory: string }[] => {
  const hour = new Date().getHours();
  
  if (hour >= 5 && hour < 12) {
    // Morning prompts
    return [
      { icon: "☀️", text: "Plan your day with Productivity Alfred", coachCategory: "productivity" },
      { icon: "💪", text: "Morning mindset check-in", coachCategory: "mindset" },
      { icon: "🎯", text: "Set today's top priority", coachCategory: "productivity" },
    ];
  } else if (hour >= 12 && hour < 17) {
    // Afternoon prompts
    return [
      { icon: "🎯", text: "Stuck on something? Get unstuck", coachCategory: "career" },
      { icon: "🧠", text: "Creative block? Let's brainstorm", coachCategory: "creative" },
      { icon: "⚡", text: "Energy check - optimize your afternoon", coachCategory: "productivity" },
    ];
  } else if (hour >= 17 && hour < 21) {
    // Evening prompts
    return [
      { icon: "📝", text: "Reflect on today's wins", coachCategory: "mindset" },
      { icon: "🎉", text: "Log an accomplishment", coachCategory: "career" },
      { icon: "🌙", text: "Wind down with intention", coachCategory: "mindset" },
    ];
  } else {
    // Late night prompts
    return [
      { icon: "🌙", text: "Prepare for tomorrow", coachCategory: "productivity" },
      { icon: "💭", text: "Journal your thoughts", coachCategory: "mindset" },
      { icon: "✨", text: "Dream big - what's next?", coachCategory: "career" },
    ];
  }
};

// Get greeting based on time of day
export const getGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// Get formatted date
export const formatDate = (date: Date = new Date()): string => {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
};

// Format relative time
export const formatRelativeTime = (timestamp: number): string => {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
};
