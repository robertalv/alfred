import { Ionicons } from "@expo/vector-icons";
import type { Doc } from "@alfred/backend/convex/_generated/dataModel";
import * as Haptics from "expo-haptics";
import React, { useRef, useEffect } from "react";
import { Animated, FlatList, Pressable, Text, View } from "react-native";

import { COLORS, CATEGORY_EMOJIS, CATEGORY_COLORS } from "@/lib/colors";

type Coach = Doc<"coaches">;

interface CoachesCarouselProps {
  coaches: Coach[] | undefined;
  onCoachPress: (coach: Coach) => void;
  onAddCoachPress?: () => void;
}

export function CoachesCarousel({
  coaches,
  onCoachPress,
  onAddCoachPress,
}: CoachesCarouselProps) {
  if (!coaches) {
    return <CoachesCarouselSkeleton />;
  }

  return (
    <View style={{ paddingVertical: 16 }}>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 10,
          letterSpacing: 2,
          textTransform: "uppercase",
          marginLeft: 20,
          marginBottom: 12,
        }}
      >
        Your Coaches
      </Text>

      <FlatList
        horizontal
        data={coaches}
        keyExtractor={(item) => item._id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        renderItem={({ item }) => (
          <CoachCard coach={item} onPress={() => onCoachPress(item)} />
        )}
        ListFooterComponent={
          onAddCoachPress ? (
            <AddCoachCard onPress={onAddCoachPress} />
          ) : null
        }
      />
    </View>
  );
}

interface CoachCardProps {
  coach: Coach;
  onPress: () => void;
}

function CoachCard({ coach, onPress }: CoachCardProps) {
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

  const categoryColor = CATEGORY_COLORS[coach.category] || COLORS.accent;

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{ marginRight: 12 }}
      >
        <View
          style={{
            width: 112,
            padding: 16,
            borderRadius: 24,
            alignItems: "center",
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
        >
          {/* Icon */}
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 12,
              backgroundColor: `${categoryColor}20`,
            }}
          >
            <Text style={{ fontSize: 24 }}>
              {coach.icon || CATEGORY_EMOJIS[coach.category] || "🤖"}
            </Text>
          </View>

          {/* Name */}
          <Text
            style={{
              color: COLORS.text,
              fontSize: 13,
              fontWeight: "600",
              textAlign: "center",
            }}
            numberOfLines={2}
          >
            {coach.name}
          </Text>

          {/* Category indicator */}
          <View
            style={{
              marginTop: 8,
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 12,
              backgroundColor: `${categoryColor}20`,
            }}
          >
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                color: categoryColor,
                fontSize: 9,
                fontWeight: "600",
                textTransform: "uppercase",
                letterSpacing: 0.5,
                maxWidth: 64,
              }}
            >
              {coach.category}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function AddCoachCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <View
        style={{
          width: 112,
          padding: 16,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: COLORS.card,
          borderWidth: 1,
          borderColor: COLORS.border,
          borderStyle: "dashed",
          minHeight: 140,
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 8,
            backgroundColor: `${COLORS.accent}15`,
          }}
        >
          <Ionicons name="add" size={24} color={COLORS.accent} />
        </View>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 12,
            fontWeight: "500",
            textAlign: "center",
          }}
        >
          Add Coach
        </Text>
      </View>
    </Pressable>
  );
}

function CoachesCarouselSkeleton() {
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
    <View style={{ paddingVertical: 16 }}>
      <Animated.View
        style={{ opacity: fadeAnim, height: 12, width: 96, borderRadius: 8, marginLeft: 20, marginBottom: 16 }}
      >
        <View
          style={{ flex: 1, backgroundColor: COLORS.cardHover, borderRadius: 8 }}
        />
      </Animated.View>

      <View style={{ flexDirection: "row", paddingHorizontal: 16 }}>
        {[1, 2, 3, 4].map((i) => (
          <Animated.View
            key={i}
            style={{ opacity: fadeAnim, width: 112, height: 144, borderRadius: 24, marginRight: 12 }}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: COLORS.card,
                borderRadius: 24,
              }}
            />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}
