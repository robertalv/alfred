import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "../../components/habits";

const WEEKDAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

function SettingRow({
  icon,
  iconColor,
  title,
  description,
  children,
}: {
  icon: string;
  iconColor: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: COLORS.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: 12,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: `${iconColor}20`,
          alignItems: "center",
          justifyContent: "center",
          marginRight: 14,
        }}
      >
        <Ionicons name={icon as any} size={22} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: "600" }}>
          {title}
        </Text>
        {description && (
          <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
            {description}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

function Toggle({
  value,
  onToggle,
  disabled,
}: {
  value: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        if (!disabled) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onToggle();
        }
      }}
      style={{ padding: 4, opacity: disabled ? 0.5 : 1 }}
    >
      <View
        style={{
          width: 52,
          height: 32,
          borderRadius: 16,
          justifyContent: "center",
          backgroundColor: value ? COLORS.success : COLORS.mutedDark,
          paddingHorizontal: 2,
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: "#fff",
            alignSelf: value ? "flex-end" : "flex-start",
          }}
        />
      </View>
    </Pressable>
  );
}

function DatePickerButton({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string | undefined;
  onPress: () => void;
}) {
  const displayDate = value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Select";

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: COLORS.background,
        borderWidth: 1,
        borderColor: COLORS.border,
      }}
    >
      <Text style={{ color: COLORS.muted, fontSize: 10, marginBottom: 2 }}>
        {label}
      </Text>
      <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: "500" }}>
        {displayDate}
      </Text>
    </Pressable>
  );
}

function WeekStartPicker({
  value,
  onSelect,
}: {
  value: number;
  onSelect: (day: number) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedLabel = WEEKDAYS.find((d) => d.value === value)?.label || "Sunday";

  return (
    <>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setIsOpen(true);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 12,
          backgroundColor: COLORS.background,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: "500" }}>
          {selectedLabel}
        </Text>
        <Ionicons
          name="chevron-down"
          size={16}
          color={COLORS.muted}
          style={{ marginLeft: 6 }}
        />
      </Pressable>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "center",
            alignItems: "center",
          }}
          onPress={() => setIsOpen(false)}
        >
          <View
            style={{
              width: "80%",
              maxWidth: 300,
              backgroundColor: COLORS.card,
              borderRadius: 20,
              padding: 8,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text
              style={{
                color: COLORS.text,
                fontSize: 16,
                fontWeight: "600",
                textAlign: "center",
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: COLORS.border,
                marginBottom: 8,
              }}
            >
              Week Starts On
            </Text>
            {WEEKDAYS.map((day) => (
              <Pressable
                key={day.value}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onSelect(day.value);
                  setIsOpen(false);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  backgroundColor:
                    day.value === value ? `${COLORS.accent}15` : "transparent",
                }}
              >
                <Text
                  style={{
                    color: day.value === value ? COLORS.accent : COLORS.text,
                    fontSize: 15,
                    fontWeight: day.value === value ? "600" : "400",
                  }}
                >
                  {day.label}
                </Text>
                {day.value === value && (
                  <Ionicons name="checkmark" size={20} color={COLORS.accent} />
                )}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function VacationDatePicker({
  visible,
  onClose,
  onSave,
  initialStart,
  initialEnd,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (start: string, end: string) => void;
  initialStart?: string;
  initialEnd?: string;
}) {
  const today = new Date().toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(initialStart || today);
  const [endDate, setEndDate] = useState(initialEnd || today);

  // Simple date increment/decrement for mobile-friendly UX
  const adjustDate = (dateStr: string, days: number): string => {
    const date = new Date(dateStr);
    date.setDate(date.getDate() + days);
    return date.toISOString().split("T")[0];
  };

  const handleSave = () => {
    if (endDate < startDate) {
      Alert.alert("Invalid Dates", "End date must be after start date.");
      return;
    }
    onSave(startDate, endDate);
  };

  const formatDisplay = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.7)",
          justifyContent: "center",
          alignItems: "center",
        }}
        onPress={onClose}
      >
        <Pressable
          style={{
            width: "90%",
            maxWidth: 340,
            backgroundColor: COLORS.card,
            borderRadius: 24,
            padding: 20,
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 20 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: `${COLORS.warning}20`,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              <Ionicons name="airplane-outline" size={24} color={COLORS.warning} />
            </View>
            <View>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
                Vacation Mode
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                Streaks won't break during this period
              </Text>
            </View>
          </View>

          {/* Start Date */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginBottom: 8 }}>
              Start Date
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: COLORS.background,
                borderRadius: 12,
                padding: 4,
              }}
            >
              <Pressable
                onPress={() => setStartDate(adjustDate(startDate, -1))}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-back" size={24} color={COLORS.text} />
              </Pressable>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: "500" }}>
                {formatDisplay(startDate)}
              </Text>
              <Pressable
                onPress={() => setStartDate(adjustDate(startDate, 1))}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-forward" size={24} color={COLORS.text} />
              </Pressable>
            </View>
          </View>

          {/* End Date */}
          <View style={{ marginBottom: 24 }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginBottom: 8 }}>
              End Date
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: COLORS.background,
                borderRadius: 12,
                padding: 4,
              }}
            >
              <Pressable
                onPress={() => setEndDate(adjustDate(endDate, -1))}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-back" size={24} color={COLORS.text} />
              </Pressable>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: "500" }}>
                {formatDisplay(endDate)}
              </Text>
              <Pressable
                onPress={() => setEndDate(adjustDate(endDate, 1))}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-forward" size={24} color={COLORS.text} />
              </Pressable>
            </View>
          </View>

          {/* Buttons */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable
              onPress={onClose}
              style={{
                flex: 1,
                paddingVertical: 14,
                borderRadius: 14,
                backgroundColor: COLORS.background,
                alignItems: "center",
              }}
            >
              <Text style={{ color: COLORS.textSecondary, fontWeight: "600" }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              style={{
                flex: 1,
                paddingVertical: 14,
                borderRadius: 14,
                backgroundColor: COLORS.accent,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Enable</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function HabitSettingsScreen() {
  const router = useRouter();
  const [showVacationPicker, setShowVacationPicker] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Queries
  const settings = useQuery(api.habitSettings.get);

  // Mutations
  const toggleSound = useMutation(api.habitSettings.toggleSound);
  const toggleHaptic = useMutation(api.habitSettings.toggleHaptic);
  const setWeekStartDay = useMutation(api.habitSettings.setWeekStartDay);
  const enableVacationMode = useMutation(api.habitSettings.enableVacationMode);
  const disableVacationMode = useMutation(api.habitSettings.disableVacationMode);
  const upsert = useMutation(api.habitSettings.upsert);

  // Default values when settings don't exist yet
  const soundEnabled = settings?.soundEnabled ?? true;
  const hapticEnabled = settings?.hapticEnabled ?? true;
  const weekStartDay = settings?.weekStartDay ?? 0;
  const vacationModeEnabled = settings?.vacationModeEnabled ?? false;
  const vacationStart = settings?.vacationStart;
  const vacationEnd = settings?.vacationEnd;
  const futureLoggingEnabled = settings?.futureLoggingEnabled ?? false;

  const handleToggleSound = async () => {
    setIsUpdating(true);
    try {
      await toggleSound({ enabled: !soundEnabled });
    } catch (error) {
      console.error("Error toggling sound:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleHaptic = async () => {
    setIsUpdating(true);
    try {
      await toggleHaptic({ enabled: !hapticEnabled });
    } catch (error) {
      console.error("Error toggling haptic:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSetWeekStartDay = async (day: number) => {
    setIsUpdating(true);
    try {
      await setWeekStartDay({ day });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("Error setting week start day:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEnableVacation = async (start: string, end: string) => {
    setIsUpdating(true);
    try {
      await enableVacationMode({ startDate: start, endDate: end });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowVacationPicker(false);
    } catch (error) {
      console.error("Error enabling vacation mode:", error);
      Alert.alert("Error", "Failed to enable vacation mode.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDisableVacation = async () => {
    Alert.alert(
      "Disable Vacation Mode",
      "Are you sure you want to turn off vacation mode?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disable",
          onPress: async () => {
            setIsUpdating(true);
            try {
              await disableVacationMode();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (error) {
              console.error("Error disabling vacation mode:", error);
            } finally {
              setIsUpdating(false);
            }
          },
        },
      ]
    );
  };

  const handleToggleFutureLogging = async () => {
    setIsUpdating(true);
    try {
      await upsert({ futureLoggingEnabled: !futureLoggingEnabled });
    } catch (error) {
      console.error("Error toggling future logging:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  // Loading state
  if (settings === undefined) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Spinner size="lg" />
        </View>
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
          <Ionicons name="arrow-back" size={28} color={COLORS.text} />
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
          Habit Settings
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Vacation Mode Section */}
        <Text
          style={{
            color: COLORS.textSecondary,
            fontSize: 12,
            fontWeight: "600",
            textTransform: "uppercase",
            letterSpacing: 1,
            marginBottom: 12,
            marginLeft: 4,
          }}
        >
          Vacation Mode
        </Text>

        <View
          style={{
            padding: 16,
            backgroundColor: COLORS.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: vacationModeEnabled ? COLORS.warning : COLORS.border,
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: `${COLORS.warning}20`,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 14,
              }}
            >
              <Ionicons name="airplane-outline" size={24} color={COLORS.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: "600" }}>
                Vacation Mode
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
                Pause streak tracking during your time off. Your streaks won't break.
              </Text>
            </View>
          </View>

          {vacationModeEnabled ? (
            <View style={{ marginTop: 16 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  padding: 12,
                  backgroundColor: `${COLORS.warning}10`,
                  borderRadius: 12,
                  marginBottom: 12,
                }}
              >
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ color: COLORS.muted, fontSize: 10, marginBottom: 2 }}>
                    FROM
                  </Text>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: "600" }}>
                    {vacationStart
                      ? new Date(vacationStart).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "-"}
                  </Text>
                </View>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={COLORS.muted}
                  style={{ marginHorizontal: 8, marginTop: 12 }}
                />
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ color: COLORS.muted, fontSize: 10, marginBottom: 2 }}>
                    TO
                  </Text>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: "600" }}>
                    {vacationEnd
                      ? new Date(vacationEnd).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "-"}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={handleDisableVacation}
                disabled={isUpdating}
                style={{
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: COLORS.background,
                  alignItems: "center",
                  opacity: isUpdating ? 0.5 : 1,
                }}
              >
                <Text style={{ color: COLORS.error, fontWeight: "600" }}>
                  End Vacation Mode
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => setShowVacationPicker(true)}
              disabled={isUpdating}
              style={{
                marginTop: 16,
                paddingVertical: 12,
                borderRadius: 12,
                backgroundColor: COLORS.warning,
                alignItems: "center",
                opacity: isUpdating ? 0.5 : 1,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>
                Enable Vacation Mode
              </Text>
            </Pressable>
          )}
        </View>

        {/* Calendar Section */}
        <Text
          style={{
            color: COLORS.textSecondary,
            fontSize: 12,
            fontWeight: "600",
            textTransform: "uppercase",
            letterSpacing: 1,
            marginBottom: 12,
            marginLeft: 4,
          }}
        >
          Calendar
        </Text>

        <SettingRow
          icon="calendar-outline"
          iconColor={COLORS.accent}
          title="Week Starts On"
          description="First day of the week in calendar views"
        >
          <WeekStartPicker value={weekStartDay} onSelect={handleSetWeekStartDay} />
        </SettingRow>

        <SettingRow
          icon="time-outline"
          iconColor="#8b5cf6"
          title="Allow Future Logging"
          description="Log habits for future dates"
        >
          <Toggle
            value={futureLoggingEnabled}
            onToggle={handleToggleFutureLogging}
            disabled={isUpdating}
          />
        </SettingRow>

        {/* Feedback Section */}
        <Text
          style={{
            color: COLORS.textSecondary,
            fontSize: 12,
            fontWeight: "600",
            textTransform: "uppercase",
            letterSpacing: 1,
            marginBottom: 12,
            marginLeft: 4,
            marginTop: 12,
          }}
        >
          Feedback
        </Text>

        <SettingRow
          icon="volume-high-outline"
          iconColor={COLORS.success}
          title="Sound Effects"
          description="Play sounds when completing habits"
        >
          <Toggle
            value={soundEnabled}
            onToggle={handleToggleSound}
            disabled={isUpdating}
          />
        </SettingRow>

        <SettingRow
          icon="phone-portrait-outline"
          iconColor="#ec4899"
          title="Haptic Feedback"
          description="Vibration on interactions"
        >
          <Toggle
            value={hapticEnabled}
            onToggle={handleToggleHaptic}
            disabled={isUpdating}
          />
        </SettingRow>

        {/* Spacer */}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Vacation Date Picker Modal */}
      <VacationDatePicker
        visible={showVacationPicker}
        onClose={() => setShowVacationPicker(false)}
        onSave={handleEnableVacation}
        initialStart={vacationStart}
        initialEnd={vacationEnd}
      />
    </SafeAreaView>
  );
}
