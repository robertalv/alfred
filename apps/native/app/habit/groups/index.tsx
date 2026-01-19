import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc, Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import { Spinner } from "heroui-native";
import React from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "../../../components/habits";

type HabitGroup = Doc<"habitGroups">;

// Default group colors
const GROUP_COLORS = [
  "#3b82f6", // blue
  "#10b981", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
];

// Default group icons
const GROUP_ICONS = [
  "folder-outline",
  "star-outline",
  "heart-outline",
  "flash-outline",
  "fitness-outline",
  "home-outline",
  "briefcase-outline",
  "school-outline",
];

function GroupCard({
  group,
  habitCount,
  onPress,
  onDelete,
}: {
  group: HabitGroup;
  habitCount: number;
  onPress: () => void;
  onDelete: () => void;
}) {
  const groupColor = group.color || COLORS.accent;
  const groupIcon = group.icon || "folder-outline";

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Delete Group",
      `Are you sure you want to delete "${group.name}"? Habits in this group will be ungrouped.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: onDelete,
        },
      ]
    );
  };

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      onLongPress={handleLongPress}
      style={{ marginBottom: 12 }}
    >
      <View
        style={{
          padding: 16,
          borderRadius: 24,
          backgroundColor: COLORS.card,
          borderWidth: 1,
          borderColor: COLORS.border,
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
              backgroundColor: `${groupColor}20`,
            }}
          >
            <Ionicons
              name={groupIcon as any}
              size={24}
              color={groupColor}
            />
          </View>

          {/* Content */}
          <View style={{ flex: 1 }}>
            <Text
              style={{
                color: COLORS.text,
                fontSize: 16,
                fontWeight: "600",
              }}
              numberOfLines={1}
            >
              {group.name}
            </Text>
            <Text
              style={{
                color: COLORS.muted,
                fontSize: 12,
                marginTop: 4,
              }}
            >
              {habitCount} habit{habitCount !== 1 ? "s" : ""}
            </Text>
          </View>

          {/* Arrow */}
          <Ionicons
            name="chevron-forward"
            size={20}
            color={COLORS.muted}
          />
        </View>
      </View>
    </Pressable>
  );
}

function EmptyState({ onCreateNew }: { onCreateNew: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <View
        style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: `${COLORS.accent}15`,
          marginBottom: 20,
        }}
      >
        <Ionicons
          name="folder-outline"
          size={40}
          color={COLORS.accent}
        />
      </View>
      <Text
        style={{
          color: COLORS.text,
          fontSize: 20,
          fontWeight: "600",
          textAlign: "center",
          marginBottom: 8,
        }}
      >
        No groups yet
      </Text>
      <Text
        style={{
          color: COLORS.muted,
          textAlign: "center",
          marginBottom: 24,
          paddingHorizontal: 16,
        }}
      >
        Create groups to organize your habits by category, goal, or any way you like
      </Text>
      <Pressable
        style={{
          paddingVertical: 14,
          paddingHorizontal: 24,
          borderRadius: 16,
          backgroundColor: COLORS.accent,
          alignItems: "center",
        }}
        onPress={onCreateNew}
      >
        <Text style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}>
          Create Your First Group
        </Text>
      </Pressable>
    </View>
  );
}

export default function HabitGroupsScreen() {
  const router = useRouter();

  // Queries
  const groups = useQuery(api.habitGroups.list);
  const allHabits = useQuery(api.routines.list);

  // Mutations
  const removeGroup = useMutation(api.habitGroups.remove);

  // Calculate habit counts per group
  const habitCountMap = React.useMemo(() => {
    const map = new Map<string, number>();
    if (allHabits) {
      for (const habit of allHabits) {
        if (habit.groupId) {
          map.set(habit.groupId, (map.get(habit.groupId) || 0) + 1);
        }
      }
    }
    return map;
  }, [allHabits]);

  // Loading state
  if (groups === undefined) {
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

  const handleCreateNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/habit/groups/new" as Href);
  };

  const handleGroupPress = (groupId: Id<"habitGroups">) => {
    router.push(`/habit/groups/${groupId}` as Href);
  };

  const handleDeleteGroup = async (groupId: Id<"habitGroups">) => {
    try {
      await removeGroup({ id: groupId });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("Error deleting group:", error);
      Alert.alert("Error", "Failed to delete group. Please try again.");
    }
  };

  // Empty state
  if (groups.length === 0) {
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
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
            Habit Groups
          </Text>
          <View style={{ width: 32 }} />
        </View>

        <EmptyState onCreateNew={handleCreateNew} />
      </SafeAreaView>
    );
  }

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
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
          Habit Groups
        </Text>
        <Pressable
          onPress={handleCreateNew}
          style={{ padding: 4 }}
        >
          <Ionicons name="add" size={28} color={COLORS.accent} />
        </Pressable>
      </View>

      <FlatList
        data={groups}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <GroupCard
            group={item}
            habitCount={habitCountMap.get(item._id) || 0}
            onPress={() => handleGroupPress(item._id)}
            onDelete={() => handleDeleteGroup(item._id)}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={() => (
          <Pressable
            onPress={handleCreateNew}
            style={{ marginTop: 8, marginBottom: 16 }}
          >
            <View
              style={{
                padding: 16,
                borderRadius: 24,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: COLORS.card,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderStyle: "dashed",
              }}
            >
              <Ionicons name="add-circle-outline" size={22} color={COLORS.accent} />
              <Text style={{ color: COLORS.accent, fontWeight: "600", marginLeft: 8 }}>
                Create New Group
              </Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
