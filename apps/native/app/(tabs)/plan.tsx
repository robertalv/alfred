import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { Spinner } from "heroui-native";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Design tokens
const COLORS = {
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

interface ScheduledItem {
  id: string;
  time: string;
  type: "routine" | "workout" | "meal" | "event" | "reminder";
  title: string;
  description?: string;
  completed: boolean;
  skipped: boolean;
}

// Type icon mapping
const TYPE_ICONS: Record<string, string> = {
  routine: "list",
  workout: "barbell",
  meal: "restaurant",
  event: "calendar",
  reminder: "notifications",
};

// Type colors
const TYPE_COLORS: Record<string, string> = {
  routine: "#3b82f6",
  workout: "#ef4444",
  meal: "#22c55e",
  event: "#8b5cf6",
  reminder: "#f59e0b",
};

function formatDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function PlanItem({ 
  item, 
  onComplete, 
  onSkip,
  isNext,
  isLast,
}: { 
  item: ScheduledItem;
  onComplete: () => void;
  onSkip: () => void;
  isNext: boolean;
  isLast: boolean;
}) {
  const color = TYPE_COLORS[item.type] || COLORS.muted;
  const isDone = item.completed || item.skipped;

  return (
    <View 
      className="flex-row items-start py-4 px-4"
      style={{ opacity: isDone ? 0.4 : 1 }}
    >
      {/* Time column */}
      <View className="w-14">
        <Text 
          style={{ 
            color: isDone ? COLORS.muted : COLORS.text, 
            fontSize: 13, 
            fontWeight: "500" 
          }}
        >
          {item.time}
        </Text>
      </View>

      {/* Timeline indicator */}
      <View className="items-center mr-4" style={{ width: 20 }}>
        <View 
          className="rounded-full"
          style={{ 
            width: isNext ? 14 : 10,
            height: isNext ? 14 : 10,
            backgroundColor: isDone ? COLORS.mutedDark : color,
            borderWidth: isNext ? 3 : 0,
            borderColor: `${color}50`,
          }}
        />
        {!isLast && (
          <View 
            style={{ 
              width: 2, 
              flex: 1, 
              backgroundColor: COLORS.border, 
              marginTop: 4,
              minHeight: 40,
            }}
          />
        )}
      </View>

      {/* Content */}
      <View className="flex-1">
        <View className="flex-row items-center mb-1">
          <Ionicons 
            name={(TYPE_ICONS[item.type] || "ellipse") as any}
            size={12} 
            color={isDone ? COLORS.muted : color} 
          />
          <Text 
            style={{ 
              color: isDone ? COLORS.muted : color, 
              fontSize: 10, 
              letterSpacing: 1.5, 
              textTransform: "uppercase",
              marginLeft: 4,
            }}
          >
            {item.type}
          </Text>
        </View>
        
        <Text 
          style={{ 
            color: isDone ? COLORS.muted : COLORS.text, 
            fontSize: 16, 
            fontWeight: "500",
            textDecorationLine: item.completed ? "line-through" : "none",
          }}
        >
          {item.title}
        </Text>
        
        {item.description && (
          <Text style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }}>
            {item.description}
          </Text>
        )}

        {/* Status indicators */}
        {item.completed && (
          <View className="flex-row items-center mt-2">
            <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
            <Text style={{ color: COLORS.success, fontSize: 12, marginLeft: 4 }}>Completed</Text>
          </View>
        )}
        {item.skipped && (
          <View className="flex-row items-center mt-2">
            <Ionicons name="arrow-forward-circle" size={14} color={COLORS.warning} />
            <Text style={{ color: COLORS.warning, fontSize: 12, marginLeft: 4 }}>Skipped</Text>
          </View>
        )}

        {/* Action buttons for next item */}
        {isNext && !isDone && (
          <View className="flex-row gap-2 mt-3">
            <Pressable
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onComplete();
              }}
              className="flex-row items-center px-4 py-2 rounded-full"
              style={{ backgroundColor: COLORS.accent }}
            >
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "600", marginLeft: 4, fontSize: 13 }}>Done</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onSkip();
              }}
              className="flex-row items-center px-4 py-2 rounded-full"
              style={{ backgroundColor: COLORS.cardHover, borderWidth: 1, borderColor: COLORS.border }}
            >
              <Ionicons name="arrow-forward" size={14} color={COLORS.text} />
              <Text style={{ color: COLORS.text, fontWeight: "600", marginLeft: 4, fontSize: 13 }}>Skip</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

function EmptyPlan({ onGenerate }: { onGenerate: () => void }) {
  return (
    <View className="flex-1 items-center justify-center p-8" style={{ backgroundColor: COLORS.background }}>
      <View 
        className="w-24 h-24 rounded-full items-center justify-center mb-5"
        style={{ backgroundColor: `${COLORS.accent}15` }}
      >
        <Ionicons name="calendar-outline" size={48} color={COLORS.accent} />
      </View>
      <Text style={{ color: COLORS.text, fontSize: 22, fontWeight: "600", textAlign: "center", marginBottom: 8 }}>
        No plan for today
      </Text>
      <Text style={{ color: COLORS.muted, textAlign: "center", marginBottom: 24, paddingHorizontal: 16 }}>
        Generate today's schedule from your active routines
      </Text>
      <Pressable 
        className="px-8 py-4 rounded-2xl"
        style={{ backgroundColor: COLORS.accent }}
        onPress={onGenerate}
      >
        <Text style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}>Generate Plan</Text>
      </Pressable>
    </View>
  );
}

function StatCard({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <View className="flex-1 items-center">
      <Text style={{ color: color || COLORS.text, fontSize: 32, fontWeight: "700" }}>
        {value}
      </Text>
      <Text style={{ color: COLORS.muted, fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );
}

export default function PlanScreen() {
  const plan = useQuery(api.dailyPlans.getToday);
  const progress = useQuery(api.dailyPlans.getTodayProgress);
  const currentAction = useQuery(api.dailyPlans.getCurrentAction);
  
  const generatePlan = useMutation(api.dailyPlans.generateForToday);
  const completeItem = useMutation(api.dailyPlans.completeItem);
  const skipItem = useMutation(api.dailyPlans.skipItem);

  if (plan === undefined || progress === undefined) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: COLORS.background }}>
        <Spinner size="lg" />
      </View>
    );
  }

  const handleGenerate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await generatePlan({});
  };

  const handleComplete = async (itemId: string) => {
    await completeItem({ itemId });
  };

  const handleSkip = async (itemId: string) => {
    await skipItem({ itemId });
  };

  if (!plan) {
    return <EmptyPlan onGenerate={handleGenerate} />;
  }

  const remaining = progress.total - progress.completed - progress.skipped;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View className="px-5 pt-4 pb-2">
        <Text style={{ color: COLORS.text, fontSize: 28, fontWeight: "700" }}>
          Today's Plan
        </Text>
        <View className="flex-row items-center mt-2">
          <Text style={{ color: COLORS.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase" }}>
            {formatDate()}
          </Text>
          {plan.weather && (
            <>
              <View className="w-1 h-1 rounded-full mx-2" style={{ backgroundColor: COLORS.muted }} />
              <Text style={{ color: COLORS.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase" }}>
                {Math.round(plan.weather.temp)}° {plan.weather.condition}
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Progress summary */}
      <View 
        className="mx-4 my-4 p-5 rounded-3xl flex-row"
        style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }}
      >
        <StatCard value={progress.completed} label="Completed" color={COLORS.success} />
        <View style={{ width: 1, backgroundColor: COLORS.border }} />
        <StatCard value={remaining} label="Remaining" />
        <View style={{ width: 1, backgroundColor: COLORS.border }} />
        <StatCard value={progress.skipped} label="Skipped" color={COLORS.warning} />
      </View>

      {/* Schedule */}
      <ScrollView 
        className="flex-1"
        showsVerticalScrollIndicator={false}
      >
        {plan.scheduledItems.length === 0 ? (
          <View className="py-12 items-center">
            <Text style={{ color: COLORS.muted, textAlign: "center" }}>
              No items scheduled. Add routines or events.
            </Text>
          </View>
        ) : (
          <View 
            className="mx-4 rounded-3xl overflow-hidden"
            style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }}
          >
            {plan.scheduledItems.map((item, index) => (
              <PlanItem
                key={item.id}
                item={item as ScheduledItem}
                isNext={currentAction?.id === item.id}
                isLast={index === plan.scheduledItems.length - 1}
                onComplete={() => handleComplete(item.id)}
                onSkip={() => handleSkip(item.id)}
              />
            ))}
          </View>
        )}

        {/* Regenerate button */}
        <Pressable
          onPress={handleGenerate}
          className="flex-row items-center justify-center py-5 my-6"
        >
          <Ionicons name="refresh-outline" size={18} color={COLORS.accent} />
          <Text style={{ color: COLORS.accent, fontWeight: "600", marginLeft: 8 }}>
            Regenerate Plan
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
