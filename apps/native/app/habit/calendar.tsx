import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Id } from "@alfred/backend/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  COLORS,
  CATEGORY_CONFIG,
} from "../../components/habits";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

type DayStatus = "completed" | "partial" | "skipped" | "none";

function getMonthDays(year: number, month: number): { date: Date; isCurrentMonth: boolean }[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  
  const days: { date: Date; isCurrentMonth: boolean }[] = [];
  
  // Add days from previous month to fill the first week
  const firstDayOfWeek = firstDay.getDay();
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const date = new Date(year, month, -i);
    days.push({ date, isCurrentMonth: false });
  }
  
  // Add days of current month
  for (let i = 1; i <= lastDay.getDate(); i++) {
    days.push({ date: new Date(year, month, i), isCurrentMonth: true });
  }
  
  // Add days from next month to complete the grid (6 rows)
  const remainingDays = 42 - days.length; // 6 rows * 7 days = 42
  for (let i = 1; i <= remainingDays; i++) {
    days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
  }
  
  return days;
}

function formatDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

function CalendarDay({
  date,
  isCurrentMonth,
  status,
  isToday,
  value,
  habitType,
  onPress,
}: {
  date: Date;
  isCurrentMonth: boolean;
  status: DayStatus;
  isToday: boolean;
  value?: number;
  habitType: string;
  onPress: () => void;
}) {
  const getStatusColor = () => {
    if (!isCurrentMonth) return "transparent";
    
    switch (status) {
      case "completed":
        return habitType === "bad" ? COLORS.error : COLORS.success;
      case "partial":
        return COLORS.warning;
      case "skipped":
        return COLORS.mutedDark;
      default:
        return "transparent";
    }
  };

  const getTextColor = () => {
    if (!isCurrentMonth) return COLORS.mutedDark;
    if (status === "completed" || status === "partial") return "#fff";
    if (isToday) return COLORS.accent;
    return COLORS.text;
  };

  return (
    <Pressable
      onPress={() => {
        if (isCurrentMonth) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }
      }}
      style={{
        width: "14.28%",
        aspectRatio: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 2,
      }}
    >
      <View
        style={{
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 12,
          backgroundColor: getStatusColor(),
          borderWidth: isToday && status === "none" ? 2 : 0,
          borderColor: COLORS.accent,
        }}
      >
        <Text
          style={{
            color: getTextColor(),
            fontSize: 14,
            fontWeight: isToday || status !== "none" ? "600" : "400",
          }}
        >
          {date.getDate()}
        </Text>
        {/* Show value for tracking habits */}
        {habitType === "track" && value !== undefined && (
          <Text
            style={{
              color: status !== "none" ? "#fff" : COLORS.muted,
              fontSize: 9,
              marginTop: -2,
            }}
          >
            {value}
          </Text>
        )}
        {/* Show count for bad habits */}
        {habitType === "bad" && value !== undefined && value > 0 && (
          <Text
            style={{
              color: "#fff",
              fontSize: 9,
              marginTop: -2,
            }}
          >
            x{value}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function MonthStats({
  completed,
  total,
  streak,
  habitType,
}: {
  completed: number;
  total: number;
  streak: number;
  habitType: string;
}) {
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-around",
        padding: 16,
        marginTop: 8,
        borderRadius: 16,
        backgroundColor: COLORS.card,
        borderWidth: 1,
        borderColor: COLORS.border,
      }}
    >
      <View style={{ alignItems: "center" }}>
        <Text style={{ color: COLORS.success, fontSize: 24, fontWeight: "700" }}>
          {completed}
        </Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>
          {habitType === "bad" ? "Days Clean" : "Completed"}
        </Text>
      </View>
      <View
        style={{
          width: 1,
          backgroundColor: COLORS.border,
        }}
      />
      <View style={{ alignItems: "center" }}>
        <Text style={{ color: COLORS.accent, fontSize: 24, fontWeight: "700" }}>
          {percentage}%
        </Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>
          Success Rate
        </Text>
      </View>
      <View
        style={{
          width: 1,
          backgroundColor: COLORS.border,
        }}
      />
      <View style={{ alignItems: "center" }}>
        <Text style={{ color: COLORS.warning, fontSize: 24, fontWeight: "700" }}>
          {streak}
        </Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>
          Current Streak
        </Text>
      </View>
    </View>
  );
}

export default function CalendarScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const habitId = id as Id<"routines">;

  // Current month state
  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Calculate date range for current month view
  const startDate = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const firstDayOfWeek = firstDay.getDay();
    const start = new Date(year, month, 1 - firstDayOfWeek);
    return formatDateString(start);
  }, [year, month]);

  const endDate = useMemo(() => {
    const lastDay = new Date(year, month + 1, 0);
    const lastDayOfWeek = lastDay.getDay();
    const end = new Date(year, month + 1, 6 - lastDayOfWeek);
    return formatDateString(end);
  }, [year, month]);

  // Queries
  const habit = useQuery(api.routines.get, { id: habitId });
  const logs = useQuery(api.routineLogs.getLogsForDateRange, {
    habitId,
    startDate,
    endDate,
  });
  const statistics = useQuery(api.routineLogs.getHabitStatistics, { habitId });

  // Generate calendar days
  const calendarDays = useMemo(() => getMonthDays(year, month), [year, month]);

  // Create a map of date -> log for quick lookup
  const logMap = useMemo(() => {
    const map = new Map<string, { status: DayStatus; value?: number }>();
    if (logs) {
      for (const log of logs) {
        map.set(log.date, {
          status: log.status as DayStatus,
          value: log.value,
        });
      }
    }
    return map;
  }, [logs]);

  // Calculate month stats
  const monthStats = useMemo(() => {
    if (!logs || !habit) return { completed: 0, total: 0 };
    
    const today = new Date();
    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);
    
    let completed = 0;
    let total = 0;
    
    for (let d = new Date(firstOfMonth); d <= lastOfMonth && d <= today; d.setDate(d.getDate() + 1)) {
      const dateStr = formatDateString(d);
      const log = logMap.get(dateStr);
      
      // Only count days up to today
      if (d <= today) {
        total++;
        if (habit.habitType === "bad") {
          // For bad habits, "completed" means they logged breaking the habit
          // So we count days WITHOUT logs as successful
          if (!log || log.status !== "completed") {
            completed++;
          }
        } else {
          if (log?.status === "completed") {
            completed++;
          }
        }
      }
    }
    
    return { completed, total };
  }, [logs, logMap, habit, year, month]);

  const navigateMonth = (direction: -1 | 1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentDate(new Date(year, month + direction, 1));
  };

  const goToToday = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentDate(new Date());
  };

  // Loading state
  if (habit === undefined || logs === undefined || statistics === undefined) {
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
  const habitType = habit.habitType || "good";
  const today = new Date();
  const todayStr = formatDateString(today);

  const handleDayPress = (date: Date) => {
    // Could open a modal to log/edit that day's entry
    // For now, just provide visual feedback
    console.log("Day pressed:", formatDateString(date));
  };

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
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              backgroundColor: `${categoryConfig?.color || COLORS.accent}20`,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 8,
            }}
          >
            <Ionicons
              name={(habit.icon || "checkmark-circle-outline") as any}
              size={16}
              color={categoryConfig?.color || COLORS.accent}
            />
          </View>
          <Text
            style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}
            numberOfLines={1}
          >
            Calendar
          </Text>
        </View>
        <Pressable
          onPress={goToToday}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 12,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
        >
          <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: "600" }}>
            Today
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Habit name */}
        <Text
          style={{
            color: COLORS.text,
            fontSize: 22,
            fontWeight: "700",
            marginBottom: 16,
            textAlign: "center",
          }}
          numberOfLines={1}
        >
          {habit.name}
        </Text>

        {/* Month navigation */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 20,
            paddingHorizontal: 8,
          }}
        >
          <Pressable
            onPress={() => navigateMonth(-1)}
            style={{
              padding: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </Pressable>
          
          <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "600" }}>
            {MONTHS[month]} {year}
          </Text>
          
          <Pressable
            onPress={() => navigateMonth(1)}
            style={{
              padding: 8,
              borderRadius: 12,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="chevron-forward" size={24} color={COLORS.text} />
          </Pressable>
        </View>

        {/* Calendar grid */}
        <View
          style={{
            borderRadius: 20,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
            padding: 12,
          }}
        >
          {/* Weekday headers */}
          <View style={{ flexDirection: "row", marginBottom: 8 }}>
            {WEEKDAYS.map((day, index) => (
              <View
                key={index}
                style={{
                  width: "14.28%",
                  alignItems: "center",
                  paddingVertical: 8,
                }}
              >
                <Text
                  style={{
                    color: COLORS.muted,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  {day}
                </Text>
              </View>
            ))}
          </View>

          {/* Calendar days grid */}
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {calendarDays.map((day, index) => {
              const dateStr = formatDateString(day.date);
              const log = logMap.get(dateStr);
              const isToday = dateStr === todayStr;
              
              return (
                <CalendarDay
                  key={index}
                  date={day.date}
                  isCurrentMonth={day.isCurrentMonth}
                  status={log?.status || "none"}
                  isToday={isToday}
                  value={log?.value}
                  habitType={habitType}
                  onPress={() => handleDayPress(day.date)}
                />
              );
            })}
          </View>
        </View>

        {/* Month stats */}
        <MonthStats
          completed={monthStats.completed}
          total={monthStats.total}
          streak={statistics.currentStreak}
          habitType={habitType}
        />

        {/* Legend */}
        <View
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 16,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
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
            Legend
          </Text>
          
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  backgroundColor: habitType === "bad" ? COLORS.error : COLORS.success,
                  marginRight: 8,
                }}
              />
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                {habitType === "bad" ? "Broke Habit" : "Completed"}
              </Text>
            </View>
            
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  backgroundColor: COLORS.warning,
                  marginRight: 8,
                }}
              />
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                Partial
              </Text>
            </View>
            
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  backgroundColor: COLORS.mutedDark,
                  marginRight: 8,
                }}
              />
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                Skipped
              </Text>
            </View>
            
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: COLORS.accent,
                  marginRight: 8,
                }}
              />
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                Today
              </Text>
            </View>
          </View>
        </View>

        {/* Spacer for bottom */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
