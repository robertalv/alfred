import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useEffect } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "../../components/habits";

// Achievement type definitions matching backend
const ACHIEVEMENT_TYPES: Record<string, { name: string; description: string; icon: string; color: string }> = {
  // First actions
  first_habit: { name: "First Step", description: "Created your first habit", icon: "star-outline", color: "#f59e0b" },
  first_completion: { name: "Getting Started", description: "Completed a habit for the first time", icon: "checkmark-circle-outline", color: "#10b981" },

  // Streak milestones
  streak_3: { name: "Hat Trick", description: "Achieved a 3-day streak", icon: "flame-outline", color: "#f97316" },
  streak_7: { name: "Week Warrior", description: "Achieved a 7-day streak", icon: "flame-outline", color: "#ef4444" },
  streak_14: { name: "Fortnight Fighter", description: "Achieved a 14-day streak", icon: "flame-outline", color: "#dc2626" },
  streak_30: { name: "Monthly Master", description: "Achieved a 30-day streak", icon: "flame-outline", color: "#b91c1c" },
  streak_60: { name: "Two Month Titan", description: "Achieved a 60-day streak", icon: "flame-outline", color: "#991b1b" },
  streak_100: { name: "Century Champion", description: "Achieved a 100-day streak", icon: "trophy-outline", color: "#fbbf24" },
  streak_365: { name: "Year of Dedication", description: "Achieved a 365-day streak", icon: "trophy-outline", color: "#f59e0b" },

  // Perfect days
  perfect_day: { name: "Perfect Day", description: "Completed all habits in a single day", icon: "sunny-outline", color: "#facc15" },
  perfect_week: { name: "Perfect Week", description: "Completed all habits for 7 consecutive days", icon: "ribbon-outline", color: "#8b5cf6" },
  perfect_month: { name: "Perfect Month", description: "Completed all habits for 30 consecutive days", icon: "medal-outline", color: "#ec4899" },

  // Quantity achievements
  habits_5: { name: "Getting Serious", description: "Created 5 active habits", icon: "list-outline", color: "#3b82f6" },
  habits_10: { name: "Habit Builder", description: "Created 10 active habits", icon: "list-outline", color: "#6366f1" },
  habits_25: { name: "Habit Master", description: "Created 25 active habits", icon: "list-outline", color: "#8b5cf6" },

  // Category achievements
  category_master_activity: { name: "Active Lifestyle", description: "Have 5 activity habits", icon: "fitness-outline", color: "#10b981" },
  category_master_health: { name: "Health Conscious", description: "Have 5 health habits", icon: "heart-outline", color: "#ef4444" },
  category_master_mental: { name: "Mind Master", description: "Have 5 mental wellbeing habits", icon: "leaf-outline", color: "#8b5cf6" },
  category_master_productivity: { name: "Productivity Pro", description: "Have 5 productivity habits", icon: "flash-outline", color: "#3b82f6" },

  // Time-based
  early_bird: { name: "Early Bird", description: "Completed a habit before 6 AM", icon: "sunny-outline", color: "#f97316" },
  night_owl: { name: "Night Owl", description: "Completed all daily habits after 10 PM", icon: "moon-outline", color: "#6366f1" },

  // Bad habit breaking
  clean_week: { name: "Clean Week", description: "Avoided a bad habit for 7 days", icon: "shield-checkmark-outline", color: "#10b981" },
  clean_month: { name: "Clean Month", description: "Avoided a bad habit for 30 days", icon: "shield-outline", color: "#059669" },

  // Comeback
  comeback: { name: "Comeback Kid", description: "Resumed habits after missing 7+ days", icon: "refresh-outline", color: "#06b6d4" },
};

// Group achievements by category
const ACHIEVEMENT_GROUPS = [
  {
    title: "First Steps",
    types: ["first_habit", "first_completion"],
  },
  {
    title: "Streak Milestones",
    types: ["streak_3", "streak_7", "streak_14", "streak_30", "streak_60", "streak_100", "streak_365"],
  },
  {
    title: "Perfect Performance",
    types: ["perfect_day", "perfect_week", "perfect_month"],
  },
  {
    title: "Habit Collection",
    types: ["habits_5", "habits_10", "habits_25"],
  },
  {
    title: "Category Mastery",
    types: ["category_master_activity", "category_master_health", "category_master_mental", "category_master_productivity"],
  },
  {
    title: "Time Challenges",
    types: ["early_bird", "night_owl"],
  },
  {
    title: "Breaking Bad Habits",
    types: ["clean_week", "clean_month"],
  },
  {
    title: "Special",
    types: ["comeback"],
  },
];

interface AchievementCardProps {
  type: string;
  details: { name: string; description: string; icon: string; color: string };
  unlocked: boolean;
  unlockedAt?: number;
}

function AchievementCard({ type, details, unlocked, unlockedAt }: AchievementCardProps) {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        padding: 14,
        borderRadius: 16,
        backgroundColor: unlocked ? `${details.color}10` : COLORS.card,
        borderWidth: 1,
        borderColor: unlocked ? `${details.color}30` : COLORS.border,
        marginBottom: 10,
        opacity: unlocked ? 1 : 0.5,
      }}
    >
      {/* Icon */}
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: unlocked ? `${details.color}25` : COLORS.mutedDark,
          marginRight: 14,
        }}
      >
        <Ionicons
          name={details.icon as any}
          size={24}
          color={unlocked ? details.color : COLORS.muted}
        />
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              color: unlocked ? COLORS.text : COLORS.muted,
              fontSize: 15,
              fontWeight: "600",
            }}
          >
            {details.name}
          </Text>
          {unlocked && (
            <Ionicons name="checkmark-circle" size={16} color={details.color} />
          )}
        </View>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 12,
            marginTop: 2,
          }}
        >
          {details.description}
        </Text>
        {unlocked && unlockedAt && (
          <Text
            style={{
              color: details.color,
              fontSize: 11,
              marginTop: 4,
            }}
          >
            Unlocked {formatDate(unlockedAt)}
          </Text>
        )}
      </View>

      {/* Lock icon for locked */}
      {!unlocked && (
        <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
      )}
    </View>
  );
}

export default function AchievementsScreen() {
  const router = useRouter();

  // Queries
  const userAchievements = useQuery(api.achievements.list);
  
  // Mutations
  const checkAndUnlock = useMutation(api.achievements.checkAndUnlock);

  // Check for new achievements on mount
  useEffect(() => {
    checkAndUnlock({});
  }, []);

  // Loading state
  if (userAchievements === undefined) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Spinner size="lg" />
        </View>
      </SafeAreaView>
    );
  }

  // Create a map of unlocked achievements for quick lookup
  const unlockedMap = new Map<string, { unlockedAt: number }>();
  for (const achievement of userAchievements) {
    unlockedMap.set(achievement.type, { unlockedAt: achievement.unlockedAt });
  }

  // Count stats
  const totalAchievements = Object.keys(ACHIEVEMENT_TYPES).length;
  const unlockedCount = userAchievements.length;
  const progressPercent = Math.round((unlockedCount / totalAchievements) * 100);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.border,
        }}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={{ padding: 4 }}
        >
          <Ionicons name="arrow-back" size={28} color={COLORS.text} />
        </Pressable>
        <Text
          style={{
            flex: 1,
            color: COLORS.text,
            fontSize: 18,
            fontWeight: "600",
            marginLeft: 12,
          }}
        >
          Achievements
        </Text>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 12,
            backgroundColor: `${COLORS.warning}20`,
          }}
        >
          <Text style={{ color: COLORS.warning, fontSize: 13, fontWeight: "600" }}>
            {unlockedCount}/{totalAchievements}
          </Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Card */}
        <View style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24 }}>
          <View
            style={{
              padding: 20,
              borderRadius: 24,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: `${COLORS.warning}20`,
                  marginRight: 16,
                }}
              >
                <Ionicons name="trophy-outline" size={28} color={COLORS.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "700" }}>
                  {unlockedCount} Unlocked
                </Text>
                <Text style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }}>
                  {totalAchievements - unlockedCount} more to discover
                </Text>
              </View>
            </View>

            {/* Progress bar */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                  Progress
                </Text>
                <Text style={{ color: COLORS.text, fontSize: 12, fontWeight: "600" }}>
                  {progressPercent}%
                </Text>
              </View>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: COLORS.mutedDark,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${progressPercent}%`,
                    borderRadius: 4,
                    backgroundColor: COLORS.warning,
                  }}
                />
              </View>
            </View>
          </View>
        </View>

        {/* Achievement Groups */}
        {ACHIEVEMENT_GROUPS.map((group) => {
          const groupUnlocked = group.types.filter((t) => unlockedMap.has(t)).length;
          
          return (
            <View key={group.title} style={{ marginBottom: 24 }}>
              {/* Group Header */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingHorizontal: 16,
                  marginBottom: 12,
                }}
              >
                <Text
                  style={{
                    color: COLORS.text,
                    fontSize: 16,
                    fontWeight: "600",
                  }}
                >
                  {group.title}
                </Text>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>
                  {groupUnlocked}/{group.types.length}
                </Text>
              </View>

              {/* Achievements */}
              <View style={{ paddingHorizontal: 16 }}>
                {group.types.map((type) => {
                  const details = ACHIEVEMENT_TYPES[type];
                  if (!details) return null;
                  
                  const unlocked = unlockedMap.has(type);
                  const unlockedAt = unlockedMap.get(type)?.unlockedAt;

                  return (
                    <AchievementCard
                      key={type}
                      type={type}
                      details={details}
                      unlocked={unlocked}
                      unlockedAt={unlockedAt}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
