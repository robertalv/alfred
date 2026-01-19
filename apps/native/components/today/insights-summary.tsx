import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useEffect } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { COLORS } from "@/lib/colors";

interface InsightsSummaryProps {
  insightsThisWeek: number;
  goalsInProgress: number;
  currentStreak: number;
  onPress?: () => void;
}

export function InsightsSummary({
  insightsThisWeek,
  goalsInProgress,
  currentStreak,
  onPress,
}: InsightsSummaryProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation for streak when active
  useEffect(() => {
    if (currentStreak > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [currentStreak, pulseAnim]);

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
        Your Insights This Week
      </Text>

      <Pressable
        onPress={() => {
          if (onPress) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onPress();
          }
        }}
        disabled={!onPress}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 20,
            borderRadius: 24,
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
        >
          {/* Insights */}
          <StatItem
            icon="💡"
            value={insightsThisWeek}
            label="insights"
          />

          {/* Divider */}
          <View
            style={{ width: 1, height: 40, backgroundColor: COLORS.border }}
          />

          {/* Goals */}
          <StatItem
            icon="🎯"
            value={goalsInProgress}
            label="goals"
          />

          {/* Divider */}
          <View
            style={{ width: 1, height: 40, backgroundColor: COLORS.border }}
          />

          {/* Streak */}
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <StatItem
              icon="🔥"
              value={currentStreak}
              label="day streak"
              highlight={currentStreak > 0}
            />
          </Animated.View>

          {/* Arrow */}
          {onPress && (
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: COLORS.cardHover,
              }}
            >
              <Ionicons
                name="chevron-forward"
                size={16}
                color={COLORS.muted}
              />
            </View>
          )}
        </View>
      </Pressable>
    </View>
  );
}

interface StatItemProps {
  icon: string;
  value: number;
  label: string;
  highlight?: boolean;
}

function StatItem({ icon, value, label, highlight }: StatItemProps) {
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
        <Text style={{ fontSize: 18, marginRight: 4 }}>{icon}</Text>
        <Text
          style={{
            color: highlight ? COLORS.warning : COLORS.text,
            fontSize: 20,
            fontWeight: "700",
          }}
        >
          {value}
        </Text>
      </View>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 10,
          textTransform: "uppercase",
          letterSpacing: 0.5,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

// Loading skeleton
export function InsightsSummarySkeleton() {
  const fadeAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0.6,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [fadeAnim]);

  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
      <Animated.View
        style={{
          opacity: fadeAnim,
          height: 12,
          width: 128,
          borderRadius: 8,
          marginLeft: 4,
          marginBottom: 16,
        }}
      >
        <View
          style={{ flex: 1, backgroundColor: COLORS.cardHover, borderRadius: 8 }}
        />
      </Animated.View>

      <Animated.View
        style={{ opacity: fadeAnim, height: 96, borderRadius: 24 }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: COLORS.card,
            borderRadius: 24,
          }}
        />
      </Animated.View>
    </View>
  );
}
