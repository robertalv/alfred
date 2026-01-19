import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc, Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useMemo } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS, CATEGORY_CONFIG, HabitCard } from "../../../components/habits";

type HabitGroup = Doc<"habitGroups">;
type Routine = Doc<"routines">;

function EmptyHabitsState({
  onAddHabits,
}: {
  onAddHabits: () => void;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: `${COLORS.accent}15`,
          marginBottom: 16,
        }}
      >
        <Ionicons
          name="list-outline"
          size={32}
          color={COLORS.accent}
        />
      </View>
      <Text
        style={{
          color: COLORS.text,
          fontSize: 18,
          fontWeight: "600",
          textAlign: "center",
          marginBottom: 8,
        }}
      >
        No habits in this group
      </Text>
      <Text
        style={{
          color: COLORS.muted,
          textAlign: "center",
          marginBottom: 24,
        }}
      >
        Add habits to organize them together
      </Text>
      <Pressable
        style={{
          paddingVertical: 14,
          paddingHorizontal: 24,
          borderRadius: 16,
          backgroundColor: COLORS.accent,
          alignItems: "center",
        }}
        onPress={onAddHabits}
      >
        <Text style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}>
          Add Habits
        </Text>
      </Pressable>
    </View>
  );
}

function HabitRow({
  habit,
  groupColor,
  isCompletedToday,
  onPress,
  onRemove,
  onQuickComplete,
}: {
  habit: Routine;
  groupColor: string;
  isCompletedToday: boolean;
  onPress: () => void;
  onRemove: () => void;
  onQuickComplete: () => void;
}) {
  const categoryConfig = CATEGORY_CONFIG[habit.category || "other"] || CATEGORY_CONFIG.other;
  const habitIcon = habit.icon || categoryConfig.icon;

  return (
    <View style={{ marginBottom: 12 }}>
      <HabitCard
        habit={habit}
        isCompletedToday={isCompletedToday}
        onPress={onPress}
        onQuickComplete={onQuickComplete}
      />
      {/* Remove from group button */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onRemove();
        }}
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: `${COLORS.error}20`,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="close" size={16} color={COLORS.error} />
      </Pressable>
    </View>
  );
}

export default function GroupDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = id as Id<"habitGroups">;

  // Queries
  const group = useQuery(api.habitGroups.get, { id: groupId });
  const habitsInGroup = useQuery(api.habitGroups.getHabitsInGroup, { groupId });
  const todayLogs = useQuery(api.routineLogs.getForDate, {
    date: new Date().toISOString().split("T")[0],
  });

  // Mutations
  const removeHabit = useMutation(api.habitGroups.removeHabit);
  const logHabit = useMutation(api.routineLogs.logHabit);
  const undoLog = useMutation(api.routineLogs.undoLog);
  const logBadHabit = useMutation(api.routineLogs.logBadHabit);

  // Create a map of habit ID to today's log status
  const todayStatusMap = useMemo(() => {
    const map = new Map<string, boolean>();
    if (todayLogs) {
      for (const log of todayLogs) {
        map.set(log.routineId, log.status === "completed");
      }
    }
    return map;
  }, [todayLogs]);

  // Loading state
  if (group === undefined || habitsInGroup === undefined) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: COLORS.background,
        }}
      >
        <Spinner size="lg" />
      </View>
    );
  }

  // Group not found
  if (group === null) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
          <Ionicons name="alert-circle-outline" size={64} color={COLORS.error} />
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600", marginTop: 16 }}>
            Group not found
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

  const groupColor = group.color || COLORS.accent;
  const groupIcon = group.icon || "folder-outline";

  const handleAddHabits = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/habit/groups/assign?groupId=${groupId}` as Href);
  };

  const handleEditGroup = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/habit/groups/edit?id=${groupId}` as Href);
  };

  const handleHabitPress = (habitId: Id<"routines">) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/habit/${habitId}` as Href);
  };

  const handleRemoveHabit = async (habitId: Id<"routines">, habitName: string) => {
    Alert.alert(
      "Remove from Group",
      `Remove "${habitName}" from this group?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await removeHabit({ habitId });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (error) {
              console.error("Error removing habit from group:", error);
              Alert.alert("Error", "Failed to remove habit from group.");
            }
          },
        },
      ]
    );
  };

  const handleQuickComplete = async (habit: Routine) => {
    const isCompleted = todayStatusMap.get(habit._id);

    if (habit.habitType === "bad") {
      if (isCompleted) {
        await undoLog({ habitId: habit._id });
      } else {
        await logBadHabit({ habitId: habit._id });
      }
    } else {
      if (isCompleted) {
        await undoLog({ habitId: habit._id });
      } else {
        await logHabit({ habitId: habit._id });
      }
    }
  };

  // Filter out archived habits
  const activeHabits = habitsInGroup.filter((h) => !h.archivedAt);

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
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              backgroundColor: `${groupColor}20`,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 8,
            }}
          >
            <Ionicons name={groupIcon as any} size={18} color={groupColor} />
          </View>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
            {group.name}
          </Text>
        </View>
        <Pressable
          onPress={handleEditGroup}
          style={{ padding: 4 }}
        >
          <Ionicons name="create-outline" size={24} color={COLORS.accent} />
        </Pressable>
      </View>

      {/* Group Info Card */}
      <View
        style={{
          marginHorizontal: 16,
          marginTop: 16,
          padding: 16,
          borderRadius: 20,
          backgroundColor: COLORS.card,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                backgroundColor: `${groupColor}20`,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              <Ionicons name={groupIcon as any} size={26} color={groupColor} />
            </View>
            <View>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
                {activeHabits.length}
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                habit{activeHabits.length !== 1 ? "s" : ""} in group
              </Text>
            </View>
          </View>
          <Pressable
            onPress={handleAddHabits}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 16,
              backgroundColor: `${groupColor}20`,
            }}
          >
            <Ionicons name="add" size={20} color={groupColor} />
            <Text style={{ color: groupColor, fontWeight: "600", marginLeft: 4 }}>
              Add
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Habits List */}
      {activeHabits.length === 0 ? (
        <EmptyHabitsState onAddHabits={handleAddHabits} />
      ) : (
        <FlatList
          data={activeHabits}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <HabitRow
              habit={item}
              groupColor={groupColor}
              isCompletedToday={todayStatusMap.get(item._id) ?? false}
              onPress={() => handleHabitPress(item._id)}
              onRemove={() => handleRemoveHabit(item._id, item.name)}
              onQuickComplete={() => handleQuickComplete(item)}
            />
          )}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}
