import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc, Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS, CATEGORY_CONFIG } from "../../../components/habits";

type Routine = Doc<"routines">;

function HabitSelectRow({
  habit,
  isSelected,
  isInAnotherGroup,
  onToggle,
}: {
  habit: Routine;
  isSelected: boolean;
  isInAnotherGroup: boolean;
  onToggle: () => void;
}) {
  const categoryConfig = CATEGORY_CONFIG[habit.category || "other"] || CATEGORY_CONFIG.other;
  const habitIcon = habit.icon || categoryConfig.icon;

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onToggle();
      }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        marginBottom: 8,
        borderRadius: 16,
        backgroundColor: isSelected ? `${COLORS.accent}15` : COLORS.card,
        borderWidth: isSelected ? 2 : 1,
        borderColor: isSelected ? COLORS.accent : COLORS.border,
        opacity: isInAnotherGroup ? 0.5 : 1,
      }}
    >
      {/* Icon */}
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: `${categoryConfig.color}20`,
          marginRight: 12,
        }}
      >
        <Ionicons
          name={habitIcon as any}
          size={22}
          color={categoryConfig.color}
        />
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: COLORS.text,
            fontSize: 15,
            fontWeight: "600",
          }}
          numberOfLines={1}
        >
          {habit.name}
        </Text>
        {isInAnotherGroup && (
          <Text
            style={{
              color: COLORS.muted,
              fontSize: 11,
              marginTop: 2,
            }}
          >
            Already in another group
          </Text>
        )}
      </View>

      {/* Checkbox */}
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: isSelected ? COLORS.accent : "transparent",
          borderWidth: isSelected ? 0 : 2,
          borderColor: isInAnotherGroup ? COLORS.mutedDark : COLORS.muted,
        }}
      >
        {isSelected && (
          <Ionicons name="checkmark" size={16} color="#fff" />
        )}
      </View>
    </Pressable>
  );
}

export default function AssignHabitsScreen() {
  const router = useRouter();
  const { groupId: groupIdParam } = useLocalSearchParams<{ groupId: string }>();
  const groupId = groupIdParam as Id<"habitGroups">;

  // Queries
  const group = useQuery(api.habitGroups.get, { id: groupId });
  const allHabits = useQuery(api.routines.list);
  const habitsInGroup = useQuery(api.habitGroups.getHabitsInGroup, { groupId });

  // Mutations
  const addHabit = useMutation(api.habitGroups.addHabit);
  const removeHabit = useMutation(api.habitGroups.removeHabit);

  // Local state for selected habits
  const [selectedHabits, setSelectedHabits] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize selected habits from current group
  React.useEffect(() => {
    if (habitsInGroup && !isInitialized) {
      setSelectedHabits(new Set(habitsInGroup.map((h) => h._id as string)));
      setIsInitialized(true);
    }
  }, [habitsInGroup, isInitialized]);

  // Filter and sort habits
  const availableHabits = useMemo(() => {
    if (!allHabits) return [];

    return allHabits
      .filter((h) => !h.archivedAt) // Exclude archived
      .sort((a, b) => {
        // Sort: selected first, then by name
        const aSelected = selectedHabits.has(a._id);
        const bSelected = selectedHabits.has(b._id);
        if (aSelected !== bSelected) return aSelected ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [allHabits, selectedHabits]);

  // Create set of habit IDs in other groups
  const habitsInOtherGroups = useMemo(() => {
    const set = new Set<string>();
    if (allHabits) {
      for (const habit of allHabits) {
        if (habit.groupId && habit.groupId !== groupId) {
          set.add(habit._id);
        }
      }
    }
    return set;
  }, [allHabits, groupId]);

  // Loading state
  if (group === undefined || allHabits === undefined || habitsInGroup === undefined) {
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

  const toggleHabit = (habitId: string) => {
    const newSelected = new Set(selectedHabits);
    if (newSelected.has(habitId)) {
      newSelected.delete(habitId);
    } else {
      newSelected.add(habitId);
    }
    setSelectedHabits(newSelected);
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Get current habits in group
      const currentHabitIds = new Set<string>(habitsInGroup.map((h) => h._id as string));

      // Find habits to add and remove
      const toAdd = [...selectedHabits].filter((id) => !currentHabitIds.has(id));
      const toRemove = [...currentHabitIds].filter((id) => !selectedHabits.has(id));

      // Perform operations
      await Promise.all([
        ...toAdd.map((habitId) => addHabit({ groupId, habitId: habitId as Id<"routines"> })),
        ...toRemove.map((habitId) => removeHabit({ habitId: habitId as Id<"routines"> })),
      ]);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      console.error("Error updating group habits:", error);
      Alert.alert("Error", "Failed to update habits. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCount = selectedHabits.size;
  const hasChanges =
    isInitialized &&
    (selectedHabits.size !== habitsInGroup.length ||
      [...selectedHabits].some((id) => !habitsInGroup.find((h) => h._id === id)));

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
          <Ionicons name="close" size={28} color={COLORS.text} />
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              backgroundColor: `${groupColor}20`,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 8,
            }}
          >
            <Ionicons name={groupIcon as any} size={16} color={groupColor} />
          </View>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
            Add Habits
          </Text>
        </View>
        <Pressable
          onPress={handleSave}
          disabled={isSubmitting || !hasChanges}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: 16,
            backgroundColor: !hasChanges || isSubmitting ? COLORS.mutedDark : COLORS.accent,
          }}
        >
          <Text
            style={{
              color: !hasChanges || isSubmitting ? COLORS.muted : "#fff",
              fontWeight: "600",
            }}
          >
            {isSubmitting ? "..." : "Save"}
          </Text>
        </Pressable>
      </View>

      {/* Selected count */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.border,
        }}
      >
        <Text style={{ color: COLORS.textSecondary, fontSize: 14 }}>
          {selectedCount} habit{selectedCount !== 1 ? "s" : ""} selected for{" "}
          <Text style={{ color: groupColor, fontWeight: "600" }}>{group.name}</Text>
        </Text>
      </View>

      {/* Habits List */}
      {availableHabits.length === 0 ? (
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
            <Ionicons name="list-outline" size={32} color={COLORS.accent} />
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
            No habits available
          </Text>
          <Text
            style={{
              color: COLORS.muted,
              textAlign: "center",
            }}
          >
            Create some habits first to add them to groups
          </Text>
        </View>
      ) : (
        <FlatList
          data={availableHabits}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <HabitSelectRow
              habit={item}
              isSelected={selectedHabits.has(item._id)}
              isInAnotherGroup={habitsInOtherGroups.has(item._id)}
              onToggle={() => toggleHabit(item._id)}
            />
          )}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}
