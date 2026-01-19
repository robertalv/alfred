import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  COLORS,
  CATEGORY_CONFIG,
  HABIT_TYPE_CONFIG,
  HABIT_ICONS,
  SCHEDULE_LABELS,
} from "../../components/habits";

// Day names for custom schedule
const DAYS = [
  { id: 0, short: "S", label: "Sun" },
  { id: 1, short: "M", label: "Mon" },
  { id: 2, short: "T", label: "Tue" },
  { id: 3, short: "W", label: "Wed" },
  { id: 4, short: "T", label: "Thu" },
  { id: 5, short: "F", label: "Fri" },
  { id: 6, short: "S", label: "Sat" },
];

// Popular icons for quick selection
const POPULAR_ICONS = [
  "checkmark-circle-outline",
  "water-outline",
  "walk-outline",
  "barbell-outline",
  "book-outline",
  "moon-outline",
  "cafe-outline",
  "leaf-outline",
  "heart-outline",
  "flash-outline",
  "nutrition-outline",
  "call-outline",
  "create-outline",
  "bulb-outline",
  "body-outline",
  "medkit-outline",
];

type HabitType = "good" | "bad" | "track" | "todo";
type ScheduleType = "daily" | "weekdays" | "weekends" | "custom";
type Category =
  | "activity"
  | "health"
  | "body"
  | "sleep"
  | "mental"
  | "nutrition"
  | "productivity"
  | "social"
  | "other";

export default function NewHabitScreen() {
  const router = useRouter();
  const createHabit = useMutation(api.routines.createHabit);

  // Form state
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("checkmark-circle-outline");
  const [habitType, setHabitType] = useState<HabitType>("good");
  const [category, setCategory] = useState<Category>("other");
  const [scheduleType, setScheduleType] = useState<ScheduleType>("daily");
  const [scheduleDays, setScheduleDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [goalValue, setGoalValue] = useState("");
  const [goalUnit, setGoalUnit] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Expand states
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  // Get schedule days based on type
  const getScheduleDays = (type: ScheduleType): number[] => {
    switch (type) {
      case "daily":
        return [0, 1, 2, 3, 4, 5, 6];
      case "weekdays":
        return [1, 2, 3, 4, 5];
      case "weekends":
        return [0, 6];
      case "custom":
        return scheduleDays;
    }
  };

  const handleScheduleTypeChange = (type: ScheduleType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setScheduleType(type);
    if (type !== "custom") {
      setScheduleDays(getScheduleDays(type));
    }
  };

  const toggleDay = (dayId: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (scheduleDays.includes(dayId)) {
      if (scheduleDays.length > 1) {
        setScheduleDays(scheduleDays.filter((d) => d !== dayId));
      }
    } else {
      setScheduleDays([...scheduleDays, dayId].sort());
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Name Required", "Please enter a name for your habit.");
      return;
    }

    if (scheduleDays.length === 0) {
      Alert.alert("Schedule Required", "Please select at least one day.");
      return;
    }

    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await createHabit({
        name: name.trim(),
        icon,
        habitType,
        category,
        scheduleType,
        scheduleDays,
        goalValue: goalValue ? parseFloat(goalValue) : undefined,
        goalUnit: goalUnit || undefined,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      console.error("Error creating habit:", error);
      Alert.alert("Error", "Failed to create habit. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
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
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
            New Habit
          </Text>
          <Pressable
            onPress={handleSubmit}
            disabled={isSubmitting || !name.trim()}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 16,
              backgroundColor:
                !name.trim() || isSubmitting ? COLORS.mutedDark : COLORS.accent,
            }}
          >
            <Text
              style={{
                color: !name.trim() || isSubmitting ? COLORS.muted : "#fff",
                fontWeight: "600",
              }}
            >
              {isSubmitting ? "..." : "Save"}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 20 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Name Input */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: 12,
                fontWeight: "600",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              Name
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: COLORS.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: COLORS.border,
                paddingHorizontal: 16,
              }}
            >
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowIconPicker(!showIconPicker);
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: `${CATEGORY_CONFIG[category]?.color || COLORS.accent}20`,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 12,
                }}
              >
                <Ionicons
                  name={icon as any}
                  size={22}
                  color={CATEGORY_CONFIG[category]?.color || COLORS.accent}
                />
              </Pressable>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g., Drink water, Exercise, Read..."
                placeholderTextColor={COLORS.muted}
                style={{
                  flex: 1,
                  color: COLORS.text,
                  fontSize: 16,
                  paddingVertical: 16,
                }}
                autoFocus
              />
            </View>
          </View>

          {/* Icon Picker */}
          {showIconPicker && (
            <View
              style={{
                marginBottom: 24,
                backgroundColor: COLORS.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: COLORS.border,
                padding: 16,
              }}
            >
              <Text
                style={{
                  color: COLORS.textSecondary,
                  fontSize: 12,
                  fontWeight: "600",
                  marginBottom: 12,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Choose Icon
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                {POPULAR_ICONS.map((iconName) => (
                  <Pressable
                    key={iconName}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setIcon(iconName);
                      setShowIconPicker(false);
                    }}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        icon === iconName
                          ? `${COLORS.accent}30`
                          : COLORS.background,
                      borderWidth: icon === iconName ? 2 : 1,
                      borderColor:
                        icon === iconName ? COLORS.accent : COLORS.border,
                    }}
                  >
                    <Ionicons
                      name={iconName as any}
                      size={24}
                      color={icon === iconName ? COLORS.accent : COLORS.muted}
                    />
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Habit Type */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: 12,
                fontWeight: "600",
                marginBottom: 12,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              Type
            </Text>
            <View style={{ gap: 8 }}>
              {(Object.keys(HABIT_TYPE_CONFIG) as HabitType[]).map((type) => {
                const config = HABIT_TYPE_CONFIG[type];
                const isSelected = habitType === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setHabitType(type);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      padding: 16,
                      borderRadius: 16,
                      backgroundColor: isSelected
                        ? `${COLORS.accent}15`
                        : COLORS.card,
                      borderWidth: isSelected ? 2 : 1,
                      borderColor: isSelected ? COLORS.accent : COLORS.border,
                    }}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isSelected
                          ? `${COLORS.accent}25`
                          : `${COLORS.muted}15`,
                        marginRight: 12,
                      }}
                    >
                      <Ionicons
                        name={config.icon as any}
                        size={22}
                        color={isSelected ? COLORS.accent : COLORS.muted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: isSelected ? COLORS.text : COLORS.textSecondary,
                          fontSize: 15,
                          fontWeight: "600",
                        }}
                      >
                        {config.label}
                      </Text>
                      <Text
                        style={{
                          color: COLORS.muted,
                          fontSize: 12,
                          marginTop: 2,
                        }}
                      >
                        {config.description}
                      </Text>
                    </View>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={COLORS.accent}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Category */}
          <View style={{ marginBottom: 24 }}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowCategoryPicker(!showCategoryPicker);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 16,
                borderRadius: 16,
                backgroundColor: COLORS.card,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: `${CATEGORY_CONFIG[category]?.color}20`,
                    marginRight: 12,
                  }}
                >
                  <Ionicons
                    name={CATEGORY_CONFIG[category]?.icon as any}
                    size={20}
                    color={CATEGORY_CONFIG[category]?.color}
                  />
                </View>
                <View>
                  <Text
                    style={{
                      color: COLORS.textSecondary,
                      fontSize: 11,
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                    }}
                  >
                    Category
                  </Text>
                  <Text
                    style={{
                      color: COLORS.text,
                      fontSize: 15,
                      fontWeight: "500",
                      marginTop: 2,
                    }}
                  >
                    {CATEGORY_CONFIG[category]?.label}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={showCategoryPicker ? "chevron-up" : "chevron-down"}
                size={20}
                color={COLORS.muted}
              />
            </Pressable>

            {showCategoryPicker && (
              <View
                style={{
                  marginTop: 8,
                  backgroundColor: COLORS.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  padding: 8,
                }}
              >
                {(Object.keys(CATEGORY_CONFIG) as Category[]).map((cat) => {
                  const config = CATEGORY_CONFIG[cat];
                  const isSelected = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setCategory(cat);
                        setShowCategoryPicker(false);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        padding: 12,
                        borderRadius: 12,
                        backgroundColor: isSelected
                          ? `${config.color}15`
                          : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: `${config.color}20`,
                          marginRight: 12,
                        }}
                      >
                        <Ionicons
                          name={config.icon as any}
                          size={18}
                          color={config.color}
                        />
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          color: isSelected ? COLORS.text : COLORS.textSecondary,
                          fontSize: 15,
                          fontWeight: isSelected ? "600" : "400",
                        }}
                      >
                        {config.label}
                      </Text>
                      {isSelected && (
                        <Ionicons
                          name="checkmark"
                          size={20}
                          color={config.color}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Schedule */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: 12,
                fontWeight: "600",
                marginBottom: 12,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              Schedule
            </Text>

            {/* Schedule Type Pills */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {(Object.keys(SCHEDULE_LABELS) as ScheduleType[]).map((type) => {
                const isSelected = scheduleType === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => handleScheduleTypeChange(type)}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 20,
                      backgroundColor: isSelected
                        ? COLORS.accent
                        : COLORS.card,
                      borderWidth: 1,
                      borderColor: isSelected ? COLORS.accent : COLORS.border,
                    }}
                  >
                    <Text
                      style={{
                        color: isSelected ? "#fff" : COLORS.textSecondary,
                        fontSize: 14,
                        fontWeight: isSelected ? "600" : "400",
                      }}
                    >
                      {SCHEDULE_LABELS[type]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Day Picker (shown for custom or to visualize selection) */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                backgroundColor: COLORS.card,
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              {DAYS.map((day) => {
                const isSelected = scheduleDays.includes(day.id);
                const isCustom = scheduleType === "custom";
                return (
                  <Pressable
                    key={day.id}
                    onPress={() => {
                      if (isCustom) {
                        toggleDay(day.id);
                      } else {
                        setScheduleType("custom");
                        toggleDay(day.id);
                      }
                    }}
                    disabled={!isCustom && isSelected}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isSelected
                        ? COLORS.accent
                        : "transparent",
                      opacity: !isCustom && !isSelected ? 0.5 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: isSelected ? "#fff" : COLORS.muted,
                        fontSize: 13,
                        fontWeight: isSelected ? "700" : "500",
                      }}
                    >
                      {day.short}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Goal (for quantitative habits) */}
          {(habitType === "track" || habitType === "good") && (
            <View style={{ marginBottom: 24 }}>
              <Text
                style={{
                  color: COLORS.textSecondary,
                  fontSize: 12,
                  fontWeight: "600",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Goal (Optional)
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.card,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    paddingHorizontal: 16,
                  }}
                >
                  <TextInput
                    value={goalValue}
                    onChangeText={setGoalValue}
                    placeholder="e.g., 8"
                    placeholderTextColor={COLORS.muted}
                    keyboardType="numeric"
                    style={{
                      color: COLORS.text,
                      fontSize: 16,
                      paddingVertical: 16,
                    }}
                  />
                </View>
                <View
                  style={{
                    flex: 1.5,
                    backgroundColor: COLORS.card,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    paddingHorizontal: 16,
                  }}
                >
                  <TextInput
                    value={goalUnit}
                    onChangeText={setGoalUnit}
                    placeholder="e.g., glasses, pages, mins"
                    placeholderTextColor={COLORS.muted}
                    style={{
                      color: COLORS.text,
                      fontSize: 16,
                      paddingVertical: 16,
                    }}
                  />
                </View>
              </View>
            </View>
          )}

          {/* Browse Templates Link */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/habit/templates" as Href);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              borderRadius: 16,
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
              marginBottom: 40,
            }}
          >
            <Ionicons
              name="grid-outline"
              size={20}
              color={COLORS.accent}
              style={{ marginRight: 8 }}
            />
            <Text style={{ color: COLORS.accent, fontWeight: "600" }}>
              Browse Templates
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
