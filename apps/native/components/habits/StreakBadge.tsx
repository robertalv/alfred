import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

import { COLORS } from "./constants";

type StreakBadgeProps = {
  streak: number;
  size?: "small" | "medium" | "large";
  showLabel?: boolean;
};

export function StreakBadge({ streak, size = "medium", showLabel = false }: StreakBadgeProps) {
  if (streak === 0) return null;

  const sizeConfig = {
    small: { container: 20, icon: 10, text: 10 },
    medium: { container: 28, icon: 14, text: 12 },
    large: { container: 36, icon: 18, text: 14 },
  };

  const config = sizeConfig[size];
  const isHotStreak = streak >= 7;
  const isMilestone = streak >= 30;

  // Color based on streak length
  const streakColor = isMilestone 
    ? "#f59e0b" // Gold for 30+ days
    : isHotStreak 
      ? COLORS.warning // Orange for 7+ days
      : COLORS.success; // Green for < 7 days

  return (
    <View 
      style={{ 
        flexDirection: "row", 
        alignItems: "center",
        backgroundColor: `${streakColor}20`,
        borderRadius: config.container / 2,
        paddingHorizontal: showLabel ? 8 : 4,
        paddingVertical: 2,
        gap: 2,
      }}
    >
      <Ionicons 
        name={isMilestone ? "flame" : "flame-outline"} 
        size={config.icon} 
        color={streakColor} 
      />
      <Text 
        style={{ 
          color: streakColor, 
          fontSize: config.text, 
          fontWeight: "600",
        }}
      >
        {streak}
      </Text>
      {showLabel && (
        <Text 
          style={{ 
            color: streakColor, 
            fontSize: config.text - 2, 
            marginLeft: 2,
          }}
        >
          day{streak !== 1 ? "s" : ""}
        </Text>
      )}
    </View>
  );
}
