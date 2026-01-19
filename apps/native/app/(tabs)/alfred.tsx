import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc } from "@alfred/backend/convex/_generated/dataModel";
import type { ConversationWithCoach } from "@alfred/backend/convex/conversations";
import { useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useState, useRef, useEffect } from "react";
import { Animated, FlatList, Image, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Coach = Doc<"coaches">;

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

const CATEGORY_EMOJIS: Record<string, string> = {
  career: "💼",
  productivity: "⚡",
  mindset: "🧠",
  creative: "🎨",
  fitness: "💪",
  custom: "✨",
};

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

function CoachCard({ coach, onPress }: { coach: Coach; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="mb-3">
      <View 
        className="p-5 rounded-3xl"
        style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }}
      >
        <View className="flex-row items-center">
          <View 
            className="w-14 h-14 rounded-2xl items-center justify-center mr-4"
            style={{ backgroundColor: `${COLORS.accent}20` }}
          >
            <Text className="text-2xl">{coach.icon || CATEGORY_EMOJIS[coach.category] || "🤖"}</Text>
          </View>
          <View className="flex-1">
            <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}>
              {coach.name}
            </Text>
            <Text 
              style={{ color: COLORS.muted, fontSize: 13, marginTop: 4 }} 
              numberOfLines={2}
            >
              {coach.description}
            </Text>
          </View>
          <View 
            className="w-10 h-10 rounded-full items-center justify-center"
            style={{ backgroundColor: COLORS.cardHover }}
          >
            <Ionicons name="chevron-forward" size={18} color={COLORS.text} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function ConversationCard({
  conversation,
  onPress,
}: {
  conversation: ConversationWithCoach;
  onPress: () => void;
}) {
  const coach = conversation.coach;

  return (
    <Pressable onPress={onPress} className="mb-3">
      <View 
        className="p-4 rounded-3xl"
        style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }}
      >
        <View className="flex-row items-center">
          <View 
            className="w-12 h-12 rounded-2xl items-center justify-center mr-3"
            style={{ backgroundColor: `${COLORS.accent}15` }}
          >
            <Text className="text-xl">
              {coach?.icon || CATEGORY_EMOJIS[coach?.category || "custom"] || "🤖"}
            </Text>
          </View>
          <View className="flex-1">
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: "500" }} numberOfLines={1}>
              {coach?.name || "Unknown Coach"}
            </Text>
            <Text 
              style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }} 
              numberOfLines={1}
            >
              {conversation.lastMessagePreview || "No messages yet"}
            </Text>
          </View>
          <View className="items-end">
            <Text style={{ color: COLORS.mutedDark, fontSize: 11 }}>
              {formatRelativeTime(conversation.lastMessageAt)}
            </Text>
            <View className="flex-row items-center mt-1">
              <Text style={{ color: COLORS.muted, fontSize: 11, marginRight: 4 }}>
                {conversation.messageCount}
              </Text>
              <Ionicons name="chatbubble-outline" size={10} color={COLORS.muted} />
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

type TabType = "coaches" | "history";

function TabButton({ 
  title, 
  isActive, 
  onPress 
}: { 
  title: string; 
  isActive: boolean; 
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-1 py-3 items-center"
      style={{
        borderBottomWidth: 2,
        borderBottomColor: isActive ? COLORS.accent : "transparent",
      }}
    >
      <Text
        style={{ 
          color: isActive ? COLORS.text : COLORS.muted, 
          fontWeight: "600",
          fontSize: 14,
          letterSpacing: 0.5,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function LoadingSkeleton() {
  const fadeAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 0.6, duration: 800, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View className="p-4">
      {[1, 2, 3].map((i) => (
        <Animated.View 
          key={i}
          className="p-5 rounded-3xl mb-3"
          style={{ backgroundColor: COLORS.card, opacity: fadeAnim }}
        >
          <View className="flex-row items-center">
            <View className="w-14 h-14 rounded-2xl mr-4" style={{ backgroundColor: COLORS.cardHover }} />
            <View className="flex-1">
              <View className="h-4 w-32 rounded-full mb-2" style={{ backgroundColor: COLORS.cardHover }} />
              <View className="h-3 w-48 rounded-full" style={{ backgroundColor: COLORS.cardHover }} />
            </View>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

export default function AlfredScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>("coaches");
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  const coaches = useQuery(api.coaches.listDefault, {});
  const user = useQuery(api.users.getCurrentUser);
  const conversations = useQuery(
    api.conversations.list,
    user ? { userId: user._id } : "skip"
  );

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.3, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handleCoachPress = (coach: Coach) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/chat/${coach._id}` as Href);
  };

  const handleConversationPress = (conversation: ConversationWithCoach) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/chat/${conversation.coachId}` as Href);
  };

  const renderContent = () => {
    if (activeTab === "coaches") {
      if (coaches === undefined) {
        return <LoadingSkeleton />;
      }

      if (coaches.length === 0) {
        return (
          <View className="flex-1 items-center justify-center py-12">
            <Text style={{ color: COLORS.muted, textAlign: "center" }}>No coaches available yet.</Text>
          </View>
        );
      }

      return (
        <FlatList
          data={coaches}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <CoachCard coach={item} onPress={() => handleCoachPress(item)} />
          )}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 }}
          showsVerticalScrollIndicator={false}
        />
      );
    }

    // History tab
    if (user === undefined || conversations === undefined) {
      return <LoadingSkeleton />;
    }

    if (!user) {
      return (
        <View className="flex-1 items-center justify-center p-8">
          <Text style={{ color: COLORS.muted, textAlign: "center" }}>
            Sign in to see your conversation history
          </Text>
        </View>
      );
    }

    if (conversations.length === 0) {
      return (
        <View className="flex-1 items-center justify-center p-8">
          <View 
            className="w-24 h-24 rounded-full items-center justify-center mb-5"
            style={{ backgroundColor: `${COLORS.accent}15` }}
          >
            <Ionicons name="chatbubbles-outline" size={48} color={COLORS.accent} />
          </View>
          <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "600", textAlign: "center" }}>
            No conversations yet
          </Text>
          <Text style={{ color: COLORS.muted, textAlign: "center", marginTop: 8, marginBottom: 24 }}>
            Start chatting with a coach to see your history here
          </Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab("coaches");
            }}
            className="px-6 py-3 rounded-2xl"
            style={{ backgroundColor: COLORS.accent }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Browse Coaches</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <FlatList
        data={conversations}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <ConversationCard
            conversation={item}
            onPress={() => handleConversationPress(item)}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 }}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Alfred header */}
      <View className="px-5 pt-4 pb-4">
        <View className="flex-row items-center">
          <Image
            source={require("@/assets/logo-white.png")}
            style={{
              width: 80,
              height: 80,
              resizeMode: "contain",
            }}
          />
        </View>
        <Text style={{ color: COLORS.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase", marginTop: 4 }}>
          Your AI coaching assistant
        </Text>
      </View>

      {/* Tab bar */}
      <View 
        className="flex-row mx-4 mb-2 rounded-2xl overflow-hidden"
        style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }}
      >
        <TabButton
          title="Coaches"
          isActive={activeTab === "coaches"}
          onPress={() => setActiveTab("coaches")}
        />
        <TabButton
          title="History"
          isActive={activeTab === "history"}
          onPress={() => setActiveTab("history")}
        />
      </View>

      {/* Content */}
      {renderContent()}
    </SafeAreaView>
  );
}
