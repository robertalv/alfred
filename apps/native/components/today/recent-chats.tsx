import { Ionicons } from "@expo/vector-icons";
import type { ConversationWithCoach } from "@alfred/backend/convex/conversations";
import * as Haptics from "expo-haptics";
import React, { useRef, useEffect } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { COLORS, CATEGORY_EMOJIS, formatRelativeTime } from "@/lib/colors";

interface RecentChatsProps {
  conversations: ConversationWithCoach[] | undefined;
  onConversationPress: (conversation: ConversationWithCoach) => void;
  onViewAllPress?: () => void;
}

export function RecentChats({
  conversations,
  onConversationPress,
  onViewAllPress,
}: RecentChatsProps) {
  if (conversations === undefined) {
    return <RecentChatsSkeleton />;
  }

  if (conversations.length === 0) {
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
          Recent Chats
        </Text>

        <View
          style={{
            padding: 24,
            borderRadius: 24,
            alignItems: "center",
            backgroundColor: COLORS.card,
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
              backgroundColor: `${COLORS.accent}15`,
            }}
          >
            <Ionicons
              name="chatbubbles-outline"
              size={32}
              color={COLORS.accent}
            />
          </View>
          <Text
            style={{
              color: COLORS.text,
              fontSize: 16,
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            No conversations yet
          </Text>
          <Text
            style={{
              color: COLORS.muted,
              fontSize: 13,
              textAlign: "center",
              marginTop: 4,
            }}
          >
            Start chatting with a coach above
          </Text>
        </View>
      </View>
    );
  }

  // Show only the 3 most recent
  const recentConversations = conversations.slice(0, 3);

  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 10,
            letterSpacing: 2,
            textTransform: "uppercase",
            marginLeft: 4,
          }}
        >
          Recent Chats
        </Text>

        {onViewAllPress && conversations.length > 3 && (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onViewAllPress();
            }}
          >
            <Text
              style={{
                color: COLORS.accent,
                fontSize: 12,
                fontWeight: "600",
              }}
            >
              View All
            </Text>
          </Pressable>
        )}
      </View>

      <View
        style={{
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: COLORS.card,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        {recentConversations.map((conversation, index) => (
          <ConversationRow
            key={conversation._id}
            conversation={conversation}
            onPress={() => onConversationPress(conversation)}
            isLast={index === recentConversations.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

interface ConversationRowProps {
  conversation: ConversationWithCoach;
  onPress: () => void;
  isLast: boolean;
}

function ConversationRow({
  conversation,
  onPress,
  isLast,
}: ConversationRowProps) {
  const coach = conversation.coach;

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 16,
          paddingHorizontal: 20,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: COLORS.border,
        }}
      >
        {/* Coach Icon */}
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 12,
            backgroundColor: `${COLORS.accent}15`,
          }}
        >
          <Text style={{ fontSize: 18 }}>
            {coach?.icon || CATEGORY_EMOJIS[coach?.category || "custom"] || "🤖"}
          </Text>
        </View>

        {/* Content */}
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: COLORS.text,
              fontSize: 14,
              fontWeight: "500",
            }}
            numberOfLines={1}
          >
            {coach?.name || "Unknown Coach"}
          </Text>
          <Text
            style={{
              color: COLORS.muted,
              fontSize: 12,
              marginTop: 2,
            }}
            numberOfLines={1}
          >
            {conversation.lastMessagePreview || "No messages yet"}
          </Text>
        </View>

        {/* Time & Arrow */}
        <View style={{ alignItems: "flex-end", marginLeft: 8 }}>
          <Text
            style={{
              color: COLORS.mutedDark,
              fontSize: 11,
            }}
          >
            {formatRelativeTime(conversation.lastMessageAt)}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={COLORS.mutedDark}
            style={{ marginTop: 4 }}
          />
        </View>
      </View>
    </Pressable>
  );
}

function RecentChatsSkeleton() {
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
          width: 96,
          borderRadius: 8,
          marginLeft: 4,
          marginBottom: 16,
        }}
      >
        <View
          style={{ flex: 1, backgroundColor: COLORS.cardHover, borderRadius: 8 }}
        />
      </Animated.View>

      <View
        style={{ borderRadius: 24, overflow: "hidden", backgroundColor: COLORS.card }}
      >
        {[1, 2, 3].map((i) => (
          <Animated.View
            key={i}
            style={{
              opacity: fadeAnim,
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 16,
              paddingHorizontal: 20,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                marginRight: 12,
                backgroundColor: COLORS.cardHover,
              }}
            />
            <View style={{ flex: 1 }}>
              <View
                style={{
                  height: 12,
                  width: 96,
                  borderRadius: 8,
                  marginBottom: 8,
                  backgroundColor: COLORS.cardHover,
                }}
              />
              <View
                style={{
                  height: 8,
                  width: 160,
                  borderRadius: 8,
                  backgroundColor: COLORS.cardHover,
                }}
              />
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}
