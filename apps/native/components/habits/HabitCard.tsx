import { Ionicons } from "@expo/vector-icons";
import type { Doc } from "@alfred/backend/convex/_generated/dataModel";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, Text, View } from "react-native";

import { CATEGORY_CONFIG, COLORS, HABIT_ICONS, SCHEDULE_LABELS } from "./constants";
import { StreakBadge } from "./StreakBadge";

type Habit = Doc<"routines">;

type HabitCardProps = {
  habit: Habit;
  isCompletedToday?: boolean;
  onPress: () => void;
  onQuickComplete: () => void;
};

export function HabitCard({ 
  habit, 
  isCompletedToday = false, 
  onPress, 
  onQuickComplete 
}: HabitCardProps) {
  const habitType = habit.habitType || "routine";
  const category = habit.category || "other";
  const categoryConfig = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.other;
  const habitColor = habit.color || categoryConfig.color;
  
  // For bad habits, display logic is inverted
  const isBadHabit = habitType === "bad";
  const displayCompleted = isBadHabit ? !isCompletedToday : isCompletedToday;
  
  // Get icon
  const iconName = HABIT_ICONS[habit.icon] || HABIT_ICONS.default;
  
  // Determine if this is a simple habit (no steps) that can be quick-completed
  const isSimpleHabit = habitType !== "routine" || habit.steps.length === 0;

  return (
    <Pressable onPress={onPress} style={{ marginBottom: 12 }}>
      <View 
        style={{ 
          padding: 16,
          borderRadius: 24,
          backgroundColor: COLORS.card, 
          borderWidth: 1, 
          borderColor: displayCompleted ? `${habitColor}40` : COLORS.border,
          opacity: habit.archivedAt ? 0.6 : 1,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {/* Icon */}
          <View 
            style={{ 
              width: 48, 
              height: 48, 
              borderRadius: 16, 
              alignItems: "center", 
              justifyContent: "center",
              marginRight: 14,
              backgroundColor: displayCompleted 
                ? `${habitColor}30` 
                : `${habitColor}15`,
            }}
          >
            <Ionicons 
              name={iconName as any}
              size={24} 
              color={displayCompleted ? habitColor : `${habitColor}90`} 
            />
          </View>

          {/* Content */}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text 
                style={{ 
                  color: displayCompleted ? COLORS.text : COLORS.textSecondary, 
                  fontSize: 16, 
                  fontWeight: "600",
                  textDecorationLine: displayCompleted && habitType === "todo" 
                    ? "line-through" 
                    : "none",
                }}
                numberOfLines={1}
              >
                {habit.name}
              </Text>
              
              {/* Streak badge */}
              {(habit.currentStreak ?? 0) > 0 && habitType !== "track" && habitType !== "todo" && (
                <StreakBadge streak={habit.currentStreak ?? 0} size="small" />
              )}
            </View>

            {/* Subtitle */}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
              {/* Category badge */}
              <View 
                style={{ 
                  flexDirection: "row", 
                  alignItems: "center", 
                  backgroundColor: `${habitColor}15`,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 8,
                  marginRight: 8,
                }}
              >
                <Ionicons 
                  name={categoryConfig.icon as any} 
                  size={10} 
                  color={habitColor} 
                />
                <Text 
                  style={{ 
                    color: habitColor, 
                    fontSize: 10, 
                    marginLeft: 3,
                    fontWeight: "500",
                  }}
                >
                  {categoryConfig.label}
                </Text>
              </View>

              {/* Schedule */}
              {habit.scheduledTime && (
                <>
                  <Text style={{ color: COLORS.muted, fontSize: 11 }}>
                    {habit.scheduledTime}
                  </Text>
                  <View 
                    style={{ 
                      width: 3, 
                      height: 3, 
                      borderRadius: 1.5, 
                      backgroundColor: COLORS.mutedDark,
                      marginHorizontal: 6,
                    }} 
                  />
                </>
              )}
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>
                {SCHEDULE_LABELS[habit.scheduleType] || habit.scheduleType}
              </Text>

              {/* Goal indicator */}
              {habit.goalValue && habit.goalUnit && (
                <>
                  <View 
                    style={{ 
                      width: 3, 
                      height: 3, 
                      borderRadius: 1.5, 
                      backgroundColor: COLORS.mutedDark,
                      marginHorizontal: 6,
                    }} 
                  />
                  <Text style={{ color: COLORS.muted, fontSize: 11 }}>
                    {habit.goalValue} {habit.goalUnit}
                  </Text>
                </>
              )}
            </View>
          </View>

          {/* Quick complete button */}
          {isSimpleHabit && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onQuickComplete();
              }}
              hitSlop={8}
              style={{ padding: 4 }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: displayCompleted ? habitColor : COLORS.mutedDark,
                  backgroundColor: displayCompleted ? habitColor : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {displayCompleted && (
                  <Ionicons 
                    name={isBadHabit ? "close" : "checkmark"} 
                    size={18} 
                    color="#fff" 
                  />
                )}
              </View>
            </Pressable>
          )}
        </View>

        {/* Habit type indicator for special types */}
        {habitType === "bad" && (
          <View 
            style={{ 
              position: "absolute", 
              top: 8, 
              right: 8,
              backgroundColor: `${COLORS.error}20`,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 6,
            }}
          >
            <Text style={{ color: COLORS.error, fontSize: 9, fontWeight: "600" }}>
              AVOID
            </Text>
          </View>
        )}
        
        {habitType === "track" && (
          <View 
            style={{ 
              position: "absolute", 
              top: 8, 
              right: 8,
              backgroundColor: `${COLORS.accent}20`,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 6,
            }}
          >
            <Text style={{ color: COLORS.accent, fontSize: 9, fontWeight: "600" }}>
              TRACK
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
