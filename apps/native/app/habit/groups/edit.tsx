import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useEffect, useState } from "react";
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

import { COLORS } from "../../../components/habits";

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
  "rocket-outline",
  "trophy-outline",
  "leaf-outline",
  "moon-outline",
  "sunny-outline",
  "flag-outline",
  "bookmark-outline",
  "ribbon-outline",
];

export default function EditGroupScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = id as Id<"habitGroups">;

  // Queries
  const group = useQuery(api.habitGroups.get, { id: groupId });

  // Mutations
  const updateGroup = useMutation(api.habitGroups.update);

  // Form state
  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState(GROUP_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState(GROUP_ICONS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Expand states
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);

  // Initialize form with group data
  useEffect(() => {
    if (group && !isInitialized) {
      setName(group.name);
      setSelectedColor(group.color || GROUP_COLORS[0]);
      setSelectedIcon(group.icon || GROUP_ICONS[0]);
      setIsInitialized(true);
    }
  }, [group, isInitialized]);

  // Loading state
  if (group === undefined) {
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

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Name Required", "Please enter a name for your group.");
      return;
    }

    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await updateGroup({
        id: groupId,
        name: name.trim(),
        color: selectedColor,
        icon: selectedIcon,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      console.error("Error updating group:", error);
      Alert.alert("Error", "Failed to update group. Please try again.");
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
            Edit Group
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
          {/* Preview */}
          <View
            style={{
              alignItems: "center",
              marginBottom: 32,
              paddingVertical: 24,
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: `${selectedColor}20`,
                marginBottom: 12,
              }}
            >
              <Ionicons
                name={selectedIcon as any}
                size={40}
                color={selectedColor}
              />
            </View>
            <Text
              style={{
                color: name.trim() ? COLORS.text : COLORS.muted,
                fontSize: 18,
                fontWeight: "600",
              }}
            >
              {name.trim() || "Group Name"}
            </Text>
          </View>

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
                backgroundColor: COLORS.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: COLORS.border,
                paddingHorizontal: 16,
              }}
            >
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g., Morning Routine, Fitness, Work..."
                placeholderTextColor={COLORS.muted}
                style={{
                  color: COLORS.text,
                  fontSize: 16,
                  paddingVertical: 16,
                }}
              />
            </View>
          </View>

          {/* Color Picker */}
          <View style={{ marginBottom: 24 }}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowColorPicker(!showColorPicker);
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
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: selectedColor,
                    marginRight: 12,
                  }}
                />
                <View>
                  <Text
                    style={{
                      color: COLORS.textSecondary,
                      fontSize: 11,
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                    }}
                  >
                    Color
                  </Text>
                  <Text
                    style={{
                      color: COLORS.text,
                      fontSize: 15,
                      fontWeight: "500",
                      marginTop: 2,
                    }}
                  >
                    {selectedColor.toUpperCase()}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={showColorPicker ? "chevron-up" : "chevron-down"}
                size={20}
                color={COLORS.muted}
              />
            </Pressable>

            {showColorPicker && (
              <View
                style={{
                  marginTop: 8,
                  backgroundColor: COLORS.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  padding: 16,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 12,
                    justifyContent: "center",
                  }}
                >
                  {GROUP_COLORS.map((color) => (
                    <Pressable
                      key={color}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedColor(color);
                      }}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 24,
                        backgroundColor: color,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: selectedColor === color ? 3 : 0,
                        borderColor: "#fff",
                      }}
                    >
                      {selectedColor === color && (
                        <Ionicons name="checkmark" size={24} color="#fff" />
                      )}
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* Icon Picker */}
          <View style={{ marginBottom: 24 }}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowIconPicker(!showIconPicker);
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
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    backgroundColor: `${selectedColor}20`,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                  }}
                >
                  <Ionicons
                    name={selectedIcon as any}
                    size={18}
                    color={selectedColor}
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
                    Icon
                  </Text>
                  <Text
                    style={{
                      color: COLORS.text,
                      fontSize: 15,
                      fontWeight: "500",
                      marginTop: 2,
                    }}
                  >
                    {selectedIcon.replace("-outline", "").replace(/-/g, " ")}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={showIconPicker ? "chevron-up" : "chevron-down"}
                size={20}
                color={COLORS.muted}
              />
            </Pressable>

            {showIconPicker && (
              <View
                style={{
                  marginTop: 8,
                  backgroundColor: COLORS.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  padding: 16,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  {GROUP_ICONS.map((iconName) => (
                    <Pressable
                      key={iconName}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedIcon(iconName);
                      }}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor:
                          selectedIcon === iconName
                            ? `${selectedColor}30`
                            : COLORS.background,
                        borderWidth: selectedIcon === iconName ? 2 : 1,
                        borderColor:
                          selectedIcon === iconName
                            ? selectedColor
                            : COLORS.border,
                      }}
                    >
                      <Ionicons
                        name={iconName as any}
                        size={24}
                        color={
                          selectedIcon === iconName
                            ? selectedColor
                            : COLORS.muted
                        }
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
