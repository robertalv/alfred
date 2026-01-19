import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { COLORS } from "@/lib/colors";

interface QuickAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  highlight?: boolean;
}

interface QuickActionsProps {
  actions: QuickAction[];
}

export function QuickActions({ actions }: QuickActionsProps) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 10,
          letterSpacing: 2,
          textTransform: "uppercase",
          marginLeft: 4,
          marginBottom: 12,
        }}
      >
        Quick Actions
      </Text>

      <View style={{ flexDirection: "row", gap: 12 }}>
        {actions.map((action, index) => (
          <QuickActionButton
            key={index}
            icon={action.icon}
            label={action.label}
            onPress={action.onPress}
            highlight={action.highlight}
          />
        ))}
      </View>
    </View>
  );
}

interface QuickActionButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  highlight?: boolean;
}

function QuickActionButton({
  icon,
  label,
  onPress,
  highlight,
}: QuickActionButtonProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={{ flex: 1, transform: [{ scale: scaleAnim }] }}
    >
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{
          padding: 12,
          borderRadius: 24,
          alignItems: "center",
          backgroundColor: highlight ? COLORS.accent : COLORS.card,
          borderWidth: 1,
          borderColor: highlight ? COLORS.accent : COLORS.border,
        }}
      >
        <Ionicons
          name={icon}
          size={28}
          color={highlight ? "#fff" : COLORS.accent}
        />
        <Text
          style={{
            color: highlight ? "#fff" : COLORS.text,
            fontWeight: "500",
            marginTop: 8,
            fontSize: 13,
          }}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

// Pre-built action sets for common use cases
export function TodayQuickActions({
  onTalkPress,
  onRoutinesPress,
  onPlanPress,
}: {
  onTalkPress: () => void;
  onRoutinesPress: () => void;
  onPlanPress: () => void;
}) {
  return (
    <QuickActions
      actions={[
        {
          icon: "mic-outline",
          label: "Talk",
          onPress: onTalkPress,
          highlight: true,
        },
        {
          icon: "list-outline",
          label: "Routines",
          onPress: onRoutinesPress,
        },
        {
          icon: "calendar-outline",
          label: "Plan",
          onPress: onPlanPress,
        },
      ]}
    />
  );
}
