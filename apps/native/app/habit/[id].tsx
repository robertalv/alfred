import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  COLORS,
  CATEGORY_CONFIG,
  HABIT_TYPE_CONFIG,
  SCHEDULE_LABELS,
  StreakBadge,
} from "../../components/habits";

export default function HabitDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const habitId = id as Id<"routines">;

  // Queries
  const habit = useQuery(api.routines.get, { id: habitId });
  const statistics = useQuery(api.routineLogs.getHabitStatistics, { habitId });

  // Mutations
  const archiveHabit = useMutation(api.routines.archiveHabit);
  const unarchiveHabit = useMutation(api.routines.unarchiveHabit);
  const freshStart = useMutation(api.routines.freshStart);
  const removeHabit = useMutation(api.routines.remove);

  // State
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Loading state
  if (habit === undefined || statistics === undefined) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Spinner size="lg" />
        </View>
      </SafeAreaView>
    );
  }

  // Not found state
  if (!habit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
          <Ionicons name="alert-circle-outline" size={64} color={COLORS.muted} />
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600", marginTop: 16 }}>
            Habit not found
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={{
              marginTop: 24,
              paddingHorizontal: 24,
              paddingVertical: 12,
              borderRadius: 16,
              backgroundColor: COLORS.accent,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const categoryConfig = CATEGORY_CONFIG[habit.category || "other"];
  const typeConfig = HABIT_TYPE_CONFIG[habit.habitType || "good"];
  const isArchived = !!habit.archivedAt;

  const handleArchive = async () => {
    Alert.alert(
      isArchived ? "Unarchive Habit" : "Archive Habit",
      isArchived
        ? "This habit will appear in your active list again."
        : "This habit will be moved to archived. You can restore it later.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isArchived ? "Unarchive" : "Archive",
          onPress: async () => {
            setIsActionLoading(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            try {
              if (isArchived) {
                await unarchiveHabit({ id: habitId });
              } else {
                await archiveHabit({ id: habitId });
              }
              router.back();
            } catch (error) {
              console.error("Error archiving habit:", error);
              Alert.alert("Error", "Failed to update habit. Please try again.");
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleFreshStart = async () => {
    Alert.alert(
      "Fresh Start",
      "This will reset all your streak data and delete all logs for this habit. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            setIsActionLoading(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            try {
              await freshStart({ id: habitId });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (error) {
              console.error("Error resetting habit:", error);
              Alert.alert("Error", "Failed to reset habit. Please try again.");
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDelete = async () => {
    Alert.alert(
      "Delete Habit",
      "This will permanently delete this habit and all its data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setIsActionLoading(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            try {
              await removeHabit({ id: habitId });
              router.back();
            } catch (error) {
              console.error("Error deleting habit:", error);
              Alert.alert("Error", "Failed to delete habit. Please try again.");
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // Calculate completion for last 7 days
  const last7Completed = statistics.last7Days.filter(
    (d) => d.status === "completed"
  ).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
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
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
            Habit Details
          </Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push(`/habit/edit?id=${habitId}` as Href);
            }}
            style={{ padding: 4 }}
          >
            <Ionicons name="create-outline" size={24} color={COLORS.accent} />
          </Pressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Habit Header Card */}
        <View
          style={{
            padding: 20,
            borderRadius: 24,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
            marginBottom: 20,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {/* Icon */}
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: `${categoryConfig?.color || COLORS.accent}20`,
                marginRight: 16,
              }}
            >
              <Ionicons
                name={(habit.icon || "checkmark-circle-outline") as any}
                size={32}
                color={categoryConfig?.color || COLORS.accent}
              />
            </View>

            {/* Info */}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Text
                  style={{
                    color: COLORS.text,
                    fontSize: 22,
                    fontWeight: "700",
                  }}
                  numberOfLines={2}
                >
                  {habit.name}
                </Text>
                {(habit.currentStreak ?? 0) > 0 && (
                  <StreakBadge streak={habit.currentStreak ?? 0} size="medium" />
                )}
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, flexWrap: "wrap", gap: 8 }}>
                {/* Category badge */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12,
                    backgroundColor: `${categoryConfig?.color}20`,
                  }}
                >
                  <Ionicons
                    name={categoryConfig?.icon as any}
                    size={14}
                    color={categoryConfig?.color}
                  />
                  <Text
                    style={{
                      color: categoryConfig?.color,
                      fontSize: 12,
                      fontWeight: "500",
                      marginLeft: 4,
                    }}
                  >
                    {categoryConfig?.label}
                  </Text>
                </View>

                {/* Type badge */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12,
                    backgroundColor: `${COLORS.muted}15`,
                  }}
                >
                  <Ionicons
                    name={typeConfig?.icon as any}
                    size={14}
                    color={COLORS.muted}
                  />
                  <Text
                    style={{
                      color: COLORS.muted,
                      fontSize: 12,
                      fontWeight: "500",
                      marginLeft: 4,
                    }}
                  >
                    {typeConfig?.label}
                  </Text>
                </View>

                {/* Archived badge */}
                {isArchived && (
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 12,
                      backgroundColor: `${COLORS.warning}20`,
                    }}
                  >
                    <Text
                      style={{
                        color: COLORS.warning,
                        fontSize: 12,
                        fontWeight: "500",
                      }}
                    >
                      Archived
                    </Text>
                  </View>
                )}
              </View>

              {/* Schedule */}
              <Text style={{ color: COLORS.muted, fontSize: 13, marginTop: 8 }}>
                {SCHEDULE_LABELS[habit.scheduleType] || habit.scheduleType}
                {habit.scheduledTime && ` at ${habit.scheduledTime}`}
              </Text>
            </View>
          </View>

          {/* Goal info */}
          {habit.goalValue && (
            <View
              style={{
                marginTop: 16,
                paddingTop: 16,
                borderTopWidth: 1,
                borderTopColor: COLORS.border,
              }}
            >
              <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 4 }}>
                Daily Goal
              </Text>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
                {habit.goalValue} {habit.goalUnit || "times"}
              </Text>
            </View>
          )}
        </View>

        {/* Statistics Card */}
        <View
          style={{
            padding: 20,
            borderRadius: 24,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
            marginBottom: 20,
          }}
        >
          <Text
            style={{
              color: COLORS.textSecondary,
              fontSize: 12,
              fontWeight: "600",
              textTransform: "uppercase",
              letterSpacing: 1,
              marginBottom: 16,
            }}
          >
            Statistics
          </Text>

          {/* Streak row */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-around",
              marginBottom: 20,
            }}
          >
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.success, fontSize: 32, fontWeight: "700" }}>
                {statistics.currentStreak}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
                Current Streak
              </Text>
            </View>
            <View
              style={{
                width: 1,
                backgroundColor: COLORS.border,
              }}
            />
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.warning, fontSize: 32, fontWeight: "700" }}>
                {statistics.longestStreak}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
                Longest Streak
              </Text>
            </View>
          </View>

          {/* Completion rate */}
          <View
            style={{
              padding: 16,
              borderRadius: 16,
              backgroundColor: COLORS.background,
              marginBottom: 16,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                Completion Rate
              </Text>
              <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: "600" }}>
                {statistics.completionRate}%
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
                  width: `${statistics.completionRate}%`,
                  borderRadius: 4,
                  backgroundColor: COLORS.success,
                }}
              />
            </View>
          </View>

          {/* Last 7 days */}
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                Last 7 Days
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>
                {last7Completed}/7 completed
              </Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {statistics.last7Days.slice().reverse().map((day, index) => {
                const isCompleted = day.status === "completed";
                const date = new Date(day.date);
                const dayLabel = date.toLocaleDateString("en-US", { weekday: "short" }).charAt(0);
                
                return (
                  <View key={day.date} style={{ alignItems: "center" }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isCompleted
                          ? COLORS.success
                          : COLORS.mutedDark,
                      }}
                    >
                      {isCompleted ? (
                        <Ionicons name="checkmark" size={20} color="#fff" />
                      ) : (
                        <Text style={{ color: COLORS.muted, fontSize: 14, fontWeight: "500" }}>
                          {date.getDate()}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={{
                        color: COLORS.muted,
                        fontSize: 10,
                        marginTop: 4,
                      }}
                    >
                      {dayLabel}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* View Full Calendar button */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(`/habit/calendar?id=${habitId}` as Href);
              }}
              style={{
                marginTop: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 12,
                borderRadius: 12,
                backgroundColor: COLORS.background,
              }}
            >
              <Ionicons name="calendar-outline" size={18} color={COLORS.accent} />
              <Text style={{ color: COLORS.accent, fontWeight: "600", marginLeft: 8 }}>
                View Full Calendar
              </Text>
            </Pressable>
          </View>

          {/* Average value (for tracking habits) */}
          {statistics.averageValue !== undefined && (
            <View
              style={{
                marginTop: 16,
                paddingTop: 16,
                borderTopWidth: 1,
                borderTopColor: COLORS.border,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                  Average Value
                </Text>
                <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: "600" }}>
                  {statistics.averageValue.toFixed(1)} {habit.goalUnit || ""}
                </Text>
              </View>
            </View>
          )}

          {/* Total logs */}
          <View
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTopWidth: 1,
              borderTopColor: COLORS.border,
              flexDirection: "row",
              justifyContent: "space-around",
            }}
          >
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
                {statistics.totalLogs}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>Total Logs</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.success, fontSize: 18, fontWeight: "600" }}>
                {statistics.completed}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>Completed</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.warning, fontSize: 18, fontWeight: "600" }}>
                {statistics.partial}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>Partial</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: COLORS.error, fontSize: 18, fontWeight: "600" }}>
                {statistics.skipped}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>Skipped</Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        <View
          style={{
            padding: 16,
            borderRadius: 24,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
            marginBottom: 40,
          }}
        >
          <Text
            style={{
              color: COLORS.textSecondary,
              fontSize: 12,
              fontWeight: "600",
              textTransform: "uppercase",
              letterSpacing: 1,
              marginBottom: 12,
            }}
          >
            Actions
          </Text>

          {/* Archive/Unarchive */}
          <Pressable
            onPress={handleArchive}
            disabled={isActionLoading}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 14,
              borderRadius: 12,
              backgroundColor: COLORS.background,
              marginBottom: 8,
              opacity: isActionLoading ? 0.5 : 1,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: `${COLORS.warning}20`,
                marginRight: 12,
              }}
            >
              <Ionicons
                name={isArchived ? "arrow-undo-outline" : "archive-outline"}
                size={20}
                color={COLORS.warning}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: "500" }}>
                {isArchived ? "Unarchive" : "Archive"}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 1 }}>
                {isArchived ? "Restore this habit to active list" : "Hide from active habits"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </Pressable>

          {/* Fresh Start */}
          <Pressable
            onPress={handleFreshStart}
            disabled={isActionLoading}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 14,
              borderRadius: 12,
              backgroundColor: COLORS.background,
              marginBottom: 8,
              opacity: isActionLoading ? 0.5 : 1,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: `${COLORS.accent}20`,
                marginRight: 12,
              }}
            >
              <Ionicons name="refresh-outline" size={20} color={COLORS.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: "500" }}>
                Fresh Start
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 1 }}>
                Reset all streaks and clear history
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </Pressable>

          {/* Delete */}
          <Pressable
            onPress={handleDelete}
            disabled={isActionLoading}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 14,
              borderRadius: 12,
              backgroundColor: COLORS.background,
              opacity: isActionLoading ? 0.5 : 1,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: `${COLORS.error}20`,
                marginRight: 12,
              }}
            >
              <Ionicons name="trash-outline" size={20} color={COLORS.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.error, fontSize: 15, fontWeight: "500" }}>
                Delete Habit
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 1 }}>
                Permanently remove this habit
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
