import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc, Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { 
  COLORS, 
  FilterTabs, 
  HabitCard, 
  HABIT_ICONS, 
  SCHEDULE_LABELS,
  StreakBadge,
  type FilterTab,
} from "../../components/habits";

type Routine = Doc<"routines">;

// Icon mapping for routine icons (legacy routines)
const ROUTINE_ICONS: Record<string, string> = {
  sunrise: "sunny-outline",
  moon: "moon-outline",
  dumbbell: "barbell-outline",
  coffee: "cafe-outline",
  book: "book-outline",
  meditation: "leaf-outline",
  default: "list-outline",
};

// Filter tab definitions
const FILTER_TABS: FilterTab[] = [
  { id: "all", label: "All" },
  { id: "routines", label: "Routines" },
  { id: "good", label: "Good" },
  { id: "bad", label: "Bad" },
  { id: "track", label: "Track" },
  { id: "archived", label: "Archived" },
];

// Legacy routine card (for multi-step routines)
function RoutineCard({ 
  routine, 
  onPress,
  onToggle,
}: { 
  routine: Routine; 
  onPress: () => void;
  onToggle: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={{ marginBottom: 12 }}>
      <View 
        style={{ 
          padding: 16,
          borderRadius: 24,
          backgroundColor: COLORS.card, 
          borderWidth: 1, 
          borderColor: COLORS.border,
          opacity: routine.isActive ? 1 : 0.6,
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
              backgroundColor: routine.isActive ? `${COLORS.accent}20` : `${COLORS.muted}15`,
            }}
          >
            <Ionicons 
              name={(ROUTINE_ICONS[routine.icon] || ROUTINE_ICONS.default) as any}
              size={24} 
              color={routine.isActive ? COLORS.accent : COLORS.muted} 
            />
          </View>

          {/* Content */}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text 
                style={{ 
                  color: routine.isActive ? COLORS.text : COLORS.muted, 
                  fontSize: 16, 
                  fontWeight: "600",
                }}
                numberOfLines={1}
              >
                {routine.name}
              </Text>
              {/* Streak badge */}
              {(routine.currentStreak ?? 0) > 0 && (
                <StreakBadge streak={routine.currentStreak ?? 0} size="small" />
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>
                {routine.scheduledTime}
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
              <Text style={{ color: COLORS.muted, fontSize: 11 }}>
                {SCHEDULE_LABELS[routine.scheduleType] || routine.scheduleType}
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
              <Text style={{ color: COLORS.mutedDark, fontSize: 11 }}>
                {routine.steps.length} step{routine.steps.length !== 1 ? "s" : ""}
              </Text>
            </View>
          </View>

          {/* Toggle */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggle();
            }}
            style={{ padding: 4 }}
          >
            <View 
              style={{ 
                width: 48, 
                height: 28, 
                borderRadius: 14,
                justifyContent: "center",
                backgroundColor: routine.isActive ? COLORS.accent : COLORS.mutedDark,
                paddingHorizontal: 2,
              }}
            >
              <View 
                style={{ 
                  width: 20, 
                  height: 20, 
                  borderRadius: 10,
                  backgroundColor: "#fff",
                  alignSelf: routine.isActive ? "flex-end" : "flex-start",
                }}
              />
            </View>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function EmptyState({ 
  filter, 
  onSeedDefaults,
  onCreateNew,
}: { 
  filter: string;
  onSeedDefaults: () => void;
  onCreateNew: () => void;
}) {
  const isArchived = filter === "archived";
  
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
          name={isArchived ? "archive-outline" : "list-outline"} 
          size={40} 
          color={COLORS.accent} 
        />
      </View>
      <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "600", textAlign: "center", marginBottom: 8 }}>
        {isArchived ? "No archived items" : "No habits yet"}
      </Text>
      <Text style={{ color: COLORS.muted, textAlign: "center", marginBottom: 24, paddingHorizontal: 16 }}>
        {isArchived 
          ? "Archived habits will appear here"
          : "Get started with our templates or create your own habit"
        }
      </Text>
      {!isArchived && (
        <View style={{ gap: 12, width: "100%" }}>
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
            <Text style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}>Create New Habit</Text>
          </Pressable>
          <Pressable 
            style={{ 
              paddingVertical: 14, 
              paddingHorizontal: 24, 
              borderRadius: 16,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
              alignItems: "center",
            }}
            onPress={onSeedDefaults}
          >
            <Text style={{ color: COLORS.textSecondary, fontWeight: "600", fontSize: 16 }}>
              Add Default Routines
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function RoutinesScreen() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState("all");
  
  // Queries
  const routines = useQuery(api.routines.list);
  const todayLogs = useQuery(api.routineLogs.getForDate, { 
    date: new Date().toISOString().split("T")[0] 
  });
  
  // Mutations
  const seedDefaults = useMutation(api.routines.seedDefaults);
  const toggleActive = useMutation(api.routines.toggleActive);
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

  // Filter and categorize items
  const filteredItems = useMemo(() => {
    if (!routines) return [];
    
    let items = [...routines];
    
    switch (activeFilter) {
      case "routines":
        // Multi-step routines only
        items = items.filter(r => !r.habitType || r.habitType === "routine");
        items = items.filter(r => !r.archivedAt);
        break;
      case "good":
        items = items.filter(r => r.habitType === "good");
        items = items.filter(r => !r.archivedAt);
        break;
      case "bad":
        items = items.filter(r => r.habitType === "bad");
        items = items.filter(r => !r.archivedAt);
        break;
      case "track":
        items = items.filter(r => r.habitType === "track");
        items = items.filter(r => !r.archivedAt);
        break;
      case "archived":
        items = items.filter(r => r.archivedAt);
        break;
      default: // "all"
        items = items.filter(r => !r.archivedAt);
        break;
    }
    
    // Sort: active first, then by scheduled time
    items.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return (a.scheduledTime || "").localeCompare(b.scheduledTime || "");
    });
    
    return items;
  }, [routines, activeFilter]);

  // Count items for filter tabs
  const tabsWithCounts = useMemo(() => {
    if (!routines) return FILTER_TABS;
    
    const counts: Record<string, number> = {
      all: routines.filter(r => !r.archivedAt).length,
      routines: routines.filter(r => (!r.habitType || r.habitType === "routine") && !r.archivedAt).length,
      good: routines.filter(r => r.habitType === "good" && !r.archivedAt).length,
      bad: routines.filter(r => r.habitType === "bad" && !r.archivedAt).length,
      track: routines.filter(r => r.habitType === "track" && !r.archivedAt).length,
      archived: routines.filter(r => r.archivedAt).length,
    };
    
    return FILTER_TABS.map(tab => ({
      ...tab,
      count: counts[tab.id] || 0,
    }));
  }, [routines]);

  // Loading state
  if (routines === undefined) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background }}>
        <Spinner size="lg" />
      </View>
    );
  }

  const handleSeedDefaults = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await seedDefaults({});
  };

  const handleToggle = async (routineId: Id<"routines">) => {
    await toggleActive({ id: routineId });
  };

  const handlePress = (item: Routine) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/habit/${item._id}` as Href);
  };

  const handleQuickComplete = async (item: Routine) => {
    const isCompleted = todayStatusMap.get(item._id);
    
    if (item.habitType === "bad") {
      // For bad habits, clicking logs that the habit was broken
      if (isCompleted) {
        // Already logged, undo it
        await undoLog({ habitId: item._id });
      } else {
        // Log the bad habit
        await logBadHabit({ habitId: item._id });
      }
    } else {
      // Good habit or todo
      if (isCompleted) {
        // Undo the log
        await undoLog({ habitId: item._id });
      } else {
        // Complete the habit
        await logHabit({ habitId: item._id });
      }
    }
  };

  const handleCreateNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/habit/new" as Href);
  };

  // Check if we're showing empty state
  if (filteredItems.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: COLORS.text, fontSize: 28, fontWeight: "700" }}>
          Habits & Routines
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/habit/groups" as Href);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="folder-outline" size={16} color={COLORS.accent} />
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: "600", marginLeft: 6 }}>
              Groups
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/habit/settings" as Href);
            }}
            style={{
              padding: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="settings-outline" size={18} color={COLORS.muted} />
          </Pressable>
        </View>
      </View>

        {/* Filter tabs */}
        <View style={{ marginBottom: 16 }}>
          <FilterTabs 
            tabs={tabsWithCounts} 
            activeTab={activeFilter} 
            onTabChange={setActiveFilter} 
          />
        </View>

        <EmptyState 
          filter={activeFilter}
          onSeedDefaults={handleSeedDefaults}
          onCreateNew={handleCreateNew}
        />
      </SafeAreaView>
    );
  }

  // Count active items
  const activeCount = filteredItems.filter(r => r.isActive).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: COLORS.text, fontSize: 28, fontWeight: "700" }}>
            Habits & Routines
          </Text>
          <Text style={{ 
            color: COLORS.muted, 
            fontSize: 10, 
            letterSpacing: 2, 
            textTransform: "uppercase", 
            marginTop: 4 
          }}>
            {activeCount} active
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/habit/groups" as Href);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="folder-outline" size={16} color={COLORS.accent} />
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: "600", marginLeft: 6 }}>
              Groups
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/habit/settings" as Href);
            }}
            style={{
              padding: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="settings-outline" size={18} color={COLORS.muted} />
          </Pressable>
        </View>
      </View>

      {/* Filter tabs */}
      <View style={{ marginBottom: 12 }}>
        <FilterTabs 
          tabs={tabsWithCounts} 
          activeTab={activeFilter} 
          onTabChange={setActiveFilter} 
        />
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => {
          const isRoutine = !item.habitType || item.habitType === "routine";
          const isCompletedToday = todayStatusMap.get(item._id) ?? false;
          
          if (isRoutine && item.steps.length > 0) {
            return (
              <RoutineCard
                routine={item}
                onPress={() => handlePress(item)}
                onToggle={() => handleToggle(item._id)}
              />
            );
          }
          
          return (
            <HabitCard
              habit={item}
              isCompletedToday={isCompletedToday}
              onPress={() => handlePress(item)}
              onQuickComplete={() => handleQuickComplete(item)}
            />
          );
        }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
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
                Add New Habit
              </Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
